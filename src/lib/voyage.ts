import type { Frame } from './useCameraPose'
export type Voyage = 'flight'|'reef'
export type Point = {x:number;y:number}
export const rounds=12
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
export function destination(round:number,sea:boolean):Point {
  const lane=[-1,1,0,1,-1,0,-1,0,1,-1,1,0][round%rounds]
  return {x:.5+lane*.29,y:sea?[.42,.64,.32,.48,.62,.36][round%6]:.66}
}
export function steer(frame:Frame,sea:boolean):Point|null {
  const {pts,body,hands,cw,ch}=frame
  if(sea){
    const hand=hands.length===2 && hands[1].y<hands[0].y?hands[1]:hands[0]
    if(!hand)return null
    return {x:clamp(hand.x/cw),y:clamp(hand.y/ch)}
  }
  if(!pts||!body||Math.min(pts[11].v,pts[12].v)<.45)return null
  const [left,right]=pts[11].x<pts[12].x?[pts[11],pts[12]]:[pts[12],pts[11]]
  const tilt=(right.y-left.y)/body.S
  const lean=pts[0].v>.5?(pts[0].x-body.cx)/body.S:0
  return {x:.5+.35*Math.max(-1,Math.min(1,tilt*3.6+lean*1.6)),y:.66}
}
export function collected(player:Point,target:Point,w:number,h:number){
  return Math.hypot((player.x-target.x)*w,(player.y-target.y)*h)<=Math.min(w,h)*.145
}
