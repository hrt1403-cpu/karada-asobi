// A short slow spell lowers resolution. Require sustained headroom before raising it.
export class Quality {
  private slow = 0
  private fast = 0
  private cool = 0
  constructor(private ceiling:number) {}
  sample(ms:number, ratio:number) {
    if (ms>200 || ms<=0) return ratio
    if (this.cool>0) { this.cool--; return ratio }
    this.slow = Math.max(0,this.slow+(ms>22?2:-1))
    this.fast = ms<18.5 ? this.fast+1 : Math.max(0,this.fast-12)
    if(this.slow<32 && this.fast<240) return ratio
    const target = this.slow>=32 ? Math.max(.75,ratio-.15) : Math.min(this.ceiling,ratio+.1)
    this.slow=this.fast=0
    this.cool=90
    return target
  }
}

// Cap the transparent effects layer separately on high-density screens.
const layers=new WeakMap<HTMLCanvasElement,{quality:Quality;last:number;ratio:number}>()
export function layerRatio(c:HTMLCanvasElement){
  const now=performance.now()
  let state=layers.get(c)
  if(!state){
    const ratio=Math.min(1.5,window.devicePixelRatio||1)
    state={quality:new Quality(ratio),last:now,ratio}
    layers.set(c,state)
  }
  const dt=now-state.last
  state.last=now
  state.ratio=state.quality.sample(dt,state.ratio)
  return state.ratio
}
