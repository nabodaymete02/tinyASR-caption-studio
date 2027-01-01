"""Loads TinyASR's native library through its C interface (tinyasr.h in github.com/dkaraush/tinyasr)."""

import ctypes
import gzip
import json
import os
import platform
import sys
from collections.abc import Iterable, Iterator
from functools import cache
from pathlib import Path

import numpy as np

NATIVE = Path(__file__).resolve().parent.parent / "native"
VERSION = 10  # of the C interface this code is written for
SPEECH_FINDER = "silero_vad.onnx.gz"  # tells TinyASR where there is speech


def library_path() -> Path:
    arm = platform.machine().lower() in ("arm64", "aarch64")
    if sys.platform == "darwin":
        return NATIVE / ("macos-arm64" if arm else "macos-x64") / "libtinyasr.dylib"
    if arm:
        raise OSError("TinyASR has not been built for this kind of processor yet")
    if sys.platform == "win32":
        return NATIVE / "windows-x64" / "tinyasr.dll"
    return NATIVE / "linux-x64" / "libtinyasr.so"


@cache
def load() -> ctypes.CDLL:
    """Raises OSError when the library cannot run on this computer."""
    library = ctypes.CDLL(str(library_path()))
    pointer, text, size, number = ctypes.c_void_p, ctypes.c_char_p, ctypes.c_size_t, ctypes.c_uint32
    for name, result, arguments in [
        ("version", number, []),
        ("load", pointer, [text, size, text, size, text, size]),
        ("set_threads", None, [pointer, number]),
        ("file_new", pointer, [pointer, text, number, text, size]),
        ("file_push", None, [pointer, pointer, size]),
        ("file_finish", None, [pointer]),
        ("file_next", text, [pointer]),
        ("file_free", None, [pointer]),
        ("free", None, [pointer]),
    ]:
        function = getattr(library, f"tinyasr_{name}")
        function.restype, function.argtypes = result, arguments
    if (found := library.tinyasr_version()) != VERSION:
        raise OSError(f"TinyASR library version {found} found, {VERSION} needed")
    return library


def transcribe(folder: Path, file: str, language: str, sound: Iterable[np.ndarray]) -> Iterator[dict]:
    """Yields words as {"text", "start", "end"}, and "join" when no space goes before the word."""
    library, error = load(), ctypes.create_string_buffer(512)
    model, finder = (gzip.decompress((folder / name).read_bytes()) for name in (file, SPEECH_FINDER))
    models = library.tinyasr_load(model, len(model), finder, len(finder), error, len(error))
    if not models:
        raise RuntimeError(f"TinyASR could not load {file}: {error.value.decode()}")
    library.tinyasr_set_threads(models, max(1, min(4, (os.cpu_count() or 2) // 2)))
    # 0: TinyASR's default, its most careful setting
    job = library.tinyasr_file_new(models, language.encode(), 0, error, len(error))
    if not job:
        raise RuntimeError(f"TinyASR could not start: {error.value.decode()}")
    try:
        for samples in sound:
            library.tinyasr_file_push(job, samples.ctypes.data, len(samples))
            yield from _ready(library, job)
        library.tinyasr_file_finish(job)
        yield from _ready(library, job)
    finally:
        library.tinyasr_file_free(job)
        library.tinyasr_free(models)


def _ready(library: ctypes.CDLL, job: int) -> Iterator[dict]:
    while words := library.tinyasr_file_next(job):
        yield from json.loads(words)
