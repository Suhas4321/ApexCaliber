"""Tests for switching DSA modules M0-M10 onto curriculum v3 (WO-14a)."""

import logging
from pathlib import Path
from uuid import uuid4

import pytest
import yaml

from app.db import SessionLocal
from app.models import LearningModule, Lesson, LessonProgress, utcnow
from app.services.learning_paths import read_learning_paths, retire_aliased_lessons


def _write_temp_switch_content(tmp_path: Path, *, unknown_prereq: str | None = None) -> Path:
    """Build a minimal 2-module plan.yaml where only mod-b is in track.yaml."""
    sample = yaml.safe_load(
        (Path(__file__).resolve().parents[2] / "content/dsa/m3-linear/arrays.lesson.yaml").read_text()
    )
    track_dir = tmp_path / "demo"
    mod_b = track_dir / "m2-live"
    mod_b.mkdir(parents=True)

    (track_dir / "plan.yaml").write_text(yaml.safe_dump({
        "track": "demo",
        "modules": [
            {"id": "demo-m1", "folder": "m1-pending", "status": "draft",
             "lessons": [{"id": "demo-m1-intro"}]},
            {"id": "demo-m2", "folder": "m2-live", "status": "live",
             "lessons": [{"id": "demo-m2-next"}]},
        ],
    }))
    (track_dir / "track.yaml").write_text(yaml.safe_dump({
        "track": "demo",
        "citadel_id": "dsa",
        "modules": [{
            "id": "demo-m2",
            "folder": "m2-live",
            "title": "Live module",
            "summary": "Live test module.",
            "position": 1,
            "cue_card": {
                "elevator_pitch": "Pitch",
                "pillars": ["P1", "P2", "P3"],
                "tradeoffs": ["T1"],
                "candidate_trap": "Trap",
            },
        }],
    }))

    lesson = dict(sample)
    lesson["id"] = "demo-m2-next"
    lesson["track"] = "demo"
    lesson["module"] = "demo-m2"
    lesson["position"] = 1
    lesson["legacy_ids"] = []
    lesson["prereqs"] = [unknown_prereq] if unknown_prereq else ["demo-m1-intro"]
    (mod_b / "next.lesson.yaml").write_text(yaml.safe_dump(lesson))

    real_lp = yaml.safe_load((Path(__file__).resolve().parents[2] / "content/learning_paths.yaml").read_text())
    lp_path = tmp_path / "learning_paths.yaml"
    # python-foundations has no prerequisites outside itself, so it loads without the rest of the content.
    self_contained = next(m for m in real_lp["modules"] if m["id"] == "python-foundations")
    lp_path.write_text(yaml.safe_dump({"modules": [self_contained], "challenges": []}))
    return lp_path


def test_dsa_switch_loads_47_v3_lessons_and_retires_dsa_foundations(client):
    res = client.get("/api/learning-paths/dsa")
    assert res.status_code == 200
    modules = res.json()["modules"]
    assert [m["id"] for m in modules] == [
        "dsa-m0", "dsa-m1", "dsa-m2", "dsa-m3", "dsa-m4", "dsa-m5",
        "dsa-m6", "dsa-m7", "dsa-m8", "dsa-m9", "dsa-m10",
    ]
    assert "dsa-foundations" not in {m["id"] for m in modules}
    assert sum(len(m["lessons"]) for m in modules) == 47


def test_unswitched_planned_prerequisite_is_skipped_and_unknown_still_fails(tmp_path, caplog):
    lp_ok = _write_temp_switch_content(tmp_path / "ok")
    with caplog.at_level(logging.INFO, logger="app.services.learning_paths"):
        read_learning_paths(lp_ok)
    assert any("demo-m2-next" in r.message and "demo-m1-intro" in r.message for r in caplog.records)

    lp_bad = _write_temp_switch_content(tmp_path / "bad", unknown_prereq="does-not-exist-anywhere")
    with pytest.raises(ValueError, match="unknown prerequisites"):
        read_learning_paths(lp_bad)


def test_legacy_dsa_mastery_migrates_and_removes_old_rows(client):
    user = str(uuid4())
    with SessionLocal() as session:
        session.add(LearningModule(id="old-dsa", citadel_id="dsa", title="Old DSA", position=99, cue_card={}))
        session.add(Lesson(id="dsa-big-o", module_id="old-dsa", title="Old Big-O", position=1, content={"checks": []}))
        session.add(Lesson(id="dsa-hash-and-scale", module_id="old-dsa", title="Old Hash", position=2, content={"checks": []}))
        session.flush()
        session.add(LessonProgress(user_id=user, lesson_id="dsa-big-o", passed_checks=[0, 1], mastered=True, mastered_at=utcnow()))
        session.add(LessonProgress(user_id=user, lesson_id="dsa-hash-and-scale", passed_checks=[0, 1], mastered=True, mastered_at=utcnow()))
        session.commit()

        report = retire_aliased_lessons(session)
        session.commit()
        assert any("dsa-big-o -> dsa-m2-big-o (mastered)" in line for line in report)
        assert any("dsa-hash-and-scale -> dsa-m3-hash-map-set (mastered)" in line for line in report)
        assert session.get(LessonProgress, (user, "dsa-m2-big-o")).mastered
        assert session.get(LessonProgress, (user, "dsa-m3-hash-map-set")).mastered
        assert session.get(Lesson, "dsa-big-o") is None
        assert session.get(Lesson, "dsa-hash-and-scale") is None
        assert session.get(LearningModule, "old-dsa") is None


def test_v3_practice_questions_signals_and_legacy_redirects(client):
    arrays_yaml = yaml.safe_load(
        (Path(__file__).resolve().parents[2] / "content/dsa/m3-linear/arrays.lesson.yaml").read_text()
    )
    arrays = client.get("/api/lessons/dsa-m3-arrays").json()
    assert [q["slug"] for q in arrays["practice_questions"]] == arrays_yaml["practice"]["asked"]
    assert len(arrays["practice_signals"]) == len(arrays_yaml["practice"]["signals"])

    stack = client.get("/api/lessons/dsa-m3-stack").json()
    # Signals were TODO(owner) (hidden) until Claude drafted them on 11 Dec; now they show.
    assert len(stack["practice_signals"]) == 4

    assert client.get("/api/lessons/dsa-why-production").json()["id"] == "dsa-m0-why-dsa"
    assert client.get("/api/lessons/dsa-arrays-ram").json()["id"] == "dsa-m3-arrays"
