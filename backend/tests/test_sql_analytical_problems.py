"""Analytical SQL and upsert practice problems (04_DBMS_AND_SQL.md § 7.2, M2 and Writes): each reference
passes, classic wrong queries fail, each drill's solution passes and its starter fails, and bad input comes back
as a result, never a 500 (owner rule 4)."""

from pathlib import Path
from uuid import uuid4

import pytest

from app.runner.dispatcher import dispatch_run
from app.services.content_loader import read_question_content

ROOT = Path(__file__).resolve().parents[2]
QUESTIONS = ROOT / "content" / "questions"

# slug -> (lc, folder, classic wrong answers that the problem's dataset must catch).
WRONG = {
    "sql-seven-day-rolling-sum": (9356, "24-analytical-sql", [
        """SELECT day, day_total,
                  SUM(day_total) OVER (ORDER BY day_no ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS rolling_7
           FROM (SELECT day_no, day, COALESCE(SUM(amount), 0) AS day_total FROM rentals GROUP BY day_no, day) d
           ORDER BY day""",  # six rows back is not six days back after a gap
        """SELECT day, day_total,
                  SUM(day_total) OVER (ORDER BY day_no RANGE BETWEEN 6 PRECEDING AND CURRENT ROW) AS rolling_7
           FROM (SELECT day_no, day, SUM(amount) AS day_total FROM rentals GROUP BY day_no, day) d
           ORDER BY day""",  # a day with only unpriced rentals shows NULL, not 0
    ]),
    "sql-login-streaks": (9358, "24-analytical-sql", [
        """SELECT m.handle, COALESCE(MAX(s.streak), 0) AS longest_streak
           FROM members m LEFT JOIN (
             SELECT member_id, COUNT(*) AS streak FROM (
               SELECT member_id, day_no - ROW_NUMBER() OVER (PARTITION BY member_id ORDER BY day_no) AS island
               FROM logins) n
             GROUP BY member_id, island) s ON s.member_id = m.id
           GROUP BY m.id, m.handle ORDER BY m.handle""",  # repeated logins on one day form a fake run
        """SELECT m.handle, MAX(s.streak) AS longest_streak
           FROM members m JOIN (
             SELECT member_id, COUNT(*) AS streak FROM (
               SELECT member_id, day_no - ROW_NUMBER() OVER (PARTITION BY member_id ORDER BY day_no) AS island
               FROM (SELECT DISTINCT member_id, day_no FROM logins) d) n
             GROUP BY member_id, island) s ON s.member_id = m.id
           GROUP BY m.id, m.handle ORDER BY m.handle""",  # the member with no logins disappears
    ]),
    "sql-first-purchase-per-user": (9360, "24-analytical-sql", [
        """SELECT o.customer, o.id AS order_id, o.ordered_on, o.amount
           FROM orders o JOIN (
             SELECT customer, MIN(ordered_on) AS first_day FROM orders WHERE status = 'paid' GROUP BY customer
           ) f ON f.customer = o.customer AND f.first_day = o.ordered_on
           WHERE o.status = 'paid' ORDER BY o.customer""",  # two orders on the first day both come back
        """SELECT customer, id AS order_id, ordered_on, amount FROM (
             SELECT customer, id, ordered_on, amount, status,
                    ROW_NUMBER() OVER (PARTITION BY customer ORDER BY ordered_on, id) AS rn
             FROM orders) r
           WHERE rn = 1 AND status = 'paid' ORDER BY customer""",  # filter after numbering loses cleo
    ]),
    "sql-row-number-rank-dense-rank": (9362, "24-analytical-sql", [
        """SELECT name, rating,
                  ROW_NUMBER() OVER (ORDER BY rating DESC, name) AS row_num,
                  DENSE_RANK() OVER (ORDER BY rating DESC) AS rank_num,
                  RANK() OVER (ORDER BY rating DESC) AS dense_num
           FROM players WHERE rating IS NOT NULL ORDER BY rating DESC, name""",  # RANK and DENSE_RANK swapped
        """SELECT name, rating,
                  ROW_NUMBER() OVER (ORDER BY rating DESC, name) AS row_num,
                  RANK() OVER (ORDER BY rating DESC) AS rank_num,
                  DENSE_RANK() OVER (ORDER BY rating DESC) AS dense_num
           FROM players ORDER BY rating DESC, name""",  # the unrated member is kept
        """SELECT name, rating,
                  ROW_NUMBER() OVER (ORDER BY rating DESC) AS row_num,
                  RANK() OVER (ORDER BY rating DESC) AS rank_num,
                  DENSE_RANK() OVER (ORDER BY rating DESC) AS dense_num
           FROM players WHERE rating IS NOT NULL ORDER BY rating DESC, name""",
        # No tie-breaker. Tied players are inserted in reverse name order (Okafor, Mehta, Haddad; Novak, Bianchi),
        # so an engine that keeps read order for ties numbers them out of name order (checked on SQLite 3.45.1).
    ]),
    "sql-median-middle-rows": (9364, "24-analytical-sql", [
        """SELECT zone, ROUND(AVG(minutes), 1) AS median_minutes FROM (
             SELECT zone, minutes, ROW_NUMBER() OVER (PARTITION BY zone ORDER BY minutes) AS rn,
                    COUNT(*) OVER (PARTITION BY zone) AS cnt
             FROM deliveries WHERE minutes IS NOT NULL) o
           WHERE rn = (cnt + 1) / 2 GROUP BY zone ORDER BY zone""",  # one middle row: wrong for even counts
        """SELECT zone, ROUND(AVG(minutes), 1) AS median_minutes FROM (
             SELECT zone, minutes, ROW_NUMBER() OVER (PARTITION BY zone ORDER BY minutes) AS rn,
                    COUNT(*) OVER (PARTITION BY zone) AS cnt
             FROM deliveries) o
           WHERE rn IN ((cnt + 1) / 2, (cnt + 2) / 2) GROUP BY zone ORDER BY zone""",  # NULLs numbered too
    ]),
    "sql-org-chart-depth": (9366, "24-analytical-sql", [
        """SELECT p.name, CASE WHEN p.manager_id IS NULL THEN 0 WHEN m.manager_id IS NULL THEN 1 ELSE 2 END AS depth
           FROM people p LEFT JOIN people m ON m.id = p.manager_id
           ORDER BY depth, p.name""",  # a fixed pair of joins cannot see depth 3 or 4, and keeps Otto
        """WITH RECURSIVE chart (id, name, depth) AS (
             SELECT id, name, 0 FROM people WHERE name = 'Ines'
             UNION ALL
             SELECT p.id, p.name, c.depth + 1 FROM people p JOIN chart c ON p.manager_id = c.id)
           SELECT name, depth FROM chart ORDER BY depth, name""",  # only one of the two charts
    ]),
    "sql-active-consecutive-months": (9368, "24-analytical-sql", [
        """SELECT r.id, r.handle FROM readers r JOIN sessions s ON s.reader_id = r.id
           GROUP BY r.id, r.handle HAVING COUNT(DISTINCT s.month_no) >= 2 ORDER BY r.id""",  # gaps pass
        """SELECT r.id, r.handle FROM readers r
           JOIN sessions a ON a.reader_id = r.id
           JOIN sessions b ON b.reader_id = a.reader_id AND b.month_no = a.month_no + 1
           ORDER BY r.id""",  # pageturner comes back once per pair
        """SELECT DISTINCT r.id, r.handle FROM readers r
           JOIN sessions a ON a.reader_id = r.id
           JOIN sessions b ON b.reader_id = a.reader_id
            AND CAST(SUBSTR(b.month, 6, 2) AS INTEGER) = CAST(SUBSTR(a.month, 6, 2) AS INTEGER) + 1
           ORDER BY r.id""",  # month part + 1 misses December to January
    ]),
    "sql-upsert-counts-on-conflict": (9370, "25-transactions-acid", [
        """INSERT INTO page_totals (page, views)
           SELECT page, 1 FROM view_events WHERE page IS NOT NULL
           ON CONFLICT (page) DO UPDATE SET views = page_totals.views + excluded.views
           RETURNING page, views""",  # not grouped: /menu is updated and returned three times
        """INSERT INTO page_totals (page, views)
           SELECT page, COUNT(*) FROM view_events WHERE page IS NOT NULL GROUP BY page
           ON CONFLICT (page) DO UPDATE SET views = excluded.views
           RETURNING page, views""",  # overwrites the all-time total
        """INSERT INTO page_totals (page, views)
           SELECT page, COUNT(*) FROM view_events WHERE page IS NOT NULL GROUP BY page
           ON CONFLICT (page) DO NOTHING
           RETURNING page, views""",  # existing pages keep their old totals
        """INSERT INTO page_totals (page, views)
           SELECT page, COUNT(*) FROM view_events GROUP BY page
           ON CONFLICT (page) DO UPDATE SET views = page_totals.views + excluded.views
           RETURNING page, views""",  # the NULL page breaks NOT NULL and stops the statement
    ]),
}

# (slug, drill index) -> a classic wrong answer that the drill must catch, beyond its starter code.
DRILL_WRONG = {
    ("sql-row-number-rank-dense-rank", 0): """
        SELECT name, ROW_NUMBER() OVER (ORDER BY rating DESC) AS row_num
        FROM players WHERE rating IS NOT NULL ORDER BY row_num""",  # rated only, but no tie-breaker
}

BAD_INPUTS = [
    "",  # empty
    "SELECT 'é✓日本' AS naïve",  # non-ASCII
    "SELEC name FRM nowhere",  # syntax error
    "SELECT 'seven' AS a, 'four' AS b, x'00' AS c",  # wrong types and shape
    "SELECT 1; SELECT 2",  # two statements
]


def _load(slug: str):
    lc, folder, _ = WRONG[slug]
    return read_question_content(QUESTIONS / folder / f"{slug}.yaml", slug, lc)


def _run(content, code: str) -> dict:
    return dispatch_run(
        runner_type="sql_sqlite", code=code, content=content.model_dump(), spec=content.function.model_dump(),
        tests=[t.model_dump() for t in content.tests], reference_code=content.solution.code, visualize=False,
    )


def test_numbers_are_unique_and_in_the_reserved_range():
    used = [WRONG[s][0] for s in WRONG]
    twists = [_load(s).twist.lc for s in WRONG]
    assert sorted(used + twists) == list(range(9356, 9372))


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_reference_passes_and_wrong_answers_fail(slug):
    content = _load(slug)
    ref = _run(content, content.solution.code)
    assert ref["fatal_error"] is None and ref["results"]
    assert all(r["passed"] for r in ref["results"]), ref["results"]
    assert content.tests[0].expected  # the first test names its rows, not only "same as the reference"
    for code in (*WRONG[slug][2], content.starter_code):
        res = _run(content, code)
        assert not all(r["passed"] for r in res["results"]), code


def _drills():
    return [(slug, i) for slug in sorted(WRONG) for i in range(len(_load(slug).drills))]


def _run_drill(content, i: int, code: str) -> dict:
    d = content.drills[i]
    return dispatch_run(
        runner_type="sql_sqlite", code=code, content=content.model_copy(update={"hidden_seeds": None}).model_dump(), spec=d.function.model_dump(),
        tests=[t.model_dump() for t in d.tests], reference_code=d.solution, visualize=False,
    )


def test_every_problem_has_three_drills():
    assert {slug: len(_load(slug).drills) for slug in WRONG} == {slug: 3 for slug in WRONG}


@pytest.mark.parametrize(("slug", "i"), _drills())
def test_drill_solution_passes_and_starter_fails(slug, i):
    # The API grades a drill against its own solution and tests (questions._target_spec), so run it the same way.
    content = _load(slug)
    sol = _run_drill(content, i, content.drills[i].solution)
    assert sol["fatal_error"] is None and sol["results"]
    assert all(r["passed"] for r in sol["results"]), sol["results"]
    assert all(t.expected for t in content.drills[i].tests)  # each drill test names its rows
    for code in (content.drills[i].starter_code, DRILL_WRONG.get((slug, i))):
        if code is None:
            continue
        res = _run_drill(content, i, code)
        assert not all(r["passed"] for r in res["results"]), code


def test_upsert_is_graded_on_a_fresh_copy_each_run():
    # The reference upsert runs first on the same connection; its writes must not reach the learner's run.
    content = _load("sql-upsert-counts-on-conflict")
    first = _run(content, content.solution.code)
    second = _run(content, content.solution.code)
    assert first["results"][0]["actual"] == second["results"][0]["actual"]
    assert sorted(first["results"][0]["actual"]) == [["/gift-cards", 2], ["/hours", 46], ["/jobs", 1], ["/menu", 123]]


def test_endless_recursion_in_the_org_chart_is_stopped(monkeypatch):
    from app.runner import sql_runner

    monkeypatch.setattr(sql_runner.settings, "run_timeout_seconds", 0.5)
    content = _load("sql-org-chart-depth")
    endless = """WITH RECURSIVE chart (id, name, depth) AS (
                   SELECT id, name, 0 FROM people WHERE manager_id IS NULL
                   UNION ALL
                   SELECT c.id, c.name, c.depth + 1 FROM chart c)
                 SELECT MAX(depth) FROM chart"""  # the step never joins people, so it never runs dry
    res = _run(content, endless)
    assert res["fatal_error"] is None
    assert all(not r["passed"] and "was stopped" in r["error"]["message"] for r in res["results"])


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
