"""Turns one file into subtitles. Its own process, so a bad file or a crash cannot take the server down.

Writes one JSON event on each line: progress, subtitle or error."""

import json
import sys
from collections.abc import Iterator
from pathlib import Path

import numpy as np

from . import tinyasr
from .sound import RATE, Problem, read_sound
from .subtitles import make_subtitles

ENGINES = {"tinyasr": tinyasr.transcribe}


def send(event: dict) -> None:
    print(json.dumps(event), flush=True)


def with_progress(sound: Iterator[tuple[np.ndarray, float]]) -> Iterator[np.ndarray]:
    sent, shown = 0, -1
    for samples, total in sound:
        sent += len(samples)
        percent = min(99, int(100 * sent / RATE / total)) if total else 0
        if percent != shown:
            shown = percent
            send({"type": "progress", "percent": percent})
        yield samples


def main(path: str, engine: str, folder: str, file: str, language: str, max_seconds: str) -> None:
    sound = with_progress(read_sound(Path(path), float(max_seconds)))
    try:
        for subtitle in make_subtitles(ENGINES[engine](Path(folder), file, language, sound)):
            send({"type": "subtitle", **subtitle})
    except Problem as e:
        send({"type": "error", "message": str(e)})


if __name__ == "__main__":
    main(*sys.argv[1:])
