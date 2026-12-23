/**
 * The drawing board: plain Excalidraw, the tool many real interviews use. Only plain boxes, because an
 * interview offers no ready-made server pictures and ours would give the answer away.
 * Load this file through loadBoard.ts only: it brings the whole Excalidraw package.
 */
import { convertToExcalidrawElements, Excalidraw, exportToSvg, getSceneVersion, MainMenu, restoreElements } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import '@excalidraw/excalidraw/index.css'
import { useEffect, useMemo, useRef } from 'react'
import type { Scene } from '../../api/boardTypes'
import { cleanScene, HEADING } from '../../lib/boardSave'
import { openCommandPalette } from '../CommandPalette'

const HANDWRITING = 5 // Excalifont
const PLAIN = 6 // Nunito
const heading = (name: string, x: number, y: number) =>
  ({ type: 'text' as const, id: HEADING + name.toLowerCase(), x, y, text: name, fontSize: 20, fontFamily: PLAIN, strokeColor: '#5b6560' })
const EMPTY = [heading('Ask', 0, 0), heading('Actions', 0, 200), heading('Data', 0, 360), heading('Drawing', 360, 0)]

/** A saved scene is checked again by Excalidraw before it is drawn. */
const elementsOf = (scene: Scene | null) =>
  scene ? restoreElements(scene as unknown as ExcalidrawElement[], null) : convertToExcalidrawElements(EMPTY, { regenerateIds: false })

export function Board({ mode, scene, onDraw }: { mode: 'light' | 'dark'; scene: Scene | null; onDraw: (scene: Scene) => void }) {
  // Only the drawing it opens with. After that the board itself holds it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const start = useMemo(() => elementsOf(scene), [])
  const version = useRef<number | null>(null)
  const api = useRef<ExcalidrawImperativeAPI | null>(null)
  return (
    <div
      className="db-board"
      onKeyDownCapture={(e) => {
        // Excalidraw would take Ctrl+K for a link. Everywhere in the app it opens the search.
        if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); openCommandPalette() }
      }}
    >
      <Excalidraw
        excalidrawAPI={(a) => { api.current = a }}
        theme={mode} autoFocus handleKeyboardGlobally={false} aiEnabled={false} validateEmbeddable={false}
        initialData={{ elements: start, appState: { currentItemFontFamily: HANDWRITING, currentItemRoughness: 1, viewBackgroundColor: '#ffffff' }, scrollToContent: true }}
        onChange={(elements) => {
          // Also called for every mouse move and selection: only a real change is saved.
          const v = getSceneVersion(elements)
          if (version.current !== null && version.current !== v) onDraw(cleanScene(elements as unknown as Scene))
          if (elements.length || version.current !== null) {
            // A drawing wider than the board (a tablet, a big design) opens zoomed out, so all of it shows.
            if (version.current === null) requestAnimationFrame(() => api.current?.scrollToContent(elements, { fitToContent: true, animate: false }))
            version.current = v
          }
        }}
        UIOptions={{ tools: { image: false }, canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false, changeViewBackgroundColor: false } }}
      >
        <MainMenu><MainMenu.DefaultItems.SaveAsImage /><MainMenu.DefaultItems.ClearCanvas /><MainMenu.DefaultItems.Help /></MainMenu>
      </Excalidraw>
    </div>
  )
}

/** A finished drawing as a plain picture: no toolbar, sharp at every size, nothing to change by accident. */
export function BoardPicture({ mode, scene, label }: { mode: 'light' | 'dark'; scene: Scene; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let on = true
    void exportToSvg({ elements: elementsOf(scene) as never, appState: { exportBackground: false, exportWithDarkMode: mode === 'dark' }, files: null, skipInliningFonts: true }).then((svg: SVGSVGElement) => {
      if (!on) return
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      svg.setAttribute('role', 'img')
      svg.setAttribute('aria-label', label)
      box.current?.replaceChildren(svg)
    })
    return () => { on = false }
  }, [scene, mode, label])
  return <div ref={box} className="db-picture" />
}
