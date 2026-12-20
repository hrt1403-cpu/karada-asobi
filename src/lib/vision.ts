import {backgroundPose, type Detector} from './poseWorker'
// MediaPipe Tasks Vision: Pose Landmarker (always) + Hand Landmarker (only for fine face-touch questions).
// Everything runs on-device in the browser; camera frames never leave the device.
import { FilesetResolver, PoseLandmarker, HandLandmarker, type WasmFileset } from '@mediapipe/tasks-vision'

const BASE = import.meta.env.BASE_URL
const WASM = new URL(BASE + 'mediapipe/wasm', location.href).href.replace(/\/$/, '')

const MODELS = {
  pose: [BASE + 'models/pose_landmarker_lite.task', 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'],
  hand: [BASE + 'models/hand_landmarker.task', 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'],
}

export type Progress = (loaded: number, total: number) => void

/** Download a model with progress; tries the locally hosted copy first, then Google's model storage. */
async function fetchModel(urls: string[], onProgress?: Progress): Promise<Uint8Array> {
  let lastErr: unknown
  for (const url of urls) {
    try {
      const res = await fetch(url)
      const type = res.headers.get('content-type') ?? ''
      if (!res.ok || type.includes('text/html')) throw new Error(`HTTP ${res.status} ${url}`)
      const total = Number(res.headers.get('content-length')) || 0
      if (!res.body) return new Uint8Array(await res.arrayBuffer())
      const reader = res.body.getReader()
      const chunks: Uint8Array[] = []
      let got = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value); got += value.length
        onProgress?.(got, total)
      }
      const out = new Uint8Array(got)
      let o = 0
      for (const c of chunks) { out.set(c, o); o += c.length }
      if (out.length < 100_000) throw new Error('model file too small')
      return out
    } catch (e) { lastErr = e }
  }
  throw lastErr ?? new Error('model download failed')
}

let fileset: Promise<WasmFileset> | null = null
let pairPromise: Promise<Detector> | null = null
let posePromise: Promise<Detector> | null = null
let handPromise: Promise<HandLandmarker | null> | null = null

async function create<T>(make: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try { return await make('GPU') } catch (e) {
    console.warn('GPU delegate unavailable, falling back to CPU', e)
    return await make('CPU')
  }
}

// Keep model bytes in memory so a lost WebGL context can recover without a network request.
let poseBytes: Uint8Array | undefined
export async function restartPose(old:Detector|null,duo:boolean) {
  if(duo) pairPromise=null
  else posePromise=null
  try { old?.close() } catch { /* GPU context already lost */ }
  return loadPose(undefined,duo,true)
}

export function loadPose(onProgress?: Progress, duo=false, cpuOnly=false): Promise<Detector> {
  let pending=duo?pairPromise:posePromise
  if (!pending) {
    pending = (async () => {
      fileset ??= FilesetResolver.forVisionTasks(WASM)
      const [fs, buf] = await Promise.all([fileset, poseBytes ?? fetchModel(MODELS.pose, onProgress)])
      poseBytes=buf
      if(!cpuOnly && typeof Worker!=='undefined' && typeof OffscreenCanvas!=='undefined' && typeof createImageBitmap==='function'){
        try { return await backgroundPose(buf,WASM,duo) }
        catch { /* Older browsers can run the same model in the page. */ }
      }
      const make=(delegate:'GPU'|'CPU')=>PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: buf.slice(), delegate },
        runningMode: 'VIDEO', numPoses: duo?2:1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      })
      return cpuOnly ? make("CPU") : create(make)
    })()
    if(duo) pairPromise=pending
    else posePromise=pending
    pending.catch(() => { if(duo) pairPromise=null; else posePromise = null })
  }
  return pending
}

/** Hand Landmarker is optional: if it fails to load, fingertip estimates from Pose are used instead. */
export function loadHands(): Promise<HandLandmarker | null> {
  if (!handPromise) {
    handPromise = (async () => {
      try {
        fileset ??= FilesetResolver.forVisionTasks(WASM)
        const [fs, buf] = await Promise.all([fileset, fetchModel(MODELS.hand)])
        return await create(delegate => HandLandmarker.createFromOptions(fs, {
          baseOptions: { modelAssetBuffer: buf, delegate }, runningMode: 'VIDEO', numHands: 2,
          minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4, // hands in front of the face are harder to find
        }))
      } catch (e) { console.warn('Hand Landmarker unavailable', e); return null }
    })()
  }
  return handPromise
}

export type CamError = 'insecure' | 'unsupported' | 'denied' | 'notfound' | 'busy' | 'model' | 'unknown'

export function camErrorKind(e: unknown): CamError {
  const n = (e as { name?: string })?.name ?? ''
  if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'denied'
  if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') return 'notfound'
  if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'busy'
  return 'unknown'
}

export async function openCamera(facing: 'user' | 'environment'): Promise<MediaStream> {
  if (!window.isSecureContext) throw Object.assign(new Error('insecure'), { kind: 'insecure' as CamError })
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('unsupported'), { kind: 'unsupported' as CamError })
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 60 } },
    })
  } catch (e) {
    // some devices reject facingMode; retry with any camera
    if (camErrorKind(e) === 'notfound') return navigator.mediaDevices.getUserMedia({ audio: false, video: true })
    throw e
  }
}
