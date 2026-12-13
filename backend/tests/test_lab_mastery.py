"""Tests for WO-B03 § 7 (lab mastery gate) and § 1.4 (typed-recall check grading)."""

from contextlib import contextmanager
from uuid import uuid4

from app.auth import optional_student, require_student
from app.config import settings
from app.content_schema import QuestionContent
from app.db import SessionLocal
from app.main import app
from app.models import (
    Draft,
    LearningModule,
    Lesson,
    LessonPrerequisite,
    LessonProgress,
    Progress,
    Question,
    Submission,
)

SLOT = "    # TODO-BEGIN core\n%s\n    # TODO-END core"
STUB = "    # TODO: write endpoint\n    pass"
HEADER = "from fastapi import FastAPI\napp = FastAPI()\n"
STARTER_CODE = HEADER + "if True:\n" + SLOT % STUB + "\n"
SOLUTION_CODE = HEADER + "if True:\n" + SLOT % (
    "    @app.get('/ok')\n    async def ok():\n        return {'ok': True}\n"
    + "\n".join(f"    _n{i} = {i}" for i in range(13))
) + "\n"
REV_STARTER = HEADER + "@app.get('/nope')\nasync def ok():\n    return {'ok': True}\n"
REV_SOLUTION = HEADER + "@app.get('/ok')\nasync def ok():\n    return {'ok': True}\n"


def _make_lab_question(slug: str, lc: int, *, kind: str = "build") -> dict:
    base = {
        "slug": slug,
        "lc": lc,
        "citadel_id": "backend_apis",
        "runner_type": "fastapi_lab",
        "concept": {"problem_it_solves": "a", "brute_force": "b", "brute_force_complexity": "c", "key_insight": "d", "real_world": "e"},
        "statement": {"clean": "c", "oa_story": "o", "trigger_keywords": ["k"], "examples": [{"input": "i", "output": "o"}], "constraints": ["c"]},
        "constraint_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
        "pattern_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
        "function": {"name": "app"},
        "kind": kind,
        "starter_code": STARTER_CODE if kind == "build" else REV_STARTER,
        "hints": ["1", "2", "3"],
        "solution": {"code": SOLUTION_CODE if kind == "build" else REV_SOLUTION, "explanation": "e", "time": "t", "space": "s"},
        "pitch_script": "p",
        "twist": {"lc": 1, "title": "t", "why": "w"},
        "lab": {
            "domain": "fintech wallet",
            "fixtures": ["fake_redis"],
            "scenarios": [{"name": "ok endpoint", "steps": [{"request": {"path": "/ok"}, "expect": {"status": 200}}]}],
        },
    }
    if kind == "review":
        base["bugs"] = [{"line": 3, "label": "wrong route path", "fails": "ok endpoint"}]
    return QuestionContent.model_validate(base).model_dump()


@contextmanager
def _seed_lab_lessons():
    """Seed two throwaway backend lessons (parent with labs + child gated by parent) and clean up."""
    tag = uuid4().hex[:8]
    m_id = f"backend-m98-{tag}"
    parent_id = f"backend-m98-parent-{tag}"
    child_id = f"backend-m98-child-{tag}"
    nolab_id = f"backend-m98-nolab-{tag}"
    t_slug = f"test-transfer-{tag}"
    r_slug = f"test-review-{tag}"

    t_content = _make_lab_question(t_slug, 9911, kind="build")
    r_content = _make_lab_question(r_slug, 9912, kind="review")

    parent_content = {
        "format": "v3",
        "checks": [
            {"prompt": "Pick 0", "choices": ["right", "wrong"], "answer": 0, "explanation": "because 0"},
            {"prompt": "Retry header?", "typed": {"accept": [r"retry-after"], "show": "Retry-After"}, "explanation": "standard header"},
        ],
        "practice": {
            "signals": ["s1", "s2", "s3"],
            "patterns": ["rate-limit"],
            "asked": [t_slug, r_slug],
            "first": t_slug,
            "labs": {"transfer": t_slug, "review": r_slug},
        },
    }
    plain_content = {
        "format": "v3",
        "checks": [{"prompt": "Pick 0", "choices": ["right", "wrong"], "answer": 0, "explanation": "because 0"}],
    }

    with SessionLocal() as s:
        s.add(LearningModule(id=m_id, citadel_id="backend", title="Test M98", summary="S", position=98, cue_card={}))
        s.add(Question(slug=t_slug, lc=9911, title="Transfer Lab", difficulty="Medium", world_id=1, position=991,
                       citadel_id="backend_apis", brick_layer=1, runner_type="fastapi_lab", visualizer="http", patterns=[], content=t_content))
        s.add(Question(slug=r_slug, lc=9912, title="Review Lab", difficulty="Medium", world_id=1, position=992,
                       citadel_id="backend_apis", brick_layer=1, runner_type="fastapi_lab", visualizer="http", patterns=[], content=r_content))
        s.add(Lesson(id=parent_id, module_id=m_id, title="Parent With Labs", summary="S", position=1, content=parent_content))
        s.add(Lesson(id=child_id, module_id=m_id, title="Child Lesson", summary="S", position=2, content=plain_content))
        s.add(Lesson(id=nolab_id, module_id=m_id, title="Plain Lesson", summary="S", position=3, content=plain_content))
        s.flush()
        s.add(LessonPrerequisite(lesson_id=child_id, prerequisite_id=parent_id))
        s.commit()

    users_used: list[str] = []

    @contextmanager
    def as_user(user_id: str):
        users_used.append(user_id)
        app.dependency_overrides[optional_student] = lambda: user_id
        app.dependency_overrides[require_student] = lambda: user_id
        try:
            yield
        finally:
            app.dependency_overrides.pop(optional_student, None)
            app.dependency_overrides.pop(require_student, None)

    try:
        yield {
            "parent_id": parent_id,
            "child_id": child_id,
            "nolab_id": nolab_id,
            "t_slug": t_slug,
            "r_slug": r_slug,
            "as_user": as_user,
        }
    finally:
        with SessionLocal() as s:
            for u in users_used:
                for model in (Submission, Draft, Progress, LessonProgress):
                    for row in s.query(model).filter_by(user_id=u):
                        s.delete(row)
            for row in s.query(LessonPrerequisite).filter_by(lesson_id=child_id):
                s.delete(row)
            s.flush()
            for slug in (t_slug, r_slug):
                q = s.get(Question, slug)
                if q:
                    s.delete(q)
            for lid in (child_id, parent_id, nolab_id):
                les = s.get(Lesson, lid)
                if les:
                    s.delete(les)
            s.flush()
            mod = s.get(LearningModule, m_id)
            if mod:
                s.delete(mod)
            s.commit()


def test_lab_mastery_gate_and_typed_checks(client):
    with _seed_lab_lessons() as env:
        u1 = f"u1-{uuid4().hex[:8]}"
        u2 = f"u2-{uuid4().hex[:8]}"
        parent_id, child_id, nolab_id = env["parent_id"], env["child_id"], env["nolab_id"]
        t_slug, r_slug = env["t_slug"], env["r_slug"]

        with env["as_user"](u1):
            # Detail omits typed.accept/show and includes labs + mastery
            det0 = client.get(f"/api/lessons/{parent_id}").json()
            assert det0["content"]["checks"][1] == {"prompt": "Retry header?", "typed": True}
            assert det0["labs"] == {
                "transfer": {"slug": t_slug, "title": "Transfer Lab", "solved": False},
                "review": {"slug": r_slug, "title": "Review Lab", "solved": False},
            }
            assert det0["mastery"] == {"checks_done": False, "lab_done": False}

            # Studied solution does NOT satisfy the lab gate
            client.patch(f"/api/questions/{t_slug}/progress", json={"studied_solution": True})

            # Pass MCQ check + wrong typed check + right typed check (normalized)
            c0 = client.post(f"/api/lessons/{parent_id}/checks/0", json={"answer": 0}).json()
            assert c0["correct"] is True and c0["checks_done"] is False
            c1_bad = client.post(f"/api/lessons/{parent_id}/checks/1", json={"answer": "cache-control"}).json()
            assert c1_bad["correct"] is False and c1_bad["mastered"] is False
            c1_ok = client.post(f"/api/lessons/{parent_id}/checks/1", json={"answer": "  RETRY-AFTER "}).json()
            assert c1_ok["correct"] is True
            assert c1_ok["checks_done"] is True
            assert c1_ok["mastered"] is False
            assert c1_ok["lab_pending"] == {"slug": t_slug, "title": "Transfer Lab"}

            # Dependent child lesson stays blocked while parent's lab is unsolved
            blocked = client.post(f"/api/lessons/{child_id}/checks/0", json={"answer": 0})
            assert blocked.status_code == 409

            # Solving the review lab alone does NOT unlock mastery
            rev_run = client.post(f"/api/questions/{r_slug}/run", json={"code": REV_SOLUTION}).json()
            assert rev_run["passed"] is True and rev_run["unlocked_lessons"] == []

            # Solving the transfer lab unlocks parent_id and returns unlocked_lessons
            tr_run = client.post(f"/api/questions/{t_slug}/run", json={"code": SOLUTION_CODE}).json()
            assert tr_run["passed"] is True
            assert tr_run["unlocked_lessons"] == [parent_id]

            # Re-running does not list already-mastered lesson again
            tr_run2 = client.post(f"/api/questions/{t_slug}/run", json={"code": SOLUTION_CODE}).json()
            assert tr_run2["unlocked_lessons"] == []

            det1 = client.get(f"/api/lessons/{parent_id}").json()
            assert det1["mastered"] is True
            assert det1["mastery"] == {"checks_done": True, "lab_done": True}

            # Child lesson is now unlocked
            child_res = client.post(f"/api/lessons/{child_id}/checks/0", json={"answer": 0})
            assert child_res.status_code == 200 and child_res.json()["mastered"] is True

            # Regression: lesson without labs behaves as before
            plain = client.post(f"/api/lessons/{nolab_id}/checks/0", json={"answer": 0}).json()
            assert plain["mastered"] is True and plain["checks_done"] is True and plain["lab_pending"] is None

        # User isolation: u2 is unaffected by u1
        with env["as_user"](u2):
            u2_det = client.get(f"/api/lessons/{parent_id}").json()
            assert u2_det["mastered"] is False
            assert u2_det["mastery"] == {"checks_done": False, "lab_done": False}

            # Lab solved first, then checks -> mastered on the last check
            run_u2 = client.post(f"/api/questions/{t_slug}/run", json={"code": SOLUTION_CODE}).json()
            assert run_u2["passed"] is True and run_u2["unlocked_lessons"] == []
            client.post(f"/api/lessons/{parent_id}/checks/0", json={"answer": 0})
            last = client.post(f"/api/lessons/{parent_id}/checks/1", json={"answer": "Retry-After"}).json()
            assert last["mastered"] is True and last["checks_done"] is True and last["lab_pending"] is None


def test_lab_mastery_grandfathering_and_hosted_mode(client):
    with _seed_lab_lessons() as env:
        u_gf = f"gf-{uuid4().hex[:8]}"
        u_hosted = f"hosted-{uuid4().hex[:8]}"
        parent_id, nolab_id = env["parent_id"], env["nolab_id"]

        # Grandfathering: existing mastered=True stays mastered even if re-checked with unsolved lab
        with SessionLocal() as s:
            s.add(LessonProgress(user_id=u_gf, lesson_id=parent_id, passed_checks=[0, 1], mastered=True))
            s.commit()

        with env["as_user"](u_gf):
            recheck = client.post(f"/api/lessons/{parent_id}/checks/0", json={"answer": 0}).json()
            assert recheck["mastered"] is True
            assert client.get(f"/api/lessons/{parent_id}").json()["mastered"] is True

        # Hosted mode: gate is open, checks alone master the lesson
        old_mode = settings.app_mode
        settings.app_mode = "hosted"
        try:
            with env["as_user"](u_hosted):
                client.post(f"/api/lessons/{parent_id}/checks/0", json={"answer": 0})
                done = client.post(f"/api/lessons/{parent_id}/checks/1", json={"answer": "Retry-After"}).json()
                assert done["mastered"] is True and done["checks_done"] is True and done["lab_pending"] is None
                assert client.get(f"/api/lessons/{parent_id}").json()["mastery"] == {"checks_done": True, "lab_done": True}
        finally:
            settings.app_mode = old_mode
