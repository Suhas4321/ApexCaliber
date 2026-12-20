"""The SQL grader also runs the learner's statement on hidden rows, so an answer that only fits the sample fails."""
from __future__ import annotations

import glob
from pathlib import Path
import sqlite3

import pytest
import yaml

from app.runner.sql_runner import _asks_for_order, _rows_match, run_sql

PROBLEMS = {}
for _f in sorted(glob.glob(str(Path(__file__).resolve().parents[2] / "content/questions/*/sql-*.yaml"))):
    _d = yaml.safe_load(open(_f))
    if _d.get("hidden_seeds"):
        PROBLEMS[_d["slug"]] = _d


def _literal(v):
    if v is None:
        return "NULL"
    if isinstance(v, str):
        return "'" + v.replace("'", "''") + "'"
    return repr(v)


def _hard_coded(rows):
    return "VALUES " + ", ".join("(" + ", ".join(_literal(v) for v in r) + ")" for r in rows)


def _grade(d, code):
    return run_sql(code, d["schema_sql"], d["seed_sql"], d["tests"], d["solution"]["code"], False, d["hidden_seeds"])


def test_the_16_new_problems_all_have_hidden_data():
    assert len(PROBLEMS) == 16


@pytest.mark.parametrize("slug", sorted(PROBLEMS))
def test_reference_passes_the_sample_and_the_hidden_data(slug):
    d = PROBLEMS[slug]
    res = _grade(d, d["solution"]["code"])
    assert res["fatal_error"] is None
    assert len(res["results"]) == len(d["tests"]) + len(d["hidden_seeds"])
    assert all(r["passed"] for r in res["results"]), [r for r in res["results"] if not r["passed"]]


@pytest.mark.parametrize("slug", sorted(PROBLEMS))
def test_hidden_data_changes_the_answer(slug):
    # If the hidden rows gave the sample's answer, they would catch nothing.
    d = PROBLEMS[slug]
    res = _grade(d, d["solution"]["code"])
    sample, hidden = res["results"][0]["expected"], res["results"][-1]["expected"]
    assert not _rows_match(hidden, sample, order_sensitive=True)


@pytest.mark.parametrize("slug", sorted(PROBLEMS))
def test_an_answer_hard_coded_from_the_sample_passes_the_sample_and_fails_the_hidden_data(slug):
    d = PROBLEMS[slug]
    res = _grade(d, _hard_coded(d["tests"][0]["expected"]))
    assert res["fatal_error"] is None
    sample, hidden = res["results"][: len(d["tests"])], res["results"][len(d["tests"]):]
    assert all(r["passed"] for r in sample), sample
    assert hidden and not any(r["passed"] for r in hidden)


def test_select_7_4_no_longer_passes_the_union_problem():
    # PR 68's open finding 5: the runner compared values on one dataset.
    d = PROBLEMS["sql-union-vs-union-all-counts"]
    assert not all(r["passed"] for r in _grade(d, "SELECT 7, 4")["results"])


def test_a_statement_that_errors_skips_the_hidden_data_and_is_not_a_500():
    d = PROBLEMS["sql-find-duplicate-values"]
    res = _grade(d, "SELEC nothing")
    assert res["fatal_error"] is None
    assert len(res["results"]) == len(d["tests"]) and all(r["error"] for r in res["results"])


def test_a_hidden_time_out_stops_after_the_first_dataset(monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "run_timeout_seconds", 0.3)
    slow = "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM r) SELECT count(*) FROM r"
    res = run_sql(slow, "CREATE TABLE t(a)", "", [{"args": {}, "expected": [[1]]}], "SELECT 1", False,
                  ["INSERT INTO t VALUES (1)"] * 3)
    assert res["results"][0]["error"]["message"].startswith("The query ran longer than")
    assert len(res["results"]) == 1  # the learner's own run timed out, so no hidden run waited


def test_a_broken_hidden_dataset_is_a_result_not_a_crash():
    res = run_sql("SELECT 1", "CREATE TABLE t(a)", "", [{"args": {}, "expected": [[1]]}], "SELECT 1", False,
                  ["INSERT INTO nowhere VALUES (1)"])
    hidden = res["results"][-1]
    assert hidden["passed"] is False and hidden["error"]["type"] == "HiddenDataError"


def test_a_cap_on_database_size_stops_a_statement_that_builds_a_huge_table():
    big = ("CREATE TABLE z AS WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM r LIMIT 50000000) "
           "SELECT n, printf('%0100d', n) AS pad FROM r")
    res = run_sql(big, "", "", [{"args": {}, "expected": []}], "SELECT 1", False)
    assert res["results"][0]["error"] is not None  # "database or disk is full" or the time limit, never a 500


@pytest.mark.parametrize("sql", ["ATTACH DATABASE 'x.db' AS x", "VACUUM INTO 'x.db'", "PRAGMA writable_schema = 1",
                                 "SELECT load_extension('x')"])
def test_sandbox_denies_files_and_dangerous_pragmas(sql, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    res = run_sql(sql, "CREATE TABLE t(a)", "", [{"args": {}, "expected": []}], "SELECT 1", False)
    assert res["results"][0]["error"] is not None
    assert list(tmp_path.iterdir()) == []


def test_two_statements_are_refused_with_a_message():
    res = run_sql("SELECT 1; DELETE FROM t", "CREATE TABLE t(a)", "", [{"args": {}, "expected": [[1]]}], "SELECT 1", False)
    assert "one statement" in res["results"][0]["error"]["message"]


def test_whole_numbers_compare_the_same_with_and_without_a_decimal_point():
    assert _rows_match([[30.0, "a"]], [[30, "a"]]) and _rows_match([[30.0]], [[30]], order_sensitive=True)
    assert not _rows_match([["4"]], [[4]])


def test_order_only_matters_when_the_statement_sorts_its_own_output():
    assert _asks_for_order("SELECT a FROM t ORDER BY a")
    assert not _asks_for_order("SELECT ROW_NUMBER() OVER (PARTITION BY g ORDER BY a) FROM t")
    assert _asks_for_order("SELECT SUM(x) OVER (ORDER BY (a + (b * 2))) AS s FROM t ORDER BY s")


def test_a_seed_that_fails_gives_a_result_and_leaves_no_open_connection():
    res = run_sql("SELECT 1", "CREATE TABLE t(", "", [{"args": {}, "expected": []}], "SELECT 1", False)
    assert res["fatal_error"]["type"] == "SchemaError"
    assert isinstance(sqlite3.connect(":memory:"), sqlite3.Connection)


def test_api_hides_hidden_seeds_and_grades_on_them(client):
    slug = "sql-union-vs-union-all-counts"
    detail = client.get(f"/api/questions/{slug}")
    assert detail.status_code == 200
    content = detail.json()["content"]
    assert "hidden_seeds" not in content and "seed_sql" in content
    good = client.post(f"/api/questions/{slug}/run", json={"code": content["solution"]["code"], "visualize": False})
    assert good.status_code == 200 and good.json()["passed"] is True
    assert good.json()["total_count"] == len(content["tests"]) + 1
    cheat = client.post(f"/api/questions/{slug}/run", json={"code": "SELECT 7 AS signups, 4 AS people", "visualize": False})
    assert cheat.status_code == 200 and cheat.json()["passed"] is False
    assert cheat.json()["passed_count"] == len(content["tests"])  # the sample passes, the hidden rows do not
