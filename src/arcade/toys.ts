import { DarumaWorld, type ChaseView } from './darumaWorld'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Quality } from '../lib/quality'

const ink = 0x241943,
  cream = 0xfff6d6,
  red = 0xff3047,
  gold = 0xffb10a,
  mint = 0x0bd5aa
const peel: Record<string, number> = {
  apple: red,
  banana: 0xffd629,
  lemon: 0xffed23,
  orange: 0xff8520,
  grapes: 0x8c42ef,
  cherry: 0xe9164e,
  strawberry: 0xff2145,
  watermelon: 0x26b752,
  peach: 0xff978b,
  golden: gold,
  starfruit: 0xffe336,
}

function toy(id: string) {
  const parts: T.BufferGeometry[] = []
  function add(color: number, x: number, y: number, z: number, a: number, b = a, c = a, angle = 0, kind = '') {
    let g: T.BufferGeometry
    if (kind === 'box') g = new T.BoxGeometry(2, 2, 2)
    else if (kind === 'cone') g = new T.ConeGeometry(1, 2, 10)
    else if (kind === 'ring') g = new T.TorusGeometry(1, 0.108, 7, 32)
    else if (kind === 'half') g = new T.SphereGeometry(1, 24, 14, Math.PI, Math.PI)
    else if (kind === 'disc') g = new T.CircleGeometry(1, 32)
    else g = new T.SphereGeometry(1, a > 0.55 ? 24 : 12, a > 0.55 ? 16 : 8)
    g.scale(a, b, c).rotateZ(angle).translate(x, y, z)
    const col = new T.Color(color),
      rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) col.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(g.index ? g.toNonIndexed() : g)
  }
  const sides = [-1, 1]
  const eyes = (y: number, z: number) => {
    for (const k of sides) {
      add(ink, k * 0.31, y, z, 0.09, 0.135, 0.07)
      add(0xffffff, k * 0.31 - 0.025, y + 0.048, z + 0.06, 0.033)
      add(0xff858b, k * 0.5, y - 0.16, z - 0.08, 0.137, 0.062, 0.061)
    }
  }
  if (id === 'comet') {
    add(ink, 0, -0.07, 0, 0.84, 0.45, 0.62)
    add(cream, 0, 0.22, 0.1, 0.55, 0.69, 0.58)
    add(0x124499, 0, 0.4, 0.43, 0.44, 0.42, 0.35)
    add(0x46eaff, -0.09, 0.51, 0.68, 0.24, 0.14, 0.13)
    for (const k of sides) {
      add(0xf33971, k * 0.72, 0.15, 0, 0.34, 0.77, 0.42, -k * 0.49)
      add(0xffc22e, k * 0.82, 0.18, 0.31, 0.105, 0.59, 0.14, -k * 0.49)
      add(ink, k * 0.55, -0.25, 0.47, 0.36, 0.36, 0.27)
      add(0x25dfff, k * 0.55, -0.25, 0.71, 0.278, 0.278, 0.1)
      add(cream, k * 0.55, -0.25, 0.79, 0.19, 0.19, 0.07)
    }
    add(gold, 0, -0.21, 0.64, 0.21, 0.12, 0.12)
  } else if (id === 'basketball' || id === 'fireball') {
    add(id === 'basketball' ? 0xff6817 : 0xffcc24, 0, 0, 0, 1)
    add(ink, 0, 0, 0, 0.034, 1.014, 1.014)
    add(ink, 0, 0, 0, 1.014, 0.034, 1.014)
    for (const k of sides)
      for (let j = -12; j <= 12; j++) {
        const y = j * 0.061,
          x = k * (0.39 + 0.41 * y * y)
        add(ink, x, y, Math.sqrt(1 - x * x - y * y), 0.029, 0.054, 0.034, -k * y * 0.75)
      }
    add(0xffbe59, -0.33, 0.55, 0.776, 0.15, 0.052, 0.04, 0.5)
  } else if (id === 'hop') {
    for (const k of sides) {
      add(cream, k * 0.32, 1.12, 0, 0.22, 0.57, 0.21, -k * 0.18)
      add(0xff889b, k * 0.34, 1.16, 0.15, 0.11, 0.4, 0.08, -k * 0.18)
      add(0xf52e63, k * 0.38, -0.77, 0.19, 0.28, 0.2, 0.43)
    }
    add(0x159fff, 0, -0.38, 0, 0.59, 0.52, 0.48)
    add(cream, 0, 0.34, 0, 0.86, 0.71, 0.69)
    eyes(0.35, 0.63)
    add(ink, 0, 0.18, 0.701, 0.085, 0.057, 0.04)
    for (const k of sides) add(cream, k * 0.62, -0.27, 0.1, 0.19, 0.31, 0.2, -k * 0.8)
  } else if (id === 'skiBoard') {
    add(0xff1970, 0, 0, 0, 0.33, 1.25, 0.29, 0.02)
    add(cream, 0, -0.68, 0.24, 0.27, 0.12, 0.08)
    add(gold, 0, -0.92, 0.21, 0.22, 0.08, 0.07)
  } else if (id === 'basket') {
    add(0xb75521, 0, 0, 0, 1.32, 0.55, 0.68)
    for (let j = -4; j <= 4; j++) add(0xe68b26, j * 0.264, 0, 0.34, 0.16, 0.46, 0.31)
    add(gold, 0, 0.31, 0.38, 1.48, 0.19, 0.5)
    add(0xff4c67, 0, -0.06, 0.72, 0.26, 0.26, 0.13)
  } else if (id === 'mole' || id.startsWith('bear')) {
    const mole = id === 'mole',
      fur = mole ? 0x995a42 : 0xe99b49,
      cap = mole ? gold : id === 'bearRed' ? red : 0x197ae4
    add(cap, 0, -0.65, 0, 0.73, 0.63, 0.56)
    add(cream, 0, -0.69, 0.41, 0.39, 0.45, 0.21)
    for (const k of sides) {
      add(fur, k * 0.64, 0.64, 0, 0.265)
      add(0xffb296, k * 0.64, 0.64, 0.18, 0.147)
      add(fur, k * 0.76, -0.54, 0.2, 0.24, 0.45, 0.25, k * 0.56)
      add(ink, k * 0.38, -1.16, 0.2, 0.33, 0.2, 0.38)
    }
    add(fur, 0, 0.19, 0, 0.87, 0.76, 0.73)
    add(cream, 0, -0.04, 0.64, 0.36, 0.244, 0.21)
    add(mole ? 0xf45068 : ink, 0, 0.06, 0.85, 0.14, 0.105, 0.096)
    eyes(0.24, 0.683)
    add(cap, 0, 0.77, -0.02, 0.78, 0.42, 0.73)
    add(cap, 0, 0.73, 0.48, 0.88, 0.095, 0.61)
    add(cream, 0, 1.18, 0, 0.116)
    add(cream, 0, 0.96, 0.608, 0.136, 0.136, 0.06)
    if (mole) for (const k of sides) add(cream, k * 0.62, -0.63, 0.63, 0.19, 0.15, 0.18)
  } else if (id === 'ball' || id === 'baseball') {
    add(0xfffaff, 0, 0, 0, 1)
    if (id === 'ball') {
      for (let k = -1; k <= 1; k++)
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3 + k * 0.55,
            y = k * 0.76,
            r = Math.sqrt(1 - y * y)
          add(0x212054, Math.sin(a) * r * 0.83, y * 0.83, Math.cos(a) * r * 0.83, 0.303)
        }
      for (const k of sides) add(ink, 0, k * 0.84, 0, 0.27)
    } else
      for (const k of sides)
        for (let i = -8; i <= 8; i++) {
          const y = i * 0.096,
            x = k * (0.37 + y * y * 0.37)
          add(red, x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)), 0.09, 0.028, 0.035, k * (0.5 - y))
        }
  } else if (id === 'jabL' || id === 'jabR') {
    const side = id === 'jabL' ? 1 : -1,
      color = side === 1 ? 0xff284c : 0x187fff
    add(ink, 0, -0.83, 0, 0.64, 0.39, 0.48, 0, 'box')
    add(gold, 0, -0.87, 0.48, 0.63, 0.1, 0.06, 0, 'box')
    add(color, 0, 0.2, 0, 0.96, 0.91, 0.73)
    add(color, 0.68 * side, -0.19, 0.27, 0.38, 0.58, 0.41, -side * 0.5)
    add(cream, -0.19 * side, 0.6, 0.61, 0.32, 0.084, 0.055, side * 0.24)
    add(cream, 0, -0.84, 0.55, 0.23, 0.18, 0.05, 0, 'box')
  } else if (id === 'mitt' || id === 'lit') {
    const lit = id === 'lit'
    add(ink, 0, -0.65, -0.2, 0.5, 0.65, 0.3)
    add(lit ? gold : 0x5a52b3, 0, 0, 0, 0.97, 1.07, 0.46)
    add(ink, 0, 0, 0.18, 0.88, 0.98, 0.4)
    add(lit ? 0xff5630 : 0x392d74, 0, 0, 0.38, 0.71, 0.78, 0.31)
    add(lit ? cream : 0x645da7, 0, 0, 0.6, 0.51, 0.51, 0.12)
    add(lit ? gold : ink, 0, 0, 0.69, 0.36, 0.36, 0.08)
  } else if (id === 'glove') {
    add(0x1364ca, 0, -0.33, 0, 0.78, 0.76, 0.39)
    add(mint, 0, -0.93, 0, 0.65, 0.25, 0.38, 0, 'box')
    for (let j = -2; j <= 1; j++)
      add(cream, j * 0.4 + 0.16, 0.28, 0, 0.24, 0.86 - Math.abs(j + 0.5) * 0.13, 0.26, -j * 0.11)
    add(cream, 0.77, -0.17, 0, 0.32, 0.63, 0.3, -0.72)
    add(gold, 0, -0.27, 0.38, 0.39, 0.18, 0.09)
  } else if (id === 'hammer') {
    add(0x914523, 0, -0.8, 0, 0.2, 1, 0.2)
    add(0xff8649, 0, 0, 0, 0.95, 0.59, 0.55)
    for (const k of sides) add(gold, k * 0.75, 0, 0, 0.32, 0.69, 0.64)
    add(cream, 0, 0, 0.5, 0.35, 0.35, 0.1)
  } else if (id === 'bat' || id === 'stick' || id === 'blade') {
    add(ink, 0, -0.6, 0, 0.14, 0.65, 0.14)
    add(gold, 0, -1.13, 0, 0.2, 0.12, 0.2)
    add(id === 'bat' ? 0xcd733e : id === 'stick' ? 0xff69c9 : 0x3bdced, 0, 0.44, 0, 0.205, 1.06, 0.2)
    add(cream, -0.065, 0.55, 0.17, 0.05, 0.76, 0.06)
    if (id === 'blade') add(gold, 0, -0.3, 0, 0.42, 0.12, 0.19)
  } else if (id === 'star' || id === 'starfruit') {
    add(gold, 0, 0, 0, 0.61, 0.61, 0.3)
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4
      add(
        id === 'star' ? 0xffdd32 : [0xff625e, 0xffb318, 0x52f4bc, 0x52adff, 0xdb78ff][j],
        -0.61 * Math.sin(a),
        0.61 * Math.cos(a),
        0,
        0.46,
        0.57,
        0.29,
        a,
        'cone',
      )
    }
    eyes(0.04, 0.29)
  } else if (id === 'wand' || id === 'wand2') {
    add(id === 'wand' ? 0xff60c0 : 0x00edff, 0, 0, 0, 0.92, 0.92, 1.8, 0, 'ring')
    add(gold, 0, -1.48, 0, 0.13, 0.66, 0.17)
    add(cream, -0.54, 0.72, 0.13, 0.15)
  } else if (id.startsWith('slice:')) {
    const key = id.slice(6)
    add(peel[key], 0, 0, 0, 1, 1, 1, 0, 'half')
    add(cream, 0, 0, 0.01, 0.98, 0.98, 1, 0, 'disc')
    add(key === 'watermelon' ? red : key === 'grapes' ? 0xd8a2ff : 0xffcd70, 0, 0, 0.02, 0.84, 0.84, 1, 0, 'disc')
    for (let j = 0; j < 7; j++) {
      const a = (j * Math.PI * 2) / 7
      add(key === 'watermelon' ? ink : cream, 0.5 * Math.cos(a), 0.5 * Math.sin(a), 0.033, 0.054, 0.115, 0.038, a)
    }
  } else {
    const color = peel[id] ?? red
    if (id === 'grapes') {
      for (let n = 1; n <= 3; n++)
        for (let i = 0; i < n; i++) add(color, (i - (n - 1) * 0.5) * 0.57, n * 0.52 - 1.24, (i % 2) * 0.2, 0.44)
    } else if (id === 'cherry') {
      for (const k of sides) {
        add(red, k * 0.45, -0.32, 0, 0.56)
        add(0x653b21, k * 0.22, 0.42, 0, 0.06, 0.62, 0.055, k * 0.39)
      }
    } else if (id === 'banana') {
      for (let i = -5; i <= 5; i++) add(color, i * 0.18, i * i * 0.026 - 0.32, 0, 0.36 - Math.abs(i) * 0.046)
    } else if (id === 'strawberry') {
      add(red, 0, 0.2, 0, 0.83, 0.67, 0.76)
      add(red, 0, -0.22, 0, 0.81, 0.87, 0.76, Math.PI, 'cone')
      for (let i = 0; i < 10; i++)
        add(cream, Math.sin(i * 4) * 0.45, i * 0.105 - 0.35, 0.73 - Math.abs(i - 6) * 0.045, 0.04, 0.07, 0.04)
    } else {
      add(color, 0, 0, 0, 1, id === 'watermelon' ? 0.87 : 0.97, 0.93)
      if (id === 'watermelon')
        for (let k = -2; k <= 2; k++)
          add(0x087845, k * 0.36, 0, 0.92 - k * k * 0.076, 0.085, 0.72 - k * k * 0.08, 0.07)
      add(0x6b3a31, 0, 0.94, 0, 0.085, 0.33, 0.085, -0.25)
    }
    if (id !== 'banana') add(0x44ce61, 0.27, 0.95, 0, 0.41, 0.15, 0.2, 0.49)
  }
  const geometry = mergeGeometries(parts)
  const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 32, specular: 0x454056 })
  return new T.Mesh(geometry, material)
}

// One mesh per visible object. Batches are reused between frames.
export class Theatre {
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 5000)
  private renderer: T.WebGLRenderer
  private models = new Map<string, ReturnType<typeof toy>[]>()
  private active = new Map<string, number>()
  private quality = new Quality(1.3)
  private ratio = Math.min(1.3, devicePixelRatio)
  private last = 0
  private width = 0
  private height = 0
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: devicePixelRatio < 1.5 })
    this.renderer.setPixelRatio(this.ratio)
    this.camera.position.z = 2300
    const light = new T.DirectionalLight(0xffefd6, 2.1)
    light.position.set(-4, 6, 7)
    this.scene.add(light, new T.HemisphereLight(0xffffff, 0xb4a1ff, 1.7))
  }
  begin(w: number, h: number, now: number) {
    const ratio = this.quality.sample(now - this.last, this.ratio)
    this.last = now
    if (w !== this.width || h !== this.height || ratio !== this.ratio) {
      this.width = w
      this.height = h
      this.ratio = ratio
      this.renderer.setPixelRatio(ratio)
      this.renderer.setSize(w, h, false)
      this.camera.right = w
      this.camera.top = h
      this.camera.updateProjectionMatrix()
    }
    this.active.clear()
  }
  put(id: string, x: number, y: number, r: number, roll = 0, turn = 0, depth = 0) {
    let pool = this.models.get(id)
    if (!pool) {
      pool = [toy(id)]
      this.models.set(id, pool)
      this.scene.add(pool[0])
    }
    const index = this.active.get(id) ?? 0
    if (!pool[index]) {
      pool.push(pool[0].clone())
      this.scene.add(pool[index])
    }
    this.active.set(id, index + 1)
    const o = pool[index]
    o.visible = true
    o.position.set(x, this.height - y, depth)
    o.scale.setScalar(r)
    o.rotation.set(0.1, turn, roll)
    return o
  }
  private chaseWorld?: DarumaWorld
  chase(view: ChaseView) {
    this.chaseWorld ??= new DarumaWorld()
    this.chaseWorld.update(view)
  }
  end() {
    if (this.chaseWorld) {
      this.renderer.render(this.chaseWorld.scene, this.chaseWorld.camera)
      return
    }
    for (const [key, items] of this.models)
      for (let i = this.active.get(key) ?? 0; i < items.length; i++) items[i].visible = false
    this.renderer.render(this.scene, this.camera)
  }
  dispose() {
    this.chaseWorld?.dispose()
    for (const list of this.models.values()) {
      list[0].geometry.dispose()
      list[0].material.dispose()
    }
    this.renderer.dispose()
  }
}
