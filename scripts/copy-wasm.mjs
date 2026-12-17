// Copies MediaPipe's WASM runtime from node_modules into public/ so it is served locally (no CDN needed).
import { cpSync, mkdirSync } from 'node:fs'
const src = 'node_modules/@mediapipe/tasks-vision/wasm'
const dst = 'public/mediapipe/wasm'
mkdirSync(dst, { recursive: true })
// only the classic (non-module) runtime is used by FilesetResolver.forVisionTasks(path)
cpSync(src, dst, { recursive: true, filter: f => !f.includes('module_internal') })
console.log('MediaPipe wasm copied to', dst)
