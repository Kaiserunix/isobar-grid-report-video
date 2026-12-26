import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  base: './',
  server: { fs: { allow: [fileURLToPath(new URL('.',import.meta.url)),fileURLToPath(new URL('../02_inputs',import.meta.url))] } },
  optimizeDeps: { noDiscovery: true, include: [] },
  build: { outDir: 'dist', emptyOutDir: false, sourcemap: false, modulePreload: false }
})
