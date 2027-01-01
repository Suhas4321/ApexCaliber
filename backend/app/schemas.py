from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class ProgressOut(BaseModel):
    concept_done: bool = False
    quiz_passed: bool = False
    drills_passed: list[int] = Field(default_factory=list)
    solved: bool = False
    studied_solution: bool = False
    solved_at: datetime | None = None
    attempts: int = 0
    hints_used: int = 0
    confidence: int | None = None
    first_try_pass: bool | None = None
    time_spent_seconds: int | None = None
    review_count: int = 0
    last_practiced_at: datetime | None = None
    next_review_at: datetime | None = None
    status: Literal["new", "in_progress", "solved", "review_due"] = "new"
    rust: str | None = None


class QuestionSummary(BaseModel):
    slug: str
    lc: int
    title: str
    difficulty: str
    world_id: int
    position: int
    citadel_id: str = "dsa"
    brick_layer: int = 1
    runner_type: str = "python_trace"
    visualizer: str
    patterns: list[str]
    pattern: str | None = None          # canonical pattern id (content/patterns/<track>.yaml); None if the track has none
    also_patterns: list[str] = Field(default_factory=list)
    has_content: bool
    leetcode_url: str
    progress: ProgressOut


class WorldOut(BaseModel):
    id: int
    slug: str
    citadel_id: str = "dsa"
    status: str = "live"
    name: str
    tagline: str
    core_idea: str
    triggers: list[str]
    total: int
    with_content: int
    solved: int
    due: int
    rust: str | None
    last_practiced_at: datetime | None
    questions: list[QuestionSummary]


class PitchIn(BaseModel):
    brute_force: str = ""
    trigger: str = ""
    intuition: str = ""
    complexity: str = ""


class PitchOut(PitchIn):
    updated_at: datetime | None = None


class QuestionDetail(QuestionSummary):
    world_name: str
    world_total: int
    content: dict[str, Any] | None
    pitch: PitchOut
    drafts: dict[str, str]
    prev_slug: str | None
    next_slug: str | None
    required_lessons: list[dict[str, Any]] = Field(default_factory=list)
    python_lessons: list[dict[str, Any]] = Field(default_factory=list)
    # DSA: lessons this problem needs (content/dsa/problem_lessons.yaml), main lesson last; never a lock.
    lesson_tags: list[dict[str, Any]] = Field(default_factory=list)
    python_basics_started: bool = True
    lab_view: dict[str, Any] | None = None
    lab_context: dict[str, Any] | None = None


class ProgressPatch(BaseModel):
    concept_done: bool | None = None
    quiz_passed: bool | None = None
    studied_solution: bool | None = None
    hints_used: int | None = Field(default=None, ge=0, le=10)


class ConfidenceIn(BaseModel):
    confidence: int = Field(ge=1, le=5)


class DraftIn(BaseModel):
    target: str = Field(pattern=r"^(main|drill:[0-2])$")
    code: str = Field(max_length=50_000)


class RunIn(BaseModel):
    code: str = Field(max_length=50_000)
    target: str = Field(default="main", pattern=r"^(main|drill:[0-2])$")
    language: Literal["python", "sql", "java"] = "python"
    visualize: bool = True
    trace_test_index: int | None = None
    # Run the visualizer on your own input; expected output comes from the reference solution.
    custom_args: list[Any] | dict[str, Any] | None = None


class BrowserRunIn(BaseModel):
    """What the browser runner (Phase 4) reports after running a question's code in Pyodide.
    The server records it like a server run; a browser pass is not proof (it can be faked),
    same rule as any client-side check."""

    code: str = Field(max_length=50_000)
    target: str = Field(default="main", pattern=r"^(main|drill:[0-2])$")
    custom: bool = False
    compile_error: bool = False
    # The run stopped before any test ran (an error while the file loaded): the server's runner
    # records such a run with no test results too.
    fatal_error: bool = False
    passed_count: int = Field(default=0, ge=0)
    total_count: int = Field(default=0, ge=0)


class BrowserRunOut(BaseModel):
    progress: ProgressOut
    unlocked_lessons: list[str] = Field(default_factory=list)


class RunOut(BaseModel):
    target: str
    passed: bool
    passed_count: int
    total_count: int
    compile_error: dict[str, Any] | None
    fatal_error: dict[str, Any] | None = None
    results: list[dict[str, Any]]
    trace: dict[str, Any] | None
    progress: ProgressOut
    custom: bool = False
    scale: dict[str, Any] | None = None
    unlocked_lessons: list[str] = Field(default_factory=list)


class ReviewItem(BaseModel):
    slug: str
    lc: int
    title: str
    difficulty: str
    world_id: int
    world_name: str
    confidence: int | None
    next_review_at: datetime | None
    overdue_days: float


class ReviewOut(BaseModel):
    due: list[ReviewItem]
    upcoming: list[ReviewItem]
    rusting_worlds: list[dict[str, Any]]


class CoachIn(BaseModel):
    mode: Literal["hint", "pitch"]
    code: str = Field(default="", max_length=50_000)
    pitch: PitchIn | None = None


class CoachOut(BaseModel):
    enabled: bool
    reply: str | None = None
    error: str | None = None
    # Always included so the UI can fall back without a second request.
    fallback_hints: list[str]
    fallback_script: str


class CheatSheetPattern(BaseModel):
    slug: str
    lc: int
    title: str
    difficulty: str
    patterns: list[str]
    trigger_keywords: list[str]
    key_insight: str
    time: str
    space: str


class CheatSheetSolved(BaseModel):
    slug: str
    lc: int
    title: str
    difficulty: str
    confidence: int | None
    pitch: PitchOut
    code: str
    code_source: Literal["passing_submission", "draft", "reference"]
    time: str
    space: str


class CheatSheetOut(BaseModel):
    world_id: int
    name: str
    tagline: str
    core_idea: str
    triggers: list[str]
    patterns: list[CheatSheetPattern]
    solved: list[CheatSheetSolved]


class NonPatternOut(BaseModel):
    id: str
    name: str
    total: int
    solved: int


class SpottingOut(BaseModel):
    last3_correct: int
    last3_total: int


class PatternOut(BaseModel):
    id: str
    name: str
    priority: Literal["core", "important", "advanced"]
    order: int
    requires: list[str]
    lessons: list[str]
    starters: list[str]
    problems: list[str]
    also_in: list[str]
    total: int
    solved: int
    starters_solved: int
    level: Literal["none", "started", "practised", "spotted", "strong"]
    spotting: SpottingOut


class PatternsOut(BaseModel):
    track: str
    version: int
    last_reviewed: str
    non_pattern: NonPatternOut
    patterns: list[PatternOut]


class PrepChoiceIn(BaseModel):
    set_id: str
    interview_window: Literal["1w", "2w", "1m", "3m", "none"] = "none"
    hours_per_day: int | None = Field(default=None, ge=1, le=12)
    hide_hints: bool = True


class OutcomeIn(BaseModel):
    set_id: str
    had_interview: Literal["yes", "not_yet", "skip"]
    result: Literal["offer", "next_round", "rejected", "waiting"] | None = None
    note: str = Field(default="", max_length=280)


class PrepChoiceOut(BaseModel):
    set_id: str
    interview_window: str
    hours_per_day: int | None
    hide_hints: bool
    started_at: datetime


class RefresherOut(BaseModel):
    id: str
    title: str
    mastered: bool


class PrepSetItemOut(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    position: int
    slug: str
    title: str
    lc: int
    difficulty: str
    pass_: Literal["A", "B", "C"] = Field(alias="pass")
    solved: bool
    review_due: bool
    pattern: str | None = None
    also_patterns: list[str] | None = None
    refresher: RefresherOut | None = None


class PrepSetOut(BaseModel):
    id: str
    title: str
    blurb: str
    extends: str | None
    size: int
    counts: dict[str, int]
    solved: int
    review_due: int
    complete: bool
    items: list[PrepSetItemOut]


class PrepSetsOut(BaseModel):
    track: str
    version: int
    last_reviewed: str
    pass_names: dict[Literal["A", "B", "C"], str]
    choice: PrepChoiceOut | None
    outcome_prompt: str | None
    sets: list[PrepSetOut]


class PatternChoiceOut(BaseModel):
    id: str
    name: str


class MixedReviewItemOut(BaseModel):
    slug: str
    title: str
    lc: int
    difficulty: str
    choices: list[PatternChoiceOut]


class MixedReviewOut(BaseModel):
    ready: bool
    reason: str | None = None
    timed: bool = False
    time_limit_seconds: int | None = None
    items: list[MixedReviewItemOut] = Field(default_factory=list)


class GuessIn(BaseModel):
    slug: str
    guessed: str
    timed: bool = False
    elapsed_seconds: int | None = Field(default=None, ge=0, le=7200)


class GuessOut(BaseModel):
    correct: bool
    pattern: PatternChoiceOut
    also_patterns: list[str]
    lessons: list[str]


class EventIn(BaseModel):
    name: str
    props: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


# --- Data systems views (WO-D02): paces, patterns, DDIA 2E chapters over the registry ---

class DsLessonOut(BaseModel):
    id: str
    title: str
    title_is_placeholder: bool  # True when the lesson is not built yet and the title is made from its id
    home_track: Literal["dbms", "backend"]
    tier: Literal["A", "B", "C"]
    status: Literal["planned", "live", "new"]
    state: Literal["available", "started", "mastered", "planned"]
    lab_pending: bool = False  # becomes real with the lab gate (WO-B03a); false until then
    pattern: str
    also_patterns: list[str] = []
    chapters: list[int]
    paces: list[str]
    day: int | None = None  # the day in the pace being listed (fast7: 1..7, core30: 1..30)
    drill: str | None = None
    prerequisites: list[str]


class DsDayOut(BaseModel):
    day: int
    review: bool
    lessons: list[str]  # lesson ids, in order


class DsPaceSummaryOut(BaseModel):
    id: Literal["fast7", "core30", "deep"]
    title: str
    lesson_count: int
    available_count: int  # lessons that exist today (status live)
    mastered_count: int
    days: int | None


class DsPaceOut(DsPaceSummaryOut):
    lessons: list[DsLessonOut]
    schedule: list[DsDayOut] = []


class DsPatternSummaryOut(BaseModel):
    id: str
    name: str
    priority: Literal["core", "important"]
    order: int
    requires: list[str]
    drills: list[str]
    lesson_count: int
    core30_count: int
    mastered_count: int
    mastery: Literal["none", "started", "practised", "spotted", "strong"]


class DsPatternOut(DsPatternSummaryOut):
    lessons: list[DsLessonOut]


class DsChapterOut(BaseModel):
    chapter: int
    title: str
    lesson_count: int
    lessons: list[str]


# --- Study timer (A2) ---

class StudyBeatIn(BaseModel):
    minute_start: datetime  # UTC; any seconds are dropped
    active_seconds: int = Field(ge=0, le=60)
    client_id: str = Field(min_length=1, max_length=64)
    track: str = Field(min_length=1, max_length=32)
    lesson_id: str | None = Field(default=None, max_length=128)
    question_slug: str | None = Field(default=None, max_length=128)


class StudyBeatsIn(BaseModel):
    beats: list[StudyBeatIn] = Field(max_length=500)


class StudyBeatRejected(BaseModel):
    index: int
    reason: Literal["future", "too_old", "unknown_track", "day_cap"]


class StudyBeatsOut(BaseModel):
    accepted: int
    rejected: list[StudyBeatRejected]


class StudyDayOut(BaseModel):
    date: str
    total_seconds: int
    by_track: dict[str, int]


class StudyItemOut(BaseModel):
    track: str
    item: str
    seconds: int


class StudySummaryOut(BaseModel):
    timezone: str
    today: StudyDayOut
    days: list[StudyDayOut]
    by_track: dict[str, int]
    today_hours: list[dict[str, int]]  # 24 entries, one per IST hour of today: track -> seconds
    top_items: list[StudyItemOut]
    # A6: the first IST day the timer recorded time, and every day with 25+ minutes (all time).
    streak_first_day: str | None
    streak_days: list[str]


MAX_BOARD_BYTES = 500_000


class BoardElement(BaseModel):
    """One Excalidraw element, kept as it comes. Pictures and embedded web pages are not allowed on a board."""

    model_config = ConfigDict(extra="allow")
    id: str = Field(min_length=1, max_length=64)
    type: Literal["rectangle", "diamond", "ellipse", "arrow", "line", "freedraw", "text", "frame"]


class BoardSaveIn(BaseModel):
    scene: list[BoardElement] | None = None  # None: the drawing did not change
    points: list[int] | None = None  # None: the ticks did not change
    answered: bool = False  # the learner opened the answer
    first_scene: list[BoardElement] | None = None  # the drawing when the answer was opened; kept only if none is kept yet


class BoardSavedOut(BaseModel):
    scene: list[dict[str, Any]] | None = None
    first_scene: list[dict[str, Any]] | None = None
    points: list[int] = Field(default_factory=list)
    opened_at: datetime | None = None
    updated_at: datetime


class BoardSummaryOut(BaseModel):
    id: str
    title: str
    question: str
    lesson: str
    started: bool = False
    answered: bool = False


class BoardOut(BaseModel):
    id: str
    title: str
    lesson: str
    question: str
    replies: list[str]
    answer: dict[str, Any]  # a `system` figure, as in lessons
    points: list[str]
    say: str
    saved: BoardSavedOut | None = None
