import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import tinyasr
from app.main import ROOT, create_app


@pytest.fixture
def models(tmp_path: Path) -> Path:
    """The real descriptions, with empty files of the right size in place of the real model files."""
    shutil.copytree(ROOT / "models", tmp_path / "models", ignore=shutil.ignore_patterns("files"))
    return tmp_path / "models"


def add_files(models: Path) -> None:
    from app.models import find_models

    folder = models / "tinyasr" / "files"
    folder.mkdir()
    for file in find_models(models)[0].files:
        with (folder / file.name).open("wb") as f:
            f.truncate(file.bytes)


def client(models: Path, website: Path = Path("none")) -> TestClient:
    return TestClient(create_app(models, website))


def test_native_library_loads():
    assert tinyasr.load().tinyasr_version() == tinyasr.VERSION


def test_health(models):
    response = client(models).get("/api/health")
    assert response.json() == {"status": "ok"}
    assert "default-src 'self'" in response.headers["content-security-policy"]


def test_model_without_files_says_what_to_do(models):
    (model,) = client(models).get("/api/models").json()
    assert "download_models.py" in model["problem"]


def test_model_with_files_is_ready(models):
    add_files(models)
    (model,) = client(models).get("/api/models").json()
    assert model["id"] == "tinyasr"
    assert model["problem"] is None
    assert len(model["languages"]) == 13
    assert "files" not in model


def test_broken_description_does_not_stop_the_others(models):
    (models / "broken").mkdir()
    (models / "broken" / "model.toml").write_text("id = ")
    assert [m["id"] for m in client(models).get("/api/models").json()] == ["tinyasr"]


def test_serves_the_website(models, tmp_path):
    website = tmp_path / "dist"
    website.mkdir()
    (website / "index.html").write_text("<h1>Hello</h1>")
    assert "Hello" in client(models, website).get("/").text
