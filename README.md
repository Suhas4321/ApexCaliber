# ApexCaliber

ApexCaliber is a local learning platform for aspiring software engineers and interview candidates. Its aim is to make unfamiliar engineering topics approachable: start with a small idea, see it in a familiar situation, try it, and only then tackle a harder question. The mountain and citadel theme represents that climb from base camp to advanced work.

**The product is in progress.** The existing challenge bank is much larger than the beginner lesson library. A topic appearing on the map does not mean it has a complete beginner-to-interview learning route yet.

## What is available today

| Learning area | Current entry point |
| --- | --- |
| Data structures & algorithms | The established world map and code practice flow. |
| Python & data | A short foundation route, then worlds and challenges. |
| SQL, databases & caching | A foundation route covering tables, keys, joins, transactions and selected storage topics. |
| Operating systems & concurrency | A foundation route from processes and threads toward races, locks, scheduling, deadlocks and selected I/O topics. |
| Backend & APIs | Introductory HTTP lessons, then application questions. |
| AI & retrieval | Introductory models and embeddings lessons, then application questions. |
| Computer networking | Client/server, IP addresses and ports, DNS, TCP streams and the three-message handshake before application questions. |
| System design | A separate syllabus with a client → server → database primer, SOLID, LLD and HLD assignments. |

The seven world-map citadels contain **42 worlds and 207 question files** (116 DSA). The beginner concept graph contains **16 modules and 57 authored lessons**, with prerequisite mappings for **33 challenges**. System design is an eighth learning area with **27 topics** (authored in `frontend/src/lib/systemDesignData.ts`); it is not part of the 42-world or 207-question counts. These are content counts as of 7 December 2026, not a claim that all topics are taught comprehensively.

> **Curriculum overhaul (v3) is planned, not implemented.** The brief (Directive v3), sprint blueprints awaiting approval, migration tables and pedagogy rules live in [`docs/curriculum/`](docs/curriculum/MASTER_PLAN.md). Start with [`MASTER_PLAN.md`](docs/curriculum/MASTER_PLAN.md). The counts above will change as each sprint archives or migrates content.

For non-DSA citadels with an authored route, the citadel entry points to concepts before practice. Mapped questions show the full prerequisite chain, start at the first missing lesson, and return to the question after the required ideas are complete. Finished modules list their linked practice questions. Each concept lesson uses a situation, plain-language explanation, terms, worked example, an authored prompt in a second setting, misconception, and two checks. Learners can write an ungraded explanation before revealing the second example. Correct choices are distributed across positions rather than concentrated at the top. A correct pair of checks records lesson completion; it is **not** yet evidence of durable understanding. DSA retains its coding-centered flow.

## Run locally

You need Python 3.11+ and Node.js 20+. The launcher installs dependencies on first use.

```bash
./run.sh dev
```

Open <http://127.0.0.1:5173>. The API runs at <http://127.0.0.1:8010>. For a built frontend served by the API, use `./run.sh` and open <http://127.0.0.1:8010>.

```bash
./run.sh test
cd frontend && npm run test:journey && npm run lint && npm run build
```

`./run.sh test` runs the backend test suite and validates the question content. The frontend checks are separate. The project uses FastAPI, React, Vite and SQLite by default; `backend/.env.example` documents the optional PostgreSQL configuration. The AI coach is optional and requires its own configuration.

**Public hosting:** The account foundation includes managed email sign-in, owner-keyed backend progress, and a hosted mode that disables the in-process code runner and admin routes. A real Supabase project and deployment are still needed for a live sign-in test. The site is not a full public coding platform until an isolated runner and the remaining [launch gates](docs/PUBLIC_LAUNCH_AND_ACCOUNTS.md) are finished.

## Student accounts and hosted mode

The public homepage at `/` explains the learning method and leads to `/sign-in`, then the learning journey at `/app`. The local build asks the first visitor to create a **local username and password**; later visits require sign-in. The password is stored as a server-side hash and the session uses an HTTP-only cookie. Existing single-user SQLite progress remains under the local learner account. This local account is for one installation, not a cloud student account. A build configured with [Supabase Auth](https://supabase.com/docs/guides/auth/quickstarts/react) asks a new visitor for an email sign-in link before opening the journey. The email link returns them to the page they requested, including lesson or practice context. A valid saved session opens the requested page directly on later visits. The API verifies signed access tokens and scopes progress to the account; local progress is never assigned to a hosted student automatically.

If you forget the local password, run `backend/.venv/bin/python backend/reset_local_password.py` on the machine with the local database. It asks for a new password without displaying it and signs out that account's sessions. It does not remove learning progress. Add a username to reset another account.

Google sign-in finds an account only by Google's own id for the person (`google_sub`), never by name or email. An account first made with Google before this id was saved (28 Dec 2026) is kept with its progress, but Google no longer opens it: run the same command with its username to give it a password, then sign in with that.

To prepare a hosted **concept-learning beta**, create a Supabase project with asymmetric JWT signing, enable email sign-in, and set the Site URL to your HTTPS domain. Add the exact `https://your-domain.example/auth/callback` to [allowed redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls). Build the Docker image with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as build arguments. Provide `DATABASE_URL` (PostgreSQL), `SUPABASE_URL`, `PUBLIC_ORIGIN`, and `AUTO_BACKUP=false` as runtime settings; the Docker image sets `APP_MODE=hosted`. Keep database credentials and any AI keys out of frontend build variables. `backend/.env.example` and `frontend/.env.example` list the settings.

In hosted mode, the backup/content-reload controls and in-process code execution are unavailable. The local `./run.sh` continues to support coding practice. Do not turn the hosted playground on by changing a flag: it needs a separate isolated worker. Test email delivery, two real accounts, deployment rollback, and database recovery in staging before inviting students.

## Content and progress

- `content/questions/` holds the existing world and challenge YAML files. See [the content guide](docs/CONTENT_GUIDE.md) and `backend/app/content_schema.py` before adding a challenge.
- `content/learning_paths.yaml` holds the current (legacy) beginner modules, lessons, prerequisite graph and challenge mappings, checked by `backend/app/lesson_schema.py` and `backend/app/services/learning_paths.py`. Under the v3 plan, lessons move track by track to typed files in `content/<track>/…` ([pedagogy guide](docs/curriculum/PEDAGOGY_GUIDE.md)); until a track migrates, this file stays the source for it.
- Backend lesson and question progress is stored in SQLite by default and mirrored to `backend/backups/user_data.json` in local mode when automatic backup is enabled. Hosted accounts use owner-keyed database rows; system-design completion is synced to the account. Some workspace state and UI preferences remain in browser localStorage, so they are not yet a complete cross-device export.

When authoring or migrating a lesson, follow [`docs/curriculum/PEDAGOGY_GUIDE.md`](docs/curriculum/PEDAGOGY_GUIDE.md): teach prerequisites before testing them (machine-checked `prereqs`), label scenarios as illustrative unless a public postmortem is cited, include a "where this analogy breaks" note, and give every flashcard a weak answer, a 15-second answer and a 45-second answer. Content lives in content files; the database is generated from them and never edited by hand.

## Highest-value improvements

The curriculum roadmap is now the sprint plan in [`docs/curriculum/MASTER_PLAN.md`](docs/curriculum/MASTER_PLAN.md): Sprint 0 (lesson renderer, diagrams, validator, archive helper, one flagship lesson), then GenAI, OS & Linux, Networking, DBMS with a PGlite SQL arena, FastAPI plus a new Infrastructure & Messaging track, and a DSA Solution Ladder. Each sprint stops for approval before migration and again before the next sprint.

Three items remain outside that plan:

1. **Validate with beginners.** Ask first-time learners to find the starting lesson, explain a concept in their own words, apply it to a new example, and resume the route later. Passing builds and content validators cannot establish that students understand the material.
2. **Unscheduled tracks.** Python (`python_data`) and System Design are not in the v3 sprints. System Design content still lives in TypeScript files rather than `content/`; see decision D7 in the master plan.
3. **Interface pass.** The runtime theme in `frontend/src/index.css` (obsidian/emerald) no longer matches the Cobalt Studio description in `DESIGN.md` and `AGENTS.md`. The UI direction will be decided separately; see decision D1 in the master plan.

The current frontend assessment, visual contract, and shipped UI changes are recorded in [the UI/UX audit](docs/APEXCALIBER_UI_UX_AUDIT.md), [the design system](docs/APEXCALIBER_DESIGN_SYSTEM.md), and [the frontend changelog](docs/APEXCALIBER_FRONTEND_CHANGELOG.md).
