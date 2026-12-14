import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Strict CSP for the packaged app only. Dev mode injects inline scripts/styles, so it is not applied there.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self' data:; img-src 'self' data:"
const cspOnBuild = {
  name: 'csp-on-build',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cspOnBuild,
  ],
  // Relative asset paths: the Electron exe loads dist/index.html from file://.
  base: './',
  // Dev server may import the sample data from the parent project (../fixtures).
  server: { fs: { allow: ['..'] } },
})
