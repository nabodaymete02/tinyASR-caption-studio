"""Groups words into subtitles that are comfortable to read.

The limits follow Netflix's guides for Hindi and for all languages: two lines of 42 characters,
at most 7 seconds, at least 5/6 of a second, and 22 characters a second."""

from collections.abc import Iterable, Iterator

MAX_CHARACTERS = 2 * 42
MAX_SECONDS = 7.0
MIN_SECONDS = 5 / 6
CHARACTERS_A_SECOND = 22
PAUSE = 1.0  # a silence this long starts a new subtitle
SENTENCE_END = (".", "?", "!", "…", "।", "॥", "۔", "؟")
PHRASE_END = (",", ";", ":", "،", "؛", "–", "—")


def make_subtitles(words: Iterable[dict]) -> Iterator[dict]:
    """Yields {"start", "end", "text"}. Each one waits for the next, to know how long it may stay."""
    waiting = None
    for group in _groups(words):
        subtitle = {"start": group[0]["start"], "end": group[-1]["end"], "text": _text(group)}
        if waiting:
            yield _lengthen(waiting, subtitle["start"])
        waiting = subtitle
    if waiting:
        yield _lengthen(waiting, float("inf"))


def _lengthen(subtitle: dict, next_start: float) -> dict:
    wanted = subtitle["start"] + max(MIN_SECONDS, len(subtitle["text"]) / CHARACTERS_A_SECOND)
    end = min(max(subtitle["end"], min(wanted, subtitle["start"] + MAX_SECONDS)), next_start)
    return {"start": round(subtitle["start"], 3), "end": round(end, 3), "text": subtitle["text"]}


def _groups(words: Iterable[dict]) -> Iterator[list[dict]]:
    sentence: list[dict] = []
    for word in words:
        if not word["text"].strip():
            continue
        if sentence and word["start"] - sentence[-1]["end"] >= PAUSE:
            yield from _split(sentence)
            sentence = []
        sentence.append(word)
        # Speech without full stops must not grow forever.
        if word["text"].endswith(SENTENCE_END) or len(sentence) >= 100:
            yield from _split(sentence)
            sentence = []
    if sentence:
        yield from _split(sentence)


def _split(words: list[dict]) -> Iterator[list[dict]]:
    """Halves a long sentence until every part fits, best after a comma or a short pause near the middle."""
    length = len(_text(words))
    if len(words) == 1 or (length <= MAX_CHARACTERS and words[-1]["end"] - words[0]["start"] <= MAX_SECONDS):
        yield words
        return

    def cost(i: int) -> float:
        before, after = words[i - 1], words[i]
        if after.get("join"):
            return float("inf")  # these two are one written word
        distance = abs(len(_text(words[:i])) / length - 0.5)
        pause = min(after["start"] - before["end"], 0.5)
        return distance - (0.2 if before["text"].endswith(PHRASE_END) else 0) - 0.3 * pause

    middle = min(range(1, len(words)), key=cost)
    yield from _split(words[:middle])
    yield from _split(words[middle:])


def _text(words: list[dict]) -> str:
    return "".join(("" if w.get("join") else " ") + w["text"].strip() for w in words).strip()
