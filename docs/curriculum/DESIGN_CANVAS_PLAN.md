# Draw it yourself: a canvas for System Design practice (plan, 23 Dec 2026)

Status: **step 2 is built (23 Dec 2026): question 1, search box ideas, works in the app.** The owner said yes to the mockup the same day. Next: the owner does one real round (section 6).

Mockup: [`docs/ui/mockups/design-canvas/`](../ui/mockups/design-canvas/) (`pictures/`, `source/`; the clickable build in `built/` is not in git).

## 1. The idea, and is it good?

The owner's idea: give a blank canvas like Excalidraw, let the learner draw the design, and show the answer only after that. No AI review.

**Yes, build it, but small.**

- **It fills a real gap.** The 55 lessons show finished pictures. `practice-big-system` says "take paper and draw", and the app offers nothing for that step.
- **It is the tool of the real round.** Hello Interview names Excalidraw as an example of the drawing tool and says to practise with the tool before the day. IGotAnOffer says most Meta candidates use a tool such as Excalidraw. For Google the reports differ (Google Doc, Google Drawings).
- **Drawing helps learning.** In Bobek and Tversky (2016), students who drew their own explanation of a chemistry topic learned more than those who wrote one. The study was not about software.

**Where it is weaker:**

- **Without a review, people are kind to themselves.** So the answer comes with a short list of yes/no points, not only a picture.
- **For SDE-1 it comes second.** See section 3. Class design and DSA matter more there, so the first version is one question, not a big project.

## 2. What we have (System Design, 55 lessons)

| Group | Lessons | Canvas? |
|---|---|---|
| Big systems with their own question | 21 lessons, 10 questions | **Yes** |
| Practice round, big system (search box ideas) | 1 | **Yes, first** |
| Unique ids, cache cluster | 2 | Later. One idea each, not a 45-minute round |
| Building blocks (cache, queue and so on) | 9 | No. They teach one part at a time |
| How the round works | 3 | No |
| Clean classes, class design problems, practice round | 6 + 12 + 1 | Not now. That round is about code, and those lessons already have a code task |

### The 11 questions

"Seen in" means the question is on a public list. HI = Hello Interview's problem list, Meta = the Meta questions IGotAnOffer collected from candidate reports. Both read on 23 Dec 2026. Such lists show that a question is common, not that a company will ask it.

| # | Question | Lessons | Seen in |
|---|---|---|---|
| 1 | Search box ideas | `practice-big-system` | Meta ("auto-complete service for a search engine") |
| 2 | URL shortener | `url-shortener-*` (3) | HI (easy) |
| 3 | Rate limiter | `rate-limiter-*` (2) | HI (medium) |
| 4 | News feed | `news-feed-*` (2) | HI (medium), Meta |
| 5 | Chat | `chat-*` (2) | HI (medium), Meta |
| 6 | Notifications | `notifications-*` (2) | HI (medium) |
| 7 | Code runner | `code-runner-*` (2) | HI (medium, "LeetCode"), Meta ("HackerRank") |
| 8 | Video upload and play | `video-*` (2) | HI (medium, "YouTube"), Meta |
| 9 | Ride matching | `ride-matching-*` (2) | HI (hard, "Uber") |
| 10 | Payments | `payments-*` (2) | HI (hard) |
| 11 | Shared document | `shared-doc-*` (2) | HI (hard, "Google Docs") |

### New questions for later

In the 11 above, the learner has already seen the answer in a lesson. A question without a lesson is the real test. Best four: **ticket booking** (HI, Meta), **flash sale** (HI), **file storage like Dropbox** (HI), **game leaderboard** (HI). Flash sale, files and leaderboard are also the three that `practice-big-system` tells the learner to try next.

## 3. Where these questions come up

| Where | What the source says |
|---|---|
| Meta | Design rounds of 45 minutes, from level L4 up (IGotAnOffer) |
| Google | No design round of its own at L3 in any report; reports differ for L4; standard from L5 (techinterview.coach) |
| Amazon | SDE II: "Expect at least one question on software systems design" (Amazon's own prep page) |
| India, SDE-1 | Weak evidence. One candidate's post (Feb 2026) names machine coding, such as a parking lot in 60 to 90 minutes, and questions about a million clicks a second. A 2021 Flipkart SDE-1 report also names a 90-minute machine coding round |

So an SDE-1 mostly meets this as a follow-up ("now a million people use it") and less as a full drawing round. From SDE-2 on, it is a full round.

## 4. How it works for the learner

1. **Question.** The interviewer's sentence, the five steps from lesson 1 with their minutes, and a clock. The clock never stops you.
2. **Board.** Real Excalidraw with four faint headings: Ask, Actions, Data, Drawing. Plain boxes only. We don't offer our nice server and database pictures, because the interview won't either, and they would give the answer away.
3. **What the interviewer answers.** Closed at first, with the line "Write your own questions on the board first."
4. **Show the answer.** The first drawing is saved for good. Then side by side: your drawing, and our answer with Next / Back / Play.
5. **Check yourself.** Eight yes/no points, written for this question.
6. **Say it.** First speak your own answer, then open the 45-second one.
7. **Fix my drawing.** The board opens again with your drawing.

**Phone:** no board. The same question and clock, "draw on paper", then the answer and the points. This is also the way for people who can't use a canvas.

**On purpose not in it:** AI review, automatic marks (finding the word "cache" in a box says nothing about the design), sharing, drawing together, voice recording, streaks.

## 5. How to build it

### The drawing tool

| Option | Verdict |
|---|---|
| **`@excalidraw/excalidraw` 0.18.1** | **Pick.** MIT licence, supports React 19, saves as JSON, the same tool as in many interviews |
| tldraw | Needs a licence key on a live site. The free one is given on request and shows a watermark |
| Our own canvas | Much more work, and nobody uses it in an interview |

Tried on 23 Dec 2026 in a test build with Vite 8 and React 19:

| Found | What we do |
|---|---|
| The board is about 360 kB to download (compressed, fonts not counted) | Load it only when a board opens. No other page gets heavier |
| Fonts come from an outside server by default | Host them ourselves. Leave out the 13 MB Chinese font, so only someone who types Chinese, Japanese or Korean would still ask the outside server for it |
| Words were cut off when the board opened before its fonts were ready | Load the two fonts first |
| Its colours are violet, which our design rules forbid | Set its colour variables to our greens and greys |
| `npm audit` lists 12 warnings (9 high), nearly all from the Mermaid import | Put an empty file in place of that import and hide its menu. Tested: it works. Pin `nanoid` to a fixed version. `npm audit` will still list the unused packages |
| A drawing with 18 pieces is about 11 kB | Save it as text in our database |
| A selected box opens a style panel that covers the notes on the left | Accept it. This is how Excalidraw works in the interview too |

### Content

One file for each question, because a question covers 1 to 3 lessons: `content/sysdesign/boards/<id>.board.yaml`.

| Field | What |
|---|---|
| `id`, `title`, `question` | The interviewer's sentence |
| `lesson` | The lesson that sends the learner to the board; the button "Draw it on the board" stands in its example step |
| `replies` | What the interviewer answers |
| `answer` | One `system` picture of the whole design, same format as in the lessons (at most 8 parts). Its first step shows everything at once |
| `points` | Eight yes/no points, each about something you can see on the board or said out loud |
| `say` | The 45-second answer |

A new schema `DesignBoard` in `backend/app/curriculum_schema.py` checks it with the existing picture rules. For question 1 all the text exists. The other ten need replies, one joined picture, points and one joined spoken answer, because their lessons split these over two or three parts.

### Saving

- New table `student_boards`: `user_id` + `board_id` (key), `scene`, `first_scene`, `points`, `opened_at`, `updated_at`. The step and its clock stay on the device. Made by migration `0003_student_boards`, with a way back, like the last two. No existing table changes.
- `GET /api/boards` (the list), `GET /api/boards/{id}` and `PUT /api/boards/{id}`. Limit 500 kB for one drawing. `first_scene` is written once and never replaced. No pictures can be added to a board.
- Every change goes to `localStorage` at once and to the server a moment later, so a refresh or a lost connection loses nothing. The newest save wins, like code drafts today. Another open tab takes over the change.
- The table joins the backup (`USER_TABLES` and `KEEP_WHEN_ABSENT`), so an old backup doesn't wipe drawings.
- A finished board does not count as a finished lesson.

### Pages

- Address: `/tracks/system_design/draw/:boardId`, full screen like a lesson.
- Ways in: a button in `practice-big-system`, and a "Draw it yourself" list on the System Design page. For questions 2 to 11: a button at the end of the last lesson.
- New: `pages/DesignBoardPage.tsx`, `components/board/`, `lib/boardSave.ts` (rules, tested), `lib/useBoard.ts` (loading and saving). Used again as they are: `SystemDiagram`, the tokens, the save pattern of `useDraft`.
- Excalidraw's keys only work inside the board. Ctrl+K opens our search there too. The page has no sidebar, like the practice page.

## 6. Order of work

| Step | What | Ends with |
|---|---|---|
| 1 | Plan and mockup (done) | **Owner says yes, or what to change** |
| 2 | Question 1 (search box ideas) complete: board, answer, points, saving, phone. Tried on a copy of the database (built 23 Dec) | **Owner does one real 45-minute round** |
| 3 | Questions 2 to 5: URL shortener, rate limiter, news feed, chat | Owner says yes |
| 4 | Questions 6 to 11 | Owner says yes |
| 5 | Four new questions without a lesson | Owner says yes |

Stop after step 2 if the round doesn't feel useful. Everything after it is mostly writing.

**Checks for step 2:** schema and API tests; a drawing survives refresh, a second tab, a lost connection, and backup and restore; keyboard; 390, 768, 1280 and 1440 px; dark and light; no request to an outside server; the other pages' download size unchanged; `tsc`, build and lint.

**Not tried yet:** Safari, Firefox, a tablet with a pen, a real phone, a full 45-minute drawing.

## 7. Sources (read 23 Dec 2026)

- Hello Interview: [Delivery Framework](https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery), [Guided Practice](https://www.hellointerview.com/practice/overview), [problem list](https://www.hellointerview.com/learn/system-design/in-a-hurry/problem-breakdowns)
- IGotAnOffer: [Meta System Design Interview](https://igotanoffer.com/blogs/tech/meta-system-design-interview)
- techinterview.coach: [Google System Design Interview](https://techinterview.coach/blog/google-system-design-interview) (20 Nov 2026)
- Amazon: [SDE II Interview Prep](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii) (search excerpt only)
- India, SDE-1: [LinkedIn post](https://www.linkedin.com/posts/chiragagrawal17_softwareengineering-systemdesign-java-activity-7428325200519274496-PbZt) (14 Feb 2026), [Flipkart SDE-1 report](https://www.naukri.com/code360/interview-experiences/flipkart/flipkart-interview-experience-nov-2021-exp-0-2-years) (2021, search excerpt only)
- Bobek and Tversky (2016), [Creating visual explanations improves learning](https://doi.org/10.1186/s41235-016-0031-6) (summary read, not the full paper)
- Excalidraw: [installation](https://plus.excalidraw.com/docs/sdk/excalidraw/installation) and the npm package 0.18.1. tldraw: [licence](https://tldraw.dev/community/license)
