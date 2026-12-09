"""Schema for per-question content files (content/questions/<NN-world>/<slug>.yaml).

Every content file is validated against these models when the backend loads content and by
scripts/validate_content.py, which additionally executes the reference solutions.
"""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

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
    tests: list[TestCase] = Field(min_length=3)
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
    concept_trace: dict[str, Any] | None = None
    visual_demo: dict[str, Any] | None = None
    journey: list[JourneyStage] | None = None
    stories: list[StoryCase] = Field(default_factory=list)
    complexity_story: ComplexityStory | None = None

    @model_validator(mode="after")
    def _visualize_test_in_range(self):
        if not 0 <= self.visualize_test < len(self.tests):
            raise ValueError("visualize_test out of range")
        return self
