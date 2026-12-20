from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader'])
 t=b.new_page(viewport=dict(width=390,height=844))
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_default_timeout(12000)
 t.goto('http://localhost:5173/?mock')
 t.set_viewport_size({'width':1024,'height':768})
 t.get_by_role('button',name='ミニゲーム').click()
 t.get_by_text('ふたりで あわ わり',exact=False).click()
 t.get_by_role('button',name='カメラを つける').click()
 t.wait_for_timeout(1000)
 t.evaluate("""()=>{
 const player=x=>Array.from({length:33},(_,i)=>({x,y:i===15||i===16?.2:.4,visibility:1}))
 window.__mockPair=[player(.75),player(.25)]
 const loop=()=>{
 const s=window.__mini
 if(s?.frame && s.phase==='play'){
 const {cw,ch}=s.frame
 window.__mockPair.forEach((p,i)=>{
 const b=s.bubbles.find(b=>b.state==='up'&&b.y<ch*.8&&b.y>110&&Number(b.x>cw/2)===i)
 if(b){p[19].x=1-b.x/cw;p[19].y=(b.y-96)/(ch-96)}
 })
 }
 requestAnimationFrame(loop)
 }
 loop()
 }""")
 t.wait_for_function("window.__mini?.phase==='play'",timeout=35000)
 t.wait_for_function("window.__mini.team.every(n=>n>0)",timeout=45000)
 print(t.evaluate('window.__mini.team'),flush=True)
 t.wait_for_function("window.__mini.phase==='done'",timeout=80000)
 score,team=t.evaluate('[window.__mini.score,window.__mini.team]')
 assert sum(team)==score and min(team)>0
 t.get_by_text("もういちど",exact=True).wait_for()
 assert str(score) in t.locator('body').inner_text()
 t.get_by_text('もういちど',exact=True).click()
 t.get_by_text('あわ わり・ふたり',exact=True).wait_for()
 assert not errors,errors
 print('Team play and replay passed',team,score)
 b.close()
