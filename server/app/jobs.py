"""Runs the jobs one at a time. Their events are kept in memory until the job is forgotten."""

import json
import logging
import queue
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path

from . import settings
from .models import ModelDescription

log = logging.getLogger("uvicorn.error")
SERVER = Path(__file__).resolve().parent.parent
FAILED = "Something went wrong while making the subtitles. Please try again."


class Busy(Exception):
    pass


@dataclass
class Job:
    model: ModelDescription
    language: str
    path: Path
    id: str = field(default_factory=lambda: secrets.token_urlsafe(16))
    events: list[dict] = field(default_factory=list)
    process: subprocess.Popen | None = None
    cancelled: bool = False

    @property
    def finished(self) -> bool:
        return bool(self.events) and self.events[-1]["type"] in ("done", "error")

    def command(self) -> list[str]:
        file = next(x.file for x in self.model.languages if x.code == self.language)
        folder = self.model.folder / "files"
        seconds = str(settings.MAX_MINUTES * 60)
        arguments = [str(self.path), self.model.adapter, str(folder), file, self.language, seconds]
        return [sys.executable, "-m", "app.worker", *arguments]


class Jobs:
    def __init__(self) -> None:
        _remove_leftovers()
        self._folder = Path(tempfile.mkdtemp(prefix="subtitle-studio-"))
        self._jobs: dict[str, Job] = {}
        self._waiting: queue.Queue[Job | None] = queue.Queue()
        self._lock = threading.Lock()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def create(self, model: ModelDescription, language: str) -> Job:
        """Keeps a place for a job. Write its file to job.path, then call start()."""
        with self._lock:
            if sum(not job.finished for job in self._jobs.values()) >= settings.MAX_JOBS:
                raise Busy
            job = Job(model, language, self._folder / secrets.token_hex(16))
            self._jobs[job.id] = job
        return job

    def start(self, job: Job) -> None:
        job.events.append({"type": "waiting"})
        self._waiting.put(job)

    def get(self, job_id: str) -> Job | None:
        return self._jobs.get(job_id)

    def remove(self, job: Job) -> None:
        """Cancels the job if it is still going, and forgets it."""
        with self._lock:
            job.cancelled = True
            self._jobs.pop(job.id, None)
            if job.process:
                job.process.kill()  # _work then deletes the file
            else:
                job.path.unlink(missing_ok=True)

    def close(self) -> None:
        for job in list(self._jobs.values()):
            self.remove(job)
        self._waiting.put(None)
        self._thread.join(timeout=10)
        shutil.rmtree(self._folder, ignore_errors=True)

    def _run(self) -> None:
        while job := self._waiting.get():
            try:
                self._work(job)
            except Exception:
                log.exception("A job failed")
                job.events.append({"type": "error", "message": FAILED})
            finally:
                job.path.unlink(missing_ok=True)
            timer = threading.Timer(settings.KEEP_RESULT_MINUTES * 60, self.remove, [job])
            timer.daemon = True
            timer.start()

    def _work(self, job: Job) -> None:
        with self._lock:
            if job.cancelled:
                return
            # The arguments are ours, and no shell is used.
            job.process = subprocess.Popen(  # noqa: S603
                job.command(), cwd=SERVER, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, encoding="utf-8"
            )
        began, last = time.monotonic(), [time.monotonic()]
        over = threading.Event()

        def stop_if_stalled() -> None:
            while not over.wait(1):
                if time.monotonic() - last[0] > settings.STALLED_SECONDS:
                    log.error("A job stopped responding")
                    job.process.kill()
                    return

        threading.Thread(target=stop_if_stalled, daemon=True).start()
        try:
            with job.process as process:
                for line in process.stdout:
                    last[0] = time.monotonic()
                    job.events.append(json.loads(line))
        finally:
            over.set()
        if job.cancelled or job.finished:
            return
        if process.returncode:
            log.error("A job ended with code %s", process.returncode)
            job.events.append({"type": "error", "message": FAILED})
            return
        log.info("A job finished in %.0f seconds", time.monotonic() - began)
        job.events.append({"type": "done"})


def _remove_leftovers() -> None:
    """Deletes uploads that an earlier server left behind when it was stopped suddenly."""
    for folder in Path(tempfile.gettempdir()).glob("subtitle-studio-*"):
        try:
            if time.time() - folder.stat().st_mtime > 24 * 3600:
                shutil.rmtree(folder, ignore_errors=True)
        except OSError:
            continue
