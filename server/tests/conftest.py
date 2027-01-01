import shutil
from pathlib import Path

import pytest

from app.main import ROOT
from app.models import find_models


@pytest.fixture
def models(tmp_path: Path) -> Path:
    """The real descriptions, without the model files."""
    shutil.copytree(ROOT / "models", tmp_path / "models", ignore=shutil.ignore_patterns("files"))
    return tmp_path / "models"


@pytest.fixture
def ready_models(models: Path) -> Path:
    """The same, with empty files of the right size in place of the real ones."""
    folder = models / "tinyasr" / "files"
    folder.mkdir()
    for file in find_models(models)[0].files:
        with (folder / file.name).open("wb") as f:
            f.truncate(file.bytes)
    return models
