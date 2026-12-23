import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync } from 'node:fs'
await build({
  root: 'slash',
  configFile: false,
  base: './',
  plugins: [react()],
  build: { outDir: '../dist/slash', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 1500 },
})
for (const dir of ['mediapipe', 'voice', 'models'])
  cpSync('public/' + dir, 'dist/slash/' + dir, { recursive: true })
