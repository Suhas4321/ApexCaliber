"""Schema for per-question content files (content/questions/<NN-world>/<slug>.yaml).

Every content file is validated against these models when the backend loads content and by
scripts/validate_content.py, which additionally executes the reference solutions.
"""

import ast
import difflib
import re
import sqlite3
from datetime import date
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.runner.lab_sched import InvariantError, compile_invariant

# Argument / return types understood by the runner harness. "any" means plain JSON values.
ValueType = Literal[
    "any",
    "ListNode",  # [1,2,3] <-> linked list
    "ListNode[]",  # [[1,4],[2,3]] <-> list of linked lists
    "ListNodeCycle",  # {"values": [3,2,0,-4], "pos": 1} -> linked list whose tail links to index pos
    "RandomListNode",  # [[7,null],[13,0]] <-> list with random pointers (LeetCode 138 format)
    "TreeNode",  # level-order [3,9,20,null,null,15,7] <-> binary tree
    "TreeNodeRef",  # a value -> the node with that value inside the (first) TreeNode argument
    "TreeNodeVal",  # return type: the returned node is compared by its .val
    "GraphNode",  # adjacency list [[2,4],[1,3],...] (1-indexed, LeetCode 133 format) <-> graph
]

CompareMode = Literal[
    "exact",
    "unordered",  # order of the top-level list doesn't matter
    "unordered_nested",  # order of the outer list and of every inner list doesn't matter
    "float",  # numbers compared with 1e-5 tolerance
]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Param(Strict):
    name: str
    type: ValueType = "any"


class FunctionSpec(Strict):
    """How the harness calls user code.

    kind="function": calls Solution().<name>(*args).
    kind="design": instantiates class <name> and replays an operation sequence (Min Stack, LRU...).
    """

    kind: Literal["function", "design"] = "function"
    name: str
    params: list[Param] = Field(default_factory=list)
    returns: ValueType = "any"
    compare: CompareMode = "exact"
    # For in-place problems (Move Zeroes, Sort Colors...): compare this argument after the call
    # instead of the return value.
    inplace_arg: int | None = None


class TestCase(Strict):
    # function kind: positional args. design kind: {"ops": [...], "args": [[...], ...]}.
    args: Any
    expected: Any
    note: str = ""


class Drill(Strict):
    title: str
    skill: Literal["setup", "core", "edge"]
    goal: str  # which micro-skill this trains, one sentence
    instructions: str  # markdown
    function: FunctionSpec
    starter_code: str
    tests: list[TestCase] = Field(min_length=1)
    solution: str
    hint: str


class Concept(Strict):
    problem_it_solves: str
    brute_force: str
    brute_force_complexity: str
    key_insight: str
    real_world: str


class Example(Strict):
    input: str
    output: str
    explanation: str = ""


class Statement(Strict):
    clean: str  # markdown, LeetCode-style
    oa_story: str  # markdown, Indian OA style story wrapper
    trigger_keywords: list[str] = Field(min_length=1)
    examples: list[Example] = Field(min_length=1)
    constraints: list[str] = Field(min_length=1)


class Quiz(Strict):
    prompt: str
    options: list[str] = Field(min_length=2)
    answer: int
    explanation: str

    @model_validator(mode="after")
    def _answer_in_range(self):
        if not 0 <= self.answer < len(self.options):
            raise ValueError(f"quiz answer {self.answer} out of range")
        return self


class Solution(Strict):
    code: str
    explanation: str  # markdown
    time: str
    space: str
    brute_force_code: str = ""


class Twist(Strict):
    lc: int
    title: str
    why: str  # what changes and how the template adapts


class PredictionChoice(Strict):
    id: str
    label: str
    explanation: str
    is_correct: bool = False


class PoePrediction(Strict):
    prompt: str
    choices: list[PredictionChoice] = Field(min_length=2)
    revealed_explanation: str


class ControlDefinition(Strict):
    id: str
    label: str
    type: Literal["slider", "select", "toggle", "button"]
    default: Any
    options: list[str] | list[int] | None = None
    min: float | int | None = None
    max: float | int | None = None
    step: float | int | None = None
    description: str = ""


class FoundationTerm(Strict):
    name: str
    meaning: str


class JourneyFoundation(Strict):
    goal: str
    plain_language: str
    terms: list[FoundationTerm] = Field(default_factory=list)
    worked_example: str | None = None


class JourneyStage(Strict):
    id: str
    title: str
    subtitle: str = ""
    foundation: JourneyFoundation | None = None
    scenario: str  # Markdown scenario anchor
    mechanism: str  # Markdown causal explanation
    prediction: PoePrediction | None = None
    controls: list[ControlDefinition] = Field(default_factory=list)
    visualizer_type: str = "system_blueprint"
    visualizer_config: dict[str, Any] = Field(default_factory=dict)
    default_trace: list[dict[str, Any]] = Field(default_factory=list)
    lab_starter_code: str | None = None
    lab_solution: str | None = None
    lab_tests: list[TestCase] = Field(default_factory=list)


class VizComplexity(BaseModel):
    time: str | None = None
    space: str | None = None
    model_config = ConfigDict(extra="forbid")


class VizConfig(BaseModel):
    title: str | None = None
    complexity: VizComplexity | None = None
    line_notes: dict[int, str] | None = None
    style: Literal["bars", "cubes", "flat"] | None = None
    model_config = ConfigDict(extra="allow")


class SpeedCheck(Strict):
    """Step 1 "is the simple way fast enough?" data: the brute force's step count at the biggest input."""

    steps: float = Field(gt=0)
    note: str | None = None  # shown with the answer, e.g. "time is fine, but the follow-up asks for O(1) space"


class ScaleTest(Strict):
    """One big generated input (correct *and* fast enough?) plus the sizes for the growth estimate.

    `make` is Python source defining `make(n, rng) -> list of args` (the function's positional
    arguments). It must produce valid input for any n; `rng` is a seeded `random.Random`.
    """

    make: str
    n: int = Field(gt=0)  # size of the big test, usually the problem's upper limit
    count_n: int = Field(default=50, gt=0)  # step counting runs at count_n, 2x, 4x, 8x
    n_name: str | None = None  # what N measures when it isn't the list length, e.g. "the amount"
    limit: float = Field(default=1.0, gt=0)  # seconds; the real limit is max(limit, 10x our time)
    seed: int = 7


class LadderRung(Strict):
    """One step of the solution ladder (simple -> best). Code is per language; Python first.

    A rung either reuses existing code (`same_as`) or carries its own (`code`), never both.
    """

    name: str
    idea: str  # one or two plain sentences
    time: str
    space: str
    same_as: Literal["brute_force", "solution"] | None = None
    code: dict[str, str] = Field(default_factory=dict)  # language -> source, e.g. {"python": "..."}

    @model_validator(mode="after")
    def _one_source(self):
        if bool(self.same_as) == bool(self.code):
            raise ValueError("a ladder rung needs exactly one of same_as or code")
        if self.code and "python" not in self.code:
            raise ValueError("ladder code needs a python version")
        return self


class StoryCase(Strict):
    id: str
    kind: Literal["production-bug", "wrong-pattern", "architecture-win", "system-map"]
    tag: str
    title: str
    context: str
    trap: str
    resolution: str
    takeaway: str | None = None
    # A public write-up this story refers to (postmortem, engineering blog). Stories stay
    # "Illustrative" unless they carry one.
    source_label: str | None = None
    source_url: str | None = None


class ComplexityStory(Strict):
    title: str
    summary: str
    rule: str
    trigger: str | None = None


# ── FastAPI lab (runner_type "fastapi_lab"; docs/curriculum/05a_FASTAPI_ACTIVE_LOOP_PLAN.md § 3) ──
LAB_RULES = (
    "blocking_call_in_async",
    "cors_wildcard_credentials",
    "nondeterministic_call_in_workflow",
)
SLOT_BEGIN = re.compile(r"^[ \t]*# TODO-BEGIN (?P<id>[a-z0-9_]+)[ \t]*$", re.M)
SLOT_END = re.compile(r"^[ \t]*# TODO-END (?P<id>[a-z0-9_]+)[ \t]*$", re.M)
SLOT_MIN_LINES, SLOT_MAX_LINES = 15, 30


def lab_slots(code: str) -> dict[str, str]:
    """slot id -> the lines between its TODO-BEGIN and TODO-END markers (markers excluded)."""
    begins = {m["id"]: m for m in SLOT_BEGIN.finditer(code)}
    ends = {m["id"]: m for m in SLOT_END.finditer(code)}
    if begins.keys() != ends.keys() or len(begins) != len(SLOT_BEGIN.findall(code)):
        raise ValueError("TODO-BEGIN / TODO-END markers do not pair up (ids must be unique)")
    out = {}
    for sid, b in begins.items():
        e = ends[sid]
        if e.start() < b.end():
            raise ValueError(f"slot {sid}: END comes before BEGIN")
        out[sid] = code[b.end():e.start()].strip("\n")
    return out


def lab_scaffold(code: str) -> str:
    """The code with every slot body removed: what the learner may not change."""
    for sid in lab_slots(code):
        code = re.sub(rf"(# TODO-BEGIN {sid}[ \t]*\n).*?(\n[ \t]*# TODO-END {sid})", r"\1\2", code, flags=re.S)
    return code


def lab_with_slot(code: str, slot: str, body: str) -> str:
    """`code` with one slot's body replaced (used to check that each slot is really needed)."""
    return re.sub(rf"(# TODO-BEGIN {slot}[ \t]*\n).*?(\n[ \t]*# TODO-END {slot})",
                  lambda m: m.group(1) + body.strip("\n") + m.group(2), code, flags=re.S)


class LabRequest(Strict):
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"] = "GET"
    path: str = Field(pattern=r"^/")
    body: Any = None   # sent as JSON
    headers: dict[str, str] = Field(default_factory=dict)
    params: dict[str, str] = Field(default_factory=dict)


class LabExpect(Strict):
    status: int | None = None
    status_in: list[int] | None = None
    json_subset: Any = None       # every key/value here must appear in the body (lists compared whole)
    json_equals: Any = None
    json_lacks: list[str] = Field(default_factory=list)   # keys that must appear nowhere in the body
    headers: dict[str, str] = Field(default_factory=dict)  # case-insensitive names, exact values
    headers_match: dict[str, str] = Field(default_factory=dict)  # header name -> regex (re.fullmatch, <= 120 chars)
    header_absent: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _validate_expect(self):
        if self.status is not None and self.status_in is not None:
            raise ValueError("status and status_in are mutually exclusive")
        if self.status_in is not None and not self.status_in:
            raise ValueError("status_in must not be empty")
        for name, pattern in self.headers_match.items():
            if len(pattern) > 120:
                raise ValueError(f"headers_match[{name!r}] regex must be <= 120 chars")
            try:
                re.compile(pattern)
            except re.error as exc:
                raise ValueError(f"headers_match[{name!r}] invalid regex: {exc}") from exc
        return self


class LabReplicateStep(Strict):
    """Advance follower `follower` by up to `n` log entries."""

    follower: str = Field(min_length=1)
    n: int = Field(ge=0)


class LabCrashStep(Strict):
    """Arm a crash for `workflow` right after its `after_step`-th recorded step."""

    workflow: str = Field(min_length=1)
    after_step: int = Field(ge=1)


class LabStep(Strict):
    """One scenario step: HTTP request+expect, clock advance, replica advance, or workflow crash."""
    request: LabRequest | None = None
    expect: LabExpect | None = None
    advance: int | None = Field(default=None, ge=1, le=86400)
    replicate: LabReplicateStep | None = None
    crash: LabCrashStep | None = None

    @model_validator(mode="after")
    def _one_kind(self):
        kinds = sum(x is not None for x in (self.request, self.advance, self.replicate, self.crash))
        if kinds != 1:
            raise ValueError("a step must define exactly one of request, advance, replicate, or crash")
        if self.request is not None and self.expect is None:
            raise ValueError("a request step needs expect")
        if self.request is None and self.expect is not None:
            raise ValueError("non-request steps must not set expect")
        return self


FAKEREDIS_COMMANDS = Literal[
    "get", "getdel", "set", "incr", "incrby", "decr", "expire", "ttl",
    "delete", "exists", "zadd", "zremrangebyscore", "zcard", "ping",
]


class LabFault(Strict):
    """Deterministic Redis fault rule (WO-B05 § A2)."""

    command: FAKEREDIS_COMMANDS
    mode: Literal["drop", "fail_after"]
    nth: int = Field(default=1, ge=1)
    times: int = Field(default=1, ge=1)


_DDL_DML_RE = re.compile(
    r"^\s*(?:CREATE\s+(?:UNIQUE\s+)?INDEX\b|CREATE\s+TABLE\b|INSERT\b)",
    re.IGNORECASE,
)
_SELECT_ONLY_RE = re.compile(r"^\s*SELECT\b", re.IGNORECASE)


def _split_sql_statements(sql: str) -> list[str]:
    """Split SQL into non-empty statements while respecting quoted literals and comments."""
    stmts: list[str] = []
    buf: list[str] = []
    i, n = 0, len(sql)
    while i < n:
        ch = sql[i]
        if ch == "-" and i + 1 < n and sql[i + 1] == "-":
            end = sql.find("\n", i)
            i = n if end == -1 else end + 1
            continue
        if ch == "/" and i + 1 < n and sql[i + 1] == "*":
            end = sql.find("*/", i + 2)
            if end == -1:
                raise ValueError("unterminated block comment in SQL")
            i = end + 2
            continue
        if ch in ("'", '"'):
            quote = ch
            buf.append(ch)
            i += 1
            while i < n:
                c = sql[i]
                buf.append(c)
                i += 1
                if c == quote:
                    if i < n and sql[i] == quote:
                        buf.append(sql[i])
                        i += 1
                    else:
                        break
            continue
        if ch == ";":
            s = "".join(buf).strip()
            if s:
                stmts.append(s)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    tail = "".join(buf).strip()
    if tail:
        stmts.append(tail)
    return stmts


def _validate_single_select(sql: str, label: str) -> None:
    stmts = _split_sql_statements(sql)
    if len(stmts) != 1 or not _SELECT_ONLY_RE.match(stmts[0]):
        raise ValueError(f"{label} must be a single SELECT statement")


class LabDbExpect(Strict):
    """Post-scenario SQL SELECT check (WO-B05 § B3)."""

    sql: str = Field(min_length=1)
    rows: list[list[Any]]

    @model_validator(mode="after")
    def _check_select(self):
        _validate_single_select(self.sql, "db_expect.sql")
        return self


class LabQueryPlan(Strict):
    """Post-scenario EXPLAIN QUERY PLAN substring check (WO-B05 § B3)."""

    sql: str = Field(min_length=1)
    contains: str = Field(min_length=1)

    @model_validator(mode="after")
    def _check_select(self):
        _validate_single_select(self.sql, "query_plan.sql")
        return self


class LabSession(Strict):
    """One concurrent HTTP session in a scheduled concurrency scenario."""

    id: str = Field(min_length=1, max_length=16)
    request: LabRequest
    allowed_status: list[int] = Field(default_factory=lambda: [200, 201, 204, 409, 429])


class LabReplicaConfig(Strict):
    """Initial topology and position-0 seed for `replica` scenarios (WO-D04)."""

    followers: list[str] = Field(min_length=1)
    seed: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _unique_followers(self):
        if len(set(self.followers)) != len(self.followers):
            raise ValueError("replica follower names must be unique")
        if "leader" in self.followers:
            raise ValueError("replica follower cannot be named 'leader'")
        return self


class LabScenario(Strict):
    name: str = Field(min_length=3, max_length=80)
    steps: list[LabStep] = Field(default_factory=list)
    # Send the single request step this many times at once (asyncio.gather).
    concurrent: int = Field(default=1, ge=1, le=50)
    status_counts: dict[str, int] = Field(default_factory=dict)   # concurrent only: {"200": 3, "429": 7}
    # The event loop must stay free: another task must get at least this many turns while the requests run.
    min_heartbeat: int | None = Field(default=None, ge=1)
    redis: dict[str, str] = Field(default_factory=dict)      # expected FakeRedis values after the steps
    redis_ttl: dict[str, int] = Field(default_factory=dict)  # expected remaining TTL (seconds) after the steps
    faults: list[LabFault] = Field(default_factory=list, max_length=3)
    # Replica and durable_log scenario fields (WO-D04).
    replica: LabReplicaConfig | None = None
    replica_state: dict[str, int] = Field(default_factory=dict)
    activity_calls: dict[str, int] = Field(default_factory=dict)
    # SQLite / LabDB scenario checks (WO-B05 § B3).
    db_expect: list[LabDbExpect] = Field(default_factory=list)
    max_queries: int | None = Field(default=None, ge=1)
    query_plan: list[LabQueryPlan] = Field(default_factory=list)
    # Scheduled concurrency scenario fields (WO-D03).
    seed: dict[str, dict[str, dict[str, Any]]] = Field(default_factory=dict)
    sessions: list[LabSession] = Field(default_factory=list)
    schedule: Literal["fixed", "explore"] | None = None
    order: list[str] = Field(default_factory=list)
    invariant: str | None = None
    hidden: bool = False

    @model_validator(mode="after")
    def _shape(self):
        if bool(self.steps) == bool(self.sessions):
            raise ValueError(f"{self.name}: a scenario must define either steps or sessions (not both)")

        if self.replica is not None:
            known = set(self.replica.followers)
            for s in self.steps:
                if s.replicate is not None and s.replicate.follower not in known:
                    raise ValueError(f"{self.name}: replicate references unknown follower {s.replicate.follower!r}")
            for node in self.replica_state:
                if node != "leader" and node not in known:
                    raise ValueError(f"{self.name}: replica_state references unknown node {node!r}")

        if self.invariant is not None:
            try:
                compile_invariant(self.invariant)
            except InvariantError as exc:
                raise ValueError(f"{self.name}: invalid invariant: {exc}") from exc

        if self.sessions:
            if self.concurrent != 1 or self.status_counts or self.min_heartbeat is not None:
                raise ValueError(f"{self.name}: sessions cannot be combined with concurrent, status_counts, or min_heartbeat")
            ids = [s.id for s in self.sessions]
            if len(set(ids)) != len(ids):
                raise ValueError(f"{self.name}: session ids must be unique")
            if self.schedule is None:
                raise ValueError(f"{self.name}: a sessions scenario requires schedule ('fixed' or 'explore')")
            if self.schedule == "fixed":
                if not self.order:
                    raise ValueError(f"{self.name}: schedule='fixed' requires a non-empty order")
                unknown = [sid for sid in self.order if sid not in ids]
                if unknown:
                    raise ValueError(f"{self.name}: order references unknown session ids {unknown}")
            else:
                if self.order:
                    raise ValueError(f"{self.name}: schedule='explore' must not set order")
                if not self.invariant:
                    raise ValueError(f"{self.name}: schedule='explore' requires an invariant")
            return self

        if self.schedule is not None or self.order or self.invariant is not None:
            raise ValueError(f"{self.name}: schedule, order, and invariant require sessions")
        reqs = [s for s in self.steps if s.request is not None]
        if self.concurrent > 1:
            if len(self.steps) != 1 or len(reqs) != 1:
                raise ValueError(f"{self.name}: a concurrent scenario has exactly one request step")
        elif self.status_counts:
            raise ValueError(f"{self.name}: status_counts needs concurrent > 1")
        if self.min_heartbeat and not reqs:
            raise ValueError(f"{self.name}: min_heartbeat needs a request")
        checks = [s.expect for s in self.steps if s.expect and s.expect.model_dump(exclude_defaults=True)]
        if not (
            checks
            or self.status_counts
            or self.min_heartbeat
            or self.redis
            or self.redis_ttl
            or self.replica_state
            or self.activity_calls
            or self.db_expect
            or self.max_queries is not None
            or self.query_plan
        ):
            raise ValueError(f"{self.name}: a scenario needs at least one check")
        return self


class LabBug(Strict):
    """Review labs: one planted defect. `fails` names the scenario or rule that the broken code must fail."""
    line: int = Field(ge=1)
    label: str
    fails: str


class LabReview(Strict):
    """Optional working baseline for review labs so the UI can render `starter_code` as a PR diff."""
    base_code: str


class Lab(Strict):
    domain: str = Field(min_length=3, max_length=40)   # "e-commerce checkout", "fintech wallet"; A and B must differ
    fixtures: list[Literal["fake_redis", "mvcc", "scheduler", "replica", "durable_log", "sqlite"]] = Field(default_factory=list)
    schema_sql: str | None = None
    seed_sql: str | None = None
    scenarios: list[LabScenario] = Field(min_length=1)
    rules: list[Literal["blocking_call_in_async", "cors_wildcard_credentials", "nondeterministic_call_in_workflow"]] = Field(default_factory=list)

    @model_validator(mode="after")
    def _unique(self):
        names = [s.name for s in self.scenarios]
        if len(set(names)) != len(names):
            raise ValueError("scenario names must be unique")
        if len(set(self.rules)) != len(self.rules):
            raise ValueError("duplicate rule")
        hidden_count = sum(1 for s in self.scenarios if s.hidden)
        if hidden_count * 2 > len(self.scenarios) or hidden_count == len(self.scenarios):
            raise ValueError("at most half of a lab's scenarios may be hidden, and at least one must be visible")
        if any(s.sessions for s in self.scenarios) and "scheduler" not in self.fixtures:
            raise ValueError("scenarios with `sessions` require `scheduler` in lab.fixtures")
        if any(s.replica is not None or s.replica_state or any(st.replicate is not None for st in s.steps) for s in self.scenarios) and "replica" not in self.fixtures:
            raise ValueError("replica scenarios require `replica` in lab.fixtures")
        if any(s.activity_calls or any(st.crash is not None for st in s.steps) for s in self.scenarios) and "durable_log" not in self.fixtures:
            raise ValueError("durable_log scenarios require `durable_log` in lab.fixtures")

        uses_db_checks = any(
            s.db_expect or s.max_queries is not None or s.query_plan
            for s in self.scenarios
        )
        if "sqlite" in self.fixtures:
            if not (self.schema_sql and self.schema_sql.strip()) or self.seed_sql is None:
                raise ValueError("sqlite fixture requires schema_sql and seed_sql")
            for label, sql_src in (("schema_sql", self.schema_sql), ("seed_sql", self.seed_sql)):
                for stmt in _split_sql_statements(sql_src):
                    if not _DDL_DML_RE.match(stmt):
                        raise ValueError(
                            f"{label} statements must be CREATE TABLE, CREATE INDEX, or INSERT (got {stmt[:40]!r})"
                        )
            conn = sqlite3.connect(":memory:")
            try:
                conn.executescript(self.schema_sql)
                if self.seed_sql.strip():
                    conn.executescript(self.seed_sql)
            except sqlite3.Error as exc:
                raise ValueError(f"sqlite schema_sql/seed_sql failed on empty DB: {exc}") from exc
            finally:
                conn.close()
        elif self.schema_sql is not None or self.seed_sql is not None or uses_db_checks:
            raise ValueError("schema_sql, seed_sql, db_expect, max_queries, and query_plan require 'sqlite' in lab.fixtures")
        return self

    def check_names(self) -> list[str]:
        """Names of the checks in run order: scenarios first, then rules. The auto-made `tests` use them."""
        return [s.name for s in self.scenarios] + [f"rule: {r}" for r in self.rules]


class ArchivedInfo(Strict):
    """Deprecation marker stored in content JSON when a legacy puzzle is archived (WO-B05 § C)."""

    reason: str = Field(min_length=3, max_length=300)
    redirect_lesson: str = Field(min_length=1, max_length=120)
    since: str

    @field_validator("since", mode="before")
    @classmethod
    def _valid_since_date(cls, value: date | str) -> str:
        if isinstance(value, date):
            return value.isoformat()
        if not isinstance(value, str) or len(value) != 10:
            raise ValueError("archived.since must be YYYY-MM-DD")
        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError("archived.since must be YYYY-MM-DD") from exc
        return value


class QuestionContent(Strict):
    slug: str
    lc: int
    concept: Concept
    statement: Statement
    constraint_quiz: Quiz
    speed_check: SpeedCheck | None = None
    scale: ScaleTest | None = None
    ladder: list[LadderRung] = Field(default_factory=list, max_length=4)
    pattern_quiz: Quiz
    function: FunctionSpec
    starter_code: str
    tests: list[TestCase] = Field(default_factory=list)  # min 3, or made from `lab` (see _lab)
    visualize_test: int = 0  # which test case the visualizer traces by default
    drills: list[Drill] = Field(default_factory=list, max_length=3)
    hints: list[str] = Field(min_length=3, max_length=3)
    solution: Solution
    pitch_script: str  # markdown, what to say out loud in the interview
    twist: Twist
    viz: VizConfig | dict[str, Any] = Field(default_factory=dict)  # visualizer config hints
    citadel_id: str | None = None
    brick_layer: int | None = None
    runner_type: str | None = None
    schema_sql: str | None = None
    seed_sql: str | None = None
    # SQL problems: extra INSERT/UPDATE scripts applied after seed_sql. The learner's statement is also graded on
    # each of these datasets, so a query that only fits the sample rows fails. Not sent to the browser.
    hidden_seeds: list[str] | None = None
    concept_trace: dict[str, Any] | None = None
    visual_demo: dict[str, Any] | None = None
    journey: list[JourneyStage] | None = None
    stories: list[StoryCase] = Field(default_factory=list)
    complexity_story: ComplexityStory | None = None
    # FastAPI lab: `kind` build = fill the TODO slots; review = patch the broken PR in starter_code.
    lab: Lab | None = None
    kind: Literal["build", "review"] = "build"
    bugs: list[LabBug] = Field(default_factory=list)
    review: LabReview | None = None
    archived: ArchivedInfo | None = None

    @model_validator(mode="after")
    def _lab(self):
        if self.lab is None:
            if len(self.tests) < 3:
                raise ValueError("tests needs at least 3 cases")
            if self.kind != "build" or self.bugs or self.review is not None:
                raise ValueError("kind=review, bugs, and review belong to lab questions only")
            return self
        if self.runner_type != "fastapi_lab":
            raise ValueError("a question with `lab` must set runner_type: fastapi_lab")
        names = self.lab.check_names()
        if not self.tests:
            # One test per check, so the router and validate_content need no special case.
            self.tests = [TestCase(args=[n], expected=True) for n in names]
        elif [t.args for t in self.tests] != [[n] for n in names]:
            raise ValueError("for a lab, leave tests out (they are made from the scenarios and rules)")
        if self.function.name != "app":
            raise ValueError("a lab's function.name must be 'app'")
        for req_fixture in ("mvcc", "replica", "durable_log", "sqlite"):
            mod_name = "labdb" if req_fixture == "sqlite" else req_fixture
            if req_fixture in self.lab.fixtures:
                continue
            for code_src in (self.starter_code, self.solution.code):
                try:
                    tree = ast.parse(code_src)
                except SyntaxError:
                    continue
                for node in ast.walk(tree):
                    if isinstance(node, ast.Import) and any(a.name.split(".")[0] == mod_name for a in node.names):
                        raise ValueError(f"code imports `{mod_name}`, which requires `{req_fixture}` in lab.fixtures")
                    if isinstance(node, ast.ImportFrom) and (node.module or "").split(".")[0] == mod_name:
                        raise ValueError(f"code imports `{mod_name}`, which requires `{req_fixture}` in lab.fixtures")
        if self.kind == "review":
            if not self.bugs:
                raise ValueError("a review lab lists its planted bugs")
            unknown = [b.fails for b in self.bugs if b.fails not in names]
            if unknown:
                raise ValueError(f"bugs.fails must name a scenario or rule; unknown: {unknown}")
            if lab_slots(self.starter_code) or lab_slots(self.solution.code):
                raise ValueError("a review lab has no TODO slots (the learner patches the whole file)")
            if self.review is not None:
                from app.runner.fastapi_runner import check_source, run_rules
                src_err = check_source(self.review.base_code)
                if src_err is not None:
                    raise ValueError(f"review.base_code invalid: {src_err['message']}")
                for r in run_rules(self.review.base_code, self.lab.rules):
                    if not r["passed"]:
                        raise ValueError(f"review.base_code failed rule {r['rule']}: {r['message']}")
                base_lines = self.review.base_code.splitlines()
                starter_lines = self.starter_code.splitlines()
                sm = difflib.SequenceMatcher(None, base_lines, starter_lines)
                changed = {
                    ln
                    for tag, _, _, j1, j2 in sm.get_opcodes()
                    if tag != "equal"
                    for ln in range(j1 + 1, j2 + 1)
                }
                for b in self.bugs:
                    if not 1 <= b.line <= len(starter_lines):
                        raise ValueError(f"bug line {b.line} is outside starter_code (1..{len(starter_lines)})")
                    if b.line not in changed:
                        raise ValueError(f"bug line {b.line} does not differ from review.base_code")
        else:
            if self.bugs:
                raise ValueError("bugs belong to review labs")
            if self.review is not None:
                raise ValueError("review belongs to review labs")
            starter, ref = lab_slots(self.starter_code), lab_slots(self.solution.code)
            if not ref:
                raise ValueError("a build lab needs at least one TODO-BEGIN/TODO-END slot")
            if starter.keys() != ref.keys():
                raise ValueError("starter_code and solution.code must have the same slot ids")
            for sid, body in starter.items():
                if "TODO" not in body:
                    raise ValueError(f"slot {sid}: starter body needs a TODO comment")
            for sid, body in ref.items():
                n = sum(1 for ln in body.splitlines() if ln.strip())
                if not SLOT_MIN_LINES <= n <= SLOT_MAX_LINES:
                    raise ValueError(f"slot {sid}: solution has {n} lines, want {SLOT_MIN_LINES}-{SLOT_MAX_LINES}")
            if lab_scaffold(self.starter_code) != lab_scaffold(self.solution.code):
                raise ValueError("starter_code and solution.code differ outside the TODO slots")
        return self

    @model_validator(mode="after")
    def _visualize_test_in_range(self):
        if not 0 <= self.visualize_test < len(self.tests):
            raise ValueError("visualize_test out of range")
        return self
