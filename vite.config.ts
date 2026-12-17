import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' so the built app works from any sub-path (GitHub Pages, Netlify, etc.)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
})
