import time, sys
from playwright.sync_api import sync_playwright
which = sys.argv[1]
BUB = """() => { const f = () => { const s = window.__mini; if (!s) return requestAnimationFrame(f)
  const up = s.bubbles.filter(b => b.state === 'up' && b.y < innerHeight * 0.4)
  up.sort((a, b) => a.y - b.y)
  const b = up[0]
  window.__mockHands = b ? [{ id: 'R', x: b.x + Math.sin((performance.now() - b.born) / 1000 * 1.6 + b.phase) * b.wob, y: b.y }] : [{ id: 'R', x: 195, y: 700 }]
  if (s.phase !== 'done') requestAnimationFrame(f) }; requestAnimationFrame(f) }"""
HR = """() => { const f = () => { const s = window.__mini; if (!s) return requestAnimationFrame(f)
  const now = performance.now()
  if (s.step === 'flight' && s.idx !== 1) {
    const x = s.ax + (now - (s.tArr - 30)) * 2.6
    window.__mockHands = [{ id: 'R', x: Math.max(20, Math.min(innerWidth - 20, x)), y: s.ay }]
  } else window.__mockHands = [{ id: 'R', x: s.ax - 150, y: s.ay }]
  if (s.phase !== 'done') requestAnimationFrame(f) }; requestAnimationFrame(f) }"""
RH = """() => { const f = () => { const s = window.__mini; if (!s) return requestAnimationFrame(f)
  const t = s.song ? s.song.now() : 0
  const due = s.notes.filter(n => n.state === 'fly' && t - n.t > -0.04 && t - n.t < 0.1)
  window.__mockHands = due.length ? due.slice(0, 2).map((n, k) => ({ id: k ? 'L' : 'R', x: n.target.x, y: n.target.y })) : [{ id: 'R', x: 195, y: 780 }]
  if (s.phase !== 'done') requestAnimationFrame(f) }; requestAnimationFrame(f) }"""
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, permissions=['camera'])
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:5173/?mock'); time.sleep(1)
    pg.get_by_role('button', name='ミニゲーム').click(); time.sleep(0.7)
    pg.screenshot(path=f'/tmp/shots/n-{which}-0.png', full_page=True)
    title = {'bubble': 'あわ わり', 'homerun': 'ホームラン', 'rhythm': 'リズム スター'}[which]
    pg.get_by_text(title, exact=True).click(); time.sleep(0.6)
    if which == 'rhythm':
        pg.screenshot(path='/tmp/shots/n-rhythm-songs.png'); pg.get_by_text('かえるのうた').click(); time.sleep(0.5)
    pg.get_by_role('button', name='カメラを つける').click(); time.sleep(1.5)
    pg.evaluate("window.__mockHands = [{id:'R', x: 195, y: 700}]"); time.sleep(1.3)
    pg.evaluate({'bubble': BUB, 'homerun': HR, 'rhythm': RH}[which])
    t0 = time.time(); k = 0
    while time.time() - t0 < 100:
        ph = pg.evaluate("window.__mini.phase")
        if time.time() - t0 > 6 + k * 7 and k < 6:
            k += 1; pg.screenshot(path=f'/tmp/shots/n-{which}-{k}.png')
            if which == 'bubble' and k == 2: pg.evaluate("window.__forceNext = 'rainbow'")
            if which == 'bubble' and k == 1: pg.evaluate("window.__forceNext = 'big'")
        if ph == 'done': break
        time.sleep(0.2)
    if which == 'homerun': print('hr', pg.evaluate("JSON.stringify({hits: window.__mini.hits, hrs: window.__mini.hrs, score: window.__mini.score, best: window.__mini.best})"))
    if which == 'bubble': print('bub', pg.evaluate("JSON.stringify({popped: window.__mini.popped, spawned: window.__mini.spawned, score: window.__mini.score})"))
    if which == 'rhythm': print('rh', pg.evaluate("JSON.stringify({c: window.__mini.counts, notes: window.__mini.notes.length, score: window.__mini.score})"))
    time.sleep(2.5); pg.screenshot(path=f'/tmp/shots/n-{which}-result.png')
    b.close()
print('errors', errs[:5] or 'none')
