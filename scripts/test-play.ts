import assert from 'node:assert/strict'
import { Quality } from '../src/lib/quality'
import { direction } from '../src/lib/align'
import { HandTracker } from '../src/lib/handTrack'
const q=new Quality(1.25)
let ratio=1.25
for(let i=0;i<40;i++) ratio=q.sample(32,ratio)
assert.ok(ratio<1.25)
for(let i=0;i<800;i++) ratio=q.sample(16,ratio)
assert.equal(ratio,1.25)
const p=Array.from({length:33},()=>({x:.5,y:.3,z:0,visibility:1}))
p[11].x=.4;p[12].x=.6
assert.match(direction(p,true,1),/りょうて/)
p[15].y=p[16].y=.2
assert.match(direction(p,true,1),/ばっちり/)
p[11].x=.7;p[12].x=.9
assert.match(direction(p,true,1),/みぎ/)
assert.match(direction(p,false,1),/ひだり/)
const tracker=new HandTracker()
tracker.update([{id:'L',x:10,y:20}],1)
assert.equal(tracker.list(230).length,0)
tracker.update([{id:'L',x:300,y:20}],240)
assert.equal(tracker.list(250)[0].vx,0)
console.log('Alignment, tracking and quality checks passed')
import {pairFrame} from '../src/lib/pair'
const left=p.map(a=>({...a,x:.25})), right=p.map(a=>({...a,x:.75}))
assert.equal(pairFrame([left],true,1000,500,0).hands.length,2)
assert.doesNotMatch(pairFrame([left,left],true,1000,500,0).hint,/ばっちり/)
const duo=pairFrame([right,left],true,1000,500,0)
assert.match(duo.hint,/ばっちり/)
assert.deepEqual(duo.hands.map(h=>h.id),['L','R','2L','2R'])
assert.equal(duo.hands[0].x,250)
assert.equal(pairFrame([left,right],false,1000,500,0).hands[2].x,750)
console.log('Two-player checks passed')
import { pointer } from '../src/lib/pointer'
const pose=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}))
pose[11].x=.4
pose[12].x=.6
pose[19].x=.56
assert.ok(Math.abs(pointer(pose,15,1)!.x-.581)<.001)
pose[19].x=.98
pose[17].x=.53
pose[21].x=.55
assert.equal(pointer(pose,15,1)!.x,.54)
pose[21].visibility=.01
assert.equal(pointer(pose,15,1)!.x,.5)
pose[15].visibility=0
assert.equal(pointer(pose,15,1),null)
console.log('Occlusion and fingertip outlier checks passed')
import { Smoother } from '../src/lib/detect'
const smooth = new Smoother()
smooth.push([{x:.1,y:.5,visibility:.05}])
assert.equal(smooth.push([{x:.9,y:.6,visibility:.95}])![0].x,.9)
console.log('Recovered joint position check passed')
import { destination, steer, collected, rounds } from '../src/lib/voyage'
import type {Frame} from '../src/lib/useCameraPose'
const points=Array.from({length:33},()=>({x:200,y:200,v:1}))
points[11].x=150
points[12].x=250
const camera:Frame={cw:400,ch:700,body:{cx:200,cy:200,S:100,noseY:130},pts:points,hands:[],now:0}
assert.equal(steer(camera,true),null)
for(let i=0;i<rounds;i++){
  const star=destination(i,false)
  const pearl=destination(i,true)
  points[12].y=200+(star.x-.5)*80
  assert.ok(collected(steer(camera,false)!,star,400,700))
  camera.hands=[{id:'R',x:400*pearl.x,y:700*pearl.y}]
  assert.ok(collected(steer(camera,true)!,pearl,400,700))
  assert.ok(!collected({x:0,y:0},star,400,700))
}
points[11].v=.1
assert.equal(steer(camera,false),null)
console.log('Flight and reef controls, targets and misses passed')
