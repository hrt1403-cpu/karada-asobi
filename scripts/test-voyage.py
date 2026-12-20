from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader'])
 for sea in [False,True]:
  w,h=(920,680) if sea else (390,844)
  t=b.new_page(viewport=dict(width=w,height=h))
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.set_default_timeout(25000)
  t.goto('http://localhost:5173/?mock')
  t.get_by_role('button',name='ミニゲーム').click()
  title='さんごの たからさがし' if sea else 'そらの ほしあつめ'
  t.get_by_text(title,exact=True).click()
  t.get_by_text('スキップ',exact=False).wait_for()
  t.wait_for_timeout(1100)
  t.screenshot(path=f'/tmp/demo{sea}.png')
  t.get_by_text('スキップ',exact=False).click()
  t.get_by_text('もういちど みる',exact=False).click()
  t.get_by_text('スキップ',exact=False).wait_for()
  t.get_by_text('カメラを つける').click()
  t.get_by_text('すぐ はじめる').click()
  t.evaluate("""sea=>{
    const box=document.querySelector('video').parentElement
    const loop=()=>{
      const s=window.__mini
      if(!s || s.phase==='done')return
      const lane=[-1,1,0,1,-1,0,-1,0,1,-1,1,0][s.index]
      const p=Array.from({length:33},()=>({x:.5,y:.45,visibility:1}))
      p[11].x=.4;p[12].x=.6
      p[11].y+=lane*.019;p[12].y-=lane*.019
      window.__mockPose=p
      window.__mockHands=[{id:'R',x:box.clientWidth*(.5+.29*lane),y:box.clientHeight*[.42,.64,.32,.48,.62,.36][s.index%6]}]
      requestAnimationFrame(loop)
    };loop()
  }""",sea)
  t.wait_for_function("window.__mini.phase==='play'")
  t.screenshot(path=f'/tmp/play{sea}.png')
  t.wait_for_function("window.__mini.phase==='done'",timeout=120000)
  assert t.evaluate("window.__mini.hits===12 && window.__mini.score===2100") and not errors
  print(title,t.evaluate('[__mini.hits,__mini.score]'),errors,flush=True)
  t.get_by_text('もういちど',exact=True).wait_for()
  print(t.locator('body').inner_text()[:220],flush=True)
  t.close()
 b.close()
