---
version: alpha
name: ApexCaliber
description: A first-principles engineering learning journey with a clear marketing entrance and a focused study workspace.
colors:
  canvas-light: "#F1F3F2"
  panel-light: "#FFFFFF"
  sunken-light: "#EAEEEC"
  text-light: "#111613"
  action-light: "#0B7A4B"
  canvas-dark: "#070908"
  panel-dark: "#0F1311"
  sunken-dark: "#151A17"
  text-dark: "#F4F6F5"
  action-dark: "#00F59B"
  brand-neon: "#00F59B"
typography:
  sans:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
  display:
    fontFamily: "Schibsted Grotesk, Inter, sans-serif"
  lesson-heading:
    fontFamily: "Source Serif 4, Georgia, serif"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
rounded:
  DEFAULT: "0.75rem"
  sm: "0.375rem"
  md: "0.5rem"
  lg: "1.5rem"
spacing:
  landing-page-max: "80rem"
  landing-section-gap: "7rem"
  product-reading-max: "75ch"
components:
  button: {}
  card: {}
  navigation: {}
  learning-demo: {}
---

# ApexCaliber design system

## Overview

### Creative North Star

A focused study desk that moves from a first idea to a working engineering solution. The **Route Map** direction (approved 8 Dec 2026) treats each track as a transit line and each lesson as a station, in the brand's black and green. The learning workspace starts with one next step and uses quiet reading surfaces, consistent controls, and plain navigation.

### Product context and register

- **Audience and primary job:** Engineering students and graduates preparing for coding interviews and software jobs. Help them understand an idea, see it in code, practice it, and resume their route.
- **Markets and language:** English-language product; the repository does not define a country-specific market.
- **Usage scene:** A laptop for lessons and code practice, with a phone-friendly public entrance and reading flow.
- **Register:** Hybrid. `/` is a marketing entrance, `/sign-in` is the auth transition, and `/app` plus the other learning routes are product UI.
- **Signature:** A small two-sum learning example that moves from reasoning to code on the homepage.
- **Restraint:** Explanations and real practice should lead. Avoid invented outcome numbers, testimonials, or complete-curriculum claims while the authored foundation library is growing.
- **Anti-references:** Generic gradient SaaS heroes, three identical benefit cards, and decorative code windows with no actual teaching content.
- **Token ownership:** This file documents the runtime source of truth. Product tokens live in `frontend/src/index.css`; public-page tokens live in the `.landing` scope of `frontend/src/pages/LandingPage.css`. The existing product contract is detailed in `docs/APEXCALIBER_DESIGN_SYSTEM.md`.

## Colors

Route Map, light: neutral green-grey ground `#F1F3F2`, white panels, sunken wells `#EAEEEC`, ink `#111613`, supporting text `#49524D`, secondary text `#5B6560`, deep emerald actions `#0B7A4B` (white on it 5.4:1). Dark: obsidian `#070908`, panels `#0F1311`, text `#F4F6F5`, supporting `#A8B2AC`, neon `#00F59B` actions (hover `#00CF7C`, dark text on it 13:1), the same palette as the landing page (decision #26). Light keeps deep emerald `#0B7A4B`, because neon fails contrast on light grounds. Colour follows 60-30-10: background, distinct panels, and green only on the primary action, current progress, links and the hovered or active item. Home (intro, continue panel, track cards) may use glass panels (`.ds-glass`, solid under reduced transparency) and a static glow behind the page top; lessons and practice stay opaque, except the practice Step 3 story cards and their dialog frame (owner-approved 9 Dec 2026), whose story text still sits on an opaque surface. One accent for the whole app (decision #21, 8 Dec 2026): tracks are told apart by their own icon (code, terminal, database, chip, globe, server, network, sparkles), never by a colour of their own; active and done states use the accent, everything else stays neutral grey. Semantic success, warning and error keep their meanings. Code and simulators sit on a dark stage in both themes. All text passes WCAG AA; control borders reach 3:1. Design tokens live in `frontend/src/design/tokens.css`; `frontend/src/index.css` mirrors them for the live app.

## Typography

Inter handles prose and controls. Schibsted Grotesk gives app headings and numbers a clear identity. Lesson headings use Source Serif 4 for a calmer reading feel (owner's pick, 8 Dec 2026). JetBrains Mono is reserved for code and compact data labels. Fonts are self-hosted. Lesson prose is 17px with 1.7 line height and a maximum measure of about 70ch. The landing page keeps Sora.

## Layout

The learning shell is an inset dashboard: a 268px sidebar on the page ground (logo, Home, Practice, Progress, the tracks with their icons, tools, private) that folds to a 64px icon rail via the header toggle, ⌘/Ctrl+B or its edge rail. Clicks fold it smoothly (220ms), the shortcut is instant; icons never move, labels fade, and the rail names each icon in a tooltip. A track opens like a dropdown to list its modules; the current one carries a thin green bar; content sits in a raised panel with a sticky 56px header (breadcrumb, search, streak, theme, account avatar). The account lives top right: hover or keyboard focus shows a short card, click opens the profile (Progress until a profile page exists). Below 1024px the sidebar is a Radix drawer. Questions and the code playground keep their full-screen workspace structure.

Home: greeting, a Continue learning row (lessons in progress with custom SVG covers, one motif per topic on a soft tint of the accent; no stock photos), a learning overview with a radar of all nine tracks beside the last seven days, then all tracks as one board, each with its icon and the next lesson. Lessons: the track's lesson list on the left (the app sidebar folds to its rail), a reading column, and "On this page" with scroll-spy on the right; Focus mode hides everything but the text. Sections follow the pedagogy order on one scrolling page. Progress uses actual data only. The reference specimen is `/design` (`?view=home|track|lesson|profile`, `?mode=dark`).

## Elevation & Depth

Use borders and tonal surfaces for most grouping. Reserve the largest shadow for the homepage's learning demo; keep lesson reading cards quiet. The product header and reading surfaces stay solid. A light frosted treatment is confined to the example playback dock; diagrams respond gently to hover. No continuous decorative animation runs behind study material.

## Shapes

The homepage uses compact 6–13px corners to evoke an editor and worksheet. Product cards and controls use a shared modest radius. Code and route labels use thin dividers.

## Components

### Foundational visual states

Actions have visible focus, hover, and pressed states. Disabled and busy states preserve button size. Errors explain a recovery action. The existing product skeletons remain the loading treatment.

Native select menus are intentional in the editor, revision sheet, playground, and interview tools: the operating system owns their popup geometry and keyboard behavior. Keep trigger styling in the shared palette. Long lesson notes grow with their content instead of showing a resize handle.

### Buttons and actions

Product actions use the action green; the public primary action keeps the landing page's own style. Log out stays in the account menu, including coding workspaces. There are no per-track colours; the shared action colour is the only accent.

### Navigation and data display

Homepage navigation jumps to the method, learning areas, and reserved demo. `/app` is learning home. The shared sidebar owns learning home, subjects, progress, practice, system design, interviews, pattern finder, revision guide, and playground. Account actions stay in the avatar menu; local backup remains under More. Search uses the existing local topic/question index and keyboard shortcuts, now inside a Radix focus-trapped dialog with explicit clear and close controls.

### Forms and overlays

Hosted mode uses an email-link sign-in form. Local mode uses a one-account username and password form backed by a server-side hash and an HTTP-only session cookie. Form errors remain inline and announced.

### Iconography

Lucide provides restrained interface symbols, paired with text for actions. The existing summit mark remains the ApexCaliber logo, on its neon green tile.

### Motion

Use short hover feedback and state changes only. Respect reduced motion. Keyboard and frequent actions (sidebar toggle) never animate. A dedicated motion pass follows layout approval (UI_UX_PLAN § 11 #16). The homepage learning example changes only on user input.

The public homepage reserves room for a future code-driven learning demo. Defer its final motion graphic until the interior learning and editor layout is chosen; the demo must show the real product experience rather than a fictional interface.

### Content and data visualization

Say what learners will actually do: understand, trace, write, and check. The homepage shows a real small example and describes partial foundation-route coverage honestly.

## Do's and Don'ts

- **Do:** Show the bridge from a simple idea to code and practice.
- **Do:** Lead the learner through one next action, then offer subjects and tools.
- **Do:** Preserve distinct subject accents within one shared product layout and control system.
- **Do:** Preserve all authored learning content and practice capabilities during any interface redesign.
- **Don't:** Invent placement claims, learners, testimonials, or course completeness.
- **Don't:** Let decorative UI crowd a lesson's explanation or code.

## References and implementation status

- [ExpertCode](https://expertcode.framer.website/) informed the editorial hierarchy and dark product example.
- [Aceternity Startup](https://ui.aceternity.com/template-preview/startup-landing-page-template) informed the hero grid and action alignment.
- [systemcraft.in HLD pages](https://systemcraft.in/hld/) informed the three-column lesson layout and Focus mode; content and palette are ours.
- [Codecademy dashboard](https://www.codecademy.com/learn) and [Exercism tracks](https://exercism.org/tracks/python) informed the quiet, legible learning home and topic lists. These are design references, not copied layouts or assets.
- The static homepage example remains the placeholder for a future motion graphic. Its final animation will follow the approved lesson and editor UI.

## Canonical runtime mapping and approved migration

The owner approved the Route Map direction in brand green on 8 December 2026, replacing Direction A (Cobalt Studio, 11 November 2026). It is not a feature-specific override.

| Role | Runtime owner | Consumers |
| --- | --- | --- |
| Design tokens and primitives | `frontend/src/design/tokens.css` | `/design` specimen; source for the live mirror |
| Palette, type, focus, scrollbar | `frontend/src/index.css` | Tailwind aliases and all product components |
| Layout, reading rhythm, cards, navigation | `frontend/src/pages/StudyPages.css` | App shell and learning pages |
| Shared actions and statuses | `frontend/src/components/ui.tsx` | Product controls |
| Desktop/mobile navigation | `frontend/src/components/StudyNavigation.tsx` | Normal shell and focus-workspace variant |
| Modal behavior | Installed Radix Dialog | Navigation, curriculum drawer, command palette |
| Subject art | `frontend/src/components/SubjectArtwork.tsx` | Learning home and subject introductions |
| Demonstration state | `frontend/src/components/ConceptPreview.tsx` | User-paced sample, independent of learner progress |
| Public palette adapter | `frontend/src/pages/LandingPage.css` | Public entrance |

See `UX-CONTRACT.md` for behavioral ownership. All authored learning data stays unchanged. The final homepage motion graphic remains deferred.
