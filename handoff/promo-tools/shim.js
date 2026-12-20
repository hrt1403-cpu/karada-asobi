(() => {
  const rNow = performance.now.bind(performance), rST = window.setTimeout.bind(window), rSI = window.setInterval.bind(window)
  let T = rNow(); const d0 = Date.now() - T
  performance.now = () => T; Date.now = () => Math.floor(d0 + T)
  let id = 1e6; const raf = new Map(), timers = new Map()
  window.requestAnimationFrame = cb => { const i = ++id; raf.set(i, cb); return i }
  window.cancelAnimationFrame = i => { raf.delete(i) }
  window.setTimeout = (cb, ms, ...a) => { const i = ++id; timers.set(i, { at: T + (+ms || 0), cb, a, rep: 0 }); return i }
  window.clearTimeout = i => { timers.delete(i) }
  window.setInterval = (cb, ms, ...a) => { const i = ++id; timers.set(i, { at: T + Math.max(1, +ms || 0), cb, a, rep: Math.max(1, +ms || 0) }); return i }
  window.clearInterval = i => { timers.delete(i) }
  const runTimers = (until) => {
    for (let guard = 0; guard < 5000; guard++) {
      let best = null
      for (const [i, t] of timers) if (t.at <= until && (!best || t.at < best[1].at)) best = [i, t]
      if (!best) break
      const [i, t] = best
      if (t.at > T) T = t.at
      if (t.rep) t.at += t.rep; else timers.delete(i)
      try { typeof t.cb === 'function' ? t.cb(...t.a) : 0 } catch (e) { console.error(e) }
    }
    T = Math.max(T, until)
  }
  const frame = () => { const q = [...raf.values()]; raf.clear(); for (const cb of q) { try { cb(T) } catch (e) { console.error(e) } } }
  let auto = true, last = rNow()
  rSI(() => { if (!auto) return; const n = rNow(); const dt = n - last; last = n; runTimers(T + dt); frame() }, 16)
  window.__freeze = () => { auto = false }
  window.__thaw = () => { auto = true; last = rNow() }
  window.__step = async (ms) => { runTimers(T + ms); frame(); await new Promise(r => rST(r, 0)) }
})()
