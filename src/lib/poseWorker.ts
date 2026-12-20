import type { LM } from './detect'

export interface Detector {
  readonly background?: boolean
  close(): void
  // null means still processing, distinct from an actual empty detection.
  detectForVideo(video:HTMLVideoElement, time:number): {landmarks:LM[][]} | null
}

export function backgroundPose(bytes:Uint8Array, wasm:string, duo:boolean):Promise<Detector> {
  return new Promise((resolve,reject)=>{
    const worker = new Worker(new URL('./pose.worker.ts',import.meta.url),{type:'module'})
    let closed=false, busy=false, started=0
    let sourceId:string|undefined, lastVideoTime=-1
    let result:{landmarks:LM[][]}|null=null
    const timer=setTimeout(fail,10000)
    function close(){
      clearTimeout(timer)
      closed=true
      worker.terminate()
    }
    function fail(){
      close()
      reject(new Error('Background pose unavailable'))
    }
    worker.onerror=fail
    worker.onmessageerror=fail
    worker.onmessage=({data})=>{
      if(data.failed){fail();return}
      if(data.ready){
        clearTimeout(timer)
        resolve({close,detectForVideo,background:true})
      } else {
        result=data
        busy=false
      }
    }
    function detectForVideo(video:HTMLVideoElement,time:number){
      if(closed || (busy && time-started>2500)) throw new Error('Pose processing stalled')
      if(busy) return null
      const id=(video.srcObject as MediaStream|null)?.id
      const latest=sourceId===id && time-started<600 ? result : null
      result=null
      // Poll at display cadence, but never process the same camera frame twice.
      if(sourceId===id && video.currentTime===lastVideoTime) return latest
      sourceId=id
      lastVideoTime=video.currentTime
      started=time
      busy=true
      createImageBitmap(video).then(frame=>{
        if(closed){frame.close();return}
        try {worker.postMessage({frame,time},[frame])}
        catch {frame.close();fail()}
      }).catch(fail)
      return latest
    }
    worker.postMessage({bytes,wasm,duo})
  })
}
