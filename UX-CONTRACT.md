# ApexCaliber interaction contract

How the app behaves, rewritten for UI-2 (8 Dec 2026). Visual intent and tokens: [DESIGN.md](DESIGN.md). Plan and decisions: [docs/ui/UI_UX_PLAN.md](docs/ui/UI_UX_PLAN.md). Vocabulary (Track → Module → Lesson → Practice): [PRODUCT.md](PRODUCT.md).

## Addresses (everything that answers "where am I" is in the URL)

| Address | Page |
| --- | --- |
| `/` | Landing |
| `/sign-in`, `/sign-up`, `/auth/callback` | Auth (signed-out redirects keep `?next=`) |
| `/home` | Home |
| `/tracks/:track?module=` | Track page: one list of topics (lesson modules first, then practice topics), each opening in place; several can be open. `module` (a lesson module id or a topic number) opens that topic and scrolls to it; without it the topic holding your next step opens |
| `/tracks/:track/:lesson?step=understand\|see\|check` | Lesson |
| `/tracks/system_design/draw/:boardId` | Draw it yourself (full screen): a design question with an Excalidraw board. `?answer` shows the drawing beside our answer, so Back returns to the board. Under 761 px there is no board: draw on paper, then the same answer |
| `/tracks/system-design/:topic?step=1–4` | System Design topic |
| `/practice?track=&difficulty=&status=&q=` | All practice questions, grouped by track and topic; filters live in the URL |
| `/practice/:slug?step=problem\|blocks\|trick\|code\|interview` | Practice question (full-screen workspace). `?step=` follows the workspace with replace; a step still locked by step 1 opens step 1 instead. `?mode=review` is the re-solve from memory; `?from=<lesson>` adds "Back to lesson" |
| `/progress` | Progress and rank |
| `/finder`, `/playground`, `/curriculum` | Pattern finder, code playground (local mode), table of contents |
| `/private/resume` | Resume Grill, owner only |

Old addresses forward with their query and hash kept: `/app` → `/home`, `/citadel/:id` → `/tracks/:id`, `/learn/:id` and `/tracks/:id/lessons` → `/tracks/:id`, `/world/:id` → `/tracks/:track?module=:id`, `/lesson/:id` → `/tracks/:track/:id`, `/q/:slug` → `/practice/:slug`, `/practice/:slug?stage=2|3|4` → `?step=blocks|code|interview`, `/stats` → `/progress`, `/system-design` → `/tracks/system-design`, `/resume-grill` → `/private/resume`. Route helpers live in `frontend/src/lib/routes.ts`; `topicPath()` in `frontend/src/lib/citadels.ts` builds a practice topic's address.

**State rules.** A lesson step and a System Design topic or step survive refresh, Back and a shared link. Step changes do not move the page (`preventScrollReset`). The practice step is remembered per question in `localStorage`, so a new tab opens where you were. Search text is not kept in the URL.

**Scroll.** The document scrolls; React Router's `ScrollRestoration` opens new pages at the top (or at `#hash`) and returns Back and Forward to where you were. Sticky bars sit under the header using `--app-header` (56px); anchors leave room for them.

## Shell

- **Layout (decision #11):** sidebar on the page ground; every page renders in a raised inset panel whose 56px sticky header holds the sidebar toggle, breadcrumb, search, streak, local backup (local mode), theme and account.
- **Sidebar (decisions #7, #21):** Home, Practice, Progress; every track with its own icon; Tools; Private (shown only to the owner). One accent colour: the current track's icon and current module turn green, everything else is neutral. No per-track colours here (the study time graph on `/progress` is the one exception, decision #29).
- **Track dropdown:** clicking a track opens its modules underneath (height and opacity, 220ms ease-out); the chevron opens or closes it without navigating. Hover only highlights. The track you are on opens by itself.
- **Icon rail:** the header button, ⌘/Ctrl+B or a click on the sidebar's edge folds it to 64px. Clicks slide (220ms); the shortcut is instant. Icons never move; labels fade. On the rail, hover or keyboard focus shows each item's name in a tooltip (Radix; the first eases in, the next ones swap instantly). Lessons and System Design open on the rail; other pages remember your choice.
- **Below 1024px:** the sidebar is a Radix Dialog drawer from the menu button.
- **Account (decision #12):** the avatar top right. Mouse hover after a short delay, or keyboard focus, shows a card with name, rank, XP to the next rank, Progress and Log out. Click opens Progress (no profile page yet). Touch goes straight to the page.
- **Full-screen tools:** practice questions and the playground keep their own layout and account menu (UI-4 adds a slim bar).

## Component ownership

| Capability | Owner | Contract |
| --- | --- | --- |
| Shell | `App.tsx`, `components/AppHeader.tsx`, `components/StudyNavigation.tsx` | As above; real links with `aria-current`. |
| Dialogs and drawers | `@radix-ui/react-dialog` | Focus trap, accessible title, Escape, focus return. Mobile nav, System Design curriculum below 1024px, command palette, flashcard view. |
| Tooltips | `@radix-ui/react-tooltip` | Rail labels; never the only way to learn a name (rail items also carry `aria-label`). |
| Search | `components/CommandPalette.tsx` | ⌘K or the header button. Opens and closes instantly (keyboard-initiated). Local index, arrow/Enter keys ignore IME composition. |
| Select | Native `<select>` | The OS owns the popup and keyboard behaviour ([premium-ui.json](premium-ui.json)). |
| Forms | Existing sign-in, lesson and interview components | Inline errors, disabled and busy states. |
| Progress numbers | `/api/stats`, learning paths, `systemDesignProgress` | Real data only. Nothing renders until the server answers; no fallback totals. Lessons and practice are counted separately. |
| Local backup | `components/MoreMenu.tsx` (header, local mode) | Back up, or restore after an explicit confirm. |

## Learning flow

Home → track → module → lesson or practice. The real next lesson stays the main Home action. No lesson is locked: each names the lessons it builds on and links to them. In the lesson sidebar green means finished, nothing else. Lessons keep Understand → See → Check; a step change focuses the new step. Wrong answers explain and allow retry. "Try again" suggestions only list lessons you have attempted.

## Privacy and honesty

- **Owner-only tools:** `PRIVATE_TOOLS_OWNER` (backend env; local usernames or hosted account ids, comma-separated) decides who sees Resume Grill. Its data lives on the server (`backend/private/`) and is served by `/api/private/resume` to the owner only; everyone else gets 404 and no sidebar item. The archived W38 module is hidden from public lists, practice and counts.
- **Local mode:** the Google button shows only when Google sign-in is configured.
- **Honesty:** no invented counts, metrics, latency readouts or testimonials. Demonstrations never change progress.

## Accessibility and motion

Native button and link semantics; every icon-only control is named; visible focus; status text, not colour alone. Motion follows UI_UX_PLAN § 5: keyboard and frequent actions never animate; hover effects are gated to fine pointers; `prefers-reduced-motion` keeps fades and drops movement. Animated diagrams never autoplay and carry a speed control (decision #19). Reading surfaces are opaque with no decorative autoplay. Light is the default theme; a saved choice wins.
