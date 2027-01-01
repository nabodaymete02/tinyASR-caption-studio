"""Loads TinyASR's native library through its C interface (tinyasr.h in github.com/dkaraush/tinyasr)."""

import ctypes
import platform
import sys
from functools import cache
from pathlib import Path

NATIVE = Path(__file__).resolve().parent.parent / "native"
VERSION = 10  # of the C interface this code is written for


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
    library.tinyasr_version.restype = ctypes.c_uint32
    if (found := library.tinyasr_version()) != VERSION:
        raise OSError(f"TinyASR library version {found} found, {VERSION} needed")
    return library
