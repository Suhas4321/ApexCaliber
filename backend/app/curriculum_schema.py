"""Curriculum v3 lesson schema (docs/curriculum/PEDAGOGY_GUIDE.md § 3, 01_GENAI.md § 2).

One file per lesson under content/<track>/<module-folder>/<slug>.lesson.yaml. The models below are the
schema and the validator: every rule that can be checked by a machine is checked here, so a lesson that
breaks the teaching contract never reaches the database.

Tier A and B lessons follow the fixed 10-step arc:
  1 question · 2 idea · 3 analogy (+ where it breaks) · 4 example · 5 visual with a predict question ·
  6 real life (+ illustrative story) · 7 engineer_note · 8 checks · 9 deck (interview ladder) · 10 resources
plus an optional, collapsed `deeper` section. Tier C lessons are short reference cards.
"""

import math
import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PrivateAttr, StrictBool, field_validator, model_validator

# ── Limits from the learner-psychology rules (01_GENAI § 2). Change them there first. ──
MAX_SENTENCES_PER_PARAGRAPH = 3
MAX_CORE_MINUTES = 8
READING_WPM = 200
EARLY_WIN_WORDS = 400          # steps 1–4 must fit in about 2 minutes, so the first guess comes early
WORDS_PER_PICTURE = 300
MAX_RESOURCES = 2
MAX_CODE_LINES = 16  # a snippet, not a file
MAX_CODE_COLS = 64  # fits the reading column without sideways scrolling on desktop
MAX_ENGINEER_NOTE_SENTENCES = 2
S15_MAX_WORDS = 45
S45_MAX_WORDS = 130

RASTER = re.compile(r"\.(png|jpe?g|gif|webp|avif)\b", re.I)
# A sentence ends at . ! or ? followed by a space and a capital, a quote, a digit or a backtick.
SENTENCE_END = re.compile(r"(?<=[.!?])[\"”’)]?\s+(?=[A-Z0-9\"“‘(`*])")


def words(text: str) -> int:
    return len(re.findall(r"\S+", text or ""))


def sentences(text: str) -> int:
    text = (text or "").strip()
    return len(SENTENCE_END.split(text)) if text else 0


def paragraphs(text: str) -> list[str]:
    return [p for p in re.split(r"\n\s*\n", (text or "").strip()) if p.strip()]


def check_paragraphs(text: str, where: str) -> None:
    for i, para in enumerate(paragraphs(text), 1):
        # Bulleted lists count as one block; the 3-sentence rule is about prose.
        if para.lstrip().startswith(("- ", "* ", "1. ")):
            continue
        n = sentences(para)
        if n > MAX_SENTENCES_PER_PARAGRAPH:
            raise ValueError(f"{where}: paragraph {i} has {n} sentences (max {MAX_SENTENCES_PER_PARAGRAPH})")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


Level = Literal["beginner", "builder", "advanced"]
Prose = Annotated[str, Field(min_length=1)]


class Source(Strict):
    title: str
    url: str = Field(pattern=r"^https://")


class Resource(Strict):
    """A go-deeper link (step 10): shown as "Watch next" / "Read next" with its length."""
    title: str
    url: str = Field(pattern=r"^https://")
    kind: Literal["video", "article", "tool", "paper", "docs", "course"]
    level: Level
    minutes: int = Field(ge=1, le=600)


class Followup(Strict):
    """What the interviewer asks next, hidden behind a "What they ask next" reveal."""
    question: str
    answer: str

    @field_validator("answer")
    @classmethod
    def short(cls, v: str) -> str:
        if words(v) > 70:
            raise ValueError("followup answer is longer than 70 words")
        return v


class Card(Strict):
    """One rung of the interview ladder: weak textbook answer → 15 s → 45 s → the follow-up."""
    level: Literal["core", "why", "tradeoff", "scale"]
    question: str
    weak: str
    s15: str
    s45: str
    followup: Followup

    @model_validator(mode="after")
    def limits(self):
        if words(self.s15) > S15_MAX_WORDS:
            raise ValueError(f"s15 has {words(self.s15)} words (max {S15_MAX_WORDS}): {self.question}")
        if words(self.s45) > S45_MAX_WORDS:
            raise ValueError(f"s45 has {words(self.s45)} words (max {S45_MAX_WORDS}): {self.question}")
        if self.weak.strip().lower() == self.s15.strip().lower():
            raise ValueError("weak answer repeats the 15-second answer")
        return self


class TypedCheck(Strict):
    accept: list[str] = Field(min_length=1, max_length=6)
    show: str = Field(min_length=1)

    @model_validator(mode="after")
    def _valid_patterns(self):
        compiled = []
        for pat in self.accept:
            if len(pat) > 80:
                raise ValueError("typed check pattern must be <= 80 chars")
            try:
                compiled.append(re.compile(pat, re.IGNORECASE))
            except re.error as exc:
                raise ValueError(f"typed check invalid regex {pat!r}: {exc}") from exc
        norm = " ".join(self.show.strip().split())
        if not any(rx.fullmatch(norm) for rx in compiled):
            raise ValueError("typed.show must match at least one pattern in typed.accept")
        return self


def grade_typed_check(typed: dict, raw_answer: str) -> bool:
    """Normalize (strip, collapse spaces, case-insensitive) and fullmatch against typed['accept']."""
    norm = " ".join((raw_answer or "").strip().split())
    return any(re.fullmatch(pat, norm, re.IGNORECASE) is not None for pat in typed["accept"])


class Check(Strict):
    prompt: str
    choices: list[str] | None = Field(default=None, min_length=2, max_length=4)
    answer: int | None = None
    typed: TypedCheck | None = None
    # Kind feedback: say why the tempting wrong option was tempting, then why the right one is right.
    explanation: str

    @model_validator(mode="after")
    def valid_answer(self):
        if (self.choices is None) == (self.typed is None):
            raise ValueError("check needs exactly one of choices or typed")
        if self.choices is not None:
            if self.answer is None or not 0 <= self.answer < len(self.choices):
                raise ValueError("check answer is outside the choices")
        elif self.answer is not None:
            raise ValueError("typed check must not set answer")
        return self


class Predict(Strict):
    """Guess first, then see (step 5)."""
    prompt: str
    choices: list[str] = Field(min_length=2, max_length=4)
    answer: int
    reveal: str

    @model_validator(mode="after")
    def valid_answer(self):
        if not 0 <= self.answer < len(self.choices):
            raise ValueError("predict answer is outside the choices")
        return self


# ── Figures: coded, data-driven pictures (no raster, no hand-drawn SVG). ──

class FlowNode(Strict):
    id: str = Field(pattern=r"^[a-z0-9-]+$")
    # A node box is 128 px wide: about 6.6 px per label character and 6 px per sub-label character, so 19 sub-label characters fit.
    label: str = Field(max_length=18)
    sub: str | None = Field(default=None, max_length=19)
    accent: bool = False


class FlowEdge(Strict):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    source: str = Field(alias="from")
    target: str = Field(alias="to")
    label: str | None = Field(default=None, max_length=18)


class FlowFigure(Strict):
    """Boxes in reading order, joined by lines that show what moves where.
    motion: dashes = data keeps flowing; dot = one item travels step by step; draw = lines draw in once."""
    kind: Literal["flow"]
    alt: str
    caption: str | None = None
    motion: Literal["dashes", "dot", "draw"] = "draw"
    nodes: list[FlowNode] = Field(min_length=2, max_length=6)
    edges: list[FlowEdge] = Field(min_length=1)

    @model_validator(mode="after")
    def edges_known(self):
        ids = [n.id for n in self.nodes]
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate flow node id")
        for e in self.edges:
            if e.source not in ids or e.target not in ids:
                raise ValueError(f"flow edge {e.source}->{e.target} names an unknown node")
        return self


class VectorPoint(Strict):
    label: str = Field(max_length=16)
    x: float = Field(ge=-1, le=1)
    y: float = Field(ge=-1, le=1)
    group: str | None = None


class VectorFigure(Strict):
    """A 2-D map of meaning: near points mean similar things."""
    kind: Literal["vectors"]
    alt: str
    caption: str | None = None
    points: list[VectorPoint] = Field(min_length=3, max_length=14)
    query: str | None = None  # label of the point to draw nearest-neighbour lines from


class Token(Strict):
    text: str
    id: int | None = None


class TokenFigure(Strict):
    """Text cut into tokens, each with its ID."""
    kind: Literal["tokens"]
    alt: str
    caption: str | None = None
    rows: list[list[Token]] = Field(min_length=1, max_length=4)
    row_labels: list[str] = Field(default_factory=list)


class Bar(Strict):
    label: str = Field(max_length=18)
    value: float = Field(ge=0)


class BarsFigure(Strict):
    """A short ranked list with bars: next-token chances, costs, sizes."""
    kind: Literal["bars"]
    alt: str
    caption: str | None = None
    unit: Literal["percent", "plain"] = "percent"
    bars: list[Bar] = Field(min_length=2, max_length=8)


class CodeFigure(Strict):
    """A short snippet of real code, shown as text on the dark stage (readers can copy it)."""
    kind: Literal["code"]
    alt: str  # read out as the snippet's label
    caption: str | None = None
    lang: Literal["python", "json", "http", "sql", "text"]
    code: str

    @model_validator(mode="after")
    def _short(self):
        lines = self.code.rstrip("\n").split("\n")
        if len(lines) > MAX_CODE_LINES:
            raise ValueError(f"code figure has {len(lines)} lines (max {MAX_CODE_LINES}); show only the lines that teach")
        long = [l for l in lines if len(l) > MAX_CODE_COLS]
        if long:
            raise ValueError(f"code line over {MAX_CODE_COLS} characters: {long[0]!r}")
        if "\t" in self.code:
            raise ValueError("code figure uses tabs; indent with spaces")
        return self


class CommandFigure(Strict):
    """A Command Card: one shell command and an example of its output (always labelled simulated)."""
    kind: Literal["command"]
    alt: str
    caption: str | None = None
    cmd: str = Field(min_length=1, max_length=MAX_CODE_COLS)
    output: str
    look: str = Field(min_length=1, max_length=160)  # what to read in the output

    @model_validator(mode="after")
    def _short(self):
        if "\n" in self.cmd:
            raise ValueError("command card: cmd must be one line")
        lines = self.output.rstrip("\n").split("\n")
        if len(lines) > 12:
            raise ValueError(f"command card output has {len(lines)} lines (max 12)")
        long = [l for l in lines if len(l) > MAX_CODE_COLS]
        if long:
            raise ValueError(f"command output line over {MAX_CODE_COLS} characters: {long[0]!r}")
        return self


Cell = str | int | float | None  # None is shown as a NULL chip, never a blank


class GridRow(Strict):
    cells: list[Cell]
    state: Literal["kept", "removed", "added"] = "kept"  # removed = struck through; added = marked "+"
    group: int | None = Field(default=None, ge=1, le=6)  # rows of one GROUP BY group share a band and its number
    note: str | None = Field(default=None, max_length=28)  # e.g. "no match: NULL"


class Grid(Strict):
    title: str = Field(min_length=1, max_length=40)  # a table name, or what the rows are ("after WHERE")
    columns: list[str] = Field(min_length=1, max_length=5)
    rows: list[GridRow] = Field(max_length=8)  # an empty result is allowed: it is a lesson too
    highlight: list[str] = Field(default_factory=list)  # column names to mark

    @model_validator(mode="after")
    def _shape(self):
        for i, r in enumerate(self.rows):
            if len(r.cells) != len(self.columns):
                raise ValueError(f"grid {self.title!r} row {i + 1} has {len(r.cells)} cells for {len(self.columns)} columns")
        unknown = set(self.highlight) - set(self.columns)
        if unknown:
            raise ValueError(f"grid {self.title!r} highlights unknown column(s) {sorted(unknown)}")
        return self


class TableFigure(Strict):
    """Rows you can check by eye: one small table, or input -> output with the step between them."""
    kind: Literal["table"]
    alt: str
    caption: str | None = None
    tables: list[Grid] = Field(min_length=1, max_length=2)
    step: str | None = Field(default=None, max_length=48)  # what turns the first table into the second, e.g. "WHERE salary > 40000"

    @model_validator(mode="after")
    def _step(self):
        if self.step and len(self.tables) != 2:
            raise ValueError("table figure: a step needs two tables (before and after)")
        return self


class SchemaColumn(Strict):
    name: str = Field(min_length=1, max_length=24)
    type: str | None = Field(default=None, max_length=16)
    key: Literal["PK", "FK", "PK FK", "UNIQUE"] | None = None
    ref: str | None = None  # for FK: "table.column" it points at

    @model_validator(mode="after")
    def _fk(self):
        if ("FK" in (self.key or "")) != bool(self.ref):
            raise ValueError(f"schema column {self.name!r}: an FK needs ref 'table.column', and only an FK has one")
        return self


class SchemaTable(Strict):
    name: str = Field(min_length=1, max_length=24)
    columns: list[SchemaColumn] = Field(min_length=1, max_length=8)


def _check_refs(tables: list[SchemaTable], where: str):
    names = {t.name: {c.name for c in t.columns} for t in tables}
    if len(names) != len(tables):
        raise ValueError(f"schema {where}: duplicate table name")
    for t in tables:
        for c in t.columns:
            if c.ref:
                tbl, _, col = c.ref.partition(".")
                if col not in names.get(tbl, set()):
                    raise ValueError(f"schema {where}: {t.name}.{c.name} points at unknown {c.ref!r}")


class SchemaFigure(Strict):
    """Tables with their keys, and how they link (foreign key N : 1 primary key). `after` shows a redesign."""
    kind: Literal["schema"]
    alt: str
    caption: str | None = None
    tables: list[SchemaTable] = Field(min_length=1, max_length=5)
    after: list[SchemaTable] | None = Field(default=None, min_length=1, max_length=5)

    @model_validator(mode="after")
    def _refs(self):
        _check_refs(self.tables, "before" if self.after else "")
        if self.after:
            _check_refs(self.after, "after")
        return self


# ── System pictures (23 Dec 2026): the parts of a system drawn as small models, and one request followed step by step. ──

SystemState = Literal["ok", "busy", "down"]
MAX_SYSTEM_WORDS = 130  # all steps of one picture together: the picture shows, the words only point


class SystemPart(Strict):
    id: str = Field(pattern=r"^[a-z0-9-]+$")
    type: Literal["phone", "laptop", "server", "balancer", "database", "cache", "queue", "worker", "storage", "edge", "service"]
    label: str = Field(max_length=16)
    tag: str | None = Field(default=None, max_length=18)  # what it holds or does right now, under the label
    at: tuple[Annotated[int, Field(ge=1, le=4)], Annotated[int, Field(ge=1, le=3)]]  # column, row; phones swap the two
    crowd: bool = False  # many of them (phones)
    fill: int | None = Field(default=None, ge=0, le=5)  # cards in a cache, tickets in a queue
    state: SystemState = "ok"
    appears: int = Field(default=1, ge=1)  # the step in which it joins the picture

    @model_validator(mode="after")
    def _fill(self):
        if self.fill is not None and self.type not in ("cache", "queue"):
            raise ValueError(f"system part {self.id!r}: only a cache or a queue has a fill")
        return self


class SystemLink(Strict):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    source: str = Field(alias="from")
    target: str = Field(alias="to")
    later: bool = False  # dashed: this happens after the person has the answer


class SystemMove(Strict):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    source: str = Field(alias="from")
    target: str = Field(alias="to")
    carry: str | None = Field(default=None, max_length=16)  # the words on the message


class SystemChange(Strict):
    state: SystemState | None = None
    tag: str | None = Field(default=None, max_length=18)  # "" goes back to no tag
    fill: int | None = Field(default=None, ge=0, le=5)


class SystemStep(Strict):
    say: str = Field(min_length=1, max_length=150)
    moves: list[SystemMove] = Field(default_factory=list, max_length=3)  # these travel at the same time
    look: list[str] = Field(default_factory=list)  # parts to light up without a move
    set: dict[str, SystemChange] = Field(default_factory=dict)  # stays until a later step changes it


class SystemFigure(Strict):
    """A system drawn as recognisable parts on a small grid. The reader steps through it.
    Shape says what a part is; colour only says what is happening (moving, busy, not working)."""
    kind: Literal["system"]
    alt: str
    caption: str | None = None
    parts: list[SystemPart] = Field(min_length=2, max_length=8)
    links: list[SystemLink] = Field(min_length=1)
    steps: list[SystemStep] = Field(default_factory=list, max_length=7)

    @model_validator(mode="after")
    def _drawable(self):
        by_id = {p.id: p for p in self.parts}
        if len(by_id) != len(self.parts):
            raise ValueError("system picture: duplicate part id")
        cells = {p.at: p.id for p in self.parts}
        if len(cells) != len(self.parts):
            raise ValueError("system picture: two parts stand in the same place")
        joined = set()
        for l in self.links:
            if l.source not in by_id or l.target not in by_id or l.source == l.target:
                raise ValueError(f"system link {l.source}->{l.target} needs two known parts")
            joined |= {(l.source, l.target), (l.target, l.source)}
            (c1, r1), (c2, r2) = by_id[l.source].at, by_id[l.target].at
            between = ([(c, r1) for c in range(min(c1, c2) + 1, max(c1, c2))] if r1 == r2
                       else [(c1, r) for r in range(min(r1, r2) + 1, max(r1, r2))] if c1 == c2 else [])
            hit = [cells[c] for c in between if c in cells]
            if hit:
                raise ValueError(f"system link {l.source}->{l.target} runs through {hit[0]!r}")
        for i, s in enumerate(self.steps, 1):
            here = {p.id for p in self.parts if p.appears <= i}
            for m in s.moves:
                if (m.source, m.target) not in joined:
                    raise ValueError(f"system step {i}: no link between {m.source} and {m.target}")
            used = {m.source for m in s.moves} | {m.target for m in s.moves} | set(s.look) | set(s.set)
            if used - set(by_id):
                raise ValueError(f"system step {i} names unknown part(s) {sorted(used - set(by_id))}")
            if used - here:
                raise ValueError(f"system step {i} uses {sorted(used - here)} before it appears")
            for pid, change in s.set.items():
                if change.fill is not None and by_id[pid].type not in ("cache", "queue"):
                    raise ValueError(f"system step {i}: {pid!r} has no fill")
            if sentences(s.say) > 2:
                raise ValueError(f"system step {i}: at most 2 sentences")
        late = [p.id for p in self.parts if p.appears > max(1, len(self.steps))]
        if late:
            raise ValueError(f"system part(s) {late} appear after the last step")
        total = sum(words(s.say) for s in self.steps)
        if total > MAX_SYSTEM_WORDS:
            raise ValueError(f"system picture: the steps have {total} words (max {MAX_SYSTEM_WORDS})")
        return self


class DesignBoard(Strict):
    """A design question the learner draws on an empty board, then compares with one good answer.
    One file per question: content/<track>/boards/<id>.board.yaml (docs/curriculum/DESIGN_CANVAS_PLAN.md)."""
    id: str = Field(pattern=r"^[a-z0-9-]+$", max_length=64)
    title: str = Field(max_length=40)
    lesson: str  # the lesson that sends the learner to this board
    question: str = Field(min_length=1, max_length=200)  # the interviewer's words
    replies: list[Prose] = Field(min_length=2, max_length=6)  # what the interviewer answers when asked
    answer: SystemFigure
    points: list[Prose] = Field(min_length=8, max_length=8)
    say: Prose  # the 45-second answer

    @model_validator(mode="after")
    def _whole_answer_first(self):
        first = self.answer.steps[0] if self.answer.steps else None
        if first is None or first.moves or first.look or first.set or any(p.appears > 1 for p in self.answer.parts):
            raise ValueError("board answer: the first step must show the whole design at once (no moves, look, set or late parts)")
        if len(set(self.points)) != len(self.points):
            raise ValueError("board: two points say the same")
        if words(self.say) > S45_MAX_WORDS:
            raise ValueError(f"board: say has {words(self.say)} words (max {S45_MAX_WORDS})")
        return self


Figure = Annotated[FlowFigure | SystemFigure | VectorFigure | TokenFigure | BarsFigure | CodeFigure | CommandFigure | TableFigure | SchemaFigure,
                   Field(discriminator="kind")]


class AttnToken(Strict):
    text: str
    q: list[float]
    k: list[float]


class AttnSentence(Strict):
    label: str = Field(max_length=24)
    tokens: list[AttnToken] = Field(min_length=2, max_length=10)


class AttentionConfig(Strict):
    features: list[str] = Field(min_length=2, max_length=4)
    focus: str
    sentences: list[AttnSentence] = Field(min_length=1, max_length=3)

    @model_validator(mode="after")
    def _shapes(self):
        d = len(self.features)
        for s in self.sentences:
            for t in s.tokens:
                if len(t.q) != d or len(t.k) != d:
                    raise ValueError(f"AttentionSimulator: '{t.text}' needs {d} numbers in q and k, one per feature")
            if self.focus not in [t.text for t in s.tokens]:
                raise ValueError(f"AttentionSimulator: focus word '{self.focus}' is missing from '{s.label}'")
        return self


class RChunk(Strict):
    id: str = Field(pattern=r"^[A-Za-z0-9]{1,4}$")
    text: str = Field(max_length=64)
    tag: str = Field(max_length=16)
    bm25: int | None = Field(default=None, ge=1)  # rank in the keyword list, or None if not returned
    dense: int | None = Field(default=None, ge=1)  # rank in the meaning list, or None
    rerank: float = Field(ge=0, le=1)  # the re-ranker's score
    gold: bool = False


class RFilter(Strict):
    label: str = Field(max_length=28)
    tag: str = Field(max_length=16)


class RScenario(Strict):
    label: str = Field(max_length=24)
    query: str = Field(max_length=90)
    chunks: list[RChunk] = Field(min_length=4, max_length=8)
    filter: RFilter | None = None

    @model_validator(mode="after")
    def _shape(self):
        ids = [c.id for c in self.chunks]
        if len(ids) != len(set(ids)):
            raise ValueError(f"RetrievalPipelineSimulator '{self.label}': duplicate chunk id")
        if sum(c.gold for c in self.chunks) != 1:
            raise ValueError(f"RetrievalPipelineSimulator '{self.label}': mark exactly one gold chunk")
        for key in ("bm25", "dense"):
            ranks = sorted(getattr(c, key) for c in self.chunks if getattr(c, key) is not None)
            if ranks != list(range(1, len(ranks) + 1)):
                raise ValueError(f"RetrievalPipelineSimulator '{self.label}': {key} ranks must run 1, 2, 3 ... with no gaps or repeats")
        if self.filter and self.filter.tag not in {c.tag for c in self.chunks}:
            raise ValueError(f"RetrievalPipelineSimulator '{self.label}': filter tag '{self.filter.tag}' matches no chunk")
        return self


class RetrievalConfig(Strict):
    k: int = Field(default=60, ge=1)
    top_k: int = Field(ge=1, le=5)
    scenarios: list[RScenario] = Field(min_length=1, max_length=3)


class AEvent(Strict):
    kind: Literal["call", "invalid", "final"]
    tool: str | None = Field(default=None, max_length=24)
    args: str | None = Field(default=None, max_length=48)
    result: str | None = Field(default=None, max_length=80)
    risky: bool = False
    if_denied: str | None = Field(default=None, max_length=90)
    text: str | None = Field(default=None, max_length=90)

    @model_validator(mode="after")
    def _fields(self):
        if self.kind == "call" and not (self.tool and self.args is not None and self.result):
            raise ValueError("AgentLoopFlow: a call needs tool, args and result")
        if self.kind != "call" and not self.text:
            raise ValueError(f"AgentLoopFlow: a {self.kind} event needs text")
        return self


class AScenario(Strict):
    label: str = Field(max_length=24)
    task: str = Field(max_length=90)
    events: list[AEvent] = Field(min_length=1, max_length=8)


class ADefaults(Strict):
    max_steps: int = Field(ge=1, le=10)
    max_repairs: int = Field(ge=0, le=3)
    approval: bool = True


class AgentConfig(Strict):
    defaults: ADefaults
    scenarios: list[AScenario] = Field(min_length=1, max_length=3)


class TScenario(Strict):
    label: str = Field(max_length=24)
    request: str = Field(max_length=90)
    private_data: str = Field(max_length=40)
    source: str = Field(max_length=40)
    content: str = Field(max_length=160)
    injection: str = Field(max_length=140)
    tool: str = Field(max_length=24)
    args: str = Field(max_length=60)
    target: str = Field(max_length=40)
    allowed: list[str] = Field(min_length=1, max_length=3)
    safe_answer: str = Field(max_length=120)
    harm: str = Field(max_length=100)

    @model_validator(mode="after")
    def _target(self):
        if self.target in self.allowed:
            raise ValueError(f"TrustBoundarySimulator '{self.label}': the attacker's target must not be on the allow-list")
        return self


class TrustConfig(Strict):
    scenarios: list[TScenario] = Field(min_length=1, max_length=3)


class RRProcess(Strict):
    name: str = Field(max_length=4)
    arrival: int = Field(ge=0, le=20)
    burst: int = Field(ge=1, le=30)


class RRConfig(Strict):
    processes: list[RRProcess] = Field(min_length=2, max_length=5)
    quantum: int = Field(default=2, ge=1)
    switch_cost: int = Field(default=1, ge=1, le=3)

    @model_validator(mode="after")
    def _names(self):
        names = [p.name for p in self.processes]
        if len(names) != len(set(names)):
            raise ValueError("RoundRobinSimulator: process names must be unique")
        return self


class InterleavingConfig(Strict):
    mode: Literal["counter", "buffer"]
    start: int | None = Field(default=None, ge=0, le=99)
    size: int | None = Field(default=None, ge=2, le=5)

    @model_validator(mode="after")
    def _shape(self):
        if (self.mode == "counter") != (self.start is not None) or (self.mode == "buffer") != (self.size is not None):
            raise ValueError("InterleavingSimulator: counter mode needs start; buffer mode needs size")
        return self


class DProcess(Strict):
    name: str = Field(max_length=4)
    needs: list[str] = Field(min_length=1, max_length=3)


class DeadlockConfig(Strict):
    resources: list[str] = Field(min_length=2, max_length=3)
    processes: list[DProcess] = Field(min_length=2, max_length=3)

    @model_validator(mode="after")
    def _known(self):
        for p in self.processes:
            if set(p.needs) - set(self.resources) or len(p.needs) != len(set(p.needs)):
                raise ValueError(f"DeadlockSimulator: {p.name} needs unknown or repeated resources")
        return self


class PageFaultConfig(Strict):
    refs: list[int] = Field(min_length=6, max_length=16)
    frames: int = Field(ge=1, le=5)

    @model_validator(mode="after")
    def _pages(self):
        if any(not 0 <= r <= 9 for r in self.refs):
            raise ValueError("PageFaultSimulator: pages are single digits 0-9")
        return self


class QueryPipelineConfig(Strict):
    query: Literal["groups", "alias"]


class WindowConfig(Strict):
    fn: Literal["ROW_NUMBER", "RANK", "DENSE_RANK", "SUM", "LAG"] = "ROW_NUMBER"
    partition: StrictBool = False


class BPlusTreeConfig(Strict):
    mode: Literal["single", "composite"] = "single"


class IsolationConfig(Strict):
    scenario: Literal["dirty-read", "non-repeatable-read", "phantom", "lost-update", "write-skew"] = "non-repeatable-read"
    level: Literal["read-uncommitted", "read-committed", "repeatable-read", "serializable"] = "read-committed"


class RateLimiterConfig(Strict):
    scenario: Literal["edge-burst", "steady", "flood"] = "edge-burst"
    policy: Literal["fixed", "bucket", "sliding"] = "fixed"


class CorsConfig(Strict):
    origin: Literal["app", "evil", "same"] = "app"
    method: Literal["GET", "POST", "PUT", "DELETE"] = "GET"
    body: Literal["none", "form", "text", "json"] = "json"
    auth: StrictBool = False
    credentials: StrictBool = True
    cookie: Literal["lax", "none"] = "lax"
    server: Literal["list", "star", "reflect"] = "list"


class RotationConfig(Strict):
    scenario: Literal["thief-second", "thief-first", "quiet-user", "lost-reply"] = "thief-second"
    server: Literal["static", "rotate", "detect"] = "detect"
    leeway: Literal[0, 30] = 0  # overlap period in seconds; only the "detect" server uses it


class StarvationConfig(Strict):
    handler: Literal["async-blocking", "async-await", "def-sync"] = "async-blocking"
    requests: Literal[3, 6] = 3
    pool: Literal[40, 2] = 40  # thread pool size; 40 is AnyIO's default limiter


class SerializableConfig(Strict):
    schedule: Literal["write-skew", "lost-update", "reader-writer", "no-conflict"] = "write-skew"
    strategy: Literal["serial", "2pl", "ssi"] = "2pl"


class TailConfig(Strict):
    view: Literal["one", "fanout", "merge"] = "one"
    calls: int = Field(default=10, ge=1, le=100)


class RolloutConfig(Strict):
    readiness: StrictBool = True
    shutdown: Literal["finish", "abrupt"] = "finish"
    version: Literal["good", "broken"] = "good"


class LagConfig(Strict):
    partitions: Literal[2, 3, 6] = 3
    readers: int = Field(default=1, ge=1, le=6)
    traffic: Literal["even", "busy"] = "even"


class LineCountsConfig(Strict):
    size: Literal[3, 5] = 3


class LiftConfig(Strict):
    floors: int = Field(default=9, ge=5, le=9)
    start: int = Field(default=4, ge=1, le=9)
    wanted: list[Annotated[int, Field(ge=1, le=9)]] = Field(default=[2, 3, 6, 9], min_length=1, max_length=8)

    @model_validator(mode="after")
    def _inside(self):
        if max([self.start, *self.wanted]) > self.floors or self.start in self.wanted or len(set(self.wanted)) != len(self.wanted):
            raise ValueError("lift: each wanted floor once, inside the house, and not the floor where the lift stands")
        return self


class RingConfig(Strict):
    rule: Literal["remainder", "ring", "many"] = "remainder"


class Simulator(Strict):
    component: Literal["SamplingSimulator", "AttentionSimulator", "RetrievalPipelineSimulator", "AgentLoopFlow", "TrustBoundarySimulator",
                       "RoundRobinSimulator", "InterleavingSimulator", "DeadlockSimulator", "PageFaultSimulator", "HolBlockingSimulator",
                       "TlsHandshakeStepper", "UrlJourneySimulator", "TcpLifecycleSimulator",
                       "QueryPipelineStepper", "JoinMatchSimulator", "WindowFunctionStepper", "BPlusTreeSimulator", "IsolationTimeline",
                       "RateLimiterSimulator", "CorsPreflightSimulator", "TokenRotationSimulator", "EventLoopStarvationSimulator",
                       "SerializableStrategies", "TailLatencySimulator", "RollingUpdateFlow",
                       "KafkaPartitionSimulator", "LineCountBoard", "LiftSimulator", "KeyRing"]
    alt: str
    config: dict = Field(default_factory=dict)

    @model_validator(mode="after")
    def _config(self):
        if self.component == "AttentionSimulator":
            AttentionConfig.model_validate(self.config)
        elif self.component == "RetrievalPipelineSimulator":
            RetrievalConfig.model_validate(self.config)
        elif self.component == "AgentLoopFlow":
            AgentConfig.model_validate(self.config)
        elif self.component == "TrustBoundarySimulator":
            TrustConfig.model_validate(self.config)
        elif self.component == "RoundRobinSimulator":
            RRConfig.model_validate(self.config)
        elif self.component == "InterleavingSimulator":
            InterleavingConfig.model_validate(self.config)
        elif self.component == "DeadlockSimulator":
            DeadlockConfig.model_validate(self.config)
        elif self.component == "PageFaultSimulator":
            PageFaultConfig.model_validate(self.config)
        elif self.component == "QueryPipelineStepper":
            QueryPipelineConfig.model_validate(self.config)
        elif self.component == "WindowFunctionStepper":
            WindowConfig.model_validate(self.config)
        elif self.component == "BPlusTreeSimulator":
            BPlusTreeConfig.model_validate(self.config)
        elif self.component == "IsolationTimeline":
            IsolationConfig.model_validate(self.config)
        elif self.component == "RateLimiterSimulator":
            RateLimiterConfig.model_validate(self.config)
        elif self.component == "CorsPreflightSimulator":
            CorsConfig.model_validate(self.config)
        elif self.component == "TokenRotationSimulator":
            RotationConfig.model_validate(self.config)
        elif self.component == "EventLoopStarvationSimulator":
            StarvationConfig.model_validate(self.config)
        elif self.component == "SerializableStrategies":
            SerializableConfig.model_validate(self.config)
        elif self.component == "TailLatencySimulator":
            TailConfig.model_validate(self.config)
        elif self.component == "RollingUpdateFlow":
            RolloutConfig.model_validate(self.config)
        elif self.component == "KafkaPartitionSimulator":
            LagConfig.model_validate(self.config)
        elif self.component == "LineCountBoard":
            LineCountsConfig.model_validate(self.config)
        elif self.component == "LiftSimulator":
            LiftConfig.model_validate(self.config)
        elif self.component == "KeyRing":
            RingConfig.model_validate(self.config)
        return self


class TextBlock(Strict):
    text: Prose
    figure: Figure | None = None  # the picture beside this text (right on wide screens, below on phones)


class Analogy(Strict):
    text: Prose
    breaks: Prose  # REQUIRED: where this analogy breaks, so it never teaches something false
    figure: Figure | None = None


class Visual(Strict):
    intro: str | None = None
    figure: Figure | None = None
    simulator: Simulator | None = None
    predict: list[Predict] = Field(min_length=1, max_length=3)

    @model_validator(mode="after")
    def one_visual(self):
        if (self.figure is None) == (self.simulator is None):
            raise ValueError("visual needs exactly one of figure or simulator")
        return self


class Story(Strict):
    label: Literal["illustrative", "cited"]
    text: Prose
    source: Source | None = None

    @model_validator(mode="after")
    def cited_has_source(self):
        if self.label == "cited" and self.source is None:
            raise ValueError("a cited story needs a source")
        return self


class RealLife(Strict):
    use: Prose
    story: Story
    figure: Figure | None = None


class Deeper(Strict):
    """Optional depth, collapsed by default. No check may depend on it."""
    summary: str = Field(max_length=140)  # what's inside, shown on the closed toggle
    minutes: int = Field(ge=1, le=30)
    text: Prose


class Table(Strict):
    columns: list[str] = Field(min_length=2, max_length=4)
    rows: list[list[str]] = Field(min_length=1, max_length=8)

    @model_validator(mode="after")
    def widths(self):
        if any(len(r) != len(self.columns) for r in self.rows):
            raise ValueError("table row width differs from its columns")
        return self


class Reference(Strict):
    """Tier C card: up to 6 bullets or a small table."""
    intro: str | None = None
    bullets: list[str] = Field(default_factory=list, max_length=6)
    table: Table | None = None
    figure: Figure | None = None

    @model_validator(mode="after")
    def one_body(self):
        if bool(self.bullets) == bool(self.table):
            raise ValueError("reference needs bullets or a table, not both")
        return self


TODO_OWNER = "TODO(owner)"


class Signal(Strict):
    """One recognition clue: words in a problem statement -> the structure or pattern to think of."""
    when: str = Field(min_length=8, max_length=90)   # the clue, quoted from how problems are worded
    think: str = Field(min_length=3, max_length=60)  # the answer, a few words, no full sentence


# ── Active-loop additions for backend lessons (docs/curriculum/05a_FASTAPI_ACTIVE_LOOP_PLAN.md § 2, § 4) ──
MAX_ANNOTATED_LINES = 45
DOCS_HOSTS = ("fastapi.tiangolo.com", "starlette.dev", "www.starlette.io", "docs.pydantic.dev", "pydantic.dev",
              "docs.sqlalchemy.org",
              "redis.readthedocs.io", "redis.io", "www.python-httpx.org", "docs.python.org", "developer.mozilla.org",
              "www.rfc-editor.org", "datatracker.ietf.org", "anyio.readthedocs.io", "alembic.sqlalchemy.org")
# One shared request pipeline; every backend lesson says which stage it lives in.
LIFECYCLE_STAGES = ("server", "middleware", "routing", "dependencies", "validation", "handler", "transaction",
                    "serialization")


class AnnotatedLine(Strict):
    code: str = Field(max_length=MAX_CODE_COLS)
    note: str | None = Field(default=None, max_length=160)   # why this line exists


class AnnotatedExample(Strict):
    """Step 2: a complete worked example (domain A), read-only, with a note on the lines that need one."""
    title: str
    domain: str = Field(min_length=3, max_length=40)
    lines: list[AnnotatedLine] = Field(min_length=8, max_length=MAX_ANNOTATED_LINES)

    @model_validator(mode="after")
    def _noted(self):
        noted = sum(1 for ln in self.lines if ln.note)
        if noted * 3 < len(self.lines):
            raise ValueError(f"annotated_example: {noted} notes for {len(self.lines)} lines; need at least one per 3")
        return self


class DocsParam(Strict):
    name: str
    meaning: str = Field(max_length=120)


class DocsEntry(Strict):
    signature: str = Field(max_length=120)
    params: list[DocsParam] = Field(default_factory=list, max_length=6)
    gotcha: str | None = Field(default=None, max_length=160)
    url: str = Field(pattern=r"^https://")

    @field_validator("url")
    @classmethod
    def official(cls, v: str) -> str:
        host = v.split("/")[2]
        if host not in DOCS_HOSTS:
            raise ValueError(f"docs url host {host!r} is not on the official-docs list")
        if host == "pydantic.dev" and not v.startswith("https://pydantic.dev/docs/"):
            raise ValueError("pydantic.dev links must point into /docs/")
        return v


class DocsCard(Strict):
    """The Docs Drawer: exact signatures, so the learner reads the docs instead of asking a chatbot."""
    title: str
    as_of: str = Field(pattern=r"^\d{4}-\d{2}$")
    entries: list[DocsEntry] = Field(min_length=1, max_length=6)


class Labs(Strict):
    """Practice labs of a backend lesson: transfer (build, other domain) and review (debug the PR)."""
    transfer: str
    review: str


class Practice(Strict):
    """Bridge from a concept lesson to practice (optional; any track may use it).

    signals may be the literal placeholder "TODO(owner)": the owner writes them for the Core patterns.
    Leave out both signals and patterns for a plain link: 1-6 questions shown on the lesson, never a lock.
    Slug and pattern checks need the problem list and pattern index, so they live in scripts/validate_dsa.py.
    """
    signals: list[Signal] | Literal["TODO(owner)"] = []
    patterns: list[str] = Field(default_factory=list, max_length=4)   # pattern ids from content/patterns/<track>.yaml
    asked: list[str] = Field(min_length=1, max_length=6)      # problem slugs, easiest first (or [transfer, review] with labs)
    first: str                                                # the problem opened right after the lesson
    labs: Labs | None = None   # backend active loop: mastery needs the transfer lab to pass

    @model_validator(mode="after")
    def _shape(self):
        plain_link = not self.signals and not self.patterns and self.labs is None
        if not plain_link and not self.patterns:
            raise ValueError("practice.patterns needs 1-4 pattern ids when signals or labs are given")
        if not plain_link and isinstance(self.signals, list) and not 3 <= len(self.signals) <= 5:
            raise ValueError(f"practice.signals needs 3-5 clues (or {TODO_OWNER!r}), got {len(self.signals)}")
        if self.labs is not None:
            if self.labs.transfer == self.labs.review:
                raise ValueError("practice.labs.transfer and review must differ")
            if self.asked != [self.labs.transfer, self.labs.review]:
                raise ValueError("practice.asked for a lab lesson must be [labs.transfer, labs.review]")
            if self.first != self.labs.transfer:
                raise ValueError("practice.first for a lab lesson must equal labs.transfer")
        elif not plain_link and not 3 <= len(self.asked) <= 6:
            raise ValueError(f"practice.asked needs 3-6 slugs, got {len(self.asked)}")
        if self.first not in self.asked:
            raise ValueError(f"practice.first {self.first!r} must also be listed in practice.asked")
        if len(set(self.asked)) != len(self.asked) or len(set(self.patterns)) != len(self.patterns):
            raise ValueError("practice.asked / practice.patterns contain a duplicate")
        return self


# ── Lesson format v3.1 (PHASED_PLAN Phase 5; PEDAGOGY_GUIDE § 3.1) ──
# A scenario solved and traced line by line, then a different scenario for the learner to solve.
# The worked scenario's trace is generated at build time (scripts/build_lesson_traces.py) and kept
# next to the lesson as <slug>.trace.json; read_curriculum attaches it. The run checks (the trace is
# current, the solution passes every test, the starter fails one) need the runner, so they live in
# that script and in backend/tests/test_lesson_v3_1.py, not here.
MAX_SCENARIO_LINES = 32
MAX_STORY_WORDS = 90


class WalkNote(Strict):
    """One note on a line of the worked code: what to watch for when the trace reaches it."""
    line: int = Field(ge=1)
    note: str = Field(min_length=8, max_length=160)


class WorkedScenario(Strict):
    """Step: a scenario solved in code, with its trace. Different from the practice scenario's domain."""
    domain: str = Field(min_length=3, max_length=40)   # e.g. "support ticket refunds"
    story: Story                                       # D8: illustrative unless a public postmortem is cited
    goal: str = Field(min_length=10, max_length=160)   # what the code has to do, one sentence
    code: str                                          # a whole runnable file; the trace calls `entry`
    entry: str = Field(default="main", pattern=r"^[a-z_][a-z0-9_]*$")
    walkthrough: list[WalkNote] = Field(min_length=2, max_length=6)
    _trace: dict | None = PrivateAttr(default=None)    # read from <slug>.trace.json, never written in YAML

    @model_validator(mode="after")
    def _shape(self):
        lines = self.code.rstrip("\n").split("\n")
        _check_code(lines, "worked_scenario.code")
        if f"def {self.entry}(" not in self.code:
            raise ValueError(f"worked_scenario.code has no `def {self.entry}(`")
        marks = [w.line for w in self.walkthrough]
        if marks != sorted(set(marks)):
            raise ValueError("worked_scenario.walkthrough lines must go down the file, one note per line")
        if marks[-1] > len(lines):
            raise ValueError(f"worked_scenario.walkthrough line {marks[-1]} is past the end of the code")
        if any(not lines[m - 1].strip() for m in marks):
            raise ValueError("worked_scenario.walkthrough points at an empty line")
        return self


class ScenarioFunction(Strict):
    name: str = Field(pattern=r"^[a-z_][a-z0-9_]*$")
    params: list[str] = Field(default_factory=list, max_length=4)


class ScenarioTest(Strict):
    """One test, in the practical runner's shape: call the function with args, compare to expected."""
    name: str = Field(min_length=3, max_length=60)     # what the test checks, shown to the learner
    args: list
    expected: object

    @model_validator(mode="after")
    def _checks_something(self):
        # The practical runner treats expected None as "no expectation" and passes any answer,
        # so a scenario test that expects None would never fail. Return a real value instead.
        if self.expected is None:
            raise ValueError(f"practice test {self.name!r}: expected is null, which the runner treats as "
                             "'check nothing'; make the function return a real value such as a string")
        return self


class PracticeScenario(Strict):
    """Step: a different scenario the learner solves, with starter code, tests and hints."""
    domain: str = Field(min_length=3, max_length=40)
    story: Story
    task: Prose                                        # what to build, in plain words
    function: ScenarioFunction
    starter: str                                       # runs, and fails at least one test
    tests: list[ScenarioTest] = Field(min_length=2, max_length=6)
    hints: list[str] = Field(min_length=1, max_length=3)
    solution: str                                      # passes every test; never sent to the learner

    @model_validator(mode="after")
    def _shape(self):
        for where, code in (("starter", self.starter), ("solution", self.solution)):
            _check_code(code.rstrip("\n").split("\n"), f"practice_scenario.{where}")
            if f"def {self.function.name}(" not in code:
                raise ValueError(f"practice_scenario.{where} has no `def {self.function.name}(`")
            params = _def_params(code, self.function.name)
            if params is not None and params != list(self.function.params):
                raise ValueError(f"practice_scenario.{where}: `def {self.function.name}` takes {params}, "
                                 f"but function.params says {list(self.function.params)}")
        if self.starter.strip() == self.solution.strip():
            raise ValueError("practice_scenario.starter is the solution")
        names = [t.name for t in self.tests]
        if len(set(names)) != len(names):
            raise ValueError("practice_scenario.tests share a name")
        if len(set(self.hints)) != len(self.hints):
            raise ValueError("practice_scenario.hints: two hints are the same")
        if any(len(h) > 200 for h in self.hints):
            raise ValueError("practice_scenario.hints: keep each hint under 200 characters")
        return self


def _def_params(code: str, name: str) -> list[str] | None:
    """The positional parameter names of `def name(...)` in code, or None if the code doesn't parse."""
    import ast
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return None
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef) and node.name == name:
            return [a.arg for a in node.args.posonlyargs + node.args.args]
    return None


def _check_code(lines: list[str], where: str) -> None:
    if len(lines) > MAX_SCENARIO_LINES:
        raise ValueError(f"{where}: {len(lines)} lines (max {MAX_SCENARIO_LINES}); a scenario, not a project")
    wide = [i for i, ln in enumerate(lines, 1) if len(ln) > MAX_CODE_COLS]
    if wide:
        raise ValueError(f"{where}: line {wide[0]} is over {MAX_CODE_COLS} columns")
    if any("\t" in ln for ln in lines):
        raise ValueError(f"{where}: use spaces, not tabs")


class LessonV3(Strict):
    id: str = Field(pattern=r"^[a-z0-9]+-m\d+-[a-z0-9-]+$")
    track: str
    module: str
    title: str = Field(max_length=90)
    summary: str = Field(max_length=220)
    tier: Literal["A", "B", "C"]
    level: Level
    fast_track: bool = False
    position: int = Field(ge=1)
    minutes: int = Field(ge=1, le=MAX_CORE_MINUTES)
    prereqs: list[str] = Field(default_factory=list)
    see_also: list[str] = Field(default_factory=list)
    legacy_ids: list[str] = Field(default_factory=list)
    as_of: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}$")
    sources: list[Source] = Field(min_length=1)

    # Tier A / B: the 10-step arc.
    question: str | None = None
    idea: TextBlock | None = None
    analogy: Analogy | None = None
    example: TextBlock | None = None
    visual: Visual | None = None
    real_life: RealLife | None = None
    engineer_note: str | None = None
    # Tier C.
    reference: Reference | None = None
    # All tiers.
    checks: list[Check] = Field(min_length=1, max_length=2)
    deck: list[Card] = Field(min_length=1, max_length=6)
    resources: list[Resource] = Field(min_length=1, max_length=MAX_RESOURCES)
    deeper: Deeper | None = None
    practice: Practice | None = None  # concept → practice bridge (DSA concept lessons require it)
    # Backend active loop (optional; old lessons unaffected). Steps 1-2 of the loop live here, 3-4 in `practice.labs`.
    lifecycle: Literal["server", "middleware", "routing", "dependencies", "validation", "handler", "transaction",
                       "serialization"] | None = None
    lifecycle_note: str | None = None
    annotated_example: AnnotatedExample | None = None
    docs_card: DocsCard | None = None
    # Lesson format v3.1 (optional until a lesson opts in with format: v3.1).
    format: Literal["v3", "v3.1"] = "v3"
    worked_scenario: WorkedScenario | None = None
    practice_scenario: PracticeScenario | None = None

    def core_text(self) -> list[tuple[str, str]]:
        """(where, prose) for everything a learner reads in the core, in order."""
        out: list[tuple[str, str]] = []
        if self.question:
            out.append(("question", self.question))
        if self.idea:
            out.append(("idea", self.idea.text))
        if self.analogy:
            out += [("analogy", self.analogy.text), ("analogy.breaks", self.analogy.breaks)]
        if self.example:
            out.append(("example", self.example.text))
        if self.visual and self.visual.intro:
            out.append(("visual.intro", self.visual.intro))
        if self.real_life:
            out += [("real_life.use", self.real_life.use), ("real_life.story", self.real_life.story.text)]
        if self.engineer_note:
            out.append(("engineer_note", self.engineer_note))
        if self.reference:
            out += [("reference.intro", self.reference.intro or "")] + [("reference.bullet", b) for b in self.reference.bullets]
        return out

    def pictures(self) -> int:
        blocks = [self.idea, self.analogy, self.example, self.real_life, self.reference]
        n = sum(1 for b in blocks if b is not None and b.figure is not None)
        return n + (1 if self.visual else 0)

    def _v3_1_contract(self) -> None:
        """Format v3.1: tier A and B lessons need a worked scenario and a practice scenario in another domain."""
        w, p = self.worked_scenario, self.practice_scenario
        if self.format == "v3":
            if w or p:
                raise ValueError(f"{self.id}: worked_scenario and practice_scenario need format: v3.1")
            return
        if self.tier == "C":
            if p is not None:
                raise ValueError(f"{self.id}: tier C keeps its short shape; practice_scenario is for tier A/B")
        elif w is None or p is None:
            raise ValueError(f"{self.id}: a tier {self.tier} v3.1 lesson needs worked_scenario and practice_scenario")
        if w and p and w.domain.strip().lower() == p.domain.strip().lower():
            raise ValueError(f"{self.id}: the practice scenario must be a different domain from the worked one")
        for where, block in (("worked_scenario", w), ("practice_scenario", p)):
            if block is None:
                continue
            if block.story.label == "illustrative" and block.story.source is not None:
                raise ValueError(f"{self.id}: {where}.story is illustrative; a story with a source is cited")
            if words(block.story.text) > MAX_STORY_WORDS:
                raise ValueError(f"{self.id}: {where}.story has {words(block.story.text)} words (max {MAX_STORY_WORDS})")
            check_paragraphs(block.story.text, f"{self.id} {where}.story")
        if p:
            check_paragraphs(p.task, f"{self.id} practice_scenario.task")

    @model_validator(mode="after")
    def teaching_contract(self):
        if not self.id.startswith(f"{self.module}-"):
            raise ValueError(f"{self.id}: id must start with its module id {self.module}")
        arc = {"question": self.question, "idea": self.idea, "analogy": self.analogy, "example": self.example,
               "visual": self.visual, "real_life": self.real_life, "engineer_note": self.engineer_note}
        if self.tier in ("A", "B"):
            missing = [k for k, v in arc.items() if v is None]
            if missing:
                raise ValueError(f"{self.id}: tier {self.tier} needs every arc step; missing {missing}")
            if self.reference is not None:
                raise ValueError(f"{self.id}: reference is for tier C only")
        else:
            if self.reference is None:
                raise ValueError(f"{self.id}: tier C needs a reference card")
            extra = [k for k in ("question", "idea", "analogy", "example", "visual", "real_life") if arc[k] is not None]
            if extra:
                raise ValueError(f"{self.id}: tier C keeps its short shape; remove {extra}")

        if self.tier == "A":
            if self.visual.simulator is None:
                raise ValueError(f"{self.id}: tier A needs an interactive simulator")
            if not 4 <= len(self.deck) <= 6:
                raise ValueError(f"{self.id}: tier A needs 4–6 interview cards")
            if not {"core", "why", "tradeoff"} <= {c.level for c in self.deck}:
                raise ValueError(f"{self.id}: tier A deck needs core, why and tradeoff cards")
        elif self.tier == "B" and len(self.deck) > 3:
            raise ValueError(f"{self.id}: tier B keeps at most 3 interview cards")
        elif self.tier == "C" and len(self.deck) > 2:
            raise ValueError(f"{self.id}: tier C keeps at most 2 interview cards")

        if self.engineer_note and sentences(self.engineer_note) > MAX_ENGINEER_NOTE_SENTENCES:
            raise ValueError(f"{self.id}: engineer_note has more than {MAX_ENGINEER_NOTE_SENTENCES} sentences")

        for where, text in self.core_text():
            check_paragraphs(text, f"{self.id} {where}")
        if self.deeper:
            check_paragraphs(self.deeper.text, f"{self.id} deeper")

        core_words = sum(words(t) for _, t in self.core_text())
        if math.ceil(core_words / READING_WPM) > MAX_CORE_MINUTES:
            raise ValueError(f"{self.id}: core is {core_words} words, over {MAX_CORE_MINUTES} minutes; split the lesson")
        if self.tier in ("A", "B"):
            before_first_guess = sum(words(t) for w, t in self.core_text() if w.split(".")[0] in ("question", "idea", "analogy", "example"))
            if before_first_guess > EARLY_WIN_WORDS:
                raise ValueError(f"{self.id}: {before_first_guess} words before the first guess (max {EARLY_WIN_WORDS})")
            need = math.ceil(core_words / WORDS_PER_PICTURE)
            if self.pictures() < need:
                raise ValueError(f"{self.id}: {self.pictures()} pictures for {core_words} words; need {need} (one per {WORDS_PER_PICTURE})")

        if self.lifecycle_note is not None:
            if not self.lifecycle:
                raise ValueError(f"{self.id}: lifecycle_note requires lifecycle")
            if words(self.lifecycle_note) > 25:
                raise ValueError(f"{self.id}: lifecycle_note has {words(self.lifecycle_note)} words (max 25)")

        if sum(1 for c in self.checks if c.typed is not None) > 1:
            raise ValueError(f"{self.id}: at most one typed check is allowed per lesson")

        if self.annotated_example or self.docs_card or (self.practice and self.practice.labs):
            if self.track != "backend":
                raise ValueError(f"{self.id}: annotated_example, docs_card and practice.labs are for the backend track")
            loop = [self.lifecycle, self.annotated_example, self.docs_card, self.practice and self.practice.labs]
            if not all(loop):
                raise ValueError(f"{self.id}: a backend active-loop lesson needs lifecycle, annotated_example, docs_card and practice.labs together")
            if self.tier == "C":
                raise ValueError(f"{self.id}: the active loop is for tier A/B lessons")

        self._v3_1_contract()

        for value in _strings(self.model_dump()):
            if RASTER.search(value):
                raise ValueError(f"{self.id}: raster image reference {value!r}; use a coded figure")
        return self


def _strings(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for v in node.values():
            yield from _strings(v)
    elif isinstance(node, list):
        for v in node:
            yield from _strings(v)


class CueCard(Strict):
    elevator_pitch: str
    pillars: list[str] = Field(min_length=3, max_length=4)
    tradeoffs: list[str] = Field(min_length=1)
    candidate_trap: str


class TrackModule(Strict):
    id: str = Field(pattern=r"^[a-z0-9]+-m\d+$")
    folder: str
    title: str
    summary: str
    position: int
    cue_card: CueCard


class TrackFile(Strict):
    track: str
    citadel_id: str
    modules: list[TrackModule] = Field(min_length=1)
