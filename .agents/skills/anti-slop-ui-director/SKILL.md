---
name: anti-slop-ui-director
description: Enforces anti-AI-slop, low-clutter, typography-first UI/UX engineering grounded in open-source benchmarks (Impeccable, Vercel Web Interface Guidelines, No-Slop UI, AntiSlopUI, and Refactoring UI). Activate before designing, reviewing, or modifying any frontend layout, page, or component in frontend/src/.
---

# Anti-AI-Slop UI Director Skill

Distilled from open-source craft benchmarks (**`pbakaus/impeccable`**, **`vercel-labs/web-interface-guidelines`**, **`LeoStehlik/no-slop-ui`**, **`Vanszs/AntiSlopUI`**, and *Refactoring UI*).

## 1. Hard Bans ("If you can swap the logo and nobody notices, it's slop")

1. **Ban Card-in-Card Nesting ("Box-itis"):**
   - Never nest a bordered card inside a bordered card (`rounded-2xl` -> `rounded-xl` -> `rounded-lg` callouts).
   - Never put static paragraphs, headings, metrics, or non-clickable constraint labels inside closed border boxes.
   - Use **whitespace** (`24px–32px`), **typography weight**, or **a single `1px` full-width hairline divider (`border-t` / `divide-y`)** to group content.
   - Reserve closed container borders **strictly** for genuine interactive scopes (code editors, floating dialogs/popovers, selectable summary tiles).

2. **Ban Text Overload ("Never stuff 3 ideas onto one scrolling column"):**
   - Limit each focused screen/beat to **1 primary reading idea + 1 clear interaction**.
   - If a step mixes an explanation, multi-card stories, AND a multi-choice quiz vertically on one scroll, **break it into explicit progressive beats** (`1. Idea & Field Notes` -> `2. Quick Check`) with visible sub-tabs and clear Back/Next controls — never bury anything in hidden drawers, and never overload the eye.
   - Keep `>= 30%–35%` of the viewport as calm, open surface breathing room (`bg-panel` / `bg-void`).

3. **Ban Visual Noise & Decorative Clutter:**
   - **Zero `border` boxes around inline `<code>` tokens in running prose** (use monospace + subtle translucent fill `bg-panel-2/70` without a heavy box outline).
   - **Zero glowing highlighter blocks (`<mark>`)** across prose — use clean underline emphasis (`underline decoration-2 underline-offset-4`).
   - **Zero pill-in-toolbar tab containers** — use flat underline tabs (`border-b-2 -mb-px`) anchored on one `1px` bottom rule.
   - **Zero violet/purple gradients** (`#8b5cf6`), **zero frosted `backdrop-blur` glassmorphism over blobs**, **zero fake dashboards / `Math.random()` telemetry**, and **zero hollow SaaS copy**.

## 2. Type, Rhythm & Hierarchy Checks (`/typeset` + `/audit` Gate)

- **Measure & Line Height:** Keep reading prose strictly `<= 70ch–72ch` at `>= 15px–16px` (`line-height: 1.6–1.65`) and high ink contrast (`>= 84%`). Never drop readable labels below `12px`.
- **Distinct Type Steps:** Separate headings, labels, and body via real scale + weight contrast (`h1 > h2 > h3 > body`), not `1px` differences or timid all-gray hierarchy.
- **Definition Ledgers over Sub-Cards:** Render multi-part notes (`Context`, `Failure`, `Fix`, `Rule`) or specs (`Input`, `Output`) as clean two-column `<dl>` rows with `divide-y`, never stacked bordered rectangles.
- **Underline Links / Hairline Choice Rows:** Quiz/choice options sit cleanly inside `divide-y border-t border-b border-line` flat rows (highlighted by fill on hover/active), never chunky rounded-xl capsule cards per row.

## 3. Pre-Delivery Critique Questions

Before shipping any UI change, answer **Yes** to every check:
1. Did we keep **<= 1–2 structural container levels** total on the viewport?
2. Can the user see the **primary content AND primary next action** cleanly without wading through crammed paragraphs or inline code borders?
3. Do interactive elements look clearly distinct from static labels (`dotted underline` / accent affordance vs. bare text)?
4. Do **Dark Mode**, **Light Mode**, Desktop (`1440px`), Tablet (`1024px`), and Mobile (`390px`) all pass with zero horizontal scroll (`scrollWidth <= innerWidth`) and `>= 44px` mobile hit targets?
