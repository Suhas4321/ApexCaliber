# Networking audit: can a fresher learn from these lessons? (28 Dec 2026)

**What was read:** all 45 lessons in `content/networking/` (modules 0 to 7) with their practice tasks. Networking has no separate practice questions.
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding, servers and networks.
**Status:** all 45 lessons and the 8 module summaries are rewritten. Branch `content/networking-beginner`. Not merged, not live.

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "**firewall** (a filter for connections)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.
4. One term for one thing in all lessons: client, server, router, packet, port, round trip (RTT), load balancer.

## 2. What was wrong

The amount of content was good, and nearly all facts were right. The wording was the problem.

| Problem | Example (before) | Now |
|---|---|---|
| Several new words in one sentence | "Each edge builds a **cache key** from the URL (`scheme + host + path`) and any headers listed in `Vary`" (CDN) | "How does the CDN know if it has the right copy? It builds a name from the URL and some headers, the **cache key**." |
| Titles only an expert understands | "Flow control and congestion control: CUBIC, BBR and slow start" | "Why a new connection starts slowly" |
| Picture language instead of the fact | "stop paying handshake tax" (connection pools) | "why one shared client is faster" |
| A formula without an example | "a `/n` subnet leaves `32 - n` host bits, giving `2^(32 - n)` total IPv4 addresses" (Networking math) | "With `/26`, 32 − 26 = 6 bits are free. 2 × 2 × 2 × 2 × 2 × 2 = 64 addresses." |
| Words only experts use | "cached DNS and a warm TLS socket cut that wait" (typing a URL) | "the browser still has the IP address, and the connection is still open" |
| Command names as headings | "Debugging HTTP with curl: -v, timing breakdown and -I" | "Find slow requests with curl" |

Average sentence length in the main texts (idea, comparison, example): **12.5 words before, 9.7 now**. The sentences were already short, so the main change is in the words and the order of the steps.

## 3. What was changed

- **Lessons:** title, summary, question, idea, comparison, example, texts in the pictures, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 42 of 45 titles are new.
- **Reference lessons:** all tables and lists.
- **Module texts** (`track.yaml`): all 8 summaries.
- **Interview map:** the 15 questions stay. They now name the module and no longer show internal lesson ids such as `net-m5-type-a-url`.

**Not changed:** code, tests, solutions, ids, links, prerequisites and sources. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared all 46 files with the state before the rewrite.

## 4. A mistake in the facts

- **Corrected:** in "Why a new connection starts slowly" (`net-m2-flow-congestion`), the correct answer said "4 round trips" and also "3–4 data flights". The calculation gives 3 rounds: 10 + 20 + 40 = 70 packets. It is still the third choice.

I checked the calculations and commands again while rewriting. I did not read the linked sources again.

## 5. Checks

| Check | Result |
|---|---|
| Backend tests for lessons and tracks (`test_lesson_v3_1`, `test_curriculum_v3`, `test_os_net_retro`, `test_glossary`, `test_learning_paths`, `test_stats`, `test_fast_track`) | 682 passed, 0 failed (463 + 207 + 12) |
| Rest of the backend test suite | not run here for this branch; GitHub runs it after the push |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all Networking lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Script that compares 46 files with the state before | only text fields changed; no code, tests, answers, ids or links |
| Browser at 375 px, scratch database | 45 lesson pages without sideways scroll or cut-off text; three lessons and the track page looked at |

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals. They still use the old, harder wording.
- **The line under the track name** on the Networking page ("DNS resolution, TCP 3-way handshakes, ..."). It is in the app and not in the lessons.
