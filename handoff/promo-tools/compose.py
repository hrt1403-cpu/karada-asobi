"""Promo video compositor: living room + tablet/TV showing real gameplay + an original cartoon kid seen
from behind, whose arms follow the same hand positions that drove the game. Vertical 1080x1920, 30 fps.
Usage: compose.py <scene-index|all> [--still t]"""
import json, math, os, subprocess, sys
import cairocffi as cairo
import cv2
import numpy as np

W, H, FPS = 1080, 1920, 30
SX, SY, SW, SH = 40, 470, 1000, 615          # TV screen rect
GW, GH = 960, 590                              # game viewport (css px)
FONT = 'Noto Sans CJK JP'
OUT = '/tmp/promo/scenes'; os.makedirs(OUT, exist_ok=True)

def hexc(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)

def rrect(c, x, y, w, h, r):
    c.new_path(); c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi); c.close_path()

def ease_back(t):
    t = min(1, max(0, t)); c1 = 1.70158; c3 = c1 + 1
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2

def ease_out(t):
    t = min(1, max(0, t)); return 1 - (1 - t) ** 3

# ---------------------------------------------------------------- static background
def make_bg():
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s)
    g = cairo.LinearGradient(0, 0, 0, 1500); g.add_color_stop_rgba(0, *hexc('#FFE9B8')); g.add_color_stop_rgba(1, *hexc('#FFD98A'))
    c.set_source(g); c.paint()
    c.set_source_rgba(1, 1, 1, 0.35)
    for y in range(30, 1500, 60):
        for x in range(30 + (y // 60 % 2) * 30, W, 60): c.arc(x, y, 5, 0, 2 * math.pi); c.fill()
    # window left, frame shelf right (peek out around the TV)
    rrect(c, -40, 200, 230, 240, 18); c.set_source_rgba(*hexc('#FFFFFF')); c.fill()
    rrect(c, -30, 212, 206, 216, 12); c.set_source_rgba(*hexc('#9FDBFF')); c.fill()
    c.set_source_rgba(1, 1, 1, 1); c.set_line_width(10); c.move_to(73, 212); c.line_to(73, 428); c.move_to(-30, 320); c.line_to(176, 320); c.stroke()
    # floor
    c.rectangle(0, 1460, W, H - 1460); c.set_source_rgba(*hexc('#D89A5E')); c.fill()
    c.set_source_rgba(*hexc('#C0814A')); c.set_line_width(4)
    for i, y in enumerate(range(1460, H, 70)):
        c.move_to(0, y); c.line_to(W, y); c.stroke()
        for x in range((i % 2) * 180, W, 360): c.move_to(x, y); c.line_to(x, y + 70); c.stroke()
    c.set_source_rgba(*hexc('#E8B27C')); c.rectangle(0, 1452, W, 14); c.fill()
    # rug
    c.save(); c.translate(540, 1800); c.scale(1, 0.28); c.arc(0, 0, 620, 0, 2 * math.pi); c.restore(); c.set_source_rgba(*hexc('#7EC8E3')); c.fill()
    # TV cabinet
    rrect(c, 120, 1100, 840, 360, 26); c.set_source_rgba(*hexc('#B8784A')); c.fill()
    rrect(c, 150, 1180, 370, 240, 16); c.set_source_rgba(*hexc('#C98A55')); c.fill()
    rrect(c, 560, 1180, 370, 240, 16); c.fill()
    # plant on the right
    c.set_source_rgba(*hexc('#E2603F')); rrect(c, 960, 1330, 110, 150, 16); c.fill()
    c.set_source_rgba(*hexc('#3FA34D'))
    for a in (-1.0, -0.5, 0.0, 0.5, 1.0):
        c.save(); c.translate(1015, 1340); c.rotate(a * 0.7); c.scale(0.45, 1); c.arc(0, -120, 120, 0, 2 * math.pi); c.restore(); c.fill()
    # TV bezel
    rrect(c, SX - 22, SY - 22, SW + 44, SH + 44, 34); c.set_source_rgba(*hexc('#1C2238')); c.fill()
    rrect(c, SX - 22, SY - 22, SW + 44, SH + 44, 34); c.set_source_rgba(1, 1, 1, 0.12); c.set_line_width(3); c.stroke()
    c.set_source_rgba(*hexc('#2B3352')); rrect(c, 470, SY + SH + 18, 140, 40, 10); c.fill()
    return s

BG = make_bg()

def load_img(path):
    im = cv2.imread(path, cv2.IMREAD_COLOR)
    a = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    a = np.ascontiguousarray(a)
    s = cairo.ImageSurface.create_for_data(memoryview(a.reshape(-1)), cairo.FORMAT_RGB24, a.shape[1], a.shape[0], a.shape[1] * 4)
    return s, a

# ---------------------------------------------------------------- kid (original character, seen from behind)
SKIN, SKIN_D, HAIR, SHIRT, SHIRT_D = hexc('#F6C9A0'), hexc('#D9A57A'), hexc('#4A2C1E'), hexc('#FF7A3D'), hexc('#E35E24')

def to_tv(x, y): return SX + x / GW * SW, SY + y / GH * SH

def ik(sh, tgt, l1, l2, out):
    dx, dy = tgt[0] - sh[0], tgt[1] - sh[1]; d = math.hypot(dx, dy)
    d = min(d, (l1 + l2) * 0.98); d = max(d, abs(l1 - l2) + 1)
    a = math.atan2(dy, dx)
    hand = (sh[0] + math.cos(a) * d, sh[1] + math.sin(a) * d)
    cosb = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d); b = math.acos(max(-1, min(1, cosb)))
    ea = a - b * out  # out=+1 bends elbow one way, -1 the other
    elbow = (sh[0] + math.cos(ea) * l1, sh[1] + math.sin(ea) * l1)
    return elbow, hand

KS = 0.8
def draw_kid(c, hands, t, bob=0.0):
    c.save(); c.translate(540, H); c.scale(KS, KS); c.translate(-540, -H)
    loc = lambda p: None if p is None else (540 + (p[0] - 540) / KS, H + (p[1] - H) / KS)
    hands = {k: loc(v) for k, v in hands.items()}
    _draw_kid(c, hands, t, bob)
    c.restore()

def _draw_kid(c, hands, t, bob=0.0):
    """hands: {'R': (x,y) or None, 'L': (x,y) or None} in video coords (targets)."""
    act = [p for p in hands.values() if p]
    lean = (sum(p[0] for p in act) / len(act) - 540) * 0.12 if act else 0
    cx = 540 + lean + math.sin(t * 2.1) * 6
    by = 1400 - bob
    shL, shR = (cx - 175, by + 110), (cx + 175, by + 110)
    # torso
    c.new_path(); c.move_to(cx - 200, by + 95); c.curve_to(cx - 230, by + 300, cx - 250, 1800 - bob, cx - 250, H + 40)
    c.line_to(cx + 250, H + 40); c.curve_to(cx + 250, 1800 - bob, cx + 230, by + 300, cx + 200, by + 95)
    c.curve_to(cx + 120, by + 60, cx - 120, by + 60, cx - 200, by + 95); c.close_path()
    c.set_source_rgba(*SHIRT); c.fill()
    # star on the back of the shirt
    c.save(); c.translate(cx, by + 330); c.new_path()
    for i in range(10):
        r = 75 if i % 2 == 0 else 32; a = -math.pi / 2 + i * math.pi / 5
        (c.move_to if i == 0 else c.line_to)(math.cos(a) * r, math.sin(a) * r)
    c.close_path(); c.set_source_rgba(*hexc('#FFE14D')); c.fill(); c.restore()
    # neck
    rrect(c, cx - 45, by - 10, 90, 100, 30); c.set_source_rgba(*SKIN_D); c.fill()
    # arms
    for side, sh in (('L', shL), ('R', shR)):
        tgt = hands.get(side)
        if tgt is None: tgt = (sh[0] + (-15 if side == 'L' else 15), sh[1] + 600)
        elbow, hand = ik(sh, tgt, 275, 265, 1 if side == 'L' else -1)
        c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
        c.set_source_rgba(*SKIN); c.set_line_width(74); c.move_to(*sh); c.line_to(*elbow); c.line_to(*hand); c.stroke()
        # sleeve
        mx, my = sh[0] + (elbow[0] - sh[0]) * 0.5, sh[1] + (elbow[1] - sh[1]) * 0.5
        c.set_source_rgba(*SHIRT_D); c.set_line_width(100); c.move_to(*sh); c.line_to(mx, my); c.stroke()
        c.set_source_rgba(*SHIRT); c.set_line_width(92); c.move_to(*sh); c.line_to(mx, my); c.stroke()
        c.arc(hand[0], hand[1], 50, 0, 2 * math.pi); c.set_source_rgba(*SKIN); c.fill_preserve(); c.set_source_rgba(*SKIN_D); c.set_line_width(5); c.stroke()
    # head (back view): ears, hair
    hx, hy = cx + lean * 0.1, by - 120
    for sd in (-1, 1):
        c.arc(hx + sd * 128, hy + 15, 30, 0, 2 * math.pi); c.set_source_rgba(*SKIN); c.fill()
    c.arc(hx, hy, 138, 0, 2 * math.pi); c.set_source_rgba(*HAIR); c.fill()
    c.set_source_rgba(1, 1, 1, 0.10); c.arc(hx - 40, hy - 60, 60, 0, 2 * math.pi); c.fill()
    c.set_source_rgba(*HAIR); c.set_line_width(14); c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.move_to(hx + 5, hy - 135); c.curve_to(hx + 20, hy - 185, hx + 60, hy - 190, hx + 70, hy - 160); c.stroke()  # cowlick

# ---------------------------------------------------------------- text
def text_center(c, txt, x, y, size, fill, stroke=None, sw=0, weight='Black'):
    c.select_font_face(f'{FONT} {weight}' if weight else FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    c.set_font_size(size)
    xb, yb, tw, th, xa, ya = c.text_extents(txt)
    c.move_to(x - tw / 2 - xb, y); c.text_path(txt)
    if stroke: c.set_source_rgba(*stroke); c.set_line_width(sw); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve()
    c.set_source_rgba(*fill); c.fill()
    return tw

def title_card(c, t, chip, title, color, catch):
    k = ease_back(t / 0.45)
    c.save(); c.translate(540, 250); c.scale(k, k); c.translate(-540, -250)
    if chip:
        rrect(c, 380, 62, 320, 64, 32); c.set_source_rgba(*hexc('#24325F')); c.fill()
        text_center(c, chip, 540, 107, 36, hexc('#FFFFFF'))
    rrect(c, 70, 140, 940, 170, 46); c.set_source_rgba(*hexc(color)); c.fill()
    rrect(c, 70, 140, 940, 170, 46); c.set_source_rgba(1, 1, 1, 0.9); c.set_line_width(8); c.stroke()
    text_center(c, title, 540, 262, 100, hexc('#FFFFFF'), hexc('#000000', 0.18), 10)
    c.restore()
    k2 = ease_back((t - 0.2) / 0.45)
    if k2 > 0:
        c.save(); c.translate(540, 370); c.scale(k2, k2); c.translate(-540, -370)
        rrect(c, 110, 330, 860, 84, 42); c.set_source_rgba(1, 1, 1, 1); c.fill()
        text_center(c, catch, 540, 388, 48, hexc('#24325F'))
        c.restore()

# ---------------------------------------------------------------- scenes
GAMES = [
    # key, capture start frame, chip, title, colour, catch copy, arm mode
    ('slash', 30, 'ミニゲーム 1', 'ことば スラッシュ', '#FF5E4D', 'くだものを スパッと きりまくれ！', 'one'),
    ('keeper', 40, 'ミニゲーム 2', 'シュート キーパー', '#1F8A4C', 'とんでくる シュートを ぜんぶ とめろ！', 'two'),
    ('mole', 30, 'ミニゲーム 3', 'ことば もぐらタッチ', '#22A06B', 'えいごで いわれた ものを タッチ！', 'one'),
    ('rhythm', 40, 'ミニゲーム 4', 'リズム スター', '#7C3AED', 'おんがくに あわせて ほしを キャッチ！', 'two'),
    ('bubble', 45, 'ミニゲーム 5', 'あわ わり', '#3D8BFF', 'しゃぼんだまを ポンポン わろう！', 'two'),
    ('homerun', 80, 'ミニゲーム 6', 'ホームラン', '#E23B3B', 'バットを ふって かっとばせ！', 'grip'),
]
GAME_SEC = 7.0
SIDE = ['R']

def hands_for(game, mode, fr):
    hs = {h['id']: to_tv(h['x'], h['y']) for h in fr}
    if mode == 'grip':
        p = hs.get('R'); return {'R': p, 'L': (p[0] - 40, p[1] + 30) if p else None}
    if mode == 'one':
        p = hs.get('R')
        if p:
            if p[0] < 470: SIDE[0] = 'L'
            elif p[0] > 610: SIDE[0] = 'R'
        return {SIDE[0]: p, ('R' if SIDE[0] == 'L' else 'L'): None}
    pts = sorted(hs.values(), key=lambda p: p[0])
    if len(pts) >= 2: return {'L': pts[0], 'R': pts[-1]}
    if len(pts) == 1: return {'R': pts[0], 'L': None} if pts[0][0] > 540 else {'L': pts[0], 'R': None}
    return {'R': None, 'L': None}

def wave_hands(t, kind):
    if kind == 'wave':
        return {'R': (820 + math.sin(t * 9) * 70, 960 + math.cos(t * 9) * 25), 'L': (260 - math.sin(t * 9 + 1) * 70, 960 + math.cos(t * 9 + 1) * 25)}
    if kind == 'point':
        return {'R': (700 + math.sin(t * 3) * 120, 820 + math.sin(t * 6) * 40), 'L': None}
    # cheer
    return {'R': (840, 900 - abs(math.sin(t * 6)) * 120), 'L': (240, 900 - abs(math.sin(t * 6)) * 120)}

class Scene:
    def __init__(self, n): self.n = n

def render_scene(idx, still=None):
    """Write scene idx to OUT/sceneNN.mp4, or a still PNG at local time `still`."""
    if idx == 0: n, kind = int(3.5 * FPS), 'intro'
    elif idx == 1: n, kind = int(3.5 * FPS), 'how'
    elif idx <= 7: n, kind = int(GAME_SEC * FPS), 'game'
    else: n, kind = 11 * FPS, 'end'
    home = load_img('/tmp/promo/home.jpg'); minis = load_img('/tmp/promo/minis.jpg')
    if kind == 'game':
        key, start, chip, title, color, catch, mode = GAMES[idx - 2]
        hands_all = json.load(open(f'/tmp/promo/cap/{key}/hands.json'))
    frames = [int(still * FPS)] if still is not None else range(n)
    proc = None
    if still is None:
        tmp = f'{OUT}/scene{idx:02d}.tmp.mp4'
        proc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                                 '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    for f in frames:
        t = f / FPS
        c = cairo.Context(surf)
        zoom = 1 + 0.035 * ease_out(t / (n / FPS))
        c.translate(540, 900); c.scale(zoom, zoom); c.translate(-540, -900)
        c.set_source_surface(BG, 0, 0); c.paint()
        # screen content
        if kind == 'game': img = load_img(f'/tmp/promo/cap/{key}/{start + f:04d}.jpg')
        elif kind == 'how': img = minis
        else: img = home
        c.save(); rrect(c, SX, SY, SW, SH, 16); c.clip()
        c.translate(SX, SY); c.scale(SW / img[0].get_width(), SH / img[0].get_height())
        c.set_source_surface(img[0], 0, 0); c.get_source().set_filter(cairo.FILTER_GOOD); c.paint(); c.restore()
        # screen glare
        g = cairo.LinearGradient(SX, SY, SX + 400, SY + 300); g.add_color_stop_rgba(0, 1, 1, 1, 0.10); g.add_color_stop_rgba(1, 1, 1, 1, 0)
        c.save(); rrect(c, SX, SY, SW, SH, 16); c.clip(); c.set_source(g); c.paint(); c.restore()
        # kid
        if kind == 'game':
            hs = hands_for(key, mode, hands_all[start + f])
            draw_kid(c, hs, t)
        elif kind == 'intro': draw_kid(c, wave_hands(t, 'wave'), t)
        elif kind == 'how': draw_kid(c, wave_hands(t, 'point'), t)
        else: draw_kid(c, wave_hands(t, 'cheer'), t, bob=abs(math.sin(t * 6)) * 40) if t < 7.2 else None
        c.identity_matrix()
        # titles
        if kind == 'intro':
            k = ease_back(t / 0.5)
            c.save(); c.translate(540, 230); c.scale(k, k); c.translate(-540, -230)
            text_center(c, 'からだで', 540, 200, 150, hexc('#24325F'), hexc('#FFFFFF'), 22)
            text_center(c, 'えいご！', 540, 370, 170, hexc('#FF5E4D'), hexc('#FFFFFF'), 24)
            c.restore()
        elif kind == 'how':
            title_card(c, t, None, 'カメラの まえで', '#24325F', 'からだを うごかすだけ！ コントローラー なし')
        elif kind == 'game':
            title_card(c, t, chip, title, color, catch)
        else:
            end_overlay(c, t)
        # white flash at the cut in
        if f < 4 and idx > 0:
            c.set_source_rgba(1, 1, 1, 0.55 * (1 - f / 4)); c.paint()
        surf.flush()
        buf = np.ndarray((H, W, 4), np.uint8, surf.get_data())
        if still is not None:
            cv2.imwrite(f'/tmp/promo/still{idx:02d}.png', cv2.cvtColor(buf, cv2.COLOR_BGRA2BGR)); return
        proc.stdin.write(buf.tobytes())
    proc.stdin.close(); rc = proc.wait()
    if rc == 0: os.replace(tmp, f'{OUT}/scene{idx:02d}.mp4')
    print('scene', idx, 'rc', rc, flush=True)

def end_overlay(c, t):
    # top: logo
    k = ease_back(t / 0.5)
    c.save(); c.translate(540, 230); c.scale(k, k); c.translate(-540, -230)
    text_center(c, 'からだで えいご！', 540, 250, 118, hexc('#FF5E4D'), hexc('#FFFFFF'), 20)
    c.restore()
    k2 = ease_back((t - 0.25) / 0.45)
    if k2 > 0:
        c.save(); c.translate(540, 370); c.scale(k2, k2); c.translate(-540, -370)
        rrect(c, 100, 330, 880, 84, 42); c.set_source_rgba(*hexc('#24325F')); c.fill()
        text_center(c, 'ミニゲーム 6しゅるい ＋ からだの ことば', 540, 386, 40, hexc('#FFFFFF'))
        c.restore()
    # checklist card over the TV
    if t > 1.0:
        a = ease_out((t - 1.0) / 0.4)
        c.save(); c.translate(0, (1 - a) * 60)
        rrect(c, 90, 520, 900, 520, 40); c.set_source_rgba(1, 1, 1, 0.96 * a); c.fill()
        items = ['えいぞうは おくらない・のこさない', 'こうこく なし・ログイン なし', 'えいご と にほんご で まなべる', 'ブラウザで すぐ あそべる']
        for i, it in enumerate(items):
            ti = t - 1.4 - i * 0.55
            if ti < 0: continue
            kk = ease_back(ti / 0.35); y = 610 + i * 115
            c.save(); c.translate(160, y - 18); c.scale(kk, kk)
            c.arc(0, 0, 34, 0, 2 * math.pi); c.set_source_rgba(*hexc('#22C55E')); c.fill()
            c.set_source_rgba(1, 1, 1, 1); c.set_line_width(10); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(-14, 0); c.line_to(-3, 12); c.line_to(16, -12); c.stroke()
            c.restore()
            c.select_font_face(f'{FONT} Black', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); c.set_font_size(44)
            c.move_to(215, y); c.text_path(it); c.set_source_rgba(*hexc('#24325F', min(1, ti / 0.2))); c.fill()
        c.restore()
    # final call to action
    if t > 6.8:
        a = ease_out((t - 6.8) / 0.4)
        c.set_source_rgba(*hexc('#FFD23C', a)); c.rectangle(0, 0, W, H); c.fill()
        k3 = ease_back((t - 7.0) / 0.5)
        if k3 > 0:
            c.save(); c.translate(540, 760); c.scale(k3, k3); c.translate(-540, -760)
            text_center(c, 'からだで', 540, 640, 170, hexc('#24325F'), hexc('#FFFFFF'), 24)
            text_center(c, 'えいご！', 540, 840, 190, hexc('#FF5E4D'), hexc('#FFFFFF'), 26)
            c.restore()
        k4 = ease_back((t - 7.6) / 0.45)
        if k4 > 0:
            c.save(); c.translate(540, 1080); c.scale(k4, k4); c.translate(-540, -1080)
            rrect(c, 120, 1020, 840, 120, 60); c.set_source_rgba(*hexc('#FF5E4D')); c.fill()
            text_center(c, 'ブラウザで いますぐ あそぼう！', 540, 1100, 56, hexc('#FFFFFF'))
            c.restore()
        if t > 8.3:
            a5 = ease_out((t - 8.3) / 0.4)
            text_center(c, 'j6v927pvjg-tech.github.io/karada-asobi', 540, 1240, 40, hexc('#24325F', a5))
            text_center(c, '3〜10さいの こどもむけ', 540, 1320, 40, hexc('#24325F', a5 * 0.8))
        draw_fox(c, 540, 1600, min(1, max(0, (t - 7.2) / 0.5)), t)

def draw_fox(c, x, y, k, t):
    if k <= 0: return
    s = ease_back(k) * 1.6
    c.save(); c.translate(x, y + math.sin(t * 6) * 10); c.scale(s, s)
    org, wht, dk = hexc('#FF8A3D'), hexc('#FFFFFF'), hexc('#3A2A2A')
    c.set_source_rgba(*org)
    for sd in (-1, 1):
        c.new_path(); c.move_to(sd * 40, -70); c.line_to(sd * 85, -150); c.line_to(sd * 95, -55); c.close_path(); c.fill()
    c.save(); c.scale(1, 0.85); c.arc(0, 0, 105, 0, 2 * math.pi); c.restore(); c.fill()
    c.set_source_rgba(*wht); c.save(); c.translate(0, 40); c.scale(1, 0.6); c.arc(0, 0, 70, 0, 2 * math.pi); c.restore(); c.fill()
    c.set_source_rgba(*dk); c.set_line_width(8); c.set_line_cap(cairo.LINE_CAP_ROUND)
    for sd in (-1, 1): c.arc(sd * 38, -5, 16, math.pi * 1.1, math.pi * 1.9); c.stroke()
    c.arc(0, 22, 10, 0, 2 * math.pi); c.fill()
    c.set_source_rgba(*hexc('#FF8FA3', 0.7))
    for sd in (-1, 1): c.arc(sd * 70, 25, 16, 0, 2 * math.pi); c.fill()
    c.restore()

if __name__ == '__main__':
    arg = sys.argv[1]
    if '--still' in sys.argv:
        render_scene(int(arg), float(sys.argv[sys.argv.index('--still') + 1]))
    elif arg == 'all':
        for i in range(9): render_scene(i)
    else:
        render_scene(int(arg))
