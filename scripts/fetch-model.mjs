// Optional: downloads the official MediaPipe models into public/models so the app works without
// reaching Google's model storage at runtime. Without this, the app fetches them from Google's CDN.
import { writeFileSync, mkdirSync } from 'node:fs'
const models = {
  'pose_landmarker_lite.task': 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  'hand_landmarker.task': 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
}
mkdirSync('public/models', { recursive: true })
for (const [name, url] of Object.entries(models)) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  writeFileSync(`public/models/${name}`, buf)
  console.log(`saved public/models/${name} (${(buf.length / 1e6).toFixed(1)} MB)`)
}
