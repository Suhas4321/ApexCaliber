# WO-F01: A passed check can be answered again

> **Status: fixed by Claude 15 Dec 2026** after the owner's screenshot of `dsa-m0-signature`: every check said "Understood" and "Passed" although the owner had not answered, and no answer or explanation could be seen. **Branch:** `wo/fix-passed-checks`. **Never touch** `backend/patternforge.db`.

## Cause

Checks are marked passed from three places, none of which shows the answer: answering them, the "skip the foundations" button (`fast-track`, marks every lesson of the track mastered with all checks passed) and the 11 Dec migration (`carried_progress`, copies old mastery onto the new lesson). The lesson page treated a passed check as finished: choices locked, button "Understood", badge "Passed", and no way to see the explanation. The owner's DB shows `dsa-m0-signature` mastered with `[0, 1]` at the same second as other lessons.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `frontend/src/pages/LessonPage.tsx` | a passed check stays answerable: choices and the typed field are open, the button says "Check answer" (and "Understood" after a right answer), the badge says "Passed earlier. Answer again to see why." |
| `docs/work-orders/WO-F01-passed-checks-review.md`, `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md` | this order and status lines |

## Note

The server keeps a passed check passed (it only adds), so a wrong answer never un-masters a lesson.
