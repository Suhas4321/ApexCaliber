# Product video: audit and plan

> 23 Dec 2026 · Claude. **The short video is finished and on the landing page** (`video/final/`, how to change it: [`video/README.md`](../../video/README.md)). One film with a voice (Kokoro, a free computer voice); the page plays it muted until "Play with sound". The long video comes later and is planned again first.
> Checked in the running app (scratch DB, headless Chrome, 1440x900, dark theme) and in the code.

## 0. Current plan, version 2 (23 Dec, after research): replaces the storyboards in § 3 and § 4

**Two videos (decided with the owner, 23 Dec):** a short one that plays by itself at the top of the landing page, and a long one behind "Watch demo". Order: 1. short video stills, owner finalizes them; 2. animate the short video; 3. only then rethink and make the long video. Step 3 is "Long video" below.

### Short video, 25 s, with a voice

Fourth version, 23 Dec. The owner liked everything up to System Design, but not the GenAI scene, and missed DBMS, OS and the others. Now every track gets its own full page, one pushing the last one away. (A first try opened small windows over the shop; the owner found the shop behind them distracting.) Rules kept from version 3: no holes in the voice (longest pause under half a second), pictures start from its word times, one file with sound, at most 25 s.

| Time | Voice | Picture | Caption |
|---|---|---|---|
| 0-3.3 | Reading a solution won't make it stick. Seeing it work will. | Laptop, close on the plain code; then a thread of light runs to the bars | Reading a solution won't make it stick. |
| 3.3-5.9 | Here, you watch your code run, line by line. | Steps 8 to 16 of the recorded run | See your code work. |
| 5.9-9.2 | And not just DSA. Every track is in one place. | Home page, both rows of track cards, click on System Design | Every track in one place. |
| 9.2-14 | In System Design, a small shop grows into a big system, part by part. | 14 parts land in lesson order | Build a system, part by part. |
| 14-16.8 | And every part has its own track. Databases. | The DBMS lesson page fills the screen: an SQL query and the orders table; the search goes down the rows and order 62 lights up | DBMS |
| 16.8-18 | Operating systems. | The OS lesson page: four open programs, one CPU runs each for a moment | Operating Systems |
| 18-19.1 | Networking. | The Networking lesson page: a globe, `GET /orders/62` flies from phone to server, `200 OK` comes back | Networking |
| 19.1-21 | And GenAI, to help your customers. | The GenAI lesson page: a robot and an AI chat that looks up order 62 and types the answer | GenAI |
| 21-25 | ApexCaliber. Learn software engineering by seeing it work. | Camera pulls back, logo and line on the laptop | |

Pages are frozen copies of the running app (test account, throwaway database). Numbers in the bars come from a recorded run (`video/src/data/container.json`). The four lesson pages are real pages (header, lesson list, title); the picture under each title is drawn for the film (`video/src/Inside.tsx`) and shows what the lesson teaches at first look. What else differs from the app is in `video/README.md`. The System Design page was captured from `feat/system-design-class-problems` (38 lessons), so parts 6 to 8 still say "Soon" in small print; all 55 lessons are written now.

Owner's direction: a tour. Track list, DSA, type and run, error, pass, two ways to trace, story cards, lessons, GenAI, one good-looking new picture. Zoom in and out, inside a MacBook-like laptop, edited like a professional made it. Captions now, voiceover maybe later. The app goes public later. Installing is approved.

### Long video, 111 s, with a voice ("Watch demo"): version 6, 23 Dec, FINAL (the owner's yes, 23 Dec)

One idea carries it: **every hard thing starts with something you already know.** Light picture = the everyday thing. Dark picture = the app. Version 1 (60 s) was turned down. Version 2 (79 s) was close; the owner asked for the changes marked "new" and allowed up to about 110 s. Version 3: "the whole video is too good", with two faults: the first 3 s did not show the question, and the laptop was cut at the bottom. Version 4 fixed both. Its opening card had an answer box, and the owner said that is not how we write code: version 5 opens on a coding screen. Voice and times are the same. The owner then said the video is "completely too good" but shakes while it zooms: version 6 fixes that (see Smooth motion) and is the first one in 1080p at 60 frames.

| Time | Voice | Picture |
|---|---|---|
| 0-3 | Last week, you solved this. Today, nothing comes. | Version 5: a drawn coding screen, question on the left, code on the right. Last week: the full answer, Run, all 7 tests passed. Today: the lights go out, the code goes away line by line, only `class` and `def` stay; `prev` is typed and taken back |
| 3.5-5.7 | Because you learned the answer. Not the idea. | The caret opens into a light page with big words (kept) |
| 5.9-11.9 | ApexCaliber. Nine engineering tracks. And every hard idea starts with something you already know. | Real home page, all nine tracks (kept) |
| 12-19.3 | Take a train... Programmers call it a linked list. | The train; the coaches turn into boxes with arrows (kept) |
| 19.8-22.6 | First, a short lesson. A word you don't know? Tap it. | New: the lesson from its title down to the word "queue", then its meaning |
| 22.8-25.4 | Then you build the answer, one small block at a time. | New: Building Blocks 1, 2, 3 |
| 25.7-41.8 | Turn the whole list around... All seven tests pass. | Wrong run, own code line by line, story cards, fix, 7 of 7 |
| 42-45.4 | Now press play. The code on the right. The picture on the left. | New: the whole real page running, then a dive into its picture |
| 45.6-50.4 | Save. Flip. Move ahead. And the whole list turns around. | The big drawing |
| 50.8-54.2 | And in the interview? You know what to say first, and what to say next. | New words; interview guide |
| 54.3-80.2 | Every track teaches this way. Then seven tracks. | Left the everyday picture, right the lesson. New: a letter goes from post office to post office, in step with the lesson's packet |
| 80.3-89.7 | And in System Design, you build a shop... until the whole thing works. | New: the real System Design page; the shop grows from one server to all 55 lessons |
| 90.2-93.8 | Other places give you pages to read, or an answer to copy. | New: two plain drawn pages. No names, no logos |
| 94-100.5 | Here, it is always the same four steps... | New: something you know, watch it move, try it yourself, say it in the interview |
| 100.7-106 | And this was more than a video. Every screen on that laptop is a real page, waiting for you. | New: a wall of the real pages from the film |
| 106.2-111 | Don't memorize the solution. Watch it work. | Words, logo, Start learning |

- Design rules: words have their own place above the laptop, never on top of a page. The laptop stands still, is always visible as a whole down to its front edge (only the dive at 45 s leaves it), and the page zooms inside its screen. No glow, no gradient text. One thing moves at a time.
- Smooth motion: the browser snaps letters and boxes to whole pixels, so slow zooms shook. Two things stop it. (1) `FREE` and `put()` in `src/theme.ts`: move things with them, never with left/top. (2) `src/calm.ts`: scrolling, fixed, blurred and 3D parts of a page get a layer of their own, where (1) does not work, so `calm()` removes those layers from every page. Checks: `node scripts/layers.mjs <page>` (4 layers = clean), `bash scripts/hops.sh film.mp4` (every second that still hops), `node scripts/jitter.mjs film.mp4 37.5 38.3` (0:37: 0.29 pixels in version 5, 0.03 now).
- Highlight boxes are never placed by hand: `src/mark.ts` reads the place of the words from the page itself in every frame (version 2 had them 4-8 px too high).
- Real: every page on the laptop (frozen from the app on a throwaway account), both test results, the steps of the wrong run (`src/data/v2.json`) and of the picture view (`src/data/view.json`), the ten states of the shop (`src/data/v3-shop-states.json`), the story card, the lesson pictures. 436 lessons is the count in the lesson files and the database.
- Drawn for the film: the train, the boxes, the everyday pictures, the shop's parts landing, the "other places" pages, the four step cards, the containers on the Infra card (the app has no picture there), highlight boxes and cursor.
- Changed on purpose: the "Correct, but too slow" row is taken off the 7 of 7 page. It is an app fault (§ 6), not a true result. In the picture view the clipped name tags are made visible (also § 6).
- Why no LeetCode or GeeksforGeeks logo: trademarks, and it reads as an unfair attack. Two pages everybody knows say the same.
- Code: `video/src/Opening.tsx` (first 3 s), `Demo.tsx` (times, camera, words), `Stations.tsx` (seven tracks), `Ending.tsx` (shop, other places, four steps, wall), `mark.ts`, `Words.tsx`. Voice times `src/data/demo-voice.json`. Music and small sounds are made by `scripts/sound.mjs`, no samples.
- Still to do: the owner's rounds, full render, checks, then the "Watch demo" button.

### What changed from version 1, and why

| Change | Why | Source |
|---|---|---|
| Product moves in the first 3 s; main moment starts at 29 s, was 32 s | Many viewers leave around halfway | [Wistia](https://wistia.com/blog/optimal-video-length), [EveryInc skill](https://github.com/EveryInc/product-launch-video) |
| Scenes have different lengths | Equal beats look machine-made | [Remocn](https://remocn.dev/docs/guides/non-generic-ai-video) |
| Fewer zooms, each about 0.8-1.5 s, then a hold of 1 s or more | First versions are nearly always too fast | [Rohith Rangaraju](https://www.rohithrangaraju.com/feed/agentic/coding-a-product-demo-with-remotion-and-claude), [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) |
| Shorter hero | Smaller file, easier loop. One vendor's advice, so a proposal only | [autoae](https://autoae.online/blog/how-to-make-saas-landing-page-hero-video-without-after-effects) |
| Ending brings all scenes together | Reminds the viewer of the whole tour | video-shotcraft |

### Rules for motion and text

- Everything is driven by the frame number. No CSS transitions or timers. Clamp every interpolation.
- One thing moves at a time. Small stagger of 3-6 frames. Curved cursor path, ripple on click. The cursor appears only when it does something.
- Code is always face-on. The laptop tilts only when wide.
- No glow halos, gradient text, bounce, camera shake, or crossfade on every cut. Each special move is used once.
- At 1080p: captions 56 px or larger, helper text 32 px or larger.
- Each scene is its own block with its own length, so a voiceover can be added and scenes stretched. Sound only after the picture is final.

### One question for the whole video: Container With Most Water

Checked with real runs on a scratch account, 23 Dec:

- Wrong sign (`height[l] > height[r]`): 5 of 9 pass, Test 1 expects 49, returns 8. Correct code: 9 of 9.
- Bars fit and read well at 1920x1080. At 1440 wide the left bar is cut off, so copy the screen at 1920.
- **The Reference Walkthrough uses a different input:** `[3,9,3,4,7,2,12,6]`, answer **45**, 41 steps. The failing test is `[1,8,6,2,5,4,8,3,7]`, answer 49. Never mix the two numbers in one shot.
- Use only steps with a correct caption, for example "The shorter line height[l] is the bottleneck; move l inward". Skip step 14 ("9 < 12 is True, out of order", meaningless here) and the last step (lights empty line 13).
- The `r` pointer is partly hidden behind the tall bar. Pick steps or an angle where both pointers show.
- After very fast clicks, the step number and the lit line did not agree once. A slower run agreed. Cause unknown. In the video, number, line and picture come from the same trace step.
- Rejected: Two Sum II (says "Sum equals target" at 8 when the target is 9), Binary Search (says "Target matched" at 3 when the target is 9), Move Zeroes (bars cut off).

Screen care: collapse the sidebar, because it lists "Resume & Interview". Crop the story card so its made-up company name is not shown. Use a lesson that is open, not one showing "Learn these first".

### How it is made

1. Real page HTML, CSS and fonts from the scratch app go into Remotion. Text stays sharp in a zoom. No screen recording.
2. One still per scene, on one contact sheet. **Stop for the owner.**
3. Animate one scene at a time, with a preview of each. Keep a copy after every good scene.
4. Check about 20 frames for layout, readability, pacing and brand. Fix, then export.

Tools: stay with Remotion (already installed, fits React, free up to 3 employees). [HyperFrames](https://hyperframes.heygen.com/guides/hyperframes-vs-remotion) is the main rival, but changing tool does not fix pacing. Borrow methods, not looks, from [agent-video-toolkit](https://github.com/digitalsamba/agent-video-toolkit) (MIT: cursor and camera scripts), [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (Apache-2.0: pacing) and [Remocn](https://remocn.dev/docs/craft/motion-principles) (MIT: motion). More sources read: [snapcn](https://snapcn.dev/why-ai-writes-bad-remotion-code), [Demo Editor](https://demoeditor.com/articles/remotion-claude-code-launch-video), and on YouTube [automating videos](https://www.youtube.com/watch?v=6_rCyryA6hg) and [camera moves](https://www.youtube.com/watch?v=OWVL7-Nggoc).

### Before the video goes public

In the public (hosted) mode the app turns these off today, so the video would show things visitors cannot use:

- Running code, and with it Trace 1.
- The Reference Walkthrough (`QuestionPage.tsx`, about line 285).
- The Playground.

"More servers" must also be live on the site.

## 1. Rules for every frame

- Show only what the app does. No invented numbers, users or testimonials.
- Never in frame: the private **Resume & Interview** track (sidebar), other companies' names (system design pages list company tags; the big-test message names another site; story titles name products), "free", prices, or "12/12 passing · 100% test coverage".
- Stories keep their **Illustrative** label.
- Dark theme. Tokens from `frontend/src/design/tokens.css`: `#070908`, `#0F1311`, `#00F59B`. Fonts: Schibsted Grotesk (display), Source Serif 4 (lesson headings), Inter, JetBrains Mono. Logo: `ApexCaliberLogo.tsx`.

## 2. Example: reverse a linked list, `1 -> 2 -> 3`

- Exists as a lesson, a practice problem (7 tests, all pass) and a Playground preset. The arrows visibly turn around, so it works without sound.
- Use input `[[1, 2, 3]]`: 3 big nodes stay readable on a phone. The real preset gives 25 steps for 5 nodes and 17 for 3 (4 per node + 5).
- Every step comes from a trace recorded by the app's own runner and saved as JSON. Nothing is hand-written.

**Line and picture must match.** The app highlights the line that runs *next*; the picture shows the state *before* it. So in the app, the arrow has flipped by the time the highlight is on the line after `cur.next = prev`. In the video each step plays as: highlight line N, picture changes to the state after N, short hold, then highlight moves. Same data, but the change happens while its own line is lit.

## 3. Hero loop: 24 s, silent, 1920x1080

| Time | Screen | Cursor | Camera | Caption |
|---|---|---|---|---|
| 0-3.5 | Practice: Reverse Linked List, empty editor | Drifts to the editor, stops | Wide, slow push to the blinking caret | You know the question. Where do you start? |
| 3.5-6.5 | Lesson "Linked list: items joined by arrows", idea figure | Rests beside the figure | Cut to the figure, hold | Start with the idea. |
| 6.5-8.5 | Playground, preset code | Clicks Run & Visualize | Wide, then push in to list + code | Run the code. |
| 8.5-17 | Same. 3 rounds: save, flip, move. Round 1 slow, 2 and 3 faster | Next clicks in round 1, then rests | Tight on list + lit line | Watch every line move the data. |
| 17-21 | Practice: last line typed, Run, "All 7 tests passed" | Clicks Run | Editor, then results | Now write it yourself. |
| 21-24 | Logo and core message, fades to the first frame | Leaves | Pull back to wide | Don't memorize the solution. Watch it work. |

## 4. Full demo: 72 s, captions, optional voice

| Time | Screen | Cursor | Camera | Caption | Voice |
|---|---|---|---|---|---|
| 0-7 | Practice question, empty editor, caret blinking | Moves to editor, types `prev`, deletes it | Wide, then push to the caret | Blank editor. No idea where to start. | You read the question. You open the editor. And nothing comes. |
| 7-13 | Linked list lesson, idea and figure | Follows the arrows | Push to the figure | A list is items joined by arrows. | So don't start with code. Start with the idea: a linked list is just items joined by arrows. |
| 13-19 | Same lesson, music player story (label visible), then the safety rule | Scrolls, stops on the rule | Story, then hold on the rule | Lose one arrow, lose the rest. | A short story shows where it matters. And one rule: save the next arrow before you change it. |
| 19-23 | Playground, preset code | Clicks Run & Visualize | Wide, then split close-up | Now run it. | Now run the code, and watch. |
| 23-31 | Round 1, slow: `nxt = cur.next`, `cur.next = prev`, `prev, cur = cur, nxt` | Next, once per line | Lit line and node 1 share the frame | Save. Flip. Move. | Save the next node. Flip the arrow. Move forward. Each line changes the picture. |
| 31-40 | Rounds 2 and 3, faster | Next, then rests | Follows the active node | Your code moves the data. | Again. And again. You can see why every line is there. |
| 40-43 | `return prev`, result `[3,2,1]` | Still | Pull back to the whole list | Reversed. | The list is reversed, and you know why. |
| 43-54 | Practice: code typed, Run, "All 7 tests passed" | Types, clicks Run | Editor, then results | Now write it yourself. | Now write it yourself. Real code, real tests, all passing. |
| 54-57 | OS: deadlock simulator, two processes get stuck | Clicks the take buttons | Close on the cycle | Operating systems | The same way of learning works for operating systems, |
| 57-59 | DBMS: insert key 4, the B-tree page splits | Clicks Insert | Close on the split | Databases | databases, |
| 59-63 | System design: "More servers" picture, steps 3 and 4. Server 1 stops, the load balancer sends everyone to Server 2 | Clicks Next once | Close on the balancer and both servers | System design | system design, where one server stops and the shop stays open, |
| 63-65 | AI: attention from "bank" to "river" | Taps "bank" | Close on the bars | AI | and AI. |
| 65-72 | Logo, message, Start learning button | Rests on the button | Settles | Don't memorize the solution. Watch it work. | Don't memorize the solution. Watch it work. Apex Caliber. |

Every scene must make sense muted. Captions sit in one fixed band, at least 54 px high text at 1920 wide.

**System design scene (updated 23 Dec, second pass).** The owner's new pictures replace the old request flow diagram: 9 building blocks and 3 short-link lessons, drawn by `SystemDiagram.tsx` in the `DSA-sysdesign` folder. All 12 were stepped to the end with Next on a wide screen, without page errors. Play was run on `more-servers`: it moves through all 5 steps by itself, in about 28 s. The video shortens the reading pauses.

- Main pick: `more-servers`. A failure and its rescue are clear without sound.
- Spare: `queue` (the email company stops, the jobs wait, the shop still sells).
- **Not live yet:** committed only on the branch in `DSA-sysdesign`, and there is no `content/sysdesign/track.yaml`. The lesson must be live before the video is published. If it is not, cut this scene and give its 4 s back to OS, DBMS and AI.
- The hero loop stays as it is: one example, one idea.

**Which version to copy from.** The audit ran on `feat/problem-lesson-tags`, 350 commits behind the study site (`cd44c17`). Playground, landing page, hero demo and visualizers are the same in both, so those findings stand. The linked list lesson is newer there: it now says "Keep three names when you relink: `prev`, `cur`, `nxt`", which fits scene 13-19. Phase 3 copies from the study site version, and the system design part from `DSA-sysdesign`.

## 5. Tools

| Item | Source | Cost | Why |
|---|---|---|---|
| Remotion 4 (`remotion`, `@remotion/cli`) | npm, remotion.dev | Free for individuals and companies up to 3 people, commercial use included | React, so real markup, colours and fonts carry over; every frame is computed, so code and picture cannot drift |
| `@remotion/tailwind-v4` | npm, MIT | Free | The app's classes are Tailwind v4 |
| Official Remotion skill (`remotion-best-practices`) | `remotion-dev/skills` | Free | Current rules for timing, fonts, rendering |
| `stageshow` skill | Already in the repo, MIT | Free | Window, cursor and framing rules. Its kit runs on browser time, so it is a design reference, not the engine |
| `ffmpeg` | Already on this machine | Free | Compression and poster |
| Kokoro (`kokoro-js`), only if voice is wanted | npm, Apache-2.0 | Free | Local voice |

Separate `video/` folder with its own `package.json`. The app's visualizers use spring and timer animation, so each used component gets a frame-driven copy there. `frontend/` is not touched.

**Voice:** make the captioned cut first, then a Kokoro sample. ElevenLabs only if that sounds flat: commercial use starts at Starter, $6/month (first month $1 until 29 Dec 2026).

**Machine:** about 0.8 GB of memory was free during the audit, so renders run one or two frames at a time and other apps should be closed.

## 6. App problems found

Items 1 to 3 are fixed and live (PR #126, 23 Dec 2026, HANDOFF § 4.72). Items 4 to 6 are open.

1. **Playground Play does not play.** `Playground.tsx` sets `playing` but never calls `usePlayback`, so it stays on step 1; arrow keys do nothing. Next works. Seen for 5 s and 10 s runs.
2. **Pointer labels are cut off** at the top of `LinkedListVisualizer.tsx` when a node has two labels (`cur` + `head`), and "-> None" runs into the next node.
3. **False "too slow".** In the browser runner a correct reverse-list solution showed "Correct, but too slow. We stopped it after 16.0 s; our solution took ." Seen in 2 separate sessions. The server runner finishes the same N = 5,000 test in 6.5 ms. Cause not found; low memory may play a part.
4. **Hosted mode blocks running code** (`questions.py`, `playground.py` return 503; the Playground route shows a "will return" note).
5. **A new learner meets a locked lesson.** With no progress, the linked list lesson opened as "Learn these first", although the question page offers it as ready to read.
6. **Fixed 23 Dec: the old landing demo is deleted.** Its claims were hard-coded (`HeroTracePlayer.tsx`): "12/12 passing · 100% test coverage", "Live Trace". The real Two Sum has 7 tests.
