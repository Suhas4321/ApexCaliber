from app.runner.practical_runner import run_practical
from app.runner.sql_runner import run_sql
from app.runner.dispatcher import dispatch_run


def test_sql_runner_basic():
    schema = """
    CREATE TABLE employees (id INT PRIMARY KEY, name TEXT, salary INT, dept_id INT);
    """
    seed = """
    INSERT INTO employees VALUES (1, 'Alice', 95000, 10);
    INSERT INTO employees VALUES (2, 'Bob', 120000, 10);
    INSERT INTO employees VALUES (3, 'Charlie', 110000, 20);
    """
    user_sql = "SELECT name, salary FROM employees WHERE salary > 100000 ORDER BY salary DESC"
    ref_sql = "SELECT name, salary FROM employees WHERE salary > 100000 ORDER BY salary DESC"

    res = run_sql(
        code=user_sql,
        schema_sql=schema,
        seed_sql=seed,
        reference_sql=ref_sql,
        visualize=True,
    )

    assert res["compile_error"] is None
    assert res["fatal_error"] is None
    assert len(res["results"]) == 1
    assert res["results"][0]["passed"] is True
    assert res["results"][0]["actual"] == [["Bob", 120000], ["Charlie", 110000]]
    assert res["trace"] is not None
    assert res["trace"]["type"] == "sql_pipeline"
    assert "employees" in res["trace"]["source_tables"]


def test_sql_runner_syntax_error():
    schema = "CREATE TABLE t (x INT);"
    res = run_sql(
        code="SELECT * FORM t",  # typo FORM
        schema_sql=schema,
        seed_sql="INSERT INTO t VALUES (1);",
        reference_sql="SELECT * FROM t",
    )
    assert len(res["results"]) == 1
    assert res["results"][0]["passed"] is False
    assert res["results"][0]["error"] is not None
    assert "OperationalError" in res["results"][0]["error"]["type"]


def test_sql_reference_that_writes_does_not_change_the_learners_data():
    # The reference runs first on the same connection; its upsert is rolled back before the learner's statement.
    upsert = "INSERT INTO t (k, n) VALUES ('a', 1) ON CONFLICT (k) DO UPDATE SET n = t.n + excluded.n RETURNING k, n"
    res = run_sql(
        code=upsert,
        schema_sql="CREATE TABLE t (k TEXT PRIMARY KEY, n INTEGER NOT NULL);",
        seed_sql="INSERT INTO t VALUES ('a', 4);",
        reference_sql=upsert,
        tests=[{"args": [], "expected": None}],
    )
    assert res["fatal_error"] is None
    assert res["results"][0]["passed"] is True
    assert res["results"][0]["actual"] == [["a", 5]]  # 4 + 1 once, not 4 + 1 + 1
    assert res["trace"]["source_tables"]["t"]["rows"] == [["a", 4]]


def test_sql_reference_with_cte_write_or_ddl_is_rolled_back_too():
    # Python opens no transaction by itself for WITH ... UPDATE or DDL, so the runner begins one explicitly.
    schema = "CREATE TABLE t (k TEXT PRIMARY KEY, n INTEGER NOT NULL);"
    seed = "INSERT INTO t VALUES ('a', 4);"
    for reference in (
        "WITH x AS (SELECT 1) UPDATE t SET n = n + 100 RETURNING k, n",
        "DROP TABLE t",
        "CREATE TABLE u AS SELECT 1 AS one",
    ):
        res = run_sql(code="SELECT n FROM t", schema_sql=schema, seed_sql=seed,
                      reference_sql=reference, tests=[{"args": [], "expected": [[4]]}])
        assert res["fatal_error"] is None, reference
        assert res["results"][0]["actual"] == [[4]], reference
        assert "u" not in res["trace"]["source_tables"], reference


def test_sql_runaway_recursive_query_is_stopped(monkeypatch):
    from app.runner import sql_runner

    monkeypatch.setattr(sql_runner.settings, "run_timeout_seconds", 0.5)
    endless = "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) "
    timed_out = run_sql(code=endless + "SELECT COUNT(*) FROM n", reference_sql="SELECT 1")
    assert "ran longer than 0.5 s" in timed_out["results"][0]["error"]["message"]
    too_many = run_sql(code=endless + "SELECT x FROM n", reference_sql="SELECT 1")
    assert "more than 10000 rows" in too_many["results"][0]["error"]["message"]
    assert timed_out["fatal_error"] is None and too_many["fatal_error"] is None


def test_sql_large_values_are_stopped_before_they_fill_memory():
    # The row cap counts rows, not bytes: one huge value, or many large ones, must end with a message too.
    one_huge = run_sql(code="SELECT randomblob(900000000)", reference_sql="SELECT 1")
    assert "too big" in one_huge["results"][0]["error"]["message"]
    many_large = run_sql(code="WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n LIMIT 100) "
                              "SELECT zeroblob(500000) FROM n", reference_sql="SELECT 1")
    assert "MB of text and blobs" in many_large["results"][0]["error"]["message"]


def test_sql_failed_reference_never_lets_a_learner_pass():
    # Tests with expected: null compare with the reference's rows; a failed reference must not mean "expect no rows".
    endless = "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) SELECT x FROM n"  # past the row cap
    for reference in ("SELECT * FROM nowhere", endless):
        res = run_sql(code="SELECT 1 WHERE 0", reference_sql=reference, tests=[{"args": [], "expected": None}])
        assert res["fatal_error"]["type"] == "ReferenceError"
        assert res["results"][0]["passed"] is False


def test_sql_seed_that_leaves_a_transaction_open_still_runs():
    res = run_sql(code="SELECT a FROM t", schema_sql="CREATE TABLE t (a INTEGER);",
                  seed_sql="BEGIN; INSERT INTO t VALUES (1);", reference_sql="SELECT a FROM t",
                  tests=[{"args": [], "expected": None}])
    assert res["fatal_error"] is None
    assert res["results"][0]["passed"] is True


def test_practical_runner_pandas():
    code = """
import pandas as pd

class Solution:
    def filter_slow_runs(self, records: list) -> list:
        df = pd.DataFrame(records)
        slow = df[df['latency'] > 500]
        return slow.to_dict(orient='records')
"""
    function_spec = {"name": "filter_slow_runs"}
    tests = [
        {
            "args": [[
                {"run_id": 1, "latency": 250},
                {"run_id": 2, "latency": 620},
                {"run_id": 3, "latency": 800},
            ]],
            "expected": [
                {"run_id": 2, "latency": 620},
                {"run_id": 3, "latency": 800},
            ],
        }
    ]

    res = run_practical(code, function_spec, tests)
    assert res["compile_error"] is None
    assert res["fatal_error"] is None
    assert len(res["results"]) == 1
    assert res["results"][0]["passed"] is True


def test_practical_runner_asyncio():
    code = """
import asyncio

class Solution:
    async def fetch_count(self, n: int) -> int:
        await asyncio.sleep(0.01)
        return n * 2
"""
    function_spec = {"name": "fetch_count"}
    tests = [{"args": [5], "expected": 10}]

    res = run_practical(code, function_spec, tests)
    assert res["compile_error"] is None
    assert res["results"][0]["passed"] is True
    assert res["results"][0]["actual"] == 10


def test_dispatcher_routing():
    res = dispatch_run(
        runner_type="sql_sqlite",
        code="SELECT 1 as num",
        content={"schema_sql": "", "seed_sql": ""},
        spec={},
        tests=[{"args": {}, "expected": [[1]]}],
        reference_code="SELECT 1 as num",
    )
    assert res["results"][0]["passed"] is True
