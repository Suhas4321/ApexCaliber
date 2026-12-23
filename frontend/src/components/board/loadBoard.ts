import { lazy } from 'react'

/** Served by the boardFonts plugin in vite.config.ts. */
const FONTS = [
  ['Excalifont', 'Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2'],
  ['Nunito', 'Nunito/Nunito-Regular-XRXI3I6Li01BKofiOc5wtlZ2di8HDIkhdTQ3j6zbXWjgeg.woff2'],
] as const

let parts: Promise<typeof import('./Board')> | undefined

/** Excalidraw measures text once, when it is placed. So the two board fonts are ready before the board opens. */
function load() {
  const base = `${window.location.origin}/excalidraw/`
  ;(window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = base
  const fonts = FONTS.map(async ([name, file]) => {
    // Without its font the board still works, so a failure is not an error.
    try { document.fonts.add(await new FontFace(name, `url(${base}fonts/${file})`).load()) } catch { /* the browser's own font is used */ }
  })
  parts ??= Promise.all(fonts).then(() => import('./Board')).catch((e) => { parts = undefined; throw e })
  return parts
}

export const Board = lazy(async () => ({ default: (await load()).Board }))
export const BoardPicture = lazy(async () => ({ default: (await load()).BoardPicture }))
