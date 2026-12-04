---
name: apex-digestible-ux
description: Enforces ApexCaliber's anti-wall-of-text, anti-spoiler, plain-English UX standards across DSA workspaces, System Design steppers, Studio navigation, and lessons. Activate whenever modifying or reviewing any React page or UI component in frontend/src/.
---

# ApexCaliber Digestible UX Contract

**Core Law:** *Data is not the bottleneck—how we feed it to the learner is everything.* Never dump encyclopedia walls of text, expose solution spoilers early, or bury critical steps in hidden side tabs.

## 1. Digestibility & Plain-English Language
- **One Focused Thought Per Step:** Limit reading cards to `max-w-[72ch]`. Break multi-part pages (SOLID, LLD, HLD, DSA stages) into 3–4 crisp steps with explicit Back/Next progression.
- **Kill Academic Jargon:** Prefer human labels over textbook jargon:
  - Use *"Why Naive Code Freezes"* instead of *"Bottleneck Analysis"*.
  - Use *"The Core Trick"* instead of *"Invariant"*.
  - Use *"Quick Dry-Run Check"* instead of *"Mental Checkpoint"*.
  - Use *"Write Full Code"* instead of *"Verification Arena"*.
- **Clickable Micro-Explainers on Constraints:** Whenever raw math like `N ≤ 10^5` or `O(N²)` appears, provide a concise clickable explainer showing real execution impact (e.g., *10 billion pair checks ≈ 10s server freeze vs. 100k hash checks ≈ 1ms*).
- **Zero Gimmicks, Minimal Churn:** No mountain/travel maps, fake telemetry, or gratuitous layout rewrites. Change UI only where it reduces clutter or sharpens comprehension.

## 2. DSA Anti-Spoiler & No-Duplication Workspace Rules
- **Adaptive Layout:**
  - **Step 1 (Problem & Why Naive Freezes):** Single centered card (`max-w-[72ch]`), zero split pane, zero trace pane.
  - **Steps 2–4 (Coding & Tracing):** Split-pane opens cleanly—**Left Pane** pins `Problem Spec` (never duplicated on the Right), while **Right Pane** walks linearly through `Building-Block Micro-Drills` (inline, with a subtle skip option for confident users) → `The Core Trick + <StoryDeck/> + Dry-Run` → `Write Full Code`.
- **Runtime Trace Lock:**
  - **Never** preload `api.demoTrace(slug)` or `solution.code` into `Runtime Trace` on unsolved problems.
  - Keep `Runtime Trace` locked (`"Run your code to trace execution"`) until the user executes their own `Run`.
  - Auto-switch the Left Pane to `Runtime Trace` on user `Run` to animate *their* execution (handling syntax/runtime errors cleanly in the console without breaking the pane). Unlock the reference trace only after solving or explicit opt-in.

## 3. Unified Studio & System Design Shell
- Keep `Python & DSA` unified as the primary guided ramp (with an experienced-dev skip option), and keep domain pillars (`DBMS`, `OS`, `Backend`, `Networking`, `GenAI`, `System Design`) distinct in syllabus yet identical in 4-step progressive rhythm.
- Keep `Study`, `Interview Prep`, and `Tools` navigation shallow and aligned with `AGENTS.md` and `UX-CONTRACT.md`.
