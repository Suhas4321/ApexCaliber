import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: { chunkSizeWarningLimit: 4000 },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // API_TARGET lets a second dev server talk to its own backend (e.g. one on a throwaway database).
        target: process.env.API_TARGET ?? 'http://127.0.0.1:8010',
        xfwd: true,
      },
    },
  },
})

