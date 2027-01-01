"""Downloads the model files once and checks them. Needs only Python 3.12, no packages.

Usage: python scripts/download_models.py"""

import hashlib
import sys
import tomllib
import urllib.request
from pathlib import Path

MODELS = Path(__file__).resolve().parent.parent / "models"


def sha256(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(url: str, target: Path, expected: str) -> None:
    if not url.startswith("https://"):
        raise ValueError("the download address must start with https://")
    part = target.with_name(target.name + ".part")
    try:
        with (
            urllib.request.urlopen(url, timeout=60) as response,  # noqa: S310 (checked above)
            part.open("wb") as out,
        ):
            while chunk := response.read(1 << 20):
                out.write(chunk)
        if sha256(part) != expected:
            raise ValueError("the file does not match its checksum")
        part.replace(target)
    finally:
        part.unlink(missing_ok=True)


def main() -> int:
    failed = False
    for description in sorted(MODELS.glob("*/model.toml")):
        model = tomllib.loads(description.read_text(encoding="utf-8"))
        folder = description.parent / "files"
        folder.mkdir(exist_ok=True)
        for file in model["files"]:
            target, label = folder / file["name"], f"{model['name']}: {file['name']}"
            if target.exists() and sha256(target) == file["sha256"]:
                print(f"{label} is already here")
                continue
            print(f"{label} downloading ({file['bytes'] / 1e6:.0f} MB)", flush=True)
            try:
                fetch(f"{model['download_url']}/{file['name']}", target, file["sha256"])
            except (OSError, ValueError) as e:
                print(f"{label} FAILED: {e}", file=sys.stderr)
                failed = True
    print("Some files are missing. Run this again." if failed else "All model files are ready.")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
