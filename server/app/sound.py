"""Reads the sound of a video or audio file, as TinyASR needs it: one channel, 16,000 samples a second."""

from collections.abc import Iterator
from pathlib import Path

import av
import numpy as np

RATE = 16000
# Only ordinary media files. Playlists are left out because they can point to other files and websites.
FORMATS = "mov,matroska,webm,mp3,wav,ogg,flac,aac,avi,mpegts,mpeg,asf,flv,aiff,amr"


class Problem(Exception):
    """Something the user can act on. The message is shown to them."""


def read_sound(path: Path, max_seconds: float) -> Iterator[tuple[np.ndarray, float]]:
    """Yields (samples, seconds in the whole file; 0 when unknown)."""
    options = {"protocol_whitelist": "file", "format_whitelist": FORMATS}
    try:
        container = av.open(str(path), options=options)
    except av.FFmpegError as e:
        raise Problem("This file is not a video or audio file we can read.") from e
    with container:
        if not container.streams.audio:
            raise Problem("This video has no sound.")
        total = (container.duration or 0) / av.time_base
        begin = (container.start_time or 0) / av.time_base
        too_long = Problem(f"This video is longer than {max_seconds / 60:.0f} minutes.")
        if total > max_seconds:
            raise too_long
        resampler = av.AudioResampler(format="flt", layout="mono", rate=RATE)
        sent = 0
        for frame in _frames(container):
            # Some videos have gaps in their sound. Silence fills them, so later subtitles stay in time.
            gap = (frame.time - begin if frame.time is not None else 0) - sent / RATE
            if gap > max_seconds:
                raise too_long
            if gap > 0.1:
                silence = np.zeros(int(gap * RATE), np.float32)
                sent += len(silence)
                yield silence, total
            for part in resampler.resample(frame):
                samples = part.to_ndarray().reshape(-1)
                sent += len(samples)
                yield samples, total
            if sent > max_seconds * RATE:
                raise too_long
        if not sent:
            raise Problem("The sound in this file could not be read.")


def _frames(container) -> Iterator[av.AudioFrame]:
    for packet in container.demux(container.streams.audio[0]):
        try:
            yield from packet.decode()
        except av.error.InvalidDataError:
            continue  # a damaged piece; the rest of the file may be fine
