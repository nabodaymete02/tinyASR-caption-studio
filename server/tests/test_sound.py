from pathlib import Path

import av
import numpy as np
import pytest

from app.sound import RATE, Problem, read_sound


def make_file(path: Path, seconds: float, sound: bool = True, begin: float = 0) -> Path:
    """A video with a 440 Hz tone that starts at `begin`."""
    with av.open(str(path), "w") as out:
        video = out.add_stream("mpeg4", rate=10)
        picture = video.codec_context
        picture.width, picture.height, picture.pix_fmt = 64, 64, "yuv420p"
        tone = out.add_stream("aac", rate=44100, layout="stereo") if sound else None
        for _ in range(int((begin + seconds) * 10)):
            out.mux(video.encode(av.VideoFrame(64, 64, "yuv420p")))
        out.mux(video.encode())
        if tone:
            t = np.arange(int(seconds * 44100)) / 44100
            wave = np.tile((0.5 * np.sin(2 * np.pi * 440 * t)).astype(np.float32), (2, 1))
            for i in range(0, wave.shape[1] - 1023, 1024):
                frame = av.AudioFrame.from_ndarray(wave[:, i : i + 1024], format="fltp", layout="stereo")
                frame.sample_rate, frame.pts = 44100, int(begin * 44100) + i
                out.mux(tone.encode(frame))
            out.mux(tone.encode())
    return path


def read(path: Path, limit: float = 60) -> np.ndarray:
    return np.concatenate([samples for samples, _ in read_sound(path, limit)])


@pytest.mark.parametrize("name", ["a.mp4", "a.mkv", "a.avi"])
def test_reads_sound_from_a_video(tmp_path, name):
    sound = read(make_file(tmp_path / name, 3))
    assert abs(len(sound) / RATE - 3) < 0.15
    assert sound.dtype == np.float32
    assert 0.3 < np.abs(sound).max() < 0.8


def test_sound_that_starts_late_keeps_its_time(tmp_path):
    sound = read(make_file(tmp_path / "a.mp4", 2, begin=3))
    assert abs(np.argmax(np.abs(sound) > 0.1) / RATE - 3) < 0.15


def test_video_without_sound(tmp_path):
    with pytest.raises(Problem, match="no sound"):
        read(make_file(tmp_path / "a.mp4", 1, sound=False))


def test_video_that_is_too_long(tmp_path):
    with pytest.raises(Problem, match="longer"):
        read(make_file(tmp_path / "a.mp4", 3), limit=2)


def test_file_that_is_not_a_video(tmp_path):
    (tmp_path / "a.mp4").write_text("hello")
    with pytest.raises(Problem, match="not a video"):
        read(tmp_path / "a.mp4")


def test_playlists_cannot_read_other_files(tmp_path):
    make_file(tmp_path / "private.ts", 1)
    playlist = "#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\nprivate.ts\n#EXT-X-ENDLIST\n"
    (tmp_path / "a.mp4").write_text(playlist)
    with pytest.raises(Problem, match="not a video"):
        read(tmp_path / "a.mp4")
