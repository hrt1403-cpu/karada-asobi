"""Measure frame intervals with a synthetic 25 ms pose workload in the Vite worker."""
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
    def stub(route):
        original=route.fetch()
        body=original.text().replace('let model;',"""
        FilesetResolver.forVisionTasks=async()=>({})
        let n=0
        PoseLandmarker.createFromOptions=async()=>({detectForVideo(frame){
          if(!frame.width) throw Error('bad frame')
          const start=performance.now();while(performance.now()-start<25){}
          const points=Array.from({length:33},()=>({x:.5,y:.4,visibility:1}))
          points[11].x=.4;points[12].x=.6;points[15].y=points[16].y=.2
          points[19].x=.5+.01*Math.sin(++n)
          return {landmarks:[points]}
        }})
        let model;""")
        route.fulfill(response=original,body=body)
    page.route('**/pose.worker.ts*',stub)
    page.add_init_script("""window.framesSeen=0
    window.Worker=class extends Worker{
      constructor(...args){super(...args);this.addEventListener('message',e=>{if(e.data.landmarks)window.framesSeen++})}
    }""")
    page.goto('http://localhost:5173/')
    page.get_by_text('✋ カメラで えらぶ').click()
    page.wait_for_timeout(2200)
    print(page.evaluate("""async()=>{let t=performance.now(),prev=t,ds=[];return await new Promise(r=>{function loop(){let now=performance.now();ds.push(now-prev);prev=now;if(now-t<5000)requestAnimationFrame(loop);else r([ds.length/5,ds.sort((a,b)=>a-b)[Math.floor(ds.length*.95)],framesSeen])}requestAnimationFrame(loop)})}"""),errors)
    assert page.evaluate('framesSeen>35') and not errors
    browser.close()
