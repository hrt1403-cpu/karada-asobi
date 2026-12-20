import type { Stage } from './run'

export function bombSprite(g: Stage['g'], x: number, y: number, r: number, t: number) {
  g.save()
  g.translate(x, y)
  g.scale(r, r)
  g.rotate(Math.sin(t * 5) * 0.17)
  g.lineCap = 'round'
  g.strokeStyle = '#ffba52'
  g.lineWidth = 0.11
  g.beginPath()
  g.moveTo(0, -1)
  g.quadraticCurveTo(0.08, -1.68, 0.61, -1.44)
  g.stroke()
  g.fillStyle = '#ffc64b'
  g.fillRect(-0.29, -1.15, 0.58, 0.32)
  const metal = g.createRadialGradient(-0.4, -0.56, 0.02, 0, 0, 1)
  metal.addColorStop(0, '#9896db')
  metal.addColorStop(0.45, '#342352')
  metal.addColorStop(0.84, '#100c27')
  metal.addColorStop(1, '#5f1a69')
  g.fillStyle = metal
  g.strokeStyle = '#ff71ef'
  g.lineWidth = 0.075
  g.beginPath()
  g.arc(0, 0, 1, 0, Math.PI * 2)
  g.fill()
  g.stroke()
  g.fillStyle = '#fff09c'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.scale(0.01, 0.01)
  g.font = '900 78px sans-serif'
  g.fillText('−10', 0, 10)
  g.translate(61, -144)
  g.rotate(t * 5)
  g.fillStyle = '#fff69f'
  g.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      d = i % 2 ? 13 : 38 + 9 * Math.sin(t * 25)
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d)
  }
  g.fill()
  g.restore()
}

export function splash({ g, unit }: Stage, x: number, y: number, color: string, age: number) {
  if (age > 0.66) return
  g.save()
  g.translate(x, y + unit * age * age * 0.49)
  g.globalAlpha = Math.min(1, (0.66 - age) * 3)
  const reach = unit * (0.035 + 0.28 * (1 - Math.exp(-age * 6)))
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      d = reach * (0.45 + ((i * 7) % 17) / 27)
    const u = Math.cos(a) * d,
      v = Math.sin(a) * d,
      r = unit * (0.007 + 0.003 * (i % 5))
    g.fillStyle = color
    g.beginPath()
    g.arc(u, v, r, 0, 7)
    g.fill()
    g.fillStyle = '#ffffffbd'
    g.beginPath()
    g.arc(u - r * 0.3, v - r * 0.4, r * 0.32, 0, 7)
    g.fill()
  }
  g.restore()
}
export function feverLights({ g, w, h, unit }: Stage, t: number) {
  g.save()
  const glow = g.createRadialGradient(w / 2, h / 2, unit * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.5)
  glow.addColorStop(0, '#26004200')
  glow.addColorStop(0.76, '#ae116638')
  glow.addColorStop(1, '#ff761977')
  g.fillStyle = glow
  g.fillRect(0, 0, w, h)
  g.translate(w / 2, h / 2)
  g.rotate(t * 0.32)
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12)
    g.fillStyle = i % 2 ? '#ffe74e13' : '#ff448711'
    g.beginPath()
    g.moveTo(0, unit * 0.24)
    g.lineTo(-h * 0.07, w + h)
    g.lineTo(h * 0.18, w + h)
    g.fill()
  }
  g.restore()
}
