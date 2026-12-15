# WO-S01: RateLimiterSimulator and Tier A for `backend-m8-rate-limit-algorithms`

> **Status: built by Claude 15 Dec 2026** (owner: "start it", after the simulator list was briefed). First of the 4 backend simulators of [05b](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md) (CorsPreflight, EventLoopStarvation, TokenRotation, RateLimiter). **Branch:** `wo/s01-rate-limiter-sim`. **Never touch** `backend/patternforge.db`.

## Goal

An interactive picture for the rate-limit lesson: the same request times run through a fixed window, a token bucket and a sliding window log, one request at a time, with Allowed or Blocked (429, Retry-After) and the limiter's state in words. The lesson moves from Tier B to Tier A.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `frontend/src/components/curriculum/ratelimiter.ts` | new: pure logic (three limiters, Retry-After, busiest-span count) |
| `frontend/src/components/curriculum/RateLimiterSimulator.tsx` | new: the view (native selects, buttons, a table of requests) |
| `frontend/src/components/curriculum/curriculum.css` | `cv-rl` styles |
| `frontend/src/components/curriculum/LessonV3Body.tsx` | one line: render the component |
| `frontend/src/api/learningTypes.ts` | add the component name to the union |
| `backend/app/curriculum_schema.py` | add `RateLimiterSimulator` and `RateLimiterConfig` |
| `frontend/tests/ratelimiter.test.mjs` | new: 5 node tests checked against an independent Python run |
| `content/backend/m8-rate-limiting/rate-limit-algorithms.lesson.yaml` | Tier B to A: simulator, a 4th interview card (scale), intro and `deeper` text updated, the bar figure replaced by the simulator (a lesson has one of the two) |
| `content/data_systems/registry.yaml` | the row's tier B to A (DS03) |
| `docs/work-orders/WO-S01-rate-limiter-simulator.md`, `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md` | this order and status lines |

## Spec

1. Rules: fixed (3 per 10 s window, resets at the edge), token bucket (capacity 3, 0.5 tokens a second, lazy refill), sliding log (3 in any trailing 10 s). Three traffic patterns: edge burst, one every 2 s, one every second.
2. Every number on screen is computed by `ratelimiter.ts`. No typed counts. No `Math.random`, no clock.
3. State is never shown by colour alone (words, an underline on blocked rows). Native `<select>`. Reduced-motion safe (no animation).
4. Tier A needs a simulator and 4 to 6 interview cards including core, why and tradeoff: the lesson has 4 (core, why, tradeoff, scale).

## Tests and acceptance

```bash
cd frontend && node --test tests/ratelimiter.test.mjs && npx tsc --noEmit -p tsconfig.app.json && npm run build
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/review_gate.py WO-S01 wo/s01-rate-limiter-sim --base main
```
