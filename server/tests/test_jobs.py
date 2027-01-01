import json
import sys
import time

import pytest
from fastapi.testclient import TestClient

from app import settings
from app.jobs import Job
from app.main import ROOT, create_app

SUBTITLE = {"type": "subtitle", "start": 0.0, "end": 1.0, "text": "नमस्ते"}
TYPE = {"Content-Type": "application/octet-stream"}
URL = "/api/jobs?model=tinyasr&language=hi"


@pytest.fixture
def client(ready_models, tmp_path, monkeypatch):
    monkeypatch.setattr("tempfile.tempdir", str(tmp_path))
    with TestClient(create_app(ready_models, tmp_path / "none")) as client:
        yield client


def work_with(monkeypatch, script: str) -> None:
    """Runs this script in place of the real work. sys.argv[1] is the uploaded file."""
    monkeypatch.setattr(Job, "command", lambda job: [sys.executable, "-c", script, str(job.path)])


def events(client: TestClient, job_id: str, **headers) -> list[dict]:
    lines = client.get(f"/api/jobs/{job_id}/events", headers=headers).text.splitlines()
    return [json.loads(line[6:]) for line in lines if line.startswith("data: ")]


def uploads(tmp_path) -> list:
    return list(tmp_path.glob("subtitle-studio-*/*"))


def wait_until(condition) -> None:
    deadline = time.monotonic() + 10
    while not condition():
        assert time.monotonic() < deadline, "took too long"
        time.sleep(0.02)


def test_a_file_becomes_subtitles_and_is_deleted(client, monkeypatch, tmp_path):
    work_with(
        monkeypatch,
        f"import sys; assert open(sys.argv[1]).read() == 'video'; print({json.dumps(json.dumps(SUBTITLE))})",
    )
    response = client.post(URL, content=b"video", headers=TYPE)
    assert response.status_code == 202
    job_id = response.json()["id"]
    assert events(client, job_id) == [{"type": "waiting"}, SUBTITLE, {"type": "done"}]
    assert events(client, job_id, **{"Last-Event-ID": "1"}) == [{"type": "done"}]
    wait_until(lambda: not uploads(tmp_path))


def test_a_crash_is_reported_and_the_next_job_still_runs(client, monkeypatch):
    work_with(monkeypatch, "raise SystemExit(3)")
    first = client.post(URL, content=b"x", headers=TYPE).json()["id"]
    assert events(client, first)[-1]["type"] == "error"
    work_with(monkeypatch, "pass")
    second = client.post(URL, content=b"x", headers=TYPE).json()["id"]
    assert events(client, second)[-1] == {"type": "done"}


def test_a_stalled_job_is_stopped(client, monkeypatch):
    monkeypatch.setattr(settings, "STALLED_SECONDS", 1)
    work_with(monkeypatch, "import time; time.sleep(60)")
    job_id = client.post(URL, content=b"x", headers=TYPE).json()["id"]
    assert events(client, job_id)[-1]["type"] == "error"


def test_cancelling_stops_the_work_and_deletes_the_file(client, monkeypatch, tmp_path):
    work_with(monkeypatch, "import time; time.sleep(60)")
    running, waiting = (client.post(URL, content=b"x", headers=TYPE).json()["id"] for _ in range(2))
    assert len(uploads(tmp_path)) == 2
    assert client.delete(f"/api/jobs/{waiting}").status_code == 204
    assert client.delete(f"/api/jobs/{running}").status_code == 204
    assert client.get(f"/api/jobs/{running}/events").status_code == 404
    wait_until(lambda: not uploads(tmp_path))


def test_refuses_when_busy(client, monkeypatch):
    monkeypatch.setattr(settings, "MAX_JOBS", 1)
    work_with(monkeypatch, "import time; time.sleep(60)")
    client.post(URL, content=b"x", headers=TYPE)
    assert client.post(URL, content=b"x", headers=TYPE).status_code == 503


def test_refuses_bad_uploads(client, monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "MAX_UPLOAD_MB", 1)
    big = b"x" * 1_000_001
    assert client.post(URL, content=big, headers=TYPE).status_code == 413
    assert client.post(URL, content=iter([big]), headers=TYPE).status_code == 413  # size not announced
    assert client.post(URL, content=b"", headers=TYPE).status_code == 422
    assert client.post(URL, content=b"x").status_code == 415
    assert client.post(URL.replace("=hi", "=fr"), content=b"x", headers=TYPE).status_code == 422
    assert not uploads(tmp_path)


def test_refuses_when_the_model_is_not_ready(models, tmp_path):
    with TestClient(create_app(models, tmp_path / "none")) as client:
        assert client.post(URL, content=b"x", headers=TYPE).status_code == 503


@pytest.mark.skipif(not (ROOT / "models/tinyasr/files").exists(), reason="the model files are not downloaded")
def test_real_model_on_a_file_without_speech(tmp_path):
    from test_sound import make_file

    video = make_file(tmp_path / "a.mp4", 3).read_bytes()
    with TestClient(create_app(website=tmp_path / "none")) as client:
        found = events(client, client.post(URL, content=video, headers=TYPE).json()["id"])
    assert found[-1] == {"type": "done"}
    assert "subtitle" not in {e["type"] for e in found}
