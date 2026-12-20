// The audio clock still determines every note onset. Avoid creating a whole
// song's oscillators, gain nodes and filters on the first frame.
export class AudioQueue {
  private events: {at:number; schedule:()=>void}[]=[]
  private timer?: ReturnType<typeof setTimeout>
  add(at:number,schedule:()=>void){ this.events.push({at,schedule}) }
  start(ctx:AudioContext){
    this.events.sort((a,b)=>b.at-a.at)
    const pump=()=>{
      const now=ctx.currentTime
      while(this.events.length && this.events[this.events.length-1].at<=now+1.5){
        const event=this.events.pop()!
        if(event.at>=now-.05) event.schedule()
      }
      if(this.events.length) this.timer=setTimeout(pump,150)
    }
    pump()
  }
  stop(){
    clearTimeout(this.timer)
    this.events.length=0
  }
}
