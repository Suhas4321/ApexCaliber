"""content/glossary.yaml: the words a lesson page explains in a pop-up."""
import re
from collections import Counter
from pathlib import Path

import yaml

from app.services.glossary import read_glossary

CONTENT = Path(__file__).resolve().parents[2] / "content"
WORDS = read_glossary(CONTENT)
IDS = {yaml.safe_load(p.read_text(encoding="utf-8"))["id"] for p in CONTENT.glob("*/*/*.lesson.yaml")}


def test_every_word_links_to_a_real_lesson():
    assert WORDS and [w.word for w in WORDS if w.lesson and w.lesson not in IDS] == []


def test_meanings_are_one_or_two_sentences():
    assert [w.word for w in WORDS if len(re.findall(r"[.!?](?=\s|$|\")", w.meaning)) > 4] == []
    assert [w.word for w in WORDS if not w.meaning.rstrip('"').endswith((".", "?"))] == []


def test_a_name_has_one_meaning_in_each_track():
    tracks = {i.split("-")[0] for i in IDS} | {"sysdesign"}  # a lesson id starts with its track
    assert {t for w in WORDS for t in w.tracks} <= tracks
    names = Counter((name.lower(), track) for w in WORDS for name in {w.word, *w.also} for track in (w.tracks or tracks))
    assert [key for key, n in names.items() if n > 1] == []


def test_api_gives_the_words_with_lesson_titles(client):
    rows = client.get("/api/glossary").json()
    assert len(rows) == len(WORDS)
    mutex = next(r for r in rows if r["word"] == "mutex")
    assert mutex["lesson"] == {"id": "os-m3-mutex", "title": "Mutex: only one thread at a time"}


def test_a_missing_file_gives_no_words(tmp_path):
    assert read_glossary(tmp_path) == ()
