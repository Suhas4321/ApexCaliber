from sqlalchemy import select

from app.auth import LOCAL_USER_ID
from app.db import SessionLocal
from app.models import Progress, Question, World
from app.services.patterns import load_index, tag
from app.services.progress_service import get_or_create_progress


def test_every_live_dsa_problem_has_a_tag(client):
    index = load_index("dsa")
    assert index is not None
    valid_ids = {p.id for p in index.patterns} | {index.non_pattern.id}

    with SessionLocal() as db:
        slugs = db.scalars(
            select(Question.slug)
            .join(World, World.id == Question.world_id)
            .where(Question.citadel_id == "dsa", World.status != "archived")
        ).all()

    assert slugs
    for slug in slugs:
        ptag = tag("dsa", slug)
        assert ptag is not None, f"missing tag for live DSA problem {slug}"
        assert ptag.pattern in valid_ids, f"invalid pattern {ptag.pattern!r} for {slug}"


def test_every_tag_points_at_a_real_problem(client):
    index = load_index("dsa")
    assert index is not None

    with SessionLocal() as db:
        existing = set(db.scalars(select(Question.slug)).all())

    missing = [slug for slug in index.problems if slug not in existing]
    assert not missing, f"tags point at missing questions: {missing}"


def test_question_summary_has_pattern(client):
    dsa_worlds = client.get("/api/worlds?citadel_id=dsa").json()
    dsa_questions = [q for w in dsa_worlds for q in w["questions"]]
    two_sum = next(q for q in dsa_questions if q["slug"] == "two-sum")
    assert two_sum["pattern"] == "hash-map"

    all_worlds = client.get("/api/worlds").json()
    non_dsa = next(q for w in all_worlds for q in w["questions"] if q["citadel_id"] != "dsa")
    assert non_dsa["pattern"] is None
    assert non_dsa["also_patterns"] == []


def test_patterns_endpoint_shape(client):
    res = client.get("/api/patterns/dsa")
    assert res.status_code == 200
    data = res.json()

    patterns = data["patterns"]
    assert len(patterns) == 20
    orders = [p["order"] for p in patterns]
    assert orders == sorted(orders)

    with SessionLocal() as db:
        live_count = len(
            db.scalars(
                select(Question.slug)
                .join(World, World.id == Question.world_id)
                .where(Question.citadel_id == "dsa", World.status != "archived")
            ).all()
        )

    counted = sum(p["total"] for p in patterns) + data["non_pattern"]["total"]
    assert counted == live_count


def test_primary_only_counting(client):
    index = load_index("dsa")
    assert index is not None

    with SessionLocal() as db:
        solved_already = set(
            db.scalars(
                select(Progress.question_slug).where(
                    Progress.user_id == LOCAL_USER_ID,
                    Progress.solved.is_(True),
                )
            ).all()
        )
        live_slugs = set(
            db.scalars(
                select(Question.slug)
                .join(World, World.id == Question.world_id)
                .where(Question.citadel_id == "dsa", World.status != "archived")
            ).all()
        )

    slug, ptag = next(
        (s, t)
        for s, t in index.problems.items()
        if s in live_slugs and s not in solved_already and t.also and t.pattern != index.non_pattern.id
    )

    before = client.get("/api/patterns/dsa").json()
    before_by_id = {p["id"]: p["solved"] for p in before["patterns"]}

    try:
        with SessionLocal() as db:
            get_or_create_progress(db, slug).solved = True
            db.commit()

        after = client.get("/api/patterns/dsa").json()
        after_by_id = {p["id"]: p["solved"] for p in after["patterns"]}

        assert after_by_id[ptag.pattern] == before_by_id[ptag.pattern] + 1
        for also_id in ptag.also:
            assert after_by_id[also_id] == before_by_id[also_id]
    finally:
        with SessionLocal() as db:
            get_or_create_progress(db, slug).solved = False
            db.commit()


def test_unknown_track_404(client):
    res = client.get("/api/patterns/os")
    assert res.status_code == 404
    assert res.json() == {"detail": "No patterns for this track"}
