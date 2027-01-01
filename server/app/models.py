"""Finds the speech models: one folder in models/ for each, described by its model.toml."""

import logging
import tomllib
from collections.abc import Callable
from pathlib import Path

from pydantic import BaseModel, Field

from . import tinyasr

log = logging.getLogger("uvicorn.error")

# Each engine's check raises OSError when it cannot run on this computer.
ADAPTERS: dict[str, Callable[[], object]] = {"tinyasr": tinyasr.load}


class ModelFile(BaseModel):
    name: str = Field(pattern=r"^[\w.-]+$")
    bytes: int
    sha256: str


class Language(BaseModel):
    code: str
    name: str
    native: str
    error_rate: float
    rtl: bool = False


class ModelInfo(BaseModel):
    """What the website sees."""

    id: str
    name: str
    description: str
    license: str
    homepage: str
    languages: list[Language]
    problem: str | None = None  # why the model cannot be used now; None when it is ready


class LanguageDescription(Language):
    file: str


class ModelDescription(ModelInfo):
    """The whole model.toml."""

    adapter: str
    files: list[ModelFile]
    languages: list[LanguageDescription]
    folder: Path = Path()


def _problem(model: ModelDescription, folder: Path) -> str | None:
    if model.adapter not in ADAPTERS:
        return f"No engine called {model.adapter}"
    for file in model.files:
        path = folder / "files" / file.name
        if not path.is_file() or path.stat().st_size != file.bytes:
            return "Model files are missing. Run scripts/download_models.py"
    try:
        ADAPTERS[model.adapter]()
    except OSError as e:
        log.error("%s cannot start: %s", model.name, e)
        return "This model cannot run on this computer"
    return None


def find_models(root: Path) -> list[ModelDescription]:
    """A broken description is logged and skipped, so the other models keep working."""
    found = []
    for path in sorted(root.glob("*/model.toml")):
        try:
            model = ModelDescription.model_validate(tomllib.loads(path.read_text(encoding="utf-8")))
        except ValueError as e:
            log.error("Skipping %s: %s", path, e)
            continue
        model.folder = path.parent
        model.problem = _problem(model, path.parent)
        found.append(model)
    return found
