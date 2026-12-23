import react from '@vitejs/plugin-react'
const app = '/home/suhas/Desktop/DSA-merge/frontend'
export default {
  base: './', plugins: [react()], define: { 'process.env.IS_PREACT': '"false"' },
  resolve: { alias: { '@excalidraw/mermaid-to-excalidraw': new URL('./src/no-mermaid.js', import.meta.url).pathname, '@app': app + '/src', '@mods': app + '/node_modules' }, dedupe: ['react', 'react-dom'] },
  build: { chunkSizeWarningLimit: 9000 },
}
