"""The web server: the API, and the built website when there is one."""

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles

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
    # The built-in API pages load scripts from another site, so they are off.
    app = FastAPI(title="Subtitle Studio", docs_url=None, redoc_url=None)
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

    if website.is_dir():
        app.mount("/", StaticFiles(directory=website, html=True))
    return app


app = create_app()
