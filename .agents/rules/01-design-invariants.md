---
trigger: always_on
description: Core Route Map visual, palette, semantic ownership, and copy honesty invariants for ApexCaliber.
---

# 01 — Core Design Invariants

## Brand & Surface System (Route Map, approved 8 Dec 2026)
- **Light Theme:** `--surface-0: #f1f3f2`, `--surface-1: #ffffff`, `--surface-2: #eaeeec`, `--surface-3: #e1e6e3`, `--text-1: #111613`, `--study-accent: #0b7a4b`. Source tokens: `frontend/src/design/tokens.css`.
- **Dark Theme & `[data-zone='night']` / `.stage`:** `--surface-0: #070908`, `--surface-1: #0F1311`, `--surface-2: #151A17`, `--surface-3: #1B231F`, `--text-1: #EEF2EF`, neon `#00F59B` actions (hover `#00CF7C`), dark mode only; light keeps `#0B7A4B` (decision #26). Glass (`.ds-glass`) is allowed on Home only; lessons and practice stay opaque. **Exception (owner-approved 9 Dec 2026):** the practice Step 3 story cards and their dialog frame (`components/workspace/StoryHand.tsx`, `stories.css`) may use glass; story text stays on an opaque surface and falls back to solid under `prefers-reduced-transparency`. Do not extend glass to other study surfaces without owner approval.
- **Never hardcode competing dark fills** (`#0d1117`, `#161b22`, `#000000`) for code panels or cards; consume semantic tokens (`bg-void`, `bg-panel`, `bg-panel-2`, `text-chalk`, `text-muted`, `border-line`).
- **Anti-Violet Rule:** Never introduce `#8b5cf6`, violet gradients, `text-orchid`, or purple (`OKLCH` hue `270–330deg`) into UI chrome, progress rings, timeline bars, or telemetry canvases. Use the action green (`--study-accent`), Emerald (`--color-emerald`), Amber (`--color-amber`), or Crimson (`--color-crimson`).
- **Zero Orphaned Brand Classes:** Never write undefined Tailwind tokens (`bg-brand`, `text-brand`, `border-brand`, `text-brand-light`). Use `bg-action`, `text-cyan`, `border-cyan`, or `var(--study-accent)`.

## Copy, Honesty & Restraint
- **No Slop Copy or Fake Telemetry:** Never use `Math.random()` for latency/throughput readouts, invented learner numbers, marketing clichés ("supercharge", "revolutionize", "cutting-edge"), or two-fragment slogan filler where direct capability naming is clearer.
- **No Captions Under Visuals:** Interactive traces, code demos, and diagrams are self-labeled inside their own headers; never place italic or mono explanatory captions beneath them.
- **No Emojis in UI Chrome:** Use crisp Lucide icons at consistent stroke weights rather than Unicode emoji characters (`🪙`, `⚡`, `🔥`) in buttons, HUD badges, or telemetry pills.

## Component & Accessibility Ownership
- **Fonts:** Use self-hosted `Inter` (`--font-sans`), `Sora` (`--font-plate`), and `JetBrains Mono` (`--font-mono`) strictly via theme tokens. No external font CDNs.
- **Dialogs & Selects:** Retain native `<select>` controls for OS popup geometry and `@radix-ui/react-dialog` for accessible modals/drawers.
- **Opaque Reading Surfaces:** Study guides, dashboards, and problem statements stay solid (`bg-panel`) with `max-width: 72ch–75ch`; reserve subtle translucency only for transient navigation bars or stage overlays.
