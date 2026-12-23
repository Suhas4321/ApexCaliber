# Product video

The short landing page film (25 s, with a voice), made with code. No screen recording: the app's real pages are frozen as HTML, so they stay sharp in every zoom, and the moving parts are drawn on top. Plan and reasons: [`docs/video/VIDEO_PLAN.md`](../docs/video/VIDEO_PLAN.md).

Finished film: [`final/apexcaliber-short.mp4`](./final) and its poster picture. The captions tell the same story, so it also works with the sound off.

## Change it

```bash
npm install
npm run studio                    # watch and scrub it in the browser
npm run stills -- 0 3.5 9         # single pictures at these seconds, in out/stills/
npm install --no-save kokoro-js   # once, only for the voice
npm run voice                     # 1. speaks src/data/voice.json and writes the word times back into it
npm run draft                     # half size, out/draft.mp4, about 3 minutes (no sound)
npm run film                      # 2. full size master, out/film.mp4, about 9 minutes
npm run scan -- out/film.mp4      # looks for broken frames
npm run export                    # 3. master + voice to final/
```

Needs `ffmpeg` and Google Chrome (`CHROME=/path/to/chrome` if it is not in `/usr/bin/google-chrome`). `JOBS=3` uses less memory.

- `src/Film.tsx`: scene times, camera path and captions. Start here.
- `src/Computer.tsx`: the laptop, the browser bar and the camera. `src/Page.tsx`: shows one frozen page.
- `src/Run.ts` + `src/data/container.json`: the recorded run behind the bars. Line, picture and numbers always come from the same step.
- `src/data/voice.json`: the spoken lines. **The voice leads:** scenes start from its times, so after changing a line run `npm run voice` and render again.
- `src/Bars.tsx`, `Shop.tsx`: the moving pictures. `src/Inside.tsx`: the pictures on the four lesson pages (DBMS, Operating Systems, Networking, GenAI). `src/data/land.json`: land points for the globe (Natural Earth, public domain, through `world-atlas`). `src/data/robot.json`: the GenAI track's robot (Storyset, credited in the page footer).
- `public/pages/*.html` + `src/data/shop-states.json`: the frozen app pages. Made by the scripts below; do not edit by hand.

## The long film ("Watch demo")

```bash
node scripts/voice.mjs af_heart demo-voice   # 1. the voice and its word times
node scripts/stills.mjs --demo 0 14.3 61.9   # single pictures, in out/v5/
node scripts/render.mjs --draft --demo       # 2. draft, out/demo-draft.mp4
node scripts/sound.mjs                       # 3. voice + music + small sounds, out/voice/demo-mix.wav
```

- `src/Demo.tsx`: times, camera, words, pages. Start here. `src/Opening.tsx`: the first three seconds. `src/Stations.tsx`: seven tracks. `src/Ending.tsx`: the shop, other places, four steps, wall of pages. `src/Everyday.tsx`, `src/Nodes.tsx`: the drawn pictures.
- Moving things: always `put()` or a transform with `FREE` from `src/theme.ts`, never left/top, or they shake. Pages are made calm by `src/calm.ts`. Check with `bash scripts/hops.sh film.mp4` (whole film) and `node scripts/layers.mjs <page>` (4 layers = clean).
- Full quality: `node scripts/render.mjs --demo --part=0-14 --out=out/full-0-14.mp4` and so on, then join the parts and add the sound.
- Highlight boxes: always `mark()` from `src/mark.ts` inside a page's `draw`. It finds the words on the page itself, so never type in a position.
- `node scripts/capture/wall.mjs` makes the small pictures for the wall (`public/wall/`) from the frozen pages. `node scripts/capture/shop.mjs v3-shop` makes the ten shop states.
- Pages: `node scripts/capture/demo.mjs`, same set-up as below. The `demo-server-*.html` pages came from an older version of that script; keep them.
- Changed on purpose: the row "Correct, but too slow" is taken off the 7 of 7 page (a known fault of the browser runner, plan § 6), and drawn containers stand on the Infra card, which has no picture in the app.

## When the app's pages change

Run the app on a **throwaway database** (never the real one: `shop.mjs` writes lesson progress), with a test account, then:

```bash
export APP=http://127.0.0.1:5301 APP_USER=... APP_PASS=... DB=/path/to/throwaway.db
node scripts/capture/pages.mjs   # question screen, home, four lesson pages
node scripts/capture/shop.mjs    # System Design page after 0 to 9 lessons
```

Changed on purpose in the copies: "Resume & Interview" is taken out, GenAI and System Design cards stand in the second row, the bars stand clear of their pointers, and the line "38 of 55 lessons are ready" is left out.

The four lesson pages keep their real header, lesson list and title. Under the title the lesson text and the "On this page" list are taken out and one picture stands there, drawn for the film (`src/Inside.tsx`).

## On the landing page

Two films, both in `frontend/public/video/`:

- **The short film** (`src/Loop.tsx`, 29.7 s; it starts silent, "Sound on" plays it from the start with its voice): one camera flight, no cuts. All pages lie on one board, the name of each stands above it. The camera works close on a page, glides to the next and at the end steps back over the whole board. No laptop. The page draws the window, the green frame and the line of words (`frontend/src/components/landing/HeroFilm.tsx`; its `LINES` follow the times in `Loop.tsx`). A phone gets its own views (`PHONE`): bars first, then the code; the subject's name stays above each lesson.
  - `DESK` and `PHONE` say which part of a page fills the window. Keep their edges off menus and titles.
  - Pages are loaded just before they are needed. With all of them open at once Chrome sometimes left a picture empty, so always run `scan.mjs` on the finished film.
- **The long film**, opened by "Watch demo" (`DemoFilm.tsx`), with captions made from the voice's own times.

```bash
node scripts/voice.mjs af_heart loop-voice                      # the voice: src/data/loop-voice.json, every line waits for its scene ("want")
node scripts/sound-loop.mjs                                     # voice + music + small sounds, out/voice/loop-mix.wav
node scripts/stills.mjs --id=loop 0 6 15                         # single pictures, in out/loop/ (or --id=loop-phone)
node scripts/render.mjs --id=loop --out=out/loop.mp4             # about 4 minutes; the same with loop-phone
node scripts/web.mjs loop                                        # the small web file with the sound, and its poster; also loop-phone
DEMO=out/apexcaliber-demo-v6.mp4 node scripts/web.mjs demo       # web file, poster and captions of the long film
```

`final/apexcaliber-short.mp4` is the older 25 s film with laptop and voice. The page does not use it any more; it is kept for sharing. In the frozen System Design page the three "Soon" labels were changed by hand to the real lesson counts (0/7, 0/8, 0/2, 23 Dec 2026); a new capture gives them by itself.
