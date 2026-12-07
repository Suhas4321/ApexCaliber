# Session Handoff — read this first in a new session

> Written 8 Dec 2026 at the end of a long planning chat (Claude chat, cloud; no terminal). It captures everything decided and said so a new Claude Code session can continue without the chat history. **No product code has been changed yet; only docs and skill files.**

## 1. Read in this order

1. `AGENTS.md`: repo rules + pointers
2. `PRODUCT.md`: audience, journey, vocabulary, ranks, private items
3. `docs/ui/UI_UX_PLAN.md`: live audit, 11 confirmed bugs, target navigation, page blueprints, design direction, motion policy, **§ 9 skill-per-job map**, phases UI-0…UI-6, **§ 11 decisions**
4. `docs/curriculum/MASTER_PLAN.md`: curriculum v3 status, concept ownership, data model findings, decisions D1–D12
5. `docs/curriculum/PEDAGOGY_GUIDE.md`: lesson schema (Tier A/B/C), validator rules, theme token map
6. `docs/curriculum/DIRECTIVE_V3.md`: the owner's original curriculum brief (verbatim)
7. Sprint blueprints `docs/curriculum/00_…06_*.md` (only when that sprint starts)

## 2. Who the owner is and how to work with him

- Suhas, the founder. He is also a learner, and is building ApexCaliber to deploy publicly.
- **Work as a team, one thing at a time.** Pick one item (a UI phase or one content topic), do deep research, implement, verify, then stop for his approval.
- **Install/use the relevant skill before implementing anything** (§ 4). Do not write UI code without the skill that phase needs.
- **Reply style:** use the **caveman** skill only for short chat replies. Never use it for research, code, or `.md` files.
- He wants honest pushback: be the principal engineer and principal designer, and say when an idea is weak.
- He finds the current app confusing *even as its creator*. Treat "a beginner can find their way" as the bar.

## 3. What happened in this chat (chronological)

1. **Understood the repo** (ApexCaliber, formerly PatternForge): FastAPI + React 19/Vite/Tailwind v4, SQLite (Supabase optional), 7 citadels, 42 worlds, 207 questions, 16 modules, 57 lessons, System Design 27 topics stored in TypeScript.
2. **Curriculum v3 directive** (pasted by the owner) → wrote `docs/curriculum/` (MASTER_PLAN, PEDAGOGY_GUIDE, 00–06 sprint blueprints, DIRECTIVE_V3). Migration tables were built from real data. The local DB has progress only on DSA questions and a few foundation lessons (`os-process`, `db-table`, `ai-model`, `dsa-*`), so archiving non-DSA questions is safe, but those lessons need ID aliases.
3. **Stale docs:** added banners to kept docs; wrote `scripts/delete_stale_docs.sh` (dry-run by default; `--yes` does `git rm` of 20 superseded docs). **The owner has not run it yet.** The list is in MASTER_PLAN § 8.
4. **Skills discussion** (owner listed many skills) → final skill-per-job map in UI_UX_PLAN § 9 (summary in § 4 below).
5. **systemcraft.in review** (owner's reference site): `/plan` (goal → week-by-week plan), `/hld/Leaderboard/` (lesson structure: naive → broken → deep dives Bad/Good/Great → self-audit → level expectations; Mermaid diagrams), `/ai-engineer/` (36-lesson syllabus). Takeaways are recorded in UI_UX_PLAN § 3.6/§ 3.8/§ 4.6 and 01_GENAI § 6b. Their hand-drawn diagram look is reproducible with Mermaid `look: handDrawn`.
6. **Live app audit** in the built-in browser (owner signed in): confirmed the Back-button bug in System Design, scroll reset, hidden locked lessons, hidden story cards, contradictory counters, fake metrics on landing, jargon. Full list in UI_UX_PLAN § 1.
7. **UI-0 decisions closed** (UI_UX_PLAN § 11). See § 5 below.
8. **Skills installed** into `.agents/skills/` (remote tools cannot write `.claude/`). See § 4.

## 4. Skills (installed and planned)

Installed in `.agents/skills/` (copy them to `.claude/skills/` so Claude Code auto-loads them; command in § 7):

| Skill | Use it for |
| :--- | :--- |
| `impeccable` | Main design skill: UI-1 direction (`init`/`shape`), then `critique` → `polish` per page, `audit` before each phase closes. Its `scripts/impeccable` launcher downloads a checksum-verified engine from GitHub on first run |
| `find-animation-opportunities` | Start of each phase that adds motion: where motion helps, and where it doesn't |
| `animate`, `emil-design-eng` | Build each approved animation (correct answer, lesson complete, rank up…) |
| `review-animations` | Motion quality gate before a phase closes |
| `transitions-dev`, `transitions-polish` | Dropdowns, dialogs, drawers, tabs, accordions, toasts; motion tokens in UI-1 |
| `pick-ui-library` | Only when a new component need appears (toasts, charts…) |
| `ponytail` | Every coding session: smallest change, reuse native/stdlib |

Planned, not installed yet: **Scrollcraft** (`nateherkai/scroll-craft`, landing page only, UI-6) · **humanizer** (`blader/humanizer`, lesson/landing prose after fact-check) · **Claude HUD** (optional dev comfort) · **caveman** (chat replies only) · **taste** (`senlindesign`, optional design extraction from a reference URL in UI-1 research).
Rejected: video-shotcraft, UI UX Pro Max, Leonxlnx taste-skill (overlaps Impeccable). The owner's "incredible" was **Impeccable**. "Claude Superpowers" = the owner's step-by-step working style.

## 5. Decisions already made (do not re-ask)

- **Vocabulary:** Track → Module → Lesson → Practice. No citadel/world/drop/sandbox/telemetry in the UI.
- **Navigation:** ~~top bar replaces the left sidebar~~ → **a redesigned left sidebar stays** (owner, 8 Dec 2026; UI_UX_PLAN § 2.1, § 11 #7). All "where am I" state goes in the URL.
- **Theme:** light by default + a matched dark theme, designed as a pair; retire the neon-on-black look.
- **Ranks:** Intern → Junior → Engineer → Senior → Staff → Principal (tiers I–III) → Apex, earned only by verified learning, with a breadth rule across tracks. This is pride/motivation like a game rank, kept honest. No leaderboard until there are real users.
- **Logo:** ~~refresh in UI-1~~ → **keep the current mark**, recoloured to the theme (§ 11 #9). **Visual direction: Route Map** (§ 11 #8).
- **System Design:** merge into the normal track/lesson layout.
- **Resume Grill:** private, owner-only (not part of the GenAI track; "GenAI & Resume" becomes "GenAI").
- **Order:** UI first (UI-1 design system → UI-2 navigation & bugs → UI-3 home/track → UI-4 lesson/practice incl. curriculum Sprint 0 renderer → UI-5 System Design & progress → UI-6 landing), then content **one topic at a time**, starting with the **Python-for-DSA ramp** (outline in UI_UX_PLAN § 8.3).
- **Goal/plan feature (later):** inputs are role, interview style, deadline, hours/day. **No target-company picker** (we have no company-specific data).
- **Audience:** jobless engineering graduates, beginner CS students, and the owner. "Cater to the dumbest student" means explain everything from zero.

## 6. Owner's concerns (verbatim intent, to keep in mind)

- The home page "doesn't give overall visibility of what we have"; the left bar isn't good; wants a modern design.
- Landing/app copy saying "Resume & Engineering Tracks" is wrong.
- Inside tracks (e.g. Python & DSA) things are hidden behind locks; he wants full visibility.
- The Python + DSA mix doesn't teach enough Python to solve DSA problems; it needs a real Python-for-DSA syllabus.
- Colours, fonts and display should look like a real designer chose them; buttons (esp. System Design) look old.
- Story cards get skipped or hidden. Make them part of the flow and teach better.
- Bugs: going back returns to the wrong place.
- Non-DSA tracks (OS etc.) wrongly got LeetCode-style puzzles. Beginners need core principles, analogies, real-life examples and story cards ("our catch" is explaining simply and deeply, not more information).
- Content per topic: research real stories (LinkedIn/dev communities) and rewrite them as illustrative scenarios with no copied text or names; better analogies and real-life context.
- Landing page: Apple-style scroll animation (Scrollcraft); his previous attempt "wasn't as good as it should be".
- An old Antigravity branch (`codex/learner-experience` on GitHub, "Obsidian Emerald") produced little real change. Before deleting it, compare it with local code. Five other branches are already merged and safe to delete.
- **GitHub (`Suhas4321/ApexCaliber`) is a month behind the local folder.** December work is not pushed; commit and push.

## 7. First steps for the new Claude Code session

```bash
cd ~/Desktop/DSA
git status && git log --oneline -5          # see unpushed work
mkdir -p .claude/skills && cp -r .agents/skills/{impeccable,animate,review-animations,find-animation-opportunities,emil-design-eng,pick-ui-library,transitions-dev,transitions-polish,ponytail} .claude/skills/ && chmod +x .claude/skills/impeccable/scripts/impeccable
bash scripts/delete_stale_docs.sh           # dry run; owner decides on --yes
git switch -c ui/ui-1-design-system          # branch for UI-1
```

Then **UI-1 step 1 (research only):** study 3–4 reference products (e.g. Brilliant, Exercism, Linear, systemcraft lessons), run Impeccable's context/`shape`, and present 2–3 colour + font options as a visual preview (light and dark) **for the owner's approval before writing code**. Run the app with `./run.sh dev` (http://127.0.0.1:5173) or `./run.sh` (http://127.0.0.1:8010).

## 8. Things not to do

- Don't implement before the owner approves the phase direction.
- Don't add fake numbers, testimonials, readiness scores, or named-company incidents without a source.
- Don't run destructive commands (`git rm`, `DROP`, force-push, deleting branches) without explicit approval.
- Don't put lesson text in `.md` planning docs. Content lives in `content/`.
