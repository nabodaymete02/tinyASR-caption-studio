"""Limits that protect the server. Change any of them with an environment variable of the same name."""

import os


def _number(name: str, default: int) -> int:
    return int(os.environ.get(name, default))


MAX_UPLOAD_MB = _number("MAX_UPLOAD_MB", 2000)
MAX_MINUTES = _number("MAX_MINUTES", 120)
MAX_JOBS = _number("MAX_JOBS", 10)  # uploading, waiting and running together
KEEP_RESULT_MINUTES = _number("KEEP_RESULT_MINUTES", 15)
STALLED_SECONDS = _number("STALLED_SECONDS", 120)  # a job that reports nothing for this long is stopped
