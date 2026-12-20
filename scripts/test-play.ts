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
