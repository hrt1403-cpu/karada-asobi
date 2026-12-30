import { sfx } from '../lib/sfx'
type G = CanvasRenderingContext2D
type Point = { x: number; y: number }
type Shot = Point & { born: number }
type Puff = Point & { born: number; color: string; points: number }
const tau = 2 * Math.PI
const palettes = [
  ['#ffcee7', '#ff4889', '#a71162'],
  ['#b3fff7', '#16c9d8', '#1951bc'],
  ['#f4d9ff', '#b477ff', '#5922b9'],
]
function oval(g: G, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, angle = 0) {
  g.fillStyle = fill
  g.beginPath()
  g.ellipse(x, y, w, h, angle, 0, tau)
  g.fill()
}
function orb(g: G, x: number, y: number, r: number, c: string[]) {
  const p = g.createRadialGradient(x - r * 0.36, y - r * 0.46, r * 0.05, x, y, r)
  p.addColorStop(0, c[0])
  p.addColorStop(0.65, c[1])
  p.addColorStop(1, c[2])
  oval(g, x, y, r, r, p)
  oval(g, x - r * 0.42, y - r * 0.58, r * 0.22, r * 0.1, '#ffffffbe', -0.55)
}
function fairy(
  g: G,
  x: number,
  y: number,
  r: number,
  id: number,
  t: number,
  hp: number,
  face?: HTMLCanvasElement,
) {
  g.save()
  g.translate(x, y)
  g.scale(r, r)
  g.rotate(Math.sin(t * 3 + id) * 0.16)
  const c = palettes[id % 3]
  for (const s of [-1, 1]) {
    const flap = s * (0.52 + 0.39 * Math.sin(t * 22))
    oval(g, s * 1.1, -0.13, 0.58, 0.24, '#fffef6', -flap)
    oval(g, s * 1.06, 0.18, 0.41, 0.17, '#b6faff', flap * 0.6)
  }
  oval(g, 0, 0, 1.05, 1.05, '#ffffffcc')
  orb(g, 0, 0, 1, c)
  if (hp > 1) {
    g.fillStyle = '#ffdb39'
    g.beginPath()
    g.moveTo(-0.48, -0.8)
    g.lineTo(-0.61, -1.36)
    g.lineTo(-0.23, -1.14)
    g.lineTo(0, -1.58)
    g.lineTo(0.23, -1.14)
    g.lineTo(0.61, -1.36)
    g.lineTo(0.48, -0.8)
    g.fill()
    oval(g, 0, -1.05, 0.1, 0.12, '#f35')
  }
  if (face && face.width) {
    g.drawImage(face, -0.88, -0.88, 1.76, 1.76)
    const glass = g.createRadialGradient(0, 0, 0.52, 0, 0, 0.88)
    glass.addColorStop(0, '#30114c00')
    glass.addColorStop(1, '#30114c60')
    oval(g, 0, 0, 0.88, 0.88, glass)
    oval(g, -0.48, -0.65, 0.21, 0.065, '#ffffffad', -0.6)
    g.restore()
    return
  }
  const blink = Math.cos(t * 2.6 + id) > 0.99 ? 0.16 : 1
  for (const s of [-1, 1]) {
    oval(g, s * 0.36, -0.07, 0.236, 0.32 * blink, 'white')
    oval(g, s * 0.325, -0.04, 0.148, 0.23 * blink, '#231345')
    oval(g, s * 0.325 - 0.045, -0.13 * blink, 0.057, 0.064 * blink, 'white')
    oval(g, s * 0.59, 0.27, 0.17, 0.085, '#ff9ab7')
  }
  oval(g, 0, 0.388, 0.235, 0.16 + 0.055 * Math.sin(t * 6), '#471047')
  oval(g, 0, 0.47, 0.125, 0.066, '#ff7888')
  g.restore()
}
function ball(g: G, x: number, y: number, r: number) {
  g.save()
  g.shadowBlur = 18
  g.shadowColor = '#ffe600'
  oval(g, x, y, r + 1, r + 1, '#fff8af')
  orb(g, x, y, r, ['#ffffbc', '#ffe600', '#ff9800'])
  g.restore()
}
export function poster(g: G) {
  const bg = g.createLinearGradient(0, 0, 400, 210)
  bg.addColorStop(0, '#151049')
  bg.addColorStop(0.6, '#652bea')
  bg.addColorStop(1, '#ff7e98')
  g.fillStyle = bg
  g.fillRect(0, 0, 400, 210)
  for (let i = 0; i < 45; i++) oval(g, (i * 93) % 400, (i * i * 19) % 210, 2, 2, '#ffffff7a')
  fairy(g, 125, 91, 65, 0, 1, 1)
  fairy(g, 309, 66, 38, 1, 1, 1)
  g.lineCap = 'round'
  for (let i = 0; i < 10; i++) ball(g, 355 - i * 13, 218 - i * 9, 5 + i * 2.7)
}
export function intersects(dx: number, dy: number, r: number) {
  return dx * dx + dy * dy <= r * r
}
export function aimDelta(angle: number, origin: number) {
  return Math.atan2(Math.sin(angle - origin), Math.cos(angle - origin))
}
export class Sky {
  constructor(private faces: HTMLCanvasElement[] = []) {}
  time = 0
  score = 0
  hits = 0
  combo = 0
  lastHit = -5
  shots: Shot[] = []
  pops: Puff[] = []
  enemies = [0, 1, 2].map((id) => ({ id, born: id * 0.65, hp: 1, flash: -1 }))
  aim = { x: 0, y: 0 }
  lastShot = -1
  fire(x = 0.5, y = 0.5) {
    if (this.time - this.lastShot < 0.155 || this.time >= 30) return
    this.lastShot = this.time
    this.shots.push({ x, y, born: this.time })
    sfx.zap()
  }
  draw(g: G, w: number, h: number, dt: number) {
    const t = (this.time += dt),
      u = Math.min(w, h)
    g.clearRect(0, 0, w, h)
    const targets = this.enemies
      .map((e) => {
        const age = t - e.born
        if (age < 0) return null
        const angle = t * (0.78 + e.id * 0.09) + (e.id * tau) / 3
        const r = u * (e.hp > 1 ? 0.14 : 0.102) * Math.min(1, age * 4) * (0.94 + 0.15 * Math.sin(angle * 1.4))
        const x = w * (0.5 + 0.305 * Math.sin(angle) - this.aim.x)
        const y = h * (0.5 + 0.26 * Math.sin(angle * 1.73) - this.aim.y)
        fairy(g, x, y, r * (t - e.flash < 0.12 ? 1.22 : 1), e.id, t, e.hp, this.faces[e.id % this.faces.length])
        return { x, y, r, e }
      })
      .filter((p) => p !== null)
    const ring = u * 0.06
    const locked = targets.some((p) => intersects(p.x - w / 2, p.y - h / 2, p.r + ring * 0.55))
    g.save()
    g.translate(w / 2, h / 2)
    g.rotate(t * 0.5)
    for (const border of [true, false]) {
      g.strokeStyle = border ? '#21104dbb' : locked ? '#ffec31' : 'white'
      g.lineWidth = border ? 6 : 3
      for (let i = 0; i < 4; i++) {
        g.rotate(tau / 4)
        g.beginPath()
        g.arc(0, 0, ring, 0.15, 1.42)
        g.moveTo(ring * 0.68, 0)
        g.lineTo(ring * 1.35, 0)
        g.stroke()
      }
    }
    oval(g, 0, 0, 4, 4, '#ffea12')
    g.restore()
    this.shots = this.shots.filter((s) => {
      const a = (t - s.born) / 0.31
      if (a >= 1) {
        const p = targets.find((p) => p.e.born <= t && intersects(s.x * w - p.x, s.y * h - p.y, p.r + u * 0.034))
        if (p) {
          p.e.flash = t
          const gone = --p.e.hp === 0
          this.combo = t - this.lastHit < 1.6 ? this.combo + 1 : 1
          this.lastHit = t
          const points = gone ? 100 + Math.min(5, this.combo - 1) * 20 : 30
          this.score += points
          if (gone) {
            this.hits++
            p.e.born = t + 0.64
            p.e.hp = this.hits % 4 === 0 ? 3 : 1
            sfx.sparkle()
          } else sfx.pop()
          this.pops.push({ x: p.x, y: p.y, born: t, color: palettes[p.e.id][1], points })
        }
        return false
      }
      for (let i = 6; i >= 0; i--) {
        const f = Math.max(0, a - i * 0.031),
          b = 1 - (1 - f) ** 1.45
        const x = w * (0.5 + (s.x - 0.5) * b),
          y = h * (1.025 + (s.y - 1.025) * b) - u * 0.06 * Math.sin(Math.PI * f)
        const r = u * (0.086 - 0.052 * f)
        if (i) oval(g, x, y, r * (1 - i * 0.12), r * (1 - i * 0.12), '#ffec4b72')
        else ball(g, x, y, r)
      }
      return true
    })
    this.pops = this.pops.filter((p) => {
      const f = (t - p.born) / 0.72
      if (f >= 1) return false
      g.save()
      g.globalAlpha = 1 - f * f
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4,
          r = u * (0.05 + f * (0.16 + (i % 4) * 0.06))
        oval(
          g,
          p.x + r * Math.cos(a),
          p.y + r * Math.sin(a) + u * f * f * 0.17,
          u * 0.024 * (1 - f),
          u * 0.011,
          i % 2 ? p.color : '#ffe639',
          a,
        )
      }
      g.font = '900 ' + u * 0.08 + 'px sans-serif'
      g.textAlign = 'center'
      g.strokeStyle = '#32135e'
      g.lineWidth = 6
      g.fillStyle = 'white'
      const y = p.y - f * u * 0.18
      g.strokeText('+' + p.points, p.x, y)
      g.fillText('+' + p.points, p.x, y)
      g.restore()
      return true
    })
  }
}
