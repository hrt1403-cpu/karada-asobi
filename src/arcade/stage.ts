import { Hoops } from './hoops'
import { Racer } from './racer'
import { Boxing } from './boxing'
import type { Mode } from '../data/stages'
import type { Park } from './scenery'
import { type Stage, type Run, clamp, ring } from './run'
import { Orbit } from './orbit'
import { Garden } from './garden'
import { Ice } from './ice'
import { Canyon } from './canyon'
import { Lagoon } from './lagoon'
import { Hurdles } from './hurdles'
import { Daruma } from './daruma'
import { Field } from './field'
import { Harvest } from './harvest'

export function makeRun(id: Park, mode: Mode, song?: string, duo = false): Run {
  switch (id) {
    case 'hoops':
      return new Hoops(id, mode)
    case 'racer':
      return new Racer(id, mode)
    case 'boxing':
      return new Boxing(id, mode)
    case 'daruma':
      return new Daruma(id, mode)
    case 'jump':
      return new Hurdles(id, mode, duo)
    case 'kick':
    case 'ski':
    case 'pop':
    case 'picnic':
      return new Field(id, mode)
    case 'rhythm':
      return new Orbit(mode, song)
    case 'keeper':
      return new Ice(id, mode)
    case 'slash':
      return new Harvest(id, mode)
    case 'bubble':
      return new Lagoon(id, mode)
    case 'mole':
      return new Garden(id, mode)
    case 'homerun':
      return new Canyon(id, mode)
  }
}
const tool = {
  hoops: '',
  racer: '',
  boxing: '',
  daruma: '',
  jump: '',
  kick: '',
  ski: '',
  picnic: '',
  pop: 'wand',
  keeper: 'glove',
  rhythm: 'stick',
  bubble: 'wand',
  mole: 'hammer',
  slash: 'blade',
  homerun: 'bat',
}

export function drawTools(id: Park, { hands, models, g, unit }: Stage) {
  if (!tool[id]) return
  for (const a of hands) {
    const side = a.id.endsWith('L') ? -1 : 1
    const size = unit * (id === 'homerun' ? 0.139 : id === 'bubble' ? 0.051 : 0.076)
    const angle = clamp(a.vx / 1250, -0.9, 0.9)
    const roll = id === 'keeper' ? side * 0.14 : id === 'bubble' ? 0 : angle + side * 0.34
    const key = id === 'bubble' && a.id.startsWith('2') ? 'wand2' : tool[id]
    const y = a.y + (id === 'slash' || id === 'homerun' ? size * 0.23 : 0)
    models.put(key, a.x, y, size, roll, 0, 650)
    if (id === 'slash' || id === 'homerun' || id === 'rhythm') {
      const color = side > 0 ? '#36ffff' : '#ff95df'
      g.strokeStyle = color
      g.lineWidth = 9
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(a.prev.x, a.prev.y)
      g.lineTo(a.x, a.y)
      g.stroke()
      ring(g, a.x, a.y, 11, color, 3)
    }
  }
}
