import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createReadStream, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, searchForWorkspaceRoot, type Plugin } from 'vite'

/** The drawing board's fonts, served by us at /excalidraw/fonts (Excalidraw would ask an outside server).
 *  Xiaolai, its 13 MB Chinese font, is left out. */
function boardFonts(): Plugin {
  const dir = new URL('./node_modules/@excalidraw/excalidraw/dist/prod/fonts/', import.meta.url)
  const files = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.woff2') && !f.startsWith('Xiaolai'))
  return {
    name: 'board-fonts',
    configureServer(server) {
      server.middlewares.use('/excalidraw/fonts', (req, res, next) => {
        const file = files.find((f) => req.url === `/${f}`)
        if (!file) return next()
        res.setHeader('Content-Type', 'font/woff2')
        createReadStream(new URL(file, dir)).pipe(res)
      })
    },
    generateBundle() {
      for (const f of files) this.emitFile({ type: 'asset', fileName: `excalidraw/fonts/${f}`, source: readFileSync(new URL(f, dir)) })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), boardFonts()],
  define: { 'process.env.IS_PREACT': JSON.stringify('false') }, // read by Excalidraw
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Text-to-diagram import is not used, and its packages carry open security warnings: keep them out of the build.
      '@excalidraw/mermaid-to-excalidraw': fileURLToPath(new URL('./src/components/board/noMermaid.ts', import.meta.url)),
    },
  },
  build: { chunkSizeWarningLimit: 4000 },
  // The browser runner's worker (src/runner/python.worker.ts) is an ES module: Pyodide needs one.
  worker: { format: 'es' },
  server: {
    port: 5173,
    // The worker imports the backend's runner files as text (?raw), so the dev server may read them.
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), fileURLToPath(new URL('../backend/app/runner', import.meta.url))] },
    proxy: {
      '/api': {
        // API_TARGET lets a second dev server talk to its own backend (e.g. one on a throwaway database).
        target: process.env.API_TARGET ?? 'http://127.0.0.1:8010',
        xfwd: true,
      },
    },
  },
})

