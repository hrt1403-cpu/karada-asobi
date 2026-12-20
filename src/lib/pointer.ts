import type { LM } from './detect'

// Index knuckle preferred. Reject jumps well beyond a hand length, using the other
// visible knuckles or wrist during occlusion instead of extrapolating a noisy point.
export function pointer(p:LM[],i:15|16,aspect:number){
  const wrist=p[i]
  if(!wrist || !Number.isFinite(wrist.x+wrist.y)) return null
  const distance=(a:LM,b:LM)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
  const span=distance(p[11],p[12])
  const limit=Math.min(.23,Math.max(.055,span*.72))
  const usable=(a?:LM)=>a && (a.visibility??1)>=.25 && distance(a,wrist)<limit
  const index=p[i+4], pinky=p[i+2], thumb=p[i+6]
  const confidence=wrist.visibility??1
  if(confidence<.1) return null
  if(usable(index)){
    const reach=Math.min(1,confidence*2,index.visibility===undefined?1:index.visibility*2)
    const k=1+.35*reach
    return {x:wrist.x+k*(index.x-wrist.x),y:wrist.y+k*(index.y-wrist.y)}
  }
  if(usable(pinky) && usable(thumb)) return {x:(pinky.x+thumb.x)/2,y:(pinky.y+thumb.y)/2}
  return confidence>=.3?wrist:null
}
