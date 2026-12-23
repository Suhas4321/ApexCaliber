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
- `src/Bars.tsx`, `Shop.tsx`: the moving pictures. `src/Inside.tsx`: the four pictures that open out of the shop's parts (DBMS, Operating Systems, Networking, GenAI).
- `public/pages/*.html` + `src/data/shop-states.json`: the frozen app pages. Made by the scripts below; do not edit by hand.

## When the app's pages change

Run the app on a **throwaway database** (never the real one: `shop.mjs` writes lesson progress), with a test account, then:

```bash
export APP=http://127.0.0.1:5301 APP_USER=... APP_PASS=... DB=/path/to/throwaway.db
node scripts/capture/pages.mjs   # question screen, home
node scripts/capture/shop.mjs    # System Design page after 0 to 9 lessons
```

Changed on purpose in the copies: "Resume & Interview" is taken out, GenAI and System Design cards stand in the second row, the bars stand clear of their pointers, and the line "38 of 55 lessons are ready" is left out.

Drawn for the film, not in the app: the four pictures in `Inside.tsx` and the "AI helper" in the shop.

## On the landing page

`frontend/src/components/landing/HeroFilm.tsx` plays the files in `frontend/public/video/`. After an export, copy them:

```bash
cp final/* ../frontend/public/video/
```
