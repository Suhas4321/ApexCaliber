"""Content-level tests for WO-B04 backend pilot lessons and FastAPI labs."""

from pathlib import Path
import sys

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
sys.path.insert(0, str(ROOT / "scripts"))

import validate_content  # noqa: E402
from validate_curriculum import check_labs  # noqa: E402
from app.curriculum_schema import DOCS_HOSTS, LessonV3  # noqa: E402
from app.runner.dispatcher import dispatch_run  # noqa: E402
from app.services.content_loader import content_path, load_curriculum, read_question_content  # noqa: E402
from app.services.curriculum import read_curriculum  # noqa: E402


def _strip_timing(result: dict) -> dict:
    """Drop per-run wall-clock timings (`runtime_ms`, `http[].ms`) for structural determinism checks."""
    cleaned = dict(result)
    cleaned_results = []
    for item in result.get("results", []):
        entry = {k: v for k, v in item.items() if k != "runtime_ms"}
        if "http" in entry:
            entry["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in entry["http"]]
        cleaned_results.append(entry)
    cleaned["results"] = cleaned_results
    return cleaned


def _load_lab(slug: str):
    curriculum = load_curriculum(CONTENT)
    for world in curriculum["worlds"]:
        for q in world["questions"]:
            if q["slug"] == slug:
                path = content_path(CONTENT, world["id"], world["slug"], slug)
                model = read_question_content(path, slug, q["lc"])
                return model, model.model_dump()
    raise AssertionError(f"missing lab content for {slug}")


def test_pilot1_lesson_loads_and_labs_pass_validation():
    modules = read_curriculum(CONTENT)
    assert check_labs(modules, CONTENT) == []

    lesson_path = CONTENT / "backend" / "m2-schemas" / "response-model.lesson.yaml"
    lesson = LessonV3.model_validate(yaml.safe_load(lesson_path.read_text()))
    assert lesson.id == "backend-m2-response-model"
    assert lesson.lifecycle == "serialization"
    assert lesson.docs_card is not None
    for entry in lesson.docs_card.entries:
        assert entry.url.split("/")[2] in DOCS_HOSTS

    curriculum = load_curriculum(CONTENT)
    world_slugs = {q["slug"] for w in curriculum["worlds"] for q in w["questions"]}
    assert lesson.practice is not None and lesson.practice.labs is not None
    assert lesson.practice.labs.transfer in world_slugs
    assert lesson.practice.labs.review in world_slugs


@pytest.mark.parametrize(
    "slug,expected_starter_failures",
    [
        (
            "lab-response-model-wallet",
            {"create returns 201 and Location", "response never leaks secrets", "negative opening balance is 422", "second wallet gets id 2"},
        ),
        (
            "lab-response-model-pr-clinic",
            {"profile hides secrets", "search hides secrets", "create is 201"},
        ),
    ],
)
def test_pilot1_labs_reference_stub_and_determinism(slug: str, expected_starter_failures: set[str]):
    model, content_dict = _load_lab(slug)
    errors, _ = validate_content.validate(model)
    assert errors == []

    failing = validate_content.failed_checks(model, content_dict, model.starter_code)
    assert expected_starter_failures <= failing

    runs = [
        _strip_timing(
            dispatch_run(
                runner_type="fastapi_lab",
                code=model.solution.code,
                content=content_dict,
                spec={},
                tests=[],
                visualize=False,
            )
        )
        for _ in range(5)
    ]
    assert all(r == runs[0] for r in runs[1:])


def test_pilot2_lesson_loads_and_labs_pass_validation():
    modules = read_curriculum(CONTENT)
    assert check_labs(modules, CONTENT) == []

    lesson_path = CONTENT / "backend" / "m4-asyncio" / "def-vs-async-def.lesson.yaml"
    lesson = LessonV3.model_validate(yaml.safe_load(lesson_path.read_text()))
    assert lesson.id == "backend-m4-def-vs-async-def"
    assert lesson.lifecycle == "handler"
    assert lesson.tier == "A"  # joined track: GitHub text + EventLoopStarvationSimulator (tier A)
    assert lesson.docs_card is not None
    for entry in lesson.docs_card.entries:
        assert entry.url.split("/")[2] in DOCS_HOSTS

    curriculum = load_curriculum(CONTENT)
    world_slugs = {q["slug"] for w in curriculum["worlds"] for q in w["questions"]}
    assert lesson.practice is not None and lesson.practice.labs is not None
    assert lesson.practice.labs.transfer in world_slugs
    assert lesson.practice.labs.review in world_slugs


@pytest.mark.parametrize(
    "slug,expected_starter_failures",
    [
        (
            "lab-async-availability-clinic",
            {
                "availability merges three sources",
                "sources run at the same time",
                "slow clinic times out as 504",
                "bad doctor id is 404",
            },
        ),
        (
            "lab-async-pr-courier",
            {
                "loop stays free",
                "carriers run at the same time",
                "rule: blocking_call_in_async",
                "rule: cors_wildcard_credentials",
            },
        ),
    ],
)
def test_pilot2_labs_reference_stub_and_determinism(slug: str, expected_starter_failures: set[str]):
    model, content_dict = _load_lab(slug)
    errors, _ = validate_content.validate(model)
    assert errors == []

    failing = validate_content.failed_checks(model, content_dict, model.starter_code)
    assert expected_starter_failures <= failing

    runs = [
        _strip_timing(
            dispatch_run(
                runner_type="fastapi_lab",
                code=model.solution.code,
                content=content_dict,
                spec={},
                tests=[],
                visualize=False,
            )
        )
        for _ in range(5)
    ]
    # Keep deterministic structural fields while allowing heartbeat tick count jitter above min_heartbeat.
    def _without_ticks(run):
        out = dict(run)
        res = []
        for item in run.get("results", []):
            entry = dict(item)
            if isinstance(entry.get("heartbeat"), dict):
                entry["heartbeat"] = {k: v for k, v in entry["heartbeat"].items() if k != "ticks"}
            res.append(entry)
        out["results"] = res
        return out

    base = _without_ticks(runs[0])
    assert all(_without_ticks(r) == base for r in runs[1:])


def test_pilot2_heartbeat_orders_of_magnitude():
    from app.runner.fastapi_runner import run_fastapi_lab

    clinic_model, _ = _load_lab("lab-async-availability-clinic")
    clinic_res = run_fastapi_lab(clinic_model.solution.code, clinic_model.lab.model_dump())
    assert clinic_res["results"][1]["heartbeat"]["ticks"] >= 100

    courier_model, _ = _load_lab("lab-async-pr-courier")
    courier_lab = courier_model.lab.model_dump()
    async_res = run_fastapi_lab(courier_model.solution.code, courier_lab)
    blocking_res = run_fastapi_lab(courier_model.starter_code, courier_lab)
    assert async_res["results"][1]["heartbeat"]["ticks"] >= 100
    assert blocking_res["results"][1]["heartbeat"]["ticks"] < 100


def test_pilot3_lesson_loads_and_labs_pass_validation():
    modules = read_curriculum(CONTENT)
    assert check_labs(modules, CONTENT) == []

    lesson_path = CONTENT / "backend" / "m8-rate-limiting" / "redis-rate-limiter.lesson.yaml"
    lesson = LessonV3.model_validate(yaml.safe_load(lesson_path.read_text()))
    assert lesson.id == "backend-m8-redis-rate-limiter"
    assert lesson.lifecycle == "middleware"
    assert lesson.tier == "B"
    assert lesson.docs_card is not None
    for entry in lesson.docs_card.entries:
        assert entry.url.split("/")[2] in DOCS_HOSTS

    curriculum = load_curriculum(CONTENT)
    world_slugs = {q["slug"] for w in curriculum["worlds"] for q in w["questions"]}
    assert lesson.practice is not None and lesson.practice.labs is not None
    assert lesson.practice.labs.transfer in world_slugs
    assert lesson.practice.labs.review in world_slugs


@pytest.mark.parametrize(
    "slug,expected_starter_failures",
    [
        (
            "lab-rate-limit-transfers",
            {
                "fourth is 429 with Retry-After",
                "limit resets after the window",
                "burst lets exactly three through",
                "accounts are independent",
            },
        ),
        (
            "lab-rate-limit-pr-saas",
            {
                "burst lets exactly three through",
                "fourth is 429 with Retry-After",
                "tenants are independent",
            },
        ),
    ],
)
def test_pilot3_labs_reference_stub_and_determinism(slug: str, expected_starter_failures: set[str]):
    model, content_dict = _load_lab(slug)
    errors, _ = validate_content.validate(model)
    assert errors == []

    failing = validate_content.failed_checks(model, content_dict, model.starter_code)
    assert expected_starter_failures <= failing

    runs = [
        _strip_timing(
            dispatch_run(
                runner_type="fastapi_lab",
                code=model.solution.code,
                content=content_dict,
                spec={},
                tests=[],
                visualize=False,
            )
        )
        for _ in range(5)
    ]
    assert all(r == runs[0] for r in runs[1:])


def test_pilot3_alternative_valid_and_wrong_bodies():
    from app.content_schema import lab_with_slot
    from app.runner.fastapi_runner import run_fastapi_lab

    model, _ = _load_lab("lab-rate-limit-transfers")
    lab = model.lab.model_dump()
    sol_code = model.solution.code

    valid_bodies = [
        # Alt 1: atomic SET key 0 EX WINDOW NX then INCR
        """async def rate_limit(x_account: str = Header(..., alias="X-Account")) -> int:
    key = rl_key(x_account.strip())
    await r.set(key, 0, ex=WINDOW, nx=True)
    count = await r.incr(key)
    if count > LIMIT:
        ttl = await r.ttl(key)
        raise HTTPException(429, detail="rate limit exceeded", headers={"Retry-After": str(ttl if ttl > 0 else WINDOW)})
    return count""",
        # Alt 2: pipeline SET key 0 EX WINDOW NX + INCR
        """async def rate_limit(x_account: str = Header(..., alias="X-Account")) -> int:
    key = rl_key(x_account.strip())
    async with r.pipeline(transaction=True) as pipe:
        pipe.set(key, 0, ex=WINDOW, nx=True)
        pipe.incr(key)
        _, count = await pipe.execute()
    if count > LIMIT:
        ttl = await r.ttl(key)
        raise HTTPException(429, detail="rate limit exceeded", headers={"Retry-After": str(ttl if ttl > 0 else WINDOW)})
    return count""",
        # Alt 3: atomic SET key 1 EX WINDOW NX else INCR
        """async def rate_limit(x_account: str = Header(..., alias="X-Account")) -> int:
    key = rl_key(x_account.strip())
    created = await r.set(key, 1, ex=WINDOW, nx=True)
    count = 1 if created else await r.incr(key)
    if count > LIMIT:
        ttl = await r.ttl(key)
        raise HTTPException(429, detail="rate limit exceeded", headers={"Retry-After": str(ttl if ttl > 0 else WINDOW)})
    return count""",
    ]
    for body in valid_bodies:
        res = run_fastapi_lab(lab_with_slot(sol_code, "core", body), lab)
        assert all(r["passed"] for r in res["results"]), res

    wrong_get_set = """async def rate_limit(x_account: str = Header(..., alias="X-Account")) -> int:
    key = rl_key(x_account.strip())
    raw = await r.get(key)
    count = int(raw or 0) + 1
    await r.set(key, count, ex=WINDOW)
    if count > LIMIT:
        ttl = await r.ttl(key)
        raise HTTPException(429, detail="rate limit exceeded", headers={"Retry-After": str(ttl if ttl > 0 else WINDOW)})
    return count"""
    res_gs = run_fastapi_lab(lab_with_slot(sol_code, "core", wrong_get_set), lab)
    failed_gs = {lab["scenarios"][r["index"]]["name"] for r in res_gs["results"] if not r["passed"]}
    assert "burst lets exactly three through" in failed_gs
    burst_statuses = [h["status"] for h in res_gs["results"][3]["http"]]
    assert burst_statuses.count(201) == 10

    wrong_split_expire = """async def rate_limit(x_account: str = Header(..., alias="X-Account")) -> int:
    key = rl_key(x_account.strip())
    count = await r.incr(key)
    if count == 1:
        await r.expire(key, WINDOW)
    if count > LIMIT:
        ttl = await r.ttl(key)
        raise HTTPException(429, detail="rate limit exceeded", headers={"Retry-After": str(ttl if ttl > 0 else WINDOW)})
    return count"""
    res_se = run_fastapi_lab(lab_with_slot(sol_code, "core", wrong_split_expire), lab)
    failed_se = {lab["scenarios"][r["index"]]["name"] for r in res_se["results"] if not r["passed"]}
    assert "a dropped EXPIRE does not lock the account" in failed_se
