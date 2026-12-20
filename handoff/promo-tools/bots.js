window.__bot = (dt) => {
  const s = window.__mini, W = innerWidth, Hh = innerHeight, now = performance.now(), game = window.__game
  const H = (window.__H ||= { R: { x: W * 0.62, y: Hh * 0.7 }, L: { x: W * 0.38, y: Hh * 0.72 }, useL: false })
  const mv = (h, gx, gy, sp) => { const dx = gx - h.x, dy = gy - h.y, d = Math.hypot(dx, dy), st = sp * dt; if (d <= st) { h.x = gx; h.y = gy } else { h.x += dx / d * st; h.y += dy / d * st } }
  const idle = (h, bx, by) => mv(h, bx + Math.sin(now / 700) * 25, by + Math.cos(now / 900) * 15, 500)
  H.useL = false
  if (!s) { idle(H.R, W * 0.62, Hh * 0.6) }
  else if (game === 'mole') {
    const t = (s.moles || []).find(m => m.state === 'up' && m.target && now - m.born > 350)
    if (t) mv(H.R, t.x, t.y, 1500); else idle(H.R, W * 0.88, Hh * 0.82)
  } else if (game === 'slash') {
    const B = (window.__bs ||= { f: null, ph: 'pick', d: 0 })
    if (B.f && B.f.state !== 'fly') B.ph = 'pick'
    if (B.ph === 'pick') {
      B.f = (s.fruits || []).filter(f => f.state === 'fly' && f.y > Hh * 0.2 && f.y < Hh * 0.75 && f.x > W * 0.15 && f.x < W * 0.85).sort((a, b) => Math.hypot(a.x - H.R.x, a.y - H.R.y) - Math.hypot(b.x - H.R.x, b.y - H.R.y))[0] || null
      if (B.f) { B.ph = 'app'; B.dir = H.R.x < B.f.x ? 1 : -1 } else idle(H.R, W * 0.5, Hh * 0.7)
    }
    if (B.ph === 'app') { const f = B.f; mv(H.R, f.x - B.dir * 170, f.y - 60, 2600); if (Math.hypot(H.R.x - (f.x - B.dir * 170), H.R.y - (f.y - 60)) < 25) { B.ph = 'swipe'; B.d = 0 } }
    if (B.ph === 'swipe') { const f = B.f; B.d += 1900 * dt; H.R.x = f.x - B.dir * 170 + B.dir * B.d; H.R.y = f.y - 60 + B.d * 0.35; if (B.d > 360) B.ph = 'pick' }
  } else if (game === 'keeper') {
    const fly = (s.balls || []).filter(b => b.state === 'fly' && b.t > 0.35).sort((a, b) => b.t - a.t)
    if (fly[0]) mv(H.R, fly[0].target.x, fly[0].target.y, 2400); else idle(H.R, W * 0.6, Hh * 0.6)
    if (fly[1]) { H.useL = true; mv(H.L, fly[1].target.x, fly[1].target.y, 2400) } else idle(H.L, W * 0.4, Hh * 0.6)
    H.useL = true
  } else if (game === 'rhythm') {
    const t = s.song ? s.song.now() : (now - s.perfStart) / 1000
    const due = (s.notes || []).filter(n => n.state === 'fly' && n.t - t < 0.45 && n.t - t > -0.08).sort((a, b) => a.t - b.t)
    const a = due[0], b = due.find(n => n !== a && Math.abs(n.t - a.t) < 0.05)
    if (a) { const right = !b || a.target.x > b.target.x; mv(right ? H.R : H.L, a.target.x, a.target.y, 2600); if (b) mv(right ? H.L : H.R, b.target.x, b.target.y, 2600) }
    else { idle(H.R, W * 0.62, Hh * 0.62) }
    if (!b) idle(H.L, W * 0.36, Hh * 0.7)
    H.useL = true
  } else if (game === 'bubble') {
    const up = (s.bubbles || []).filter(b => b.state === 'up' && b.y < Hh * 0.62 && b.y > Hh * 0.12).sort((a, b) => Math.hypot(a.x - H.R.x, a.y - H.R.y) - Math.hypot(b.x - H.R.x, b.y - H.R.y))
    const wob = b => b.x + Math.sin((now - b.born) / 1000 * 1.6 + b.phase) * b.wob
    if (up[0]) mv(H.R, wob(up[0]), up[0].y, 1300); else idle(H.R, W * 0.6, Hh * 0.55)
    const l = up.filter(b => b !== up[0]).sort((a, b) => Math.hypot(a.x - H.L.x, a.y - H.L.y) - Math.hypot(b.x - H.L.x, b.y - H.L.y))[0]
    if (l) mv(H.L, wob(l), l.y, 1300); else idle(H.L, W * 0.4, Hh * 0.6)
    H.useL = true
  } else if (game === 'homerun') {
    if (s.step === 'flight') { const x = s.ax + (now - (s.tArr - 30)) * 2.6; H.R.x = Math.max(20, Math.min(W - 20, x)); H.R.y = s.ay + (now - s.tArr) * 0.3 }
    else mv(H.R, s.ax - W * 0.16, s.ay - 20, 900)
  }
  window.__mockHands = [{ id: 'R', x: H.R.x, y: H.R.y }, ...(H.useL ? [{ id: 'L', x: H.L.x, y: H.L.y }] : [])]
  return window.__mockHands
}
