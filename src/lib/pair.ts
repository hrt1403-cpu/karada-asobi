import type {LM} from './detect'

// Assign by shoulder centre, never by detector order or by which hand crossed the centre.
export function pairFrame(poses:LM[][],mirror:boolean,w:number,h:number,inset:number,paintAspect=0) {
  const flip=(x:number)=>mirror?1-x:x
  const hands:{id:'L'|'R'|'2L'|'2R';x:number;y:number}[]=[]
  const ready=[false,false]
  const seen=[false,false]
  for(const p of poses){
    if(!p[16] || [0,11,12].some(i=>(p[i].visibility??1)<.5))continue
    const x=flip((p[11].x+p[12].x)/2)
    if(Math.abs(x-.5)<.04)continue
    const side=x<.5?0:1
    if(seen[side])continue
    seen[side]=true
    for(const i of [15,16]){
      const wrist=p[i]
      if((wrist.visibility??1)<.4 || wrist.y<0 || wrist.y>1 || wrist.x<0 || wrist.x>1)continue
      if(wrist.y<p[i-4].y)ready[side]=true
      const tip=p[i+4]
      const point=tip && (tip.visibility??1)>.4?tip:wrist
      if(paintAspect){
        // Map each player's reach into the same shared canvas, independent of height.
        const span=Math.max(.055,Math.abs(p[11].x-p[12].x))
        const cy=(p[11].y+p[12].y)/2
        const clamp=(n:number)=>Math.min(.99,Math.max(.01,n))
        hands.push({id:side?(i===15?'2L':'2R'):(i===15?'L':'R'),
          x:w*clamp(.5+(flip(wrist.x)-x)/(3.25*span)),
          y:h*clamp(.5+(wrist.y-cy)/(2.55*span*paintAspect))})
        continue
      }
      hands.push({id:side?(i===15?'2L':'2R'):(i===15?'L':'R'),x:flip(point.x)*w,y:inset+point.y*(h-inset)})
    }
  }
  const hint=!seen.every(Boolean)?'ふたりで ひだりと みぎに たとう':!ready.every(Boolean)?'ふたりとも てを あげてね':'✨ ふたりとも ばっちり！'
  return {hands,hint}
}
