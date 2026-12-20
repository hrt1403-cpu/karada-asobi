import { useRef, useState, useEffect } from 'react'
import { direction } from '../lib/align'
import type { LM } from '../lib/detect'
import './align.css'

type Posture = 'hands' | 'knees' | 'shoulders' | 'jump'
const links = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [24, 26],
  [25, 27],
  [26, 28],
]
export function useAlign() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [hint, setHint] = useState('まんなかに たってね')
  const [ready, setReady] = useState(false)
  const [checks, setChecks] = useState('')
  const since = useRef(0),
    done = useRef(false),
    last = useRef(0)
  useEffect(() => {
    const timer = setInterval(() => {
      const c = canvas.current
      if (!c || !last.current || performance.now() - last.current < 600) return
      c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
      since.current = 0
      last.current = 0
      setChecks('')
      setHint('カメラを かくにんちゅう')
    }, 250)
    return () => clearInterval(timer)
  }, [])
  function preview(poses: LM[][], mirror: boolean, aspect: number, duo: boolean, posture: Posture) {
    const c = canvas.current,
      g = c?.getContext('2d')
    if (!c || !g) return
    last.current = performance.now()
    const w = c.clientWidth,
      h = c.clientHeight
    if (!w || !h) return
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    g.clearRect(0, 0, w, h)
    const vw = Math.min(w, h * aspect),
      vh = vw / aspect,
      ox = (w - vw) / 2,
      oy = (h - vh) / 2
    const groups: [string, number[]][] = [['かた', [11, 12]]]
    if (posture === 'hands') groups.push(['ひだりて', [15]], ['みぎて', [16]])
    if (posture === 'knees' || posture === 'jump') groups.push(['こし', [23, 24]], ['ひざ', [25, 26]])
    if (posture === 'jump') groups.push(['あし', [27, 28]])
    const lanes = [false, false]
    let status = groups.map(([label]) => '・' + label)
    if (duo) {
      g.fillStyle = '#ffffff90'
      g.fillRect(w / 2 - 1, oy, 2, vh)
    }
    const size = Math.max(5, Math.min(10, Math.min(w, h) * 0.018))
    for (const p of poses) {
      if (!p[12]) continue
      const x = (i: number) => ox + vw * (mirror ? 1 - p[i].x : p[i].x),
        y = (i: number) => oy + vh * p[i].y
      const seen = (i: number) =>
        p[i] &&
        (p[i].visibility ?? 1) > (posture === 'knees' ? 0.58 : posture === 'jump' ? 0.55 : 0.5) &&
        p[i].x > 0 &&
        p[i].x < 1 &&
        p[i].y > 0 &&
        p[i].y < 1
      const mid = (x(11) + x(12)) / 2
      const side = duo && mid > w / 2 ? 1 : 0
      const color = side ? '#ffc641' : '#39ffda'
      if (duo)
        lanes[side] ||= Math.abs(mid - w / 2) > vw * 0.04 && groups.every(([, indices]) => indices.every(seen))
      else status = groups.map(([label, indices]) => (indices.every(seen) ? '✓' : '・') + label)
      g.lineCap = 'round'
      for (const [a, b] of links) {
        if (!seen(a) || !seen(b)) continue
        g.beginPath()
        g.moveTo(x(a), y(a))
        g.lineTo(x(b), y(b))
        g.strokeStyle = '#0b144f99'
        g.lineWidth = 7
        g.stroke()
        g.strokeStyle = color
        g.lineWidth = 3
        g.stroke()
      }
      for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
        if (!seen(i)) continue
        const main = groups.some(([, ids]) => ids.includes(i))
        const r = size * (main ? 1 : 0.55)
        g.beginPath()
        g.arc(x(i), y(i), r, 0, Math.PI * 2)
        g.fillStyle = main ? color : '#fff'
        g.fill()
        g.strokeStyle = '#172042'
        g.lineWidth = 2
        g.stroke()
        if (main) {
          g.beginPath()
          g.arc(x(i), y(i), r + 4, 0, Math.PI * 2)
          g.strokeStyle = '#fff'
          g.stroke()
        }
      }
    }
    if (duo) status = lanes.map((ok, i) => (ok ? '✓' : '・') + (i ? 'みぎ' : 'ひだり'))
    setChecks(status.join('|'))
  }
  function check(p: LM[] | undefined, mirror: boolean, aspect: number, now: number, custom?: string) {
    if (done.current && !canvas.current) return true
    const msg = custom ?? direction(p, mirror, aspect)
    setHint(msg)
    if (!msg.startsWith('✨')) since.current = 0
    else since.current ||= now
    const progress = since.current ? Math.min(1, (now - since.current) / 750) : 0
    canvas.current?.parentElement?.style.setProperty('--hold', String(progress))
    if (progress === 1 && !done.current) {
      done.current = true
      setReady(true)
    }
    return canvas.current ? progress === 1 : done.current
  }
  return {
    canvas,
    hint,
    checks,
    check,
    preview,
    done: ready,
    skip: () => {
      done.current = true
      setReady(true)
    },
  }
}

export function Align({ align, skip }: { align: ReturnType<typeof useAlign>; skip: () => void }) {
  const ok = align.hint.startsWith('✨')
  return (
    <div className="poseGuide">
      <canvas ref={align.canvas} />
      <div className="poseHint" data-ok={ok} role="status">
        {ok ? 'ばっちり！ そのまま' : align.hint}
        <div />
      </div>
      <div className="poseBottom">
        <div>
          {align.checks
            ? align.checks.split('|').map((label) => (
                <span key={label} data-found={label.startsWith('✓')}>
                  {label}
                </span>
              ))
            : 'からだを さがしているよ'}
        </div>
        <button onClick={skip}>すぐ はじめる</button>
      </div>
    </div>
  )
}
