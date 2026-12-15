# Claude Duet prompt: references for the backend track screens (UI-B2)

> Written 15 Dec 2026 by Claude for the owner to paste into Claude Duet (the $500 weekly credit; see memory `claude-duet-credit-plan`). Duet has no repo access, so the prompt is self-contained. The owner brings the result back to Claude Code; Claude shows the owner the shortlist, the owner picks, Claude makes mockups, the owner approves, only then code (reference-first rule). Duet only collects and describes references. It does not design or code.

```text
TASK: collect real reference links for 5 screens of a learning app. Research only. Do not design, do not write code, do not sign in anywhere, do not download or copy any images or text.

THE APP (context): ApexCaliber is a personal learning studio for backend engineering (FastAPI, databases, caching, queues). Dark-first with a light theme. Calm "route map" feel: a learner climbs a route of lessons. Serif headings, monospace for code, an emerald accent, no violet. Desktop and phone both matter. The learner is one person studying alone for interviews.

THE 5 SCREENS I NEED REFERENCES FOR:
1. MODE BAR on a track page: a small control that switches one track between views ("Roadmap | 7-Day | Patterns"). Looks like a connected strip or segmented control, not tabs that feel like a different page.
2. 7-DAY PLAN view: a list of days, each day holding 3 to 4 lessons with an estimate in minutes, and a progress state per lesson (not started, checks done, lab done, mastered). Honest about lessons that are "coming soon".
3. PATTERNS page: six named patterns, each listing its lessons in order with a mastery level and a "start here" suggestion.
4. MIXED REVIEW ROUND: a timed practice round (about 15 minutes): three random review tasks, the topic is hidden until you finish, a visible timer, a calm finish summary. It should feel like a mock interview, not a game.
5. MASTERY CHIPS: tiny status markers for a lesson (checks done, lab done, mastered) that work by shape and text, not by colour alone.

WHAT TO RETURN: 3 to 4 references per screen, 15 to 20 in total. For each reference give:
- Name of the product or site, and the exact page URL.
- Which screen (1 to 5) it is a reference for.
- Two lines: what it does well that we could borrow (layout, hierarchy, density, states), and one thing we should NOT copy.
- How it behaves on a phone, if you can see that.
- "Verified": yes only if you opened the URL yourself today and it loaded without a sign-in. If you could not open it, mark "not opened" and still list it last. Never invent a URL, never describe a page you did not open.

SOURCES TO PREFER: public pages of learning products, course platforms, interview-practice tools, fitness or habit trackers (for day plans and progress), exam-prep timers, and design-system galleries (for segmented controls and status chips). Public Dribbble or Behance shots are fine only as a secondary reference. No pages behind a sign-in or paywall.

THEN: pick the 6 strongest overall (at least one per screen), rank them, and say in one line each why. Put everything in one table in a file I can open (a Doc or a sheet) and give me the top 6 in chat as well.

RULES: be honest about what you could not open. Keep each note short, plain words. If you are not sure about something, say so instead of guessing.
```
