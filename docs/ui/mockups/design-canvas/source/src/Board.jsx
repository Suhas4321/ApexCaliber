import { Excalidraw, MainMenu, convertToExcalidrawElements, exportToSvg } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { useEffect, useMemo, useRef } from 'react'
/** The finished drawing as a plain picture: no toolbar, sharp at every size, nothing to edit by accident. */
function Picture({ mode, els }) {
  const ref = useRef(null)
  useEffect(() => {
    let on = true
    exportToSvg({ elements: els, appState: { exportBackground: false, exportWithDarkMode: mode === 'dark' }, files: null, skipInliningFonts: true }).then((svg) => {
      if (!on) return
      svg.removeAttribute('width'); svg.removeAttribute('height'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Your drawing')
      ref.current.replaceChildren(svg)
    })
    return () => { on = false }
  }, [els, mode])
  return <div ref={ref} className="picture" />
}

export default function Board({ mode, elements, view }) {
  // Saved boards are full elements already; the template and the sample are short descriptions.
  const els = useMemo(() => (elements[0]?.versionNonce ? elements : convertToExcalidrawElements(elements, { regenerateIds: false })), [elements])
  if (view) return <Picture mode={mode} els={els} />
  return (
    <div className="board">
      <Excalidraw theme={mode} handleKeyboardGlobally={false} aiEnabled={false}
        initialData={{ elements: els, appState: { currentItemFontFamily: 5, currentItemRoughness: 1, viewBackgroundColor: '#ffffff' }, scrollToContent: true }}
        excalidrawAPI={(a) => { window.__board = a }}
        UIOptions={{ tools: { image: false }, canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false, changeViewBackgroundColor: false } }}>
        <MainMenu><MainMenu.DefaultItems.SaveAsImage /><MainMenu.DefaultItems.ClearCanvas /><MainMenu.DefaultItems.Help /></MainMenu>
      </Excalidraw>
    </div>
  )
}
