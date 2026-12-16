import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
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

