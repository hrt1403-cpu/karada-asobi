// Frames stay on this device. Never enqueue a second frame while this one is running.
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'

let model: PoseLandmarker
self.onmessage = async ({data}) => {
  const frame: ImageBitmap | undefined = data.frame
  try {
    if (!frame) {
      const fs = await FilesetResolver.forVisionTasks(data.wasm)
      const make = (delegate:'GPU'|'CPU') => PoseLandmarker.createFromOptions(fs, {
        baseOptions: { delegate, modelAssetBuffer:data.bytes.slice() },
        runningMode:'VIDEO', numPoses:data.duo ? 2 : 1,
        minPoseDetectionConfidence:.5, minPosePresenceConfidence:.5, minTrackingConfidence:.5,
      })
      model = await make('GPU').catch(()=>make('CPU'))
      self.postMessage({ ready:true })
    } else {
      const {landmarks} = model.detectForVideo(frame,data.time)
      self.postMessage({landmarks})
    }
  } catch {
    self.postMessage({failed:true})
  } finally {
    frame?.close()
  }
}
