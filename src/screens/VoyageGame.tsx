import { HandTracker } from '../lib/handTrack'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../session'
import { MiniShell } from '../components/MiniShell'
import { DIRECTIONS } from '../data/words'
import type { Mode } from '../data/stages'
import { burst, drawFloaters, drawParticles, fitCanvas, type Particle, type Floater } from '../lib/fx'
import { langFor, MINI_INFO, saveMini, type MiniResult } from '../lib/mini'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { collected, destination, rounds, steer, type Voyage } from '../lib/voyage'
import { makeVoyage } from '../three/voyage'
import { speak, stopSpeech } from '../lib/speech'
import { sfx } from '../lib/sfx'

export function VoyageGame({mode,id}:{mode:Mode;id:Voyage}){
  const {save,update,go}=useStore()
  const settings=save.settings, sea=id==='reef', world=settings.view!=='camera'
  const glRef=useRef<HTMLCanvasElement>(null), canvasRef=useRef<HTMLCanvasElement>(null)
  const frame=useRef<Frame>()
  const demoStart=useRef(0)
  const [tracker]=useState(()=>new HandTracker())
  const cam=useCameraPose(settings.facing,f=>{
    if(sea) tracker.update(f.hands,f.now,f.body?.S??140,f.cw,f.ch)
    frame.current=f
  })
  const [broken,setBroken]=useState(false)
  const [ui,setUI]=useState({waiting:true,count:0,index:0,score:0,call:'',combo:0})
  const state=useRef({phase:'wait',elapsed:0,index:0,combo:0,score:0,hits:0,learned:[] as MiniResult['learned']})
  const begin=()=>{
    const s=state.current
    if(s.phase!=='wait')return
    s.phase='count';s.elapsed=0
    setUI(u=>({...u,waiting:false,count:3}))
  }
  const phase=useRef(cam.phase)
  phase.current=cam.phase
  const exit=()=>{stopSpeech();go({name:'minis'})}
  useEffect(()=>{
    const s=state.current
    const canvas=canvasRef.current!
    let scene:ReturnType<typeof makeVoyage>
    try {scene=makeVoyage(glRef.current!,sea,world)}
    catch {setBroken(true);return}
    let raf=0,prev=0,time=0,ready=0,bank=0,count=3,spoken=false,finishTimer=0
    const player={x:.5,y:.66},particles:Particle[]=[],floaters:Floater[]=[]
    const trail:{x:number;y:number;born:number}[]=[]
    if(import.meta.env.DEV) Object.assign(window,{__mini:s})
    function finish(){
      const record=saveMini(save,id,s.score,rounds-s.hits)
      update(()=>record.next)
      go({name:'miniResult',result:{game:id,mode,score:s.score,correct:s.hits,misses:rounds-s.hits,total:rounds,
        learned:s.learned,best:record.best,newRecord:record.newRecord,newStickers:record.earned,stars:s.hits>=10?3:s.hits>=6?2:1}})
    }
    function loop(now:number){
      raf=requestAnimationFrame(loop)
      const dt=Math.min(.09,(now-prev)/1000)
      prev=now
      if(document.hidden || (phase.current!=='ready' && phase.current!=='intro'))return
      const demo=phase.current==='intro'
      time+=dt
      const {g,cw:w,ch:h}=fitCanvas(canvas)
      const f=frame.current, hand=f && now-f.now<160 && (sea || s.phase!=='wait' || f.hands.length) ? steer(sea?{...f,hands:tracker.list(now)}:f,sea):null
      if(s.phase==='wait'&&!demo){
        ready=hand?ready+dt:0
        if(ready>.45)begin()
      }
      if(s.phase==='count'){
        s.elapsed+=dt
        const k=3-Math.floor(s.elapsed/.8)
        if(k!==count){count=k;sfx.tick();setUI(u=>({...u,count:k}))}
        if(k<=0){s.phase='play';s.elapsed=0}
      }
      const playing=s.phase==='play'
      if(!demoStart.current)demoStart.current=now
      const demoTime=(now-demoStart.current)/1000
      const target=destination(demo?Math.floor(demoTime/3)%3:s.index,sea)
      const duration=(sea?4.2:3.4)-s.index*.085
      if(playing){
        s.elapsed+=dt
        if(!spoken){
          spoken=true
          const word=DIRECTIONS[target.x<.4?0:target.x>.6?1:4],lang=langFor(mode,s.index)
          if(!s.learned.some(l=>l.word.id===word.id&&l.lang===lang))s.learned.push({word,lang})
          const call=lang==='en'?word.en.toUpperCase():word.ja
          setUI(u=>({...u,call}))
          void speak(lang==='en'?word.en:word.jaSay,{lang,enabled:settings.voice,volume:settings.volume,rate:settings.rate,voiceURI:lang==='en'?settings.enVoice:settings.jaVoice})
        }
      }
      const u=demo?(demoTime%3)/3:Math.min(1,s.elapsed/duration)
      const aim=demo?(u>.24?target:{x:.5,y:.66}):hand
      const dx=aim?aim.x-player.x:0
      bank+=(Math.min(1,Math.max(-1,dx*5)) - bank)*(1-Math.exp(-dt*6))
      if(aim){
        const ease=1-Math.exp(-dt*(demo?3:17))
        player.x+=(aim.x-player.x)*ease
        player.y+=(aim.y-player.y)*ease
      }
      scene.render(time,player,target,playing||demo?u:0,bank)
      const size=Math.min(w,h)
      const px=player.x*w,py=player.y*h
      trail.unshift({x:px,y:py,born:now})
      while(trail.length && now-trail[trail.length-1].born>280)trail.pop()
      g.save()
      for(const side of [-1,1]){
        for(const pt of trail){
          const age=(now-pt.born)/280
          g.fillStyle='rgba(215,252,255,'+(.76*(1-age))+')'
          g.beginPath()
          g.arc(pt.x+side*size*(sea?.055:.1),pt.y+size*(.05+age*.14),size*(sea?.009:.006)*(1-age*.65),0,Math.PI*2)
          g.fill()
        }
      }
      g.restore()
      for(let i=0;i<44;i++){
        const k=(i*.77+time*.22)%1
        const x=w*(.5+Math.sin(i*8.1)*(.1+k*.59)), y=sea?h*(1-k):h*(.5+Math.cos(i*2.3)*k*.7)
        g.strokeStyle='rgba(255,255,255,.65)';g.beginPath()
        if(sea)g.arc(x,y,2+i%6,0,Math.PI*2)
        else {g.moveTo(x,y);g.lineTo(x+(x-w/2)*.045,y+(y-h/2)*.045)}
        g.stroke()
      }
      if(playing||demo){
        const x=target.x*w,y=target.y*h
        g.beginPath();g.arc(x,y,size*.13,-Math.PI/2,Math.PI*(u*2-.5))
        g.lineWidth=5;g.strokeStyle='#fff';g.stroke()
        g.beginPath();g.setLineDash([6,8]);g.arc(x,y,size*.13,0,Math.PI*2)
        g.strokeStyle='#173d7899';g.lineWidth=2;g.stroke();g.setLineDash([])
        if(demo && u>.76){
          g.save()
          g.font='900 26px system-ui';g.fillStyle='#fff';g.textAlign='center'
          g.shadowColor='#d35500';g.shadowBlur=5
          g.fillText('★ +100',x,y-size*.17)
          g.restore()
        }
        const hit=hand && collected(player,target,w,h)
        if(playing && ((hit && u>=(sea?.31:.8)) || u>=1)){
          if(hit){
            s.hits++;s.combo++
            const pts=100+Math.min(5,s.combo-1)*20
            s.score+=pts
            burst(particles,x,y,['#ffe350','#fff','#ff6398','#60eeff'],32)
            floaters.push({x,y:y-50,text:'+'+pts,color:'#f97816',size:40,born:now})
            if(s.combo%3===0)sfx.success();else sfx.coin()
          }else{
            s.combo=0
            floaters.push({x:w/2,y:h*.5,text:'つぎ いこう！',color:'#2f51ac',size:24,born:now})
          }
          s.index++;s.elapsed=0;spoken=false
          setUI(old=>({...old,combo:s.combo,score:s.score,index:s.index,call:''}))
          if(s.index===rounds){
            s.phase='done';sfx.clap()
            finishTimer=window.setTimeout(finish,1250)
          }
        }
      }
      drawParticles(g,particles,dt);drawFloaters(g,floaters,now)
    }
    raf=requestAnimationFrame(loop)
    return ()=>{cancelAnimationFrame(raf);clearTimeout(finishTimer);scene.dispose();stopSpeech()}
  },[id,world])
  if(broken)return <button className="m-6 rounded-2xl bg-white p-6 font-bold" onClick={exit}>3Dが ひらけないよ。もどる</button>
  return <MiniShell id={id} title={MINI_INFO[id].title} score={ui.score} done={ui.index} total={rounds} prompt={null}
    mood={ui.combo?'happy':'idle'} bubble={ui.combo>=2?ui.combo+'れんぞく！':''} bounce={ui.score}
    canvasRef={canvasRef} glRef={glRef} cam={cam} mirror={settings.facing==='user'} gameView={world} waiting={ui.waiting}
    hideListen onListen={()=>{}} onBegin={begin} onExit={exit}>
    {ui.call && <div className="absolute inset-x-0 top-4 text-center"><strong className="rounded-full bg-indigo-950/85 px-6 py-2 text-2xl text-white">{ui.call}</strong></div>}
    {(ui.count>0||ui.index===rounds)&&<div className="absolute inset-0 grid place-items-center text-6xl font-black text-white drop-shadow-lg">{ui.count||'ゴール！'}</div>}
  </MiniShell>
}
