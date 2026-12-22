# ApexCaliber Pedagogy Guide (Curriculum v3)

> **Audience:** anyone (human or agent) authoring, migrating, rendering, or validating a concept lesson.
> **Status:** proposed on 7 Dec 2026 and awaiting owner approval ([MASTER_PLAN § 6](./MASTER_PLAN.md)). Nothing here is implemented yet.
> **Scope:** concept lessons for the GenAI, OS & Linux, Networking, DBMS, Backend, Infrastructure, and DSA-foundation tracks. Runnable DSA, SQL, and Python problems keep `docs/CONTENT_GUIDE.md` and `backend/app/content_schema.py`, extended as each sprint says.

---

## 1. Teaching principles

1. **Bottom-up, machine-checked.** A lesson may only *require* ideas taught earlier: in its own track, or in a track earlier in the [track order](./MASTER_PLAN.md#4-track-order-used-by-the-cross-track-prereqs-rule). Anything later is a `See also` link.
2. **Mechanism before vocabulary.** Every concept answers three questions: *what problem does this solve?*, *how does it actually work?*, and *where does it break?* Definitions come after the learner has seen the mechanism.
3. **Speakable understanding.** Interview cards train the learner to *say* the answer in 15 and 45 seconds, and show the weak textbook answer to avoid.
4. **Predict before reveal.** Every flagship (Tier A) lesson asks the learner to commit to a prediction before the simulator shows the outcome.
5. **Honesty.** No fabricated incidents, metrics, or company names. Scenarios are labelled `Illustrative Scenario` unless a verified public postmortem is cited. Version-sensitive claims carry an "as of" date.
6. **Proportion.** Tier A is the deep treatment, used for at most 4 concepts per track. Most concepts are Tier B or C. A one-line fact never gets a story.
7. **No coding puzzles outside DSA and SQL.** OS, Networking, GenAI, Backend, and Infra teach through simulators, diagrams, command-scenario cards, and interview decks, not LeetCode-style functions.

---

## 2. Content layout and IDs

```
content/
  schema/                    # Zod schemas (single source of truth) + generated JSON Schema
  aliases.yaml               # old_id -> new_id for lessons, questions, worlds (never deleted)
  tracks.yaml                # track order, display names, citadel_id mapping, counters derived
  genai/
    track.yaml               # modules (id, title, position, summary)
    m1-llm-foundations/
      tokenization.lesson.yaml
      sampling.lesson.yaml
      diagrams/              # .mmd and .dbml sources referenced by lessons
  os/ …  networking/ …  dbms/ …  backend/ …  infra/ …  dsa/ …
  questions/                 # existing runnable problems (unchanged layout)
  curriculum.json            # existing world/question index; gains `archived` flags (Sprint 0)
  learning_paths.yaml        # LEGACY: read until each track migrates, then emptied per track
```

- **Lesson ID:** `<track>-m<module>-<slug>`, for example `os-m3-race-conditions` or `genai-m1-tokenization`. Kebab-case, URL-safe, stable once published.
- **Concept key** (for ownership): a short slug such as `http-versions` or `sql-injection`. A lesson that teaches a concept declares `owns: [concept-key]`. The validator enforces one owner per key.
- **Aliases:** when a legacy lesson is migrated (e.g. `os-race` → `os-m3-race-conditions`), the old ID goes into `aliases.yaml`. The seed rewrites progress rows to the new ID inside one transaction, and the router redirects `/lesson/os-race`.
- **Archive, don't delete:** a world or question that leaves the curriculum gets `archived: true` with `archived_reason`. It is hidden from lists, search, and counters. Its rows and progress stay, and its URL redirects to the replacement (or to the track page).

---

## 3. Lesson schema (YAML, validated by Zod)

Fields shared by every tier:

```yaml
id: os-m3-race-conditions
track: os
module: m3-sync-deadlocks-ipc
title: Race conditions & critical sections
tier: A                      # A | B | C
position: 1
owns: [race-condition, critical-section]
prereqs: [os-m2-process-vs-thread]   # same track or earlier track only
see_also: [dbms-m7-isolation-levels] # free direction, never required knowledge
legacy_ids: [os-race]                # mirrored into content/aliases.yaml
as_of: 2026-12                       # required when the lesson has version-sensitive claims
sources:                             # at least 1 for A/B; primary sources preferred
  - title: "OSTEP — Concurrency: An Introduction"
    url: https://pages.cs.wisc.edu/~remzi/OSTEP/threads-intro.pdf
```

### Tier A (flagship): required blocks, in render order

```yaml
scenario:
  label: illustrative          # illustrative | cited
  # if cited: source: {title, url} pointing to a verified public postmortem
  text: >-                     # 3–4 sentences, no company names when illustrative
analogy:
  text: …
  breaks: …                    # REQUIRED "Where This Analogy Breaks"
mechanics:                     # first-principles explanation, short paragraphs
  - …
diagram:                       # optional extra visual: mermaid | dbml | flow
  kind: mermaid
  src: diagrams/race-sequence.mmd
  alt: "Two threads read 0 before either writes, so both write 1."
simulator:
  component: InterleavingSimulator   # registered React component name
  config: { … }                       # serializable props only
  predict:                            # REQUIRED for Tier A (Predict-Before-Reveal)
    - prompt: "Both threads read count=0. What is the final count?"
      choices: ["0", "1", "2"]
      answer: 1
      reveal: "Both wrote 0+1. The second write overwrote the first."
deck:                          # 4–6 cards, escalating
  - level: core                # core | why | tradeoff | scale
    question: What is a race condition?
    weak: "When two threads run at the same time."   # Weak Textbook Answer
    s15: …                     # 15-second answer
    s45: …                     # 45-second speakable answer
check:                         # at least 1 concept check (multiple choice, explained)
  - prompt: …
    choices: […]
    answer: 2
    explanation: …
```

### Tier B

`analogy` (with `breaks`) + exactly one `diagram` (Mermaid or DBML) + ≥ 1 `check` + exactly 3 `flashcards` (same card shape as `deck`: `question`, `weak`, `s15`, `s45`). An optional `simulator` is allowed (decision D5); if present, it must include `predict`.

### Tier C

`reference` (a scannable card: up to 6 bullets, or a small table) + 1–2 `flashcards`. **No** `scenario`, no analogy requirement, and no simulator.

### Command Scenario Card (OS M6, Networking debugging)

```yaml
command_cards:
  - situation: "API pods are slow; disk alerts firing."
    command: "df -h /var/lib/docker"
    output: |                  # simulated output, clearly labelled
      Filesystem  Size  Used Avail Use% Mounted on
      /dev/nvme0n1p2  100G  97G  3.0G  98% /
    read_it: "Use% 98 → writes will start failing; check `du -sh` on the largest dirs next."
```

The output is **simulated**: no real shell, no sandbox.

### Mapping legacy `LessonBody` → v3

| Legacy field (`backend/app/lesson_schema.py`) | v3 field | Note |
| :--- | :--- | :--- |
| `situation` | `scenario.text` (Tier A) or dropped (B/C) | Label as `illustrative` |
| `explanation` | `mechanics` | Split into short paragraphs |
| `terms[]` | `reference` (Tier C) or inline glossary | |
| `worked_example` / `second_example` (+ `_prompt`) | `simulator.predict` or `check` | Second-setting prompts become predictions |
| `misconception` | `analogy.breaks`, or a `deck` card with `level: why` | |
| `visual` (race / join / model tracks) | `simulator` config | The step-through models already behave like simulators |
| `checks[]` (≥ 2) | `check[]` | Keep; Tier A needs ≥ 1 plus `predict` |
| `stories[]` (StoryDeck 2 AM BUG / Wrong Pattern / Clean Win) | `scenario` (at most one) | Remove company names unless cited; keep the strongest one |
| `sources[]` | `sources[]` (with titles) | |

---

### 3.1 Lesson format v3.1: worked and practice scenarios (Phase 5, 16 Dec 2026)

A v3 lesson opts in with `format: v3.1` and adds two steps after "In real life". The schema is
`backend/app/curriculum_schema.py` (`WorkedScenario`, `PracticeScenario`); the golden lessons are
`dsa-m0-references`, `genai-m6-tool-calling-loop`, `dbms-m3-sql-injection` and
`backend-m8-idempotency-keys`.

- **`worked_scenario`** (tier A, B or C): `domain`, `story` (`illustrative`, or `cited` with a
  `source`), `goal`, `code` (a whole program, at most 32 lines of 64 columns, spaces only),
  `entry` (the function to run, default `main`) and `walkthrough` (2 to 6 `{line, note}`, going
  down the file). The trace is not written by hand: `scripts/build_lesson_traces.py` runs the code
  with the trace engine and saves `<slug>.trace.json` beside the lesson (`--check` fails when a
  trace is stale). The lesson page plays it with the question page's trace player.
- **`practice_scenario`** (tier A and B only, required there): a different `domain`, `story`,
  `task`, `function` (`name`, `params`, which must match the `def` in the code), `starter` (runs
  and fails at least one test), 2 to 6 named `tests` (each with a real `expected`; `null` is refused because
  the runner reads it as "check nothing"), 1 to 3 different `hints` under 200
  characters, and `solution` (passes every test, never sent to the learner). The learner's code
  runs in the browser first, else `POST /api/lessons/{id}/practice-run`. Practice runs are not
  recorded and don't count toward mastery yet.
- Story at most 90 words; story and task paragraphs at most 3 sentences; `prose_check.py` reads
  them with the teaching text. Scenario text does not count toward the lesson's minutes.

## 4. Interview deck rules

- 4–6 cards for Tier A, escalating **Core → Why → Trade-off → Scale**. At least one card at each of `core`, `why`, and `tradeoff`. `scale` is optional when the concept has no scale dimension.
- **Weak Textbook Answer:** a plausible but shallow answer, as a nervous candidate would say it. It must be wrong *by omission*, not absurd.
- **15-second answer:** at most 45 words, one claim plus one mechanism.
- **45-second answer:** at most 130 words. Mechanism → example → trade-off. It must be speakable: no tables, no code blocks, and no more than one inline identifier per sentence.
- Validator limits: `s15` ≤ 45 words, `s45` ≤ 130 words, and `weak` must not repeat `s15`.

---

## 5. Diagrams and visuals

**Allowed:** Mermaid (sequence, flowchart, state, class), DBML (schemas only), the in-house `FlowDiagram` (below), other coded figures (vector plot, token strip, bars, and short code snippets of at most 16 lines × 64 characters, shown as real selectable text), React Flow for draggable canvases, and coded simulators.
**Forbidden for technical diagrams:** raster images (`.png/.jpg/.webp/.gif`), AI-generated images, and hand-drawn SVG. The validator fails on any raster reference inside `content/<track>/`.

**Mermaid (`MermaidDiagram`)**
- Pin the exact `mermaid` version in `package.json` (11.x was current when this was written; record the installed version in this file when added). Lazy-load with `import('mermaid')` on first use.
- `initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables })`, with `themeVariables` built from § 6, plus scoped CSS overrides for `.note`, `.messageText`, `.edgeLabel`, and `.labelBkg`.
- Unique render ID per mount (`useId()`-derived, sanitized). Never reuse an ID across React 19 Strict Mode double-mounts.
- A wide diagram scrolls horizontally inside its own `overflow-x: auto` container with a minimum readable width. It never scales down to fit a 390 px viewport.
- Every diagram has an `alt` text summary rendered as visually hidden text next to the SVG.

**DBML (`DbmlSchema`)**: parsed at validate/build time with `@dbml/core` into normalized JSON, then rendered with React Flow custom nodes. No Graphviz. Cardinality is shown with labels and markers.

**`FlowDiagram` (in-house, amended 9 Dec 2026 after the owner approved the GenAI visual direction, 01_GENAI § 6b)**
- Data-driven SVG computed from the lesson file (`kind: flow`, 2–6 nodes, labelled edges); no layout library, so not "hand-drawn". Row when wide, column on phones.
- One `motion` per figure: `dashes` (lines flow: a pipeline or loop), `dot` (one dot walks the edges in order: one request), `draw` (lines draw in once on first view, with Replay).
- Loops pause off screen and have a Pause button. `prefers-reduced-motion: reduce` → nothing moves; edges show numbered badges, and a screen-reader list states every edge in words.
- Never rely on color alone: every state has an icon and a text label.
- React Flow stays an option for draggable canvases (schemas, packet sandboxes) if a later sprint needs one.

**`SystemDiagram` (in-house, 23 Dec 2026, asked for by the owner: "it should not look like coded")**

For a system with recognisable parts and a request that travels through it (`kind: system`). Use `flow` for a chain of ideas or steps.

- **Shape says what a part is.** Eleven drawn models: `phone`, `laptop`, `server`, `balancer`, `database`, `cache`, `queue`, `worker`, `storage`, `edge` (CDN), `service` (someone else's company). They are one shared set in `SystemParts.tsx`. A lesson only names the type and never brings its own drawing, so the rule against hand-drawn SVG in lessons still holds.
- **Colour only says what is happening:** green = in use now, amber = busy, red = not working. Busy and not working also have a badge and words.
- **The learner sets the pace:** Next, Back, or Play. A message travels once and nothing loops. The new state shows when the message arrives. Under reduced motion it shows at once.
- **One thing at a time:** at most 7 steps, 2 sentences each, 130 words for the whole picture. Parts that are not in the step go dim.
- **Positions** are `at: [column, row]`, up to 4 × 3. A narrow screen swaps columns and rows. A dotted line (`later: true`) means "after the person has the answer".
- `appears: n` brings a part in at step n; `set` changes a state, a small text (`tag`) or the number of cards (`fill`) and stays until it is changed again.

Why like this: people learn better when a moving picture comes in parts they start themselves, when the important part is marked, and when words stand next to what they describe (Mayer, *Multimedia Learning*: segmenting, signaling, spatial contiguity). Looks studied: IcePanel "Flows" (step through one path on a full picture) and samwho.dev "Load Balancing" (moving requests).

**Simulators**: deterministic, seeded, and user-paced (Step / Play / Reset). They pause when off-screen, honor reduced motion, are fully keyboard operable, and announce their state through an `aria-live` region.

---

## 6. Theme token map (runtime source: `frontend/src/index.css`, 7 Dec 2026)

Diagrams must read CSS variables at render time (`getComputedStyle(document.documentElement)`) rather than hardcoding hex values. The values below are a record of the current tokens, not a new palette. Diagram containers sit inside a `[data-zone='night']` / `.stage` zone, which forces the dark tokens in both app themes (per the existing invariant).

| Role | CSS variable | Dark / night-zone value | Mermaid `themeVariables` | React Flow / DBML use |
| :--- | :--- | :--- | :--- | :--- |
| Canvas | `--surface-0` | `#070908` | `background` | Flow background |
| Node / panel fill | `--surface-1` | `#0F1311` | `primaryColor`, `mainBkg`, `actorBkg` | Table node body |
| Raised fill (header, note) | `--surface-2` | `#141A17` | `secondaryColor`, `noteBkgColor`, `labelBackground` | Table header row |
| Hover / selected | `--surface-3` | `#1B231F` | `tertiaryColor` | Selected node |
| Hairline border | `--line` | `rgba(255,255,255,0.08)` | `primaryBorderColor`, `actorBorder`, `noteBorderColor` | Node border |
| Strong line / edges | `--line-strong` | `rgba(255,255,255,0.16)` | `lineColor`, `signalColor` | FK edges (idle) |
| Primary text | `--text-1` | `#F4F6F5` | `primaryTextColor`, `actorTextColor`, `noteTextColor`, `signalTextColor` | Labels |
| Secondary text | `--text-2` | `#8E9893` | `secondaryTextColor` | Column types |
| Code text | `--code` | `#E4ECE8` | — | Column names (mono) |
| Primary accent (emerald) | `--accent-primary` / `--study-accent` | `#00F59B` | `activationBorderColor`, highlights | Active packet, PK marker |
| Reward / warning (amber) | `--reward` / `--color-amber` | `#F59E0B` | `critBkgColor` (sparingly) | Contention, "waiting" state |
| Compare (sky) | `--viz-compare` | `#38BDF8` | — | Read / in-flight |
| Target / error (red) | `--viz-target` | `#F87171` | `errorBkgColor` | Lost update, dropped packet |
| Track accent | `--accent-<citadel>` | e.g. `--accent-os-concurrency` `#FB923C` | — | Small cues only |

Fonts: `--font-sans` (Inter) for labels and `--font-mono` (JetBrains Mono) for identifiers. Mermaid `fontFamily` comes from `--font-sans`.

> **Known drift:** `DESIGN.md` and the `.agents/rules/01` palette describe *Cobalt Studio*, but the runtime CSS is obsidian/emerald. Diagrams follow the runtime. The design docs will be reconciled in the UI pass ([MASTER_PLAN D1](./MASTER_PLAN.md#5-decisions--deviations-owner-should-confirm)).

---

## 7. Accessibility rules (all tiers)

- Body text ≥ 16 px, measure ≤ 75ch. Diagram labels ≥ 12 px at 100% zoom.
- Contrast: text ≥ 4.5:1 against its fill (check `--text-2` on `--surface-2` for diagram notes).
- Color is never the only signal; pair it with an icon, a pattern, or a label.
- `prefers-reduced-motion`: animations are removed or replaced by stepped states. No auto-play anywhere.
- Every interactive element is reachable by keyboard and has a visible focus ring; hit targets are ≥ 44 px on mobile.
- Each diagram and simulator has a text alternative (`alt` summary, or a narrated step log).
- No horizontal page scroll at 390 px. Wide content scrolls inside its own container.

---

## 8. Validator & seed contract

`scripts/validate-curriculum.ts` (Node, run in CI next to `scripts/validate_content.py`) **fails** on:

1. Invalid Mermaid (parsed with `mermaid.parse` under jsdom; confirm in Sprint 0 that every diagram type used parses headless) or invalid DBML (`@dbml/core` parser).
2. A `prereqs` entry that is missing or unknown, a cycle, a reference to a later track (order in `MASTER_PLAN § 4`), or a reference to a later module inside the same track.
3. A Tier A lesson without `simulator.predict`, without `analogy.breaks`, or with a deck outside 4–6 cards.
4. Any flashcard or deck card missing `weak`, `s15`, or `s45`; word limits exceeded.
5. A `scenario` with `label: illustrative` that names a real company or product incident, or a `label: cited` scenario without `source.url`.
6. More than 4 Tier A lessons in a track.
7. Any raster image reference (`.png/.jpg/.jpeg/.gif/.webp/.avif`) in lesson content.
8. Two lessons declaring `owns:` for the same concept key.
9. An ID in `aliases.yaml` that points to a missing target, or an alias chain (A→B→C must be flattened).
10. Version-sensitive keywords (GIL, free-threaded, QUIC, TLS 1.3, PGlite, MCP, OWASP) in a lesson with no `as_of`.

**Seed contract** (Python, extends `content_loader` / `learning_paths`):
- Idempotent: two runs give identical rows. Compare a table-by-table hash in a test.
- Supports `--dry-run`, which prints planned inserts, updates, archives, and alias rewrites and exits without writing.
- Never hard-deletes a row that has progress. It archives instead.
- Counters (`n/m` per track or module) are computed from active, non-archived rows. The frontend reads them from the API and never hardcodes them.
- Takes a JSON backup (`backup_manager.dump`) before any non-dry-run migration.

---

## 9. Proposed agent rules & skills (NOT created; awaiting approval)

Location follows the existing convention: `.agents/rules/` and `.agents/skills/`.

| Proposed file | Type | Trigger | Content |
| :--- | :--- | :--- | :--- |
| `.agents/rules/06-curriculum-invariants.md` | rule, `always_on` for `content/**` | Editing lesson content | Single source of truth; tier minimums; illustrative-scenario rule; no raster images; ownership matrix; `as_of` on version-sensitive claims |
| `.agents/rules/07-diagram-rendering.md` | rule, globs `frontend/src/components/curriculum/**` | Diagram/simulator code | Mermaid config (strict, base, token map, unique IDs, lazy); React Flow rules; reduced motion; no color-only meaning |
| `.agents/skills/apex-curriculum-sprint/SKILL.md` | skill | Running any v3 sprint | Read MASTER_PLAN → sprint blueprint → STOP gates → dry-run → one commit per module → DoD checklist → update MASTER_PLAN |
| `.agents/skills/apex-lesson-author/SKILL.md` | skill | Authoring/migrating a lesson | Tier templates, deck word limits, analogy-breaks checklist, source-quality ladder (spec/RFC/official docs > textbooks > reputable engineering blogs) |
| Update `.agents/skills/apex-story-and-curriculum/SKILL.md` | edit | — | Its "3–4 StoryDeck production stories per topic" rule conflicts with v3 (one labelled scenario, Tier A only). Mark it superseded for concept lessons; it stays valid for DSA question stories until Sprint 6 |

---

## 10. Reference shelf (primary sources first)

- **OS:** *Operating Systems: Three Easy Pieces* (Arpaci-Dusseau), https://pages.cs.wisc.edu/~remzi/OSTEP/ · Silberschatz, *Operating System Concepts* · `man7.org` Linux man pages (`epoll(7)`, `signal(7)`, `proc(5)`, `cgroups(7)`, `namespaces(7)`) · Python docs: `threading`, `asyncio`, free-threading HOWTO, PEP 703 / PEP 779.
- **Networking:** RFC 9293 (TCP), RFC 9000 (QUIC), RFC 9114 (HTTP/3), RFC 9113 (HTTP/2), RFC 9110 (HTTP semantics), RFC 8446 (TLS 1.3, incl. § 8 on 0-RTT replay), RFC 1034/1035 (DNS), RFC 2131 (DHCP), MDN HTTP docs.
- **Databases:** PostgreSQL documentation (MVCC, isolation, indexes, `EXPLAIN`, page layout), *Use The Index, Luke* (https://use-the-index-luke.com/), Kleppmann, *Designing Data-Intensive Applications*, Redis docs (eviction, caching patterns).
- **Backend:** FastAPI docs (async, dependencies, testing), Starlette/Uvicorn docs, OWASP Cheat Sheet Series (CSRF, XSS, Session, JWT, REST), OAuth 2.0 (RFC 6749) and OAuth 2.0 Security BCP (RFC 9700), MDN CORS.
- **GenAI:** OWASP Top 10 for LLM Applications (2025, and check the 2026 revision), OWASP Top 10 for Agentic Applications (Dec 2025), Model Context Protocol specification (current revision 2026-07-28), RAGAS docs, original papers (Attention Is All You Need; LoRA; QLoRA; DPO; PagedAttention/vLLM; Lost in the Middle; RRF, Cormack et al. 2009).
- **Tools:** mermaid.js.org, reactflow.dev, dbml.dbdiagram.io, pglite.dev.
