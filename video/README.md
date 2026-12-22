# Product video

The short landing page film (20 s, silent, loops), made with code. No screen recording. Plan and reasons: [`docs/video/VIDEO_PLAN.md`](../docs/video/VIDEO_PLAN.md).

Finished files are in [`final/`](./final):

- `apexcaliber-short.mp4`, `.webm` and `-poster.jpg`: silent, loops. For the landing page, because browsers block sound in films that start by themselves.
- `apexcaliber-short-voice.mp4`: same film with a voiceover, stops on the logo. For a play button, posts and messages.

## Change it

```bash
npm install
npm run studio                    # watch and scrub it in the browser
npm run stills -- 0 3.5 9         # single pictures at these seconds, in out/stills/
npm run draft                     # half size, out/draft.mp4, about 2 minutes
npm run film                      # full size master, out/film.mp4
npm run scan -- out/film.mp4      # looks for broken frames and checks the loop join
npm run export                    # master to final/ (MP4, WebM, poster)
npm install --no-save kokoro-js   # once, only for the voice
npm run voice                     # voice lines + master to final/apexcaliber-short-voice.mp4
```

Needs `ffmpeg` and Google Chrome (`CHROME=/path/to/chrome` if it is not in `/usr/bin/google-chrome`). `JOBS=3` uses less memory.

- `src/Film.tsx`: scene times, camera and captions. Start here.
- `src/Run.ts` + `src/data/container.json`: the recorded run behind the bars. Line, picture and numbers always come from the same step.
- `src/data/voice.json`: the spoken lines and their start times.
- `src/SceneCode.tsx`, `Tracks.tsx`, `Shop.tsx`, `Attention.tsx`: the four pictures.

## Put it on the landing page (not done yet, waits for the owner)

Copy the three files to `frontend/public/video/`, then in `frontend/src/pages/LandingPage.tsx` replace `<HeroTracePlayer />` with:

```tsx
<video
  className="landing-film" autoPlay={!reduceMotion} controls={reduceMotion} muted loop playsInline
  preload="metadata" width={1920} height={1080} poster="/video/apexcaliber-short-poster.jpg"
  aria-label="Silent film: code moves bars step by step, the nine tracks appear, a system is built part by part, and an AI model reads the word bank."
>
  <source src="/video/apexcaliber-short.webm" type="video/webm" />
  <source src="/video/apexcaliber-short.mp4" type="video/mp4" />
</video>
```

```tsx
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
```

```css
.landing-film { display: block; width: 100%; height: auto; border-radius: 16px; }
```

`muted` and `playsInline` are needed, or phones will not start it. People who asked for less motion see the poster and a play button. The film runs longer than 5 seconds, so also give everyone a way to pause it (a small pause button).
