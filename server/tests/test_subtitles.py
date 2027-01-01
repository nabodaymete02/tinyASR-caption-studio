from app.subtitles import MAX_CHARACTERS, MAX_SECONDS, make_subtitles


def words(text: str, start: float = 0, each: float = 0.4) -> list[dict]:
    each_word = enumerate(text.split())
    return [{"text": w, "start": start + i * each, "end": start + (i + 1) * each} for i, w in each_word]


def test_each_sentence_is_a_subtitle():
    made = list(make_subtitles(words("यह पहला वाक्य है। यह दूसरा है।")))
    assert [s["text"] for s in made] == ["यह पहला वाक्य है।", "यह दूसरा है।"]


def test_a_long_pause_starts_a_new_subtitle():
    made = list(make_subtitles(words("one two") + words("three four", start=5)))
    assert [s["text"] for s in made] == ["one two", "three four"]


def test_long_speech_is_split_without_losing_words():
    text = " ".join(f"word{i}" for i in range(250))
    made = list(make_subtitles(words(text)))
    assert " ".join(s["text"] for s in made) == text
    for s, after in zip(made, made[1:], strict=False):
        assert len(s["text"]) <= MAX_CHARACTERS
        assert s["end"] - s["start"] <= MAX_SECONDS + 0.001
        assert s["end"] <= after["start"]


def test_a_short_subtitle_stays_long_enough_to_read():
    (first,) = make_subtitles([{"text": "Yes.", "start": 1.0, "end": 1.1}])
    assert first["end"] - first["start"] > 0.8


def test_joined_words_have_no_space_and_stay_together():
    joined = [{"text": "well", "start": 0, "end": 1}, {"text": "-known", "start": 1, "end": 2, "join": True}]
    assert next(make_subtitles(joined))["text"] == "well-known"
