# Public launch and student accounts

**Status:** Local mode now has a single username/password account with a server-side password hash and HTTP-only session cookie. Hosted mode implements managed email sign-in, verified API identity, and owner-keyed progress tables, but has not been connected to a real Supabase project or deployed. The code runner remains deliberately disabled in hosted mode. Do not put the local FastAPI server on a public address.

The inventory below records the risks identified in the original local application. The implementation resolves the identity and backend ownership foundation, keeps admin routes out of hosted mode, and disables public execution; the remaining launch gates still apply.

## Product decision

The hosted student site starts with sign-in, as requested for the current product journey. Preserve the requested lesson or practice path through the email-link callback. A returning student with a valid saved session goes straight to that path. Local development requires one local account and keeps all pre-existing local progress under that identity. The API may still expose non-personal curriculum reads; verified backend identity remains the security boundary for personal data.

For the first public release, use **Supabase Auth** for managed email sign-in, then add Google sign-in after its provider credentials and redirect URLs are configured. Keep FastAPI as the application API and use Supabase PostgreSQL as the durable database. The local password implementation is deliberately limited to a single localhost account and must not be used as a public account service. The existing `DATABASE_URL` support is only a database connection; it does not provide authentication or data isolation. Supabase's [React quickstart](https://supabase.com/docs/guides/auth/quickstarts/react) covers the Vite client and its publishable key. The key is public by design; a service-role key or JWT signing secret must never be placed in `VITE_` variables or the browser.

## Baseline inventory and public requirements

| Area | Current behavior | Required public behavior |
| --- | --- | --- |
| Identity | No login or server-side identity | Managed sign-in; FastAPI verifies every access token, issuer, audience, expiry, signature, and algorithm before using its `sub` claim. |
| Progress | `LessonProgress` and `Progress` are keyed only by lesson/question | Every student-owned row has `user_id`; reads and writes are scoped by verified identity. |
| Other student data | `PitchNote`, `Draft`, and `Submission` have no owner | Scope drafts, pitches, submissions, review queue, activity, and stats; index common `(user_id, ...)` lookups. |
| Browser data | System-design completion, journey state, drafts, and some scores live in `localStorage` | Move learning records to student-owned server storage; keep harmless layout/theme preferences local. Never let one signed-in user see the previous user's local data on a shared browser. |
| Backup | One global JSON file is automatically restored on startup; `/api/backup/*` is public | Remove backup/restore from the public API. Use managed database backups and an explicit, authorized per-user export/delete flow. Never restore one user's snapshot over everyone. |
| Content administration | `/api/content/reload` is public | Make content publishing a deployment/admin operation, unavailable to ordinary students. |
| Code execution | `/api/playground/run`, question runs, and demo traces execute Python subprocesses on the API machine | Keep public arbitrary-code execution off until a separate, constrained worker service is in place. Timeouts and AST filters are not a security boundary. |
| AI coach | A public endpoint can consume a paid API key | Require a student session, per-user and global quotas, response limits, and budget alerts before enabling it publicly. |
| Deployment | Local launcher binds to `127.0.0.1`; no deployment/CI configuration | HTTPS, managed Postgres, secrets at the server, tested migrations, backups, monitoring, staging, and rollback. |

The server must determine ownership from the **verified token**, not a `user_id` supplied by the browser. All student-owned queries, caches, exports, and background jobs must preserve that scope. This follows the [OWASP Multi-Tenant Security guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html). If the FastAPI database connection uses a privileged PostgreSQL credential, SQL row-level security does not automatically protect an unscoped SQLAlchemy query; enforce ownership in the API and add database RLS with an appropriate restricted role as defense in depth. Supabase's [JWT guide](https://supabase.com/docs/guides/auth/jwts) documents verification with the project's JWKS. A decoded token or client-side session check alone is not authorization.

## Implementation sequence

### 1. Separate local and hosted modes

Local mode now requires setup and sign-in before the browser opens the learning app; its backup and content-reload actions require the same session. Hosted configuration must fail startup unless the auth project URL, database URL, and HTTPS origin are present. In hosted mode, remove backup and content-reload routes, disable AI coach until quotas exist, and disable all server-side code execution until an isolated worker is ready. This makes a lesson-only beta possible without claiming that the coding playground is safe. Add a clear health/readiness check for the deployed API.

### 2. Add accounts and ownership together

The Supabase browser client and shared `AuthProvider` restore a saved session before the hosted entry gate chooses a route. The API client sends the current access token as a bearer token. FastAPI verifies it using the project's asymmetric signing keys, with a fixed allowed algorithm and explicit issuer/audience checks, and creates a typed current-student dependency. Curriculum reads can remain public at the API layer, but every student-specific read or write requires that dependency. The hosted browser takes unsigned visitors to sign-in before rendering the curriculum.

Several current curriculum responses combine lesson/question content with the learner's progress. Split those into public content and authenticated personal state, or return an explicitly empty anonymous progress view. Do not let an anonymous read of a lesson, world, or question inherit another student's state.

Use a real migration tool such as Alembic to add `user_id` to `lesson_progress`, `progress`, `pitch_notes`, `drafts`, and `submissions`; update unique keys so multiple students can share a lesson/question without overwriting one another. Define the ownership rule for any future note, review, or design assignment table before adding routes. Existing local progress needs a deliberate one-time import into a chosen account. Do not auto-assign it to the first person who signs in; the current JSON backup may contain private drafts and must not be committed or exposed by the server.

The backup file was previously tracked in Git and appears in repository history. It has now been removed from tracking while retaining the local copy. Before opening the repository publicly, inspect that history for sensitive learner content and decide whether history cleanup or data rotation is needed; removing it from the latest commit does not erase older copies.

### 3. Consolidate saved learning state

Make a small server-side learning-state API for system-design completion, journey stage, predictions, and lesson/check history. Distinguish **visited**, **practiced**, and **demonstrated understanding**; avoid treating a single correct guess as mastery. Keep per-device layout, theme, and animation preferences in local storage. On login, offer an explicit one-time import of anonymous local work after showing what will be moved. On logout, clear student-specific cached state.

### 4. Restore safe practice

> **Curriculum v3 (7 Dec 2026):** SQL practice moves to **PGlite running in the learner's browser** (Web Worker), so hosted mode can offer the SQL arena without a server runner ([curriculum/04_DBMS_AND_SQL.md](./curriculum/04_DBMS_AND_SQL.md)). Its hidden test datasets ship to the client and are **not** tamper-proof; never treat a client-side pass as verified credit. Python/DSA execution in hosted mode still needs the isolated worker described below.

Run submitted code in a separate worker with no application/database secrets, no outbound network by default, a read-only base image, an ephemeral working directory, a non-root user, CPU/memory/time/output/process limits, and concurrency/rate limits. Queue jobs; the API stores an owner-scoped job and returns its result. Review the isolation design against the [OWASP Docker guidance](https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html). A container on the same host is only one layer; use a dedicated worker and host-level isolation suitable for untrusted code. Re-enable the playground only after adversarial tests and abuse limits pass.

### 5. Release professionally

Start with one managed HTTPS container serving the existing built React app and FastAPI under the same origin, plus managed Supabase Auth/Postgres. This keeps routing and CORS simple. Deploy an isolated runner separately later. Add a staging environment, reproducible build, CI checks, database migration step, error monitoring, privacy notice, data export/deletion path, and a tested database restore procedure. Keep payment and gamification out of the first release; measure whether new learners can find the starting lesson, explain a concept in their own words, and return to it later.

Treat professional quality as a learner journey, not just a polished homepage: one obvious **Start learning** action per learning area; a visible path from basics to application; consistent buttons, labels, spacing, and loading/error/empty states; keyboard and mobile usability; readable lesson widths; and a reliable **Resume where I stopped** action. Test these on the homepage, learning-area entry, lesson, question, and account screens as one system. Keep category accents distinct while making the mountain map an optional way to explore rather than a required first step.

## Release gates

1. **Two-account isolation:** A cannot read, overwrite, export, or infer B's progress, drafts, pitches, submissions, stats, or system-design work; check every route and cached response.
2. **Anonymous behavior:** The hosted browser opens sign-in before curriculum pages and preserves the requested destination. Direct unauthenticated API writes and personal reads fail with `401`; public curriculum API reads never include another student's state.
3. **Session behavior:** Expired or forged tokens fail; sign-out removes personal data from the visible page; refresh and a second device resume the same account.
4. **Administration:** Backup/restore and content reload cannot be called from the public site, even by an ordinary signed-in user.
5. **Execution:** No arbitrary learner code runs in the API process or on a machine holding production secrets; timeout, resource, network, output, and abuse tests pass.
6. **Operations:** Migrations and rollback are tested on staging; database backups are restored in a drill; HTTPS, secret handling, error reporting, and uptime checks are verified.
7. **Learning quality:** A handful of target beginners can start the concept route without help and demonstrate an idea in a new example. Fix the observed confusion before adding more visual effects.

**Launch boundary:** Until gates 1–4 and 6 pass, keep the app on localhost or a private, access-controlled demo. A public *concept-only* beta can precede gate 5 only if every execution endpoint is disabled server-side. Do not publish the current server simply by changing its bind address.
