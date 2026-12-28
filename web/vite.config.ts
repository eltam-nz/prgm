import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `--mode preview` builds one self-contained HTML file for reviewing the UI
// without a server. The normal build is what the Docker image will serve.
export default defineConfig(({ mode }) => ({
  // In development the API runs separately: npm run dev:server
  // The browser's own address has to reach it, or sign-in is refused as coming from elsewhere.
  server: { proxy: Object.fromEntries(['/api', '/eltam'].map((path) => [path, { target: 'http://127.0.0.1:3000', changeOrigin: false }])) },
  plugins: [react(), tailwindcss(), ...(mode === 'preview' ? [viteSingleFile()] : [])],
}))
