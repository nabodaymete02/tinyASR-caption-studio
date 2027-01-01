"""The web server: the API, and the built website when there is one."""

import asyncio
import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.requests import ClientDisconnect

from . import settings
from .jobs import Busy, Job, Jobs
from .models import ModelInfo, find_models

ROOT = Path(__file__).resolve().parent.parent.parent
HEADERS = {
    # The website loads nothing from other sites. blob: is the user's own video, played from their computer.
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; "
    "style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
}


def create_app(models_dir: Path = ROOT / "models", website: Path = ROOT / "web" / "dist") -> FastAPI:
    jobs: Jobs

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        nonlocal jobs
        jobs = Jobs()
        yield
        await run_in_threadpool(jobs.close)

    # The built-in API pages load scripts from another site, so they are off.
    app = FastAPI(title="Subtitle Studio", docs_url=None, redoc_url=None, lifespan=lifespan)
    models = find_models(models_dir)

    @app.middleware("http")
    async def add_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.update(HEADERS)
        return response

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/models")
    def list_models() -> list[ModelInfo]:
        return models

    @app.post("/api/jobs", status_code=202)
    async def create_job(
        request: Request, model: str, language: str, content_type: str = Header("")
    ) -> dict[str, str]:
        """The request body is the file itself."""
        # Browsers ask before sending this type from another website, so other sites cannot start jobs.
        if content_type != "application/octet-stream":
            raise HTTPException(415, "Send the file as application/octet-stream.")
        chosen = next((m for m in models if m.id == model), None)
        if not chosen or language not in {x.code for x in chosen.languages}:
            raise HTTPException(422, "Choose a model and a language from the list.")
        if chosen.problem:
            raise HTTPException(503, chosen.problem)
        try:
            job = jobs.create(chosen, language)
        except Busy:
            raise HTTPException(503, "The server is busy. Please try again in a few minutes.") from None
        try:
            await _save_upload(request, job.path)
        except ClientDisconnect:  # the user cancelled or closed the page
            jobs.remove(job)
            raise HTTPException(400, "The upload was interrupted.") from None
        except BaseException:
            jobs.remove(job)
            raise
        jobs.start(job)
        return {"id": job.id}

    def find_job(job_id: str) -> Job:
        if job := jobs.get(job_id):
            return job
        raise HTTPException(404, "This job has ended or was deleted.")

    @app.get("/api/jobs/{job_id}/events")
    async def job_events(job_id: str, last_event_id: int = Header(-1)) -> StreamingResponse:
        """Server-sent events. After a lost connection, the browser says which event it saw last."""
        return StreamingResponse(
            _stream(find_job(job_id), last_event_id + 1),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    @app.delete("/api/jobs/{job_id}", status_code=204)
    def delete_job(job_id: str) -> None:
        jobs.remove(find_job(job_id))

    if website.is_dir():
        app.mount("/", StaticFiles(directory=website, html=True))
    return app


async def _save_upload(request: Request, path: Path) -> None:
    limit = settings.MAX_UPLOAD_MB * 1_000_000
    too_big = HTTPException(413, f"This file is larger than {settings.MAX_UPLOAD_MB / 1000:.0f} GB.")
    if int(request.headers.get("content-length") or 0) > limit:
        raise too_big
    size = 0
    with path.open("wb") as file:
        async for chunk in request.stream():
            size += len(chunk)
            if size > limit:
                raise too_big
            await run_in_threadpool(file.write, chunk)
    if not size:
        raise HTTPException(422, "This file is empty.")


async def _stream(job: Job, position: int) -> AsyncIterator[str]:
    quiet = 0.0
    while True:
        for event in job.events[position:]:
            yield f"id: {position}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"
            position += 1
            quiet = 0
        if job.cancelled or (job.finished and position >= len(job.events)):
            return
        await asyncio.sleep(0.2)
        quiet += 0.2
        if quiet > 15:  # keeps the connection open through proxies
            yield ": waiting\n\n"
            quiet = 0


app = create_app()
