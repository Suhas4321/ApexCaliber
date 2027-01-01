# ApexCaliber — UI/UX Plan & Design Direction

> **Status (9 Dec 2026):** UI-0 to UI-4 signed off; System Design screen done (owner's own docs-style layout). UI-2 is merged into `main`; the rest is in PR #1 (`feat/content-ui-redesign`). Next: content, one topic at a time (MASTER_PLAN). UI-6 landing page comes last, after the content.
> **Read with:** [`/PRODUCT.md`](../../PRODUCT.md) (who it's for, journey, vocabulary) · [`docs/curriculum/MASTER_PLAN.md`](../curriculum/MASTER_PLAN.md) (curriculum sprints) · [`docs/curriculum/PEDAGOGY_GUIDE.md`](../curriculum/PEDAGOGY_GUIDE.md) (lesson schema, diagrams).
> **Supersedes for UI decisions:** `DESIGN.md` (will be rewritten in UI-1), `UX-CONTRACT.md` (rewritten in UI-2, 8 Dec 2026), `.agents/rules/01–05` palette sections, and the UI docs listed in MASTER_PLAN § 8 "Left for the UI pass".

---

## 0. How to use this document

- Each phase in § 10 is a self-contained work item. Start a phase by reading § 1 (what's wrong), the phase's section, and § 9 (which skill to use when).
- Each phase ends with **screenshots at 1440 px and 390 px, light and dark, reduced motion**, plus owner approval. A build passing is not "done".
- Content work (Python for DSA, GenAI, OS…) runs on the curriculum track, one topic at a time, **after** UI-4 gives lessons their new home.

---

## 1. Audit: what the app does today (inspected live on 8 Dec 2026 + code)

Inspected in the built-in browser at `http://127.0.0.1:8010` (production build served by FastAPI) at 1440×900 and 375×812, signed in, and cross-checked against `frontend/src`.

### 1.1 Information architecture & naming

| # | Finding | Evidence |
| :--- | :--- | :--- |
| IA-1 | **Too many names for the same things.** Citadel, track, pillar, world, topic, sandbox, drop, lab, concept, lesson, trace, studio, telemetry | Home shows "Engineering Tracks", "Interview Prep Balance" (4 pillars), "Track Sandboxes", "Reference Modules", "Current Trace"; sidebar shows "Studio", "Telemetry" |
| IA-2 | **Two competing groupings on one page.** Home shows 4 "pillars" (Python & DSA, Core CS, OOP & LLD, AI & HLD) *and* 8 tracks | `/app` "Interview Prep Balance" vs "Engineering Tracks" |
| IA-3 | **Same track listed twice in the sidebar** ("Python & DSA" and "Python & Data") with unclear difference | Sidebar → Studio submenu |
| IA-4 | **Three routes per track** (`/citadel/:id`, `/learn/:id`, `/world/:id`) plus `/curriculum`; `/app` and `/citadel/:id` render the same `Dashboard` component | `frontend/src/main.tsx` |
| IA-5 | **System Design lives in a different shell** (hamburger + its own left curriculum + right outline + in-page steps + a "Steps (01/04)" dropdown: four navigations at once) | `/system-design` |
| IA-6 | **The question workspace drops the app navigation** entirely; only "← Arrays & Hashing" remains | `/q/two-sum` |
| IA-7 | **Resume is mixed into public product**: home title "Resume & Engineering Tracks", track "GenAI & Resume", sidebar "Resume Grill" under Interview Prep | `/app`, sidebar |
| IA-8 | Breadcrumbs are shallow and inconsistent ("Studio › Lesson" with no track/module) | `/lesson/os-process` |

### 1.2 Visibility ("I can't see what's inside")

| # | Finding | Evidence |
| :--- | :--- | :--- |
| V-1 | **Locked lessons hide their own content.** A locked lesson shows only "Start with the first missing idea" + prerequisites, not its title, summary or what you'll learn | `/lesson/os-race` |
| V-2 | **Track page hides lessons** behind a collapsed module ("Drop by Drop… 5/5 labs") and a second page | `/citadel/dsa` → `/learn/dsa` |
| V-3 | **Story cards are hidden**: in questions behind "View Real-World Story"; in System Design as 4 teaser tiles that each need "Inspect →" | `/q/two-sum`, BookMyShow topic |
| V-4 | **Steps 2–4 of a question are locked tabs** with no preview of what each contains | `/q/two-sum` step bar |
| V-5 | **System Design sidebar truncates titles** and shows cryptic 1–4 letter tags ("S", "Sys", "Game") | `/system-design` |

### 1.3 Bugs (confirmed)

| # | Bug | Root cause (code) | Fix (UI-2) |
| :--- | :--- | :--- | :--- |
| B-1 | **Back from another page loses the open System Design topic.** Open BookMyShow → go to Progress → Back = overview, not BookMyShow (reproduced) | `SystemDesignPage.tsx` keeps `selected` in `useState(null)`; URL stays `/system-design` | Topic and step in the URL: `/system-design/:kind/:slug?step=2` |
| B-2 | **Back always lands at the top of long pages** | `App.tsx` calls `window.scrollTo(0)` on every `pathname` change, including browser Back (POP) | Use React Router `<ScrollRestoration />`; scroll to top only on PUSH |
| B-3 | **Lesson step resets** (Understand/Explore/Check) on refresh/Back | `LessonPage.tsx` `phase` is local state | `?step=` in URL |
| B-4 | **Question step not shareable / lost in a new tab** | Workspace step stored in `sessionStorage` (`pf_ws_step_v1:<slug>`) | `?step=`; storage only for drafts |
| B-5 | **System Design step memory keyed by list position** (`kind:index`), so it breaks when the list changes | `stepperState.ts` / `selectedItemKey` | Key by topic slug |
| B-6 | **Fast-track ignores where you came from**; always opens `/q/contains-duplicate` | `Dashboard.tsx:365`, `LearningPathPage.tsx:52` | Return to `next` param / originating page |
| B-7 | **Active track highlight lost on a deep-linked lesson** (only set when router `state.citadelId` exists) | `StudyNavigation.tsx → resolveActiveTrack` | Derive track from lesson data |
| B-8 | **"Continue with Google" shown in local mode** where only username/password works | `/sign-in` | Show providers only when configured |
| B-9 | **Contradictory counters**: header "0/234 solved" while 5 lessons are done; "Python & DSA 5/121" vs "0/116 solved"; card says "115 patterns" (actual 116); XP 205 shown next to "0 solved" | `/app`, `/stats`, hardcoded fallbacks (`TopBarHUD` 207, `userStats` 193, `StatsPage` 57) | One progress model (§ 7); counts derived from the API |
| B-10 | "Worth another try: Contains Duplicate · 0 attempts" (suggests retry with zero attempts) | `/stats` Next actions | Only list items with ≥ 1 failed attempt |
| B-11 | Lesson sticky step bar overlaps the first lines of content when scrolled | `/lesson/os-process` | `scroll-margin-top` + sticky offset token |

### 1.4 Honesty & copy

| # | Finding | Fix |
| :--- | :--- | :--- |
| H-1 | Landing shows invented metrics: "12/12 passing · 100% test coverage", "(0.2ms)", "mastery score synced" | Show a real, replayable trace; no fake timings or coverage |
| H-2 | Opaque, game-ish jargon: Overclock, Hotfix Tickets, Rust Buster, Consistency Engine, Readiness Score, Telemetry | Plain words (§ 7) |
| H-3 | Rank ladder has 8 tiers with odd ordering ("Principal" below "Staff Architect") | Simplified ladder (§ 7) |
| H-4 | Landing nav says "Engineering tracks" while the app says "Resume & Engineering Tracks" | One vocabulary (`PRODUCT.md`) |

### 1.5 Visual design

| # | Finding |
| :--- | :--- |
| D-1 | **Theme drift**: runtime is neon emerald `#00F59B` on near-black `#070908`; `DESIGN.md`/`AGENTS.md` describe blue "Cobalt Studio". Neon green on black glows and tires the eyes in long reading sessions |
| D-2 | **Everything is the same weight**: mono uppercase eyebrows (`CURRENT TRACE · IN PROGRESS`, `REFERENCE MODULES`) on every block, so nothing stands out |
| D-3 | **Buttons look dated/inconsistent**: neon filled pills, outline pills, plain text links that act as buttons, answer choices rendered as plain text rows |
| D-4 | **Dense home**: hero + trace sandbox + 4-pillar strip + daily mix + nudge + 8 animated cards before the learner knows where to start |
| D-5 | **Decorative motion libraries** bundled: react-bits (Aurora, Galaxy), magicui, GSAP, motion, stageshow, WebGL bands. Too many visual voices |
| D-6 | Mobile works without horizontal overflow (checked at 375 px), but long single-column stacks with tiny mono labels |

What is already good (keep): real trace visualizations, the lesson outline rail, the Understand → Explore → Check structure, the 4-step System Design stepper concept, keyboard command palette, no console errors on the pages checked.

---

## 2. Target information architecture

### 2.1 Navigation model

- **Left sidebar** (all signed-in pages; owner decision 8 Dec 2026, § 11 #7): logo · search (⌘K) · Home · Practice · Progress · **Tracks** (all 9, each with its own icon; the open track drops down to show its modules as stations) · Tools (Pattern finder, Cheat sheets, Sandbox) · Private (Resume Grill, owner only) · rank + streak · account · theme. Collapses to an icon rail; below 1024 px it becomes a slim top bar + Radix drawer. Prototype: `/design`.
- **Inside a track/lesson**: a left **outline** of the track's modules and lessons (collapsible; a drawer on mobile). This is the only left rail, and it shows content, not app navigation.
- **Question workspace**: keeps its full-screen layout but gains a slim top bar (Home · track breadcrumb · Back to lesson).
- **System Design** becomes a normal track using the same track/lesson/outline components (its 4 steps become lesson sections). No separate shell.

### 2.2 Routes (all state that answers "where am I" is in the URL)

| Route | Page |
| :--- | :--- |
| `/` | Landing |
| `/sign-in`, `/sign-up`, `/auth/callback` | Auth |
| `/home` (alias `/app`) | Home |
| `/tracks/:track` | Track page (all modules + lessons + practice visible) |
| `/tracks/:track/:lesson?step=understand\|see\|check` | Lesson |
| `/practice/:slug?step=…` (alias `/q/:slug`) | Question workspace |
| `/tracks/system-design/:topic?step=…` | System Design topic |
| `/progress` | Progress & rank |
| `/plan` | Goal & daily plan (later phase) |
| `/private/resume` | Resume Grill (owner only) |

Old routes (`/citadel/:id`, `/learn/:id`, `/world/:id`, `/lesson/:id`, `/q/:slug`, `/system-design`, `/stats`, `/curriculum`) redirect, so existing links keep working.

### 2.3 Track list (display names; IDs unchanged per curriculum D4)

DSA · Python · Databases & SQL · OS & Linux · Networking · Backend & APIs · Infrastructure · GenAI · System Design. "Python & DSA" stops being a separate track name: the Python-for-DSA ramp becomes the **first module of the DSA track** (§ 8.3).

---

## 3. Page blueprints

Each blueprint lists **purpose → content order → states**. Visual details come from the design system (§ 4).

### 3.1 Landing (UI-6, last)
- Purpose: explain the method in 30 s and show the real product.
- Order: hero with one sentence + primary CTA · **scroll story** (Scrollcraft) walking through a real lesson: analogy → predict → watch the visual → solve → explain in an interview · track overview (9 tracks, honest "growing" notes) · how ranks work · final CTA.
- Rules: real screenshots/recordings of the shipped UI, no invented numbers, reduced-motion version is a static sequence of the same frames.

### 3.2 Home
- Purpose: *where am I, what's next, how far have I come.*
- Order:
  1. Greeting + **Continue** card (the exact lesson/question and step you left) or **Start here** for new learners.
  2. **Today's plan** (3 items, balanced across tracks; from the goal if set, otherwise from the default route).
  3. **All tracks grid**: each card shows name, one-line purpose, progress (lessons + practice), next item, a small code-drawn illustration. All 9 visible at once on desktop.
  4. Rank + streak strip (small, not a hero).
- Remove from home: trace sandbox demo, "Interview Prep Balance" pillars, "Balance nudge", decorative card animations.

### 3.3 Track page
- Header: track name, what you'll be able to do, total lessons/practice, progress, **Continue in this track**.
- Body: **every module expanded by default on desktop** with all lessons listed (title, 1-line summary, duration, state). Practice items appear under the module they belong to.
- **Lock state is informational, not hiding**: a locked lesson shows its title and summary plus "Learn first: X" with a link. Learners can always *preview* (read the summary and intro); checks and progress need prerequisites.
- Optional "I already know this" quick check per module (skip route).

### 3.4 Lesson
- Layout: reading column (≤ 70ch) + right **outline** (sections, progress) + left track outline (collapsible).
- Sections in order, all visible as one scrollable page with a sticky step indicator (not hidden tabs): **Story** (Illustrative Scenario) → **Idea** (analogy + where it breaks + mechanics) → **See it** (diagram/simulator with Predict-Before-Reveal) → **Check** → **Interview cards** (Weak / 15 s / 45 s) → **Practice** links.
- The step indicator is navigation + progress; `?step=` deep-links to a section.
- Story cards are a visible section with a carousel *inside* the section (keyboard ←/→), never a button-gated modal.

### 3.5 Practice (question workspace)
- Keep the 4-step flow but show the **step names and one-line previews** for locked steps ("Step 3: Core trick, unlocks after you choose the target complexity").
- Story card visible at the top of step 1 (collapsible, open by default the first time).
- Answer choices are real radio-button cards with hover/focus/selected/correct/incorrect states.
- Slim top bar with breadcrumb back to the lesson/track.

### 3.6 System Design topic
- Same lesson template: Scenario → Requirements → Design built step by step (with "deliberately left broken" notes) → Deep dives (Bad → Good → Great) → Trade-offs → Practice lab → Interview cards. (Structure inspired by systemcraft.in HLD pages; content stays ours.)
- Topic list = normal track outline with full titles and plain-word type labels (OOP, Low-level design, High-level design).

### 3.7 Progress & rank
- Rank card (current rank, tier, what counts, next rank in X), streak calendar, per-track progress bars, review queue ("due today"), recent activity. No XP formulas in the main view (a "How ranks work" disclosure explains them).

### 3.8 Plan (later, after content sprints)
- Inputs: target role (Backend / Full-stack / AI engineer / Generalist SDE), interview style (product company / service company / startup), deadline, hours per day. **No company picker** (`PRODUCT.md` non-goal).
- Output: a week-by-week route over our prerequisite graph and a daily plan (e.g. "2 DSA practice + 1 lesson + 1 review"), deterministic and explainable ("this is here because X needs it").

---

## 4. Design system direction (decided in UI-1 with Impeccable)

### 4.1 Theme
- **Light is the default for reading; dark is a first-class alternative; both are designed together** from one token set: same hues and same accent, with lightness adjusted for each mode. Code editors, simulators and diagrams sit in a dark "stage" in both modes (existing invariant).
- **Retire the neon glow**: the accent must pass WCAG AA as text and as button fill in both modes. No glowing gradients or animated backgrounds behind text.
- **One brand accent** for actions and progress. Track colors are small cues only (icon, progress bar, illustration), never button fills.
- Semantic colors: success, warning, error, info, each with text-safe and fill variants in both modes.

### 4.2 Typography
- Body text at 16–18 px with 1.6–1.75 line height, measure 60–70 characters (research consensus is 50–75 CPL). Reading pages use the larger size.
- Three roles: **text** (a highly legible sans-serif), **display** (headings with personality), **mono** (code, data labels only). Current: Inter / Sora / JetBrains Mono. UI-1 evaluates 2–3 pairings in real screens and keeps one; all fonts self-hosted.
- Cut the mono uppercase "eyebrow" labels to one place per page at most.

### 4.3 Shape, space, elevation
- 4/8 px spacing scale, a single radius scale (e.g. 6 / 10 / 16), concentric radii, max two nesting levels (existing rule 02 kept).
- Elevation by tone and hairline borders. Shadows only for overlays (menus, dialogs).

### 4.4 Component inventory (built once in UI-1, used everywhere)

| Component | Variants / states |
| :--- | :--- |
| Button | primary · secondary · ghost · destructive · icon; sizes S/M/L; default/hover/active/focus/disabled/loading |
| Link | inline · nav · breadcrumb |
| Card | track card · lesson row · practice row · info card; states: default · hover · current · done · locked-preview |
| Choice | radio card · checkbox card; idle/hover/selected/correct/incorrect/disabled |
| Tabs & segmented control | with sliding indicator |
| Stepper | horizontal (lesson/practice) · vertical outline |
| Progress | bar · ring · step dots · count badge |
| Badge/Chip | difficulty · type · status · rank |
| Disclosure | accordion · "show more" |
| Overlay | dialog · drawer · popover · tooltip · toast · command palette |
| Story card carousel | in-section, keyboard accessible |
| Flashcard (interview) | Weak / 15 s / 45 s reveal |
| Callouts | "In simple terms" · "Where this analogy breaks" · warning · tip |
| Empty / loading / error | shape-matched skeletons, friendly empty states with a next action |

Library choices go through `pick-ui-library` (Radix primitives already installed; keep native `<select>` where it's already used).

### 4.5 Logo & brand
- **Keep the current mark** (owner, 8 Dec 2026: the drafted replacement was worse). UI-1 only recolours it through `--logo-bg / --logo-ink / --logo-trail` so it follows the theme instead of fixed neon.

### 4.6 Hand-drawn teaching diagrams
- Beginner explanations use Mermaid with `look: handDrawn` (built into Mermaid 11; fixed `handDrawnSeed` so renders are stable). Precise/reference diagrams use the classic look. Dark-mode text colors need explicit theme overrides (known rough edge). This plugs into `MermaidDiagram` from curriculum Sprint 0.

---

## 5. Motion policy (when to animate, what tool)

Principle: **motion must explain a change, confirm an action, or celebrate a real win.** Nothing loops behind reading text. Every animation has a reduced-motion version.

| UI element | Motion | Tool / skill | Duration guide |
| :--- | :--- | :--- | :--- |
| Button / card hover, press | Tonal change; press scale ~0.98 | CSS; reviewed by `review-animations` | 120–180 ms |
| Dropdown, popover, tooltip | Origin-aware scale+fade | **transitions.dev** snippet | 150–200 ms |
| Dialog, drawer, command palette | Fade + slight translate; exit faster than enter | **transitions.dev** | 200–260 ms in, ~150 ms out |
| Tabs / segmented control | Indicator slides | transitions.dev or `motion` layout | ~240 ms |
| Accordion / disclosure | Height + fade | transitions.dev | 200–250 ms |
| Page change | Short cross-fade, or none; never block reading | CSS / View Transitions where supported | ≤ 200 ms |
| Progress bar / count change | Animate the number/bar once on change | `motion` (number ticker only on real changes) | 400–600 ms |
| Correct answer / lesson complete | Small check animation; rank-up gets one celebratory moment | `animate` (Emil) | ≤ 800 ms, once |
| Simulators, traces, packet flows | Step-driven state transitions (user-paced) | `motion` + React Flow `<animateMotion>` (curriculum) | per step |
| Landing scroll story | Scroll-linked scenes | **Scrollcraft** (landing only) | scroll-driven |
| Loading | Shape-matched skeleton, no spinner walls | CSS | — |

Process per phase: **`find-animation-opportunities`** lists candidates (and what *not* to animate) → owner approves → implement with `animate` / transitions.dev → **`review-animations`** must pass before the phase closes.

---

## 6. Content visibility rules (story cards, locks, steps)

1. Nothing the learner needs is behind a click-to-reveal *unless* revealing is the teaching (Predict-Before-Reveal, interview answer reveal).
2. Locks never hide titles or summaries. A lock says *why* and links to *what first*.
3. Every hidden step shows its name and what unlocks it.
4. Story/scenario is the first thing in a lesson, visible without clicking.
5. Long content uses an outline + sections on one page rather than tabs that hide siblings.

---

## 7. Progress & rank system (motivation)

- **One progress model**, shown the same way everywhere: per track = lessons done / lessons, practice solved / practice. Overall = sum across tracks. All derived from the API, never hardcoded.
- **Rank** (replaces the current 8-tier XP ladder): Intern → Junior → Engineer → Senior → Staff → Principal (tiers I–III each) → **Apex** (top title). Points come only from verified events: lesson checks passed, practice solved (by difficulty), spaced-repetition reviews done on time, System Design topics completed. A **breadth rule** (e.g. you can't pass Engineer without progress in at least 4 tracks) keeps learners all-rounders.
- **Track titles** stay (e.g. "Query Writer" at 25% of Databases), shown on the track page.
- **Streak** with 2 freezes. Rename Overclock / Hotfix Tickets / Rust Buster / Readiness Score to plain words or remove them.
- **No leaderboard** until there are real users. Then use opt-in, league-style groups of similar learners. Research on gamification in learning finds small positive effects, strongest when competition is combined with collaboration, so plan a "study with friends" feature before a global leaderboard.

---

## 8. Content items that block on UI (and vice versa)

### 8.1 Resume separation
- Remove "Resume" from public titles and the GenAI track. Move Resume Grill to `/private/resume`, visible only to the owner account (env flag `PRIVATE_TOOLS_OWNER`). Its data (`resumeDefenseData.ts`) and the archived W38 stay out of public counts.

### 8.2 GenAI syllabus gaps (vs systemcraft.in AI Engineer course)
Add to [01_GENAI.md](../curriculum/01_GENAI.md) when that sprint runs: AI engineer role & the math you need, LLM APIs & error classes, document parsing, hallucination/grounding/citations, agent memory & durable execution, distillation & synthetic data, inference serving & GPU cost, rolling out AI features, multimodal, portfolio & interview. Also offer **curated routes** (crash course / product track / production track) as plan presets.

### 8.3 Python-for-DSA ramp (first module of the DSA track)
The current 5 "Drop" lessons + 2 Python basics are not enough to write a solution. Planned outline (deep research per lesson when the sprint runs):
1. Running Python, variables, types, `print` debugging
2. `if`/loops/`range`, functions and return values
3. Lists: indexing, slicing, append/insert/pop and their costs
4. Strings: immutability, `split`/`join`, building strings efficiently
5. Dicts & sets: lookups, counting, `get`, `in` and why it's fast
6. Tuples, unpacking, `enumerate`, `zip`, comprehensions
7. Sorting with `key=`, `sorted` vs `.sort()`, custom comparisons
8. `collections`: `deque`, `Counter`, `defaultdict`; `heapq`
9. Recursion and the call stack; `nonlocal`; avoiding mutable-default traps
10. Small classes: how `ListNode`/`TreeNode` work, `__init__`, references
11. Reading a LeetCode signature: type hints, `List[int]`, `Optional`
12. Big-O reflex: input size limit → allowed complexity

Each lesson unlocks the DSA module that uses it (e.g. 5 → Arrays & Hashing, 8 → Heaps/BFS). Recorded in [06_DSA_UPGRADE.md](../curriculum/06_DSA_UPGRADE.md).

---

## 9. Skills: which one, when, and in what order

Install into the project (`.claude/skills/` for Claude Code) **when the phase that needs it starts**, not all at once. Too many overlapping design skills give contradictory rules.

| Job | Skill | When it triggers | Not for |
| :--- | :--- | :--- | :--- |
| Product UI design direction, critique, audit, polish | **Impeccable** (`pbakaus/impeccable`) | UI-1 (`init`/`shape` with `PRODUCT.md` + `DESIGN.md`), then `critique` → `polish` per page in UI-3/4/5; `audit` before each phase closes | Landing scroll story |
| Find where motion helps (and where not) | **find-animation-opportunities** (Emil Kowalski) | Start of UI-3, UI-4, UI-5 | Deciding visual style |
| Build a specific animation | **animate** / **emil-design-eng** | When an approved motion item is implemented | Decorative effects |
| Gate motion quality | **review-animations** | End of every phase with motion | — |
| Component transitions (dropdowns, dialogs, tabs, accordions) | **transitions.dev** | UI-1 (motion tokens) and wherever those components appear | Simulators |
| Choosing a library (toasts, charts, command menu…) | **pick-ui-library** | Only when a new component need appears | Replacing Radix/Monaco that already work |
| Keep code minimal, reuse native/stdlib | **ponytail** | All implementation sessions | — |
| Landing page scroll story | **Scrollcraft** (`nateherkai/scroll-craft`) | UI-6 only | Product pages |
| Lesson/landing prose clean-up | **humanizer** | After a lesson's facts are verified; on landing copy | Changing technical terms (diff every pass) |
| Context/usage visibility while working | **Claude HUD** | Optional, developer comfort | — |
| Short status replies | **caveman** | Chat updates only | Docs, lesson text |
| Analyse a reference site's design | **taste** (`senlindesign`, URL extractor) | Optional in UI-1 research | Generating our UI |

**Not used:** video-shotcraft (we need interactive visuals, not rendered video; maybe one promo clip later) · UI UX Pro Max (palette/style database; we are not picking a random new style) · Leonxlnx taste-skill (overlaps Impeccable) 

**Retire/merge** our own `.agents/skills/anti-slop-ui-director` and `apex-digestible-ux` into one short house-rules file once Impeccable's `PRODUCT.md`/`DESIGN.md` exist, so there's a single source of design rules.

---

## 10. Phased roadmap (one phase at a time; stop for approval after each)

| Phase | Scope | Main skills | Done when |
| :--- | :--- | :--- | :--- |
| **UI-0 Decide** ✅ | Owner reviewed `PRODUCT.md` + this plan; decisions in § 11 | — | Done 8 Dec 2026 |
| **UI-1 Design system** | Theme (light+dark pair), accent, type pairing, spacing/radius, motion tokens, component library (§ 4.4) on a `/design` internal page; logo refresh; rewrite `DESIGN.md` | Impeccable (`init`, `shape`), transitions.dev, pick-ui-library | Done 8 Dec 2026 ✅ |
| **UI-2 Navigation & bugs** | Top bar, routes + redirects (§ 2.2), URL state (B-1…B-7), ScrollRestoration, honest counters (B-9, B-10), local-mode auth (B-8), Resume made private, vocabulary rename across UI; rewrite `UX-CONTRACT.md` | ponytail | Done 8 Dec 2026 ✅ |
| **UI-3 Home & track pages** | § 3.2, § 3.3; locked-preview cards; all tracks visible | Impeccable `critique`/`polish`, find-animation-opportunities | Done 8 Dec 2026 ✅ |
| **UI-4 Lesson & practice** | § 3.4, § 3.5, § 6; story cards visible; answer choice cards; curriculum Sprint 0 renderer (Mermaid incl. hand-drawn, flashcards, simulators) lands here | Impeccable, animate, review-animations | Done 9 Dec 2026 ✅ |
| **UI-5 System Design & Progress** | System Design keeps its own docs-style page (decision #27); `/progress` with ranks exists (§ 3.7, § 7) | Impeccable | System Design screen done 9 Dec 2026 ✅; confirm progress and rank numbers match on every page |
| **UI-6 Landing page** | § 3.1 scroll story with real product footage; remove fake metrics (H-1) | Scrollcraft, humanizer | **After all content sprints** (decision #28) |
| **Later** | `/plan` goal + daily plan (§ 3.8) after GenAI/OS/DSA content sprints | — | Plans explainable from the prerequisite graph |

Content (curriculum sprints) starts now that UI-4 is signed off, one topic at a time with deep research per topic. System Design content is one of those topics.

**Verification every phase:** `tsc --noEmit`, `npm run build`, lint; built-in-browser walk at 1440 px and 390 px, light/dark, reduced motion; Back/refresh test on every touched page; console clean; screenshots in the phase summary.

---

## 11. Decisions (UI-0, closed 8 Dec 2026)

| # | Decision |
| :--- | :--- |
| 1 | **Vocabulary** Track → Module → Lesson → Practice. ~~Top bar replacing the left sidebar~~ (superseded by #7) |
| 2 | **Light theme by default + a matching dark theme**; the neon-on-black look is retired |
| 3 | **Ranks**: Intern → Junior → Engineer → Senior → Staff → Principal (tiers I–III) → Apex |
| 4 | ~~Logo refreshed in UI-1~~ (superseded by #9) |
| 5 | **System Design merged** into the normal track/lesson layout (UI-5) |
| 6 | The landing skill the owner meant is **Impeccable** (already the main design skill); no extra skill to evaluate |
| 7 | **Left sidebar kept, redesigned** (8 Dec 2026): there is too much to reach from a top bar. Plain-word groups, all tracks visible, Resume under Private. Spec in § 2.1 |
| 8 | **Visual direction: Route Map** (8 Dec 2026), chosen over Summit Survey and Margin Notes on `/design`. Tracks are lines, modules/lessons are stations; near-white / obsidian grounds, one brand green (`#0b7a4b` light / `#3ddc97` dark; neon `#00F59B` stays in the logo only; owner 8 Dec 2026: match the landing page); Schibsted Grotesk headings, Inter text, JetBrains Mono code. Tokens: `frontend/src/design/tokens.css` |
| 9 | **Logo: keep the current mark**, recoloured to the theme (8 Dec 2026) |
| 10 | **Lesson page: none of the three previews approved** (8 Dec 2026). Redesign is open; see UI-1 notes |
| 11 | **App shell: inset layout** (8 Dec 2026): sidebar on the page ground with only the logo at its top; content in a raised panel whose header holds the sidebar toggle (also ⌘/Ctrl+B and the sidebar's edge rail), breadcrumb, search, streak, rank and theme. Sidebar scrolls with no visible scrollbar. Toggle is instant (keyboard actions never animate). Account moved top right (see #12) |
| 12 | **Account top right** (8 Dec 2026): avatar in the header; hover or keyboard focus shows a short card (rank, progress, profile, settings, sign out), click opens the profile page. Rank badge lives in the card, not the header |
| 13 | **Home layout** (8 Dec 2026): greeting, Continue learning row (lessons in progress with covers), Learning overview (stats plus a radar of the nine tracks) beside Last 7 days, then All tracks as one board of lines. No invented trend badges |
| 14 | **Lesson covers are custom, not stock** (8 Dec 2026): one simple motif per topic on a soft tint of the accent (see #21), drawn in SVG. No stock photos or people |
| 15 | **Lesson page layout** (8 Dec 2026): track lesson list left (app sidebar folds to its icon rail), reading column ≤ 70ch, "On this page" with scroll-spy right; Focus mode hides all but the text (Esc exits); lesson list is a Radix drawer below 1024px. Headings in **Source Serif 4**, body in Inter. Reference: systemcraft.in HLD pages, content and palette ours |
| 16 | **Motion pass comes after layout is approved** (8 Dec 2026). Owner wants smooth movement between progress dots (lesson list stations, On this page marker, route lines). Done in a dedicated pass with `find-animation-opportunities` then `animate` / `emil-design-eng`, within § 5 motion policy (reduced motion respected) |
| 17 | **Component picks, round 1** (8 Dec 2026, from shadcn-ecosystem references). Buttons: all four styles, each for its own job (shadcn plain for everyday actions; Aceternity Stateful for actions that wait, e.g. Save, Run, Submit; Magic UI Ripple for the main repeated action; Magic UI Shimmer only for one hero call-to-action). Breadcrumb: shadcn. Choices: Animate UI checkbox/radio motion. Tabs: Animate UI sliding motion with our own styling. Stepper: Aceternity Timeline direction (fills as you progress). Progress: a combination of bar, animated ring and number ticker. Dialog: Animate UI entrance. Popover: shadcn Hover Card. Tooltip: Animate UI / Aceternity animated tooltips where several related items sit together. Toast: Magic UI Animated List style. Command: shadcn Command (scrollable). Callouts: shadcn Alert base; Magic UI Border Beam only where one callout must stand out. **Open (round 2):** cards (liked Aceternity Card Hover Effect and Expandable Card, wants richer hover), badges (between plain and shiny), stepper (look for better than Timeline), flashcard (hover to lift, click to expand; never hides the story), empty/loading/error (none liked) |
| 18 | **Component picks, round 2** (8 Dec 2026). Cards: richer hover from Aceternity Focus Cards (Continue row), Animate UI Highlight (lesson rows, track board), Motion Primitives Tilt/Spotlight sparingly. Badges: plain by default; a soft Text Shimmer or Border Trail only on badges that matter (rank, In progress). Flashcard: Motion Primitives Morphing Dialog (card lifts on hover, grows into a large view on click, story stays on the page). Stepper: Aceternity Tracing Beam direction (line fills as you read). Empty/loading/error: designer's call, Geist-like restraint, optional small Lottie or SVG motion; owner will flag changes. Build these as our own components on `motion` + tokens, not copy-pasted library code |
| 19 | **Diagrams and their playback** (8 Dec 2026). Lesson diagrams use our own `SystemDiagram` (dark stage, icon nodes, numbered request steps, step list as the text version), not Mermaid. Animated diagrams never autoplay: they advance on Next or Play. Every animated diagram and visualizer carries one speed control, a small gauge icon that reveals a 0.5× / 1× / 2× picker on hover, focus or tap; the choice is remembered on the device |
| 20 | **UI-1 signed off** (8 Dec 2026). Route Map palette and fonts live; `/design` holds the new Home, track, lesson and profile pages, the full component set, the motion pass (reviewed with `review-animations`, approved after GPU-only fixes) and the step-through `SystemDiagram`. Impeccable audit 16/20 with every P2 and P3 item fixed afterwards. Next: UI-2, moving the real app onto this system |
| 21 | **One accent, identity from icons** (8 Dec 2026, owner review of UI-2 step 4). Per-track colours are dropped: too colourful, no uniformity. Each track is told apart by its icon (`CitadelIcon`); active and done use the brand green, everything else neutral. Supersedes the per-track colour part of #8. Sidebar: no station line; a track opens like a dropdown (on click, hover only highlights), the current module carries a thin green bar; folding to the icon rail slides smoothly when clicked (⌘/Ctrl+B stays instant), icons never move, and the rail shows each item's name in a tooltip on hover or focus |
| 22 | **UI-2 signed off** (8 Dec 2026). Signed-in browser walk passed after review fixes: finished lessons keep every step open, step changes move focus, Back and Forward restore scroll on pages that load data, rail wordmark fades, long module names truncate. The GenAI track is now just "GenAI" (BrainCircuit icon); the private Resume Defense module never appears under it, and Resume Grill stays under Private, owner only. Merged into `main` |
| 23 | **Track page: topic index with a focus panel** (8 Dec 2026, owner review of UI-3). `/tracks/:track` is one list of topics that open in place (Radix Accordion, several at once), in a 68/32 split with a sticky focus panel once the content area is 1000px wide (container query, so a collapsed sidebar counts). The panel follows the last opened or focused topic, not hover. Motion is an owner-approved exception to § 5: topics open in 320 ms and close in 200 ms on `cubic-bezier(0.22, 1, 0.36, 1)`, and rows rise in (y −4 px, fade) 15 ms apart, capped at 12 rows, on open only; reduced motion keeps fades only. Tints use tokens (`--ds-line`, 3% accent), never hardcoded white, so light mode holds |
| 24 | **UI-3 signed off** (8 Dec 2026). New Home at `/home` from shared learn components; one track page at `/tracks/:track` (topic index, 68/32 split with sticky focus panel, decision #23) replacing `Dashboard`, `WorldPage` and `LearningPathPage`, with `/world/:id` and `/tracks/:track/lessons` forwarding into it; all-practice page at `/practice` with native filters kept in the URL. Checked at 1440 / ~1000 / 390 px in both themes. Open follow-ups: the `/design` track specimen is out of date; non-DSA questions carry made-up LeetCode links in content data |
| 25 | **UI-4a signed off** (8 Dec 2026). The lesson at `/tracks/:track/:lesson` is one scrolling page, no tabs: scenario, idea, worked example, your turn (note plus a revealed answer), common mix-up, see it, field notes, check, what's next. `?step=understand\|see\|check` scrolls to scenario, example or check on arrival (a fresh load too), and outline clicks rewrite it with replace. Left lesson list by module (Radix Dialog drawer below 1024 px), "On this page" scroll-spy with a sliding 2 px marker, Focus mode with Esc. Checks are radio cards with retry; a right answer draws a tick once, mastery gets one "Lesson complete" reveal. Field notes use a new `FieldNotes` carousel; `StoryDeck` stays for system design and the practice workspace. Open follow-up: after mastery, the next lesson's lock in the left list clears only on reload |
| 26 | **Landing palette in dark, 60-30-10, glass on Home** (8 Dec 2026, owner review of the Home refine). Dark mode takes the landing page palette: `#070908` ground, neon `#00F59B` actions, hover `#00CF7C`, text `#F4F6F5`. Light keeps `#0B7A4B`; neon fails contrast on white. Colour follows 60-30-10 by role: background, distinct panels with a soft shadow, and green only on the primary action, current progress, links and the hovered or active item; other icon tiles stay grey. Home may use glass panels (`.ds-glass`, solid under reduced transparency) and a static glow behind the page top; lessons and practice stay opaque. Supersedes the "neon is logo and landing only" line of rule 01 |
| 27 | **System Design keeps its own page** (9 Dec 2026, owner). A docs-style layout: course list on the left, the reading in the centre, a section list on the right, plus Focus reading. It replaces the old goal of reusing the normal track page. The screen is done; its content is a later syllabus topic |
| 28 | **UI-4 signed off; landing page last** (9 Dec 2026, owner). UI-6 waits until every content sprint is done, so the landing page shows the finished app |
| 29 | **Study time graph: the one place with a colour per track** (1 Jan 2027, owner). The Study time panel on `/progress` shows one bar per day (or per hour of today), split by track, after the graph of the owner's Timer project. Exception to #21 for this panel only: ten fixed track colours (`--ds-study-*` in `tokens.css`, no violet, checked for contrast and for colour-blind readers in stacking order), always next to the track's name and icon; planning and book time are grey. Mockup: [study-time](./mockups/study-time/index.html) (option A) |

Working rule from the owner: **install each skill when the phase that needs it starts, and do not write UI code without the skill that phase lists in § 9.**

## Sources

- Live inspection of the local app, 8 Dec 2026 (built-in browser), and `frontend/src`.
- systemcraft.in pages `/plan/`, `/hld/Leaderboard/`, `/ai-engineer/` (structure only; no content copied).
- Mermaid config docs (`look: handDrawn`, `handDrawnSeed`): https://mermaid.js.org/config/schema-docs/config.html
- Line length research summary (Baymard): https://baymard.com/blog/line-length-readability
- Sailer & Homner (2020), "The Gamification of Learning: a Meta-analysis", *Educational Psychology Review* 32, 77–112.
- Skill repos: pbakaus/impeccable · emilkowalski/skills · Jakubantalik/transitions.dev · DietrichGebert/ponytail · nateherkai/scroll-craft · blader/humanizer · jarrodwatts/claude-hud · JuliusBrussee/caveman · nextlevelbuilder/ui-ux-pro-max-skill · Leonxlnx/taste-skill · senlindesign/taste-skill · Vincentwei1021/video-shotcraft.
