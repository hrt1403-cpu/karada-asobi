import time, sys, json, os
from playwright.sync_api import sync_playwright
game, lang, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
skip = float(sys.argv[4]) if len(sys.argv) > 4 else 0
out = f'/tmp/promo/cap/{game}'; os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out, f))
TITLE = {'mole': 'ことば もぐらタッチ', 'slash': 'ことば スラッシュ', 'keeper': 'シュート キーパー', 'rhythm': 'リズム スター', 'bubble': 'あわ わり', 'homerun': 'ホームラン'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 960, 'height': 590}, device_scale_factor=1.125, has_touch=True, permissions=['camera'])
    ctx.add_init_script(path='/tmp/promo/shim.js'); ctx.add_init_script(path='/tmp/promo/bots.js')
    ctx.add_init_script("window.AudioContext = undefined; window.webkitAudioContext = undefined; window.__game = '%s'" % game)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:5173/?mock'); time.sleep(1.5)
    pg.get_by_role('button', name='ミニゲーム').click(); time.sleep(0.6)
    pg.get_by_role('button', name={'en': 'English', 'ja': 'にほんご', 'mix': 'ミックス'}[lang]).click(); time.sleep(0.3)
    pg.get_by_text(TITLE[game], exact=True).click(); time.sleep(0.6)
    if game == 'rhythm': pg.get_by_text('スターリー パーティー').click(); time.sleep(0.5)
    pg.get_by_role('button', name='カメラを つける').click(); time.sleep(2.5)
    pg.evaluate('__freeze()')
    step = "async () => { const h = __bot(1/30); await __step(1000/30); return [h, window.__mini ? window.__mini.phase : 'none', window.__mini && window.__mini.perfStart ? (performance.now() - window.__mini.perfStart) / 1000 : null] }"
    # warm up: until play, then skip seconds
    n = 0
    while True:
        h, ph, _ = pg.evaluate(step); n += 1
        if ph == 'play' or n > 900: break
    for _ in range(int(skip * 30)): pg.evaluate(step)
    if game == 'bubble': pg.evaluate("window.__forceNext = 'rainbow'")
    hands = []
    t0 = time.time()
    for i in range(int(secs * 30)):
        h, ph, clk = pg.evaluate(step)
        if i == 0: print('clock0', clk)
        pg.screenshot(path=f'{out}/{i:04d}.jpg', type='jpeg', quality=92)
        hands.append(h)
    json.dump(hands, open(f'{out}/hands.json', 'w'))
    print(game, 'frames', len(hands), 'sec/frame', round((time.time() - t0) / len(hands), 3), 'errors', errs[:3])
    b.close()
