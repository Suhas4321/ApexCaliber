"""Core SQL practice problems (04_DBMS_AND_SQL.md § 7.2, M1): each reference passes, a classic wrong
query fails, and bad input comes back as a result, never a 500 (owner rule 4)."""

from pathlib import Path
from uuid import uuid4

import pytest

from app.runner.dispatcher import dispatch_run
from app.services.content_loader import read_question_content

ROOT = Path(__file__).resolve().parents[2]
FOLDER = ROOT / "content" / "questions" / "18-sql-arena"

# slug -> lc, and one classic wrong answer that the problem's dataset must catch.
WRONG = {
    "sql-highest-salary-per-department-ties": (9340, """
        SELECT d.name AS department, s.name AS employee, MAX(s.salary) AS salary
        FROM staff s JOIN departments d ON d.id = s.dept_id
        GROUP BY d.name ORDER BY d.name"""),  # one row per department: a tie is lost
    "sql-managers-with-five-reports": (9342, """
        SELECT m.id, m.name, COUNT(*) AS reports
        FROM crew m JOIN crew r ON r.manager_id = m.id
        GROUP BY m.name HAVING COUNT(*) >= 5 ORDER BY m.id"""),  # the two Ravis merge into 6
    "sql-find-duplicate-values": (9344, """
        SELECT email FROM signups GROUP BY email HAVING COUNT(*) > 1 ORDER BY email"""),  # NULL group
    "sql-left-join-keep-unmatched": (9346, """
        SELECT c.title, COUNT(b.id) AS confirmed
        FROM courses c LEFT JOIN bookings b ON b.course_id = c.id
        WHERE b.status = 'confirmed'
        GROUP BY c.id, c.title ORDER BY c.title"""),  # WHERE drops the unmatched courses
    "sql-day-over-day-self-join": (9348, """
        SELECT day, kwh, previous_kwh FROM (
          SELECT day_no, day, kwh, LAG(kwh) OVER (ORDER BY day_no) AS previous_kwh FROM readings
        ) x WHERE kwh > previous_kwh ORDER BY day"""),  # previous row, not previous day
    "sql-not-in-null-vs-not-exists": (9350, """
        SELECT p.id, p.name FROM products p
        WHERE p.id NOT IN (SELECT product_id FROM returns) ORDER BY p.id"""),  # NULL empties it
    "sql-union-vs-union-all-counts": (9352, """
        SELECT
          (SELECT COUNT(*) FROM (SELECT email FROM web_signups UNION ALL SELECT email FROM event_signups) a) AS signups,
          (SELECT COUNT(*) FROM (SELECT email FROM web_signups UNION SELECT email FROM event_signups) u) AS people"""),
    "sql-average-order-value-coalesce": (9354, """
        SELECT c.name, ROUND(AVG(COALESCE(o.amount, 0)), 2) AS avg_order_value
        FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
        GROUP BY c.id, c.name ORDER BY c.name"""),  # a cancelled order counts as 0
}

BAD_INPUTS = [
    "",  # empty
    "SELECT 'é✓日本' AS naïve",  # non-ASCII
    "SELEC name FRM nowhere",  # syntax error
    "SELECT 'seven' AS a, 'four' AS b, x'00' AS c",  # wrong types and shape
    "SELECT 1; SELECT 2",  # two statements
]


def _load(slug: str):
    lc, _ = WRONG[slug]
    return read_question_content(FOLDER / f"{slug}.yaml", slug, lc)


def _run(content, code: str) -> dict:
    return dispatch_run(
        runner_type="sql_sqlite", code=code, content=content.model_dump(), spec=content.function.model_dump(),
        tests=[t.model_dump() for t in content.tests], reference_code=content.solution.code, visualize=False,
    )


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_reference_passes_and_wrong_answers_fail(slug):
    content = _load(slug)
    ref = _run(content, content.solution.code)
    assert ref["fatal_error"] is None and ref["results"]
    assert all(r["passed"] for r in ref["results"]), ref["results"]
    for code in (WRONG[slug][1], content.starter_code):
        res = _run(content, code)
        assert not all(r["passed"] for r in res["results"]), code


# (slug, drill index) -> a classic wrong answer that the drill must catch, beyond its starter code.
DRILL_WRONG = {
    ("sql-highest-salary-per-department-ties", 2): """
        SELECT department, employee, salary FROM (
          SELECT d.name AS department, s.name AS employee, s.salary,
                 RANK() OVER (PARTITION BY s.dept_id ORDER BY s.salary DESC NULLS FIRST) AS rnk
          FROM staff s JOIN departments d ON d.id = s.dept_id
        ) ranked WHERE rnk = 1 ORDER BY department, employee""",  # no salary filter: Gopal's NULL ranks first
}

def _drills():
    return [(slug, i) for slug in sorted(WRONG) for i in range(len(_load(slug).drills))]


def _run_drill(content, i: int, code: str) -> dict:
    d = content.drills[i]
    return dispatch_run(
        runner_type="sql_sqlite", code=code, content=content.model_copy(update={"hidden_seeds": None}).model_dump(), spec=d.function.model_dump(),
        tests=[t.model_dump() for t in d.tests], reference_code=d.solution, visualize=False,
    )


@pytest.mark.parametrize(("slug", "i"), _drills())
def test_drill_solution_passes_and_starter_fails(slug, i):
    # The API grades a drill against its own solution and tests (questions._target_spec), so run it the same way.
    content = _load(slug)
    sol = _run_drill(content, i, content.drills[i].solution)
    assert sol["fatal_error"] is None and sol["results"]
    assert all(r["passed"] for r in sol["results"]), sol["results"]
    for code in (content.drills[i].starter_code, DRILL_WRONG.get((slug, i))):
        if code is None:
            continue
        res = _run_drill(content, i, code)
        assert not all(r["passed"] for r in res["results"]), code


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_bad_sql_is_a_result_not_a_crash(slug):
    content = _load(slug)
    for code in BAD_INPUTS:
        res = _run(content, code)
        assert res["fatal_error"] is None
        assert len(content.tests) <= len(res["results"]) <= len(content.tests) + len(content.hidden_seeds or [])
        assert not any(r["passed"] for r in res["results"]), code


@pytest.fixture
def own_student():
    # A student of its own, so these failed runs do not change the shared student's stats.
    from app.auth import optional_student, require_student
    from app.main import app

    user = str(uuid4())
    app.dependency_overrides[optional_student] = lambda: user
    app.dependency_overrides[require_student] = lambda: user
    try:
        yield user
    finally:
        app.dependency_overrides.pop(optional_student, None)
        app.dependency_overrides.pop(require_student, None)


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_bad_sql_over_the_api_never_answers_500(client, own_student, slug):
    url = f"/api/questions/{slug}/run"
    for code in BAD_INPUTS:
        r = client.post(url, json={"code": code, "language": "sql"})
        assert r.status_code == 200, (code, r.status_code, r.text[:200])
        body = r.json()
        assert body["passed"] is False
        assert all(res["error"] or not res["passed"] for res in body["results"])
    assert client.post(url, json={"code": 42, "language": "sql"}).status_code == 422  # code of the wrong type
    assert client.post(url, json={"code": ["SELECT 1"], "language": "sql"}).status_code == 422
