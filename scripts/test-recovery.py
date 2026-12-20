"""With npm run dev running, simulate detector failures while Chromium keeps streaming."""
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=[
        '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
        '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=390, height=844))
    page.set_default_timeout(25000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/models/*.task', lambda r: r.fulfill(body=bytes(110000), content_type='application/octet-stream'))
    page.goto('http://localhost:5173/')
    page.get_by_role('button', name='ミニゲーム').click()
    page.get_by_text('あわ わり', exact=True).click()
    page.evaluate("""async ()=>{
      const url=performance.getEntriesByType('resource').find(r=>r.name.includes('mediapipe_tasks-vision.js')).name
      const m=await import(url)
      m.FilesetResolver.forVisionTasks=async()=>({})
      window.delegates=[]
      window.framesSeen=0
      m.PoseLandmarker.createFromOptions=async (_,opts)=>{
        delegates.push(opts.baseOptions.delegate)
        window.fault=''
        return {close(){},detectForVideo(){
          if(window.fault==='error')throw Error('interrupted')
          if(window.fault==='empty')return {landmarks:[]}
          const points=Array.from({length:33},()=>({x:.5,y:.4,visibility:1}))
          points[11].x=.4; points[12].x=.6
          points[15].y=points[16].y=.2
          points[19].x=.5+.01*Math.sin(++framesSeen)
          if(window.fault==='frozen')points[19].x=.51
          if(window.fault==='hands')points[15].visibility=points[16].visibility=0
          return {landmarks:[points]}
        }}
      }
    }""")
    page.get_by_role('button', name='カメラを つける').click()
    page.wait_for_function("window.__mini?.phase==='play'")
    page.evaluate("""()=>{
      window.video=document.querySelector('video')
      window.track=video.srcObject.getVideoTracks()[0]
      window.game=window.__mini
      window.startTime=video.currentTime
      window.fault='error'
    }""")
    page.wait_for_function("delegates[1]==='CPU' && video.currentTime>startTime && __mini.frame.hands.length>0")
    page.evaluate("window.afterRepair=framesSeen")
    page.wait_for_function("framesSeen>afterRepair+5")
    page.evaluate("window.fault='empty'")
    page.wait_for_function("delegates.length===3 && __mini.frame.hands.length>0")
    assert page.evaluate("track===video.srcObject.getVideoTracks()[0] && game===__mini")
    page.evaluate("window.afterRepair=framesSeen")
    page.wait_for_function("framesSeen>afterRepair+5")
    page.evaluate("window.fault='frozen'")
    page.wait_for_function("delegates.length===4 && __mini.frame.hands.length>0")
    page.evaluate("window.fault='hands'")
    page.get_by_text("てを みせてね",exact=False).first.wait_for()
    page.get_by_role('button', name='もういちど みる').click()
    page.wait_for_function("delegates.length===5 && __mini.frame.hands.length>0")
    page.get_by_role('button', name='もういちど みる').wait_for(state='hidden')
    assert page.evaluate("track===video.srcObject.getVideoTracks()[0] && game===__mini")
    page.evaluate("video.pause()")
    page.wait_for_function("!video.paused")
    page.evaluate("track.stop()")
    page.wait_for_function("video.srcObject.active && video.srcObject.getVideoTracks()[0]!==track && !video.paused")
    assert page.evaluate("game===__mini")
    assert not errors, errors
    print('Recovered from detection errors, lost pose, video pause and stopped camera',page.evaluate('delegates'))
    browser.close()
