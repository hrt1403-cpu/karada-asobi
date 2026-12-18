// Procedural 3D fruit (radius ≈ 1, scaled by the game) + "cut in half" pieces with a flesh-coloured face.
import * as THREE from 'three'

const V = (x: number, y: number) => new THREE.Vector2(x, y)
// glossy look from low roughness + the scene's environment map (cheaper than clearcoat)
const gloss = (color: number, o: Partial<THREE.MeshStandardMaterialParameters> & Record<string, unknown> = {}) => {
  const { clearcoat: _c, clearcoatRoughness: _r, sheen: _s, sheenColor: _sc, ...rest } = o as Record<string, unknown>
  void _c; void _r; void _s; void _sc
  return new THREE.MeshStandardMaterial({ color, roughness: 0.28, ...(rest as Partial<THREE.MeshStandardMaterialParameters>) })
}
const matte = (color: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o })

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
let noiseTex: THREE.Texture | null = null
const bumpNoise = () => noiseTex ??= canvasTex(256, 256, g => {
  const d = g.createImageData(256, 256)
  for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 }
  g.putImageData(d, 0, 0)
}, false)

function leaf(scale = 1, color = 0x3fbf5a) {
  const s = new THREE.Shape()
  s.moveTo(0, 0); s.quadraticCurveTo(0.35, 0.25, 0, 0.8); s.quadraticCurveTo(-0.35, 0.25, 0, 0)
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 })
  const m = new THREE.Mesh(geo, matte(color, { roughness: 0.5 }))
  m.scale.setScalar(scale)
  return m
}
function stem(len = 0.35, color = 0x6b3e1e) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, len, 8), matte(color))
  m.position.y = len / 2
  const g = new THREE.Group(); g.add(m)
  return g
}

export interface FruitModel { group: THREE.Group; flesh: number; capR: number }

function buildFruit(id: string): FruitModel {
  const g = new THREE.Group()
  let flesh = 0xfff3c4, capR = 0.92
  switch (id) {
    case 'apple': {
      const pts = [V(0, -0.82), V(0.4, -0.92), V(0.8, -0.62), V(1, -0.1), V(0.95, 0.4), V(0.7, 0.8), V(0.3, 0.85), V(0.08, 0.7), V(0, 0.66)]
      g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), gloss(0xe0242c, { sheenColor: new THREE.Color(0xffb36b), sheen: 0.5 })))
      const s = stem(0.38); s.position.y = 0.66; s.rotation.z = -0.25; g.add(s)
      const l = leaf(0.55); l.position.set(0.05, 0.86, 0); l.rotation.set(0.2, 0.4, -1.0); g.add(l)
      flesh = 0xfff2c2; break
    }
    case 'golden': { // golden apple: rare, worth a lot
      const pts = [V(0, -0.82), V(0.4, -0.92), V(0.8, -0.62), V(1, -0.1), V(0.95, 0.4), V(0.7, 0.8), V(0.3, 0.85), V(0.08, 0.7), V(0, 0.66)]
      g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.2, emissive: 0x7a4a00, emissiveIntensity: 0.35 })))
      const s = stem(0.38); s.position.y = 0.66; s.rotation.z = -0.25; g.add(s)
      const l = leaf(0.55); l.position.set(0.05, 0.86, 0); l.rotation.set(0.2, 0.4, -1.0); g.add(l)
      flesh = 0xffe27a; break
    }
    case 'starfruit': { // rainbow star: very rare, starts FEVER
      const sh = new THREE.Shape()
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.46 : 1.05; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y) }
      sh.closePath()
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3 })
      geo.translate(0, 0, -0.2)
      const rainbow = canvasTex(256, 256, x => {
        const gr = x.createLinearGradient(0, 0, 256, 256)
        ;['#ff4d6d', '#ff9f1c', '#ffe14d', '#3ddc84', '#3d8bff', '#9b5cff'].forEach((c, i) => gr.addColorStop(i / 5, c))
        x.fillStyle = gr; x.fillRect(0, 0, 256, 256)
      })
      rainbow.repeat.set(0.45, 0.45); rainbow.offset.set(0.5, 0.5)
      g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: rainbow, emissiveMap: rainbow, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.25 })))
      flesh = 0xfff59d; capR = 0.62; break
    }
    case 'orange': {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), matte(0xff8c1a, { roughness: 0.55, bumpMap: bumpNoise(), bumpScale: 1.5 })))
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 10), matte(0x3d8b37)); c.position.y = 0.99; g.add(c)
      const l = leaf(0.5); l.position.set(0, 1.02, 0); l.rotation.set(0.3, 0, -1.2); g.add(l)
      flesh = 0xffa733; capR = 0.96; break
    }
    case 'lemon': {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), matte(0xffd000, { roughness: 0.42, bumpMap: bumpNoise(), bumpScale: 1 }))
      b.scale.set(1.15, 0.86, 0.86); g.add(b)
      for (const sd of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), b.material); n.position.x = sd * 1.12; n.scale.set(1.2, 0.8, 0.8); g.add(n) }
      flesh = 0xfff59d; capR = 0.82; break
    }
    case 'watermelon': {
      const stripes = canvasTex(512, 256, x => {
        x.fillStyle = '#4cae4f'; x.fillRect(0, 0, 512, 256)
        x.fillStyle = '#1f6e2b'
        for (let i = 0; i < 12; i++) { x.beginPath(); for (let y = 0; y <= 256; y += 8) { const xx = i * 42.6 + Math.sin(y * 0.08 + i) * 6; if (y === 0) x.moveTo(xx, y); else x.lineTo(xx, y) } for (let y = 256; y >= 0; y -= 8) x.lineTo(i * 42.6 + 16 + Math.sin(y * 0.08 + i) * 6, y); x.fill() }
      })
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), gloss(0xffffff, { map: stripes, roughness: 0.4, clearcoat: 0.5 }))
      b.scale.set(1.12, 1, 1); g.add(b)
      flesh = 0xff3d5a; capR = 0.98; break
    }
    case 'grapes': {
      const m = gloss(0x7b2fbe, { roughness: 0.2, clearcoat: 1, sheen: 0.6, sheenColor: new THREE.Color(0xd9b8ff) })
      const geo = new THREE.SphereGeometry(0.3, 20, 14)
      const rows = [[0.62, 4, 0.55], [0.22, 4, 0.48], [-0.18, 3, 0.36], [-0.55, 2, 0.2], [-0.82, 1, 0]]
      for (const [y, n, r] of rows) for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + y
        const s = new THREE.Mesh(geo, m); s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(s)
        if (n > 1) { const s2 = new THREE.Mesh(geo, m); s2.position.set(Math.cos(a + 0.8) * r * 0.5, y + 0.15, Math.sin(a + 0.8) * r * 0.5 + 0.15); g.add(s2) }
      }
      const s = stem(0.35); s.position.y = 0.85; g.add(s)
      const l = leaf(0.6); l.position.set(0.05, 1.05, 0); l.rotation.set(0, 0, -1.3); g.add(l)
      flesh = 0xc9e7a6; capR = 0.7; break
    }
    case 'cherry': {
      const m = gloss(0xb3001b, { roughness: 0.18, clearcoat: 1 })
      for (const sd of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 28, 20), m); b.position.set(sd * 0.42, -0.42, 0); g.add(b)
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(sd * 0.42, -0.02, 0), new THREE.Vector3(sd * 0.25, 0.5, 0), new THREE.Vector3(0, 0.85, 0))
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.035, 6), matte(0x4e7a27)))
      }
      const l = leaf(0.55); l.position.set(0, 0.85, 0); l.rotation.set(0, 0, -1.6); g.add(l)
      flesh = 0xd81b60; capR = 0.5; break
    }
    case 'strawberry': {
      const seeds = canvasTex(256, 256, x => {
        x.fillStyle = '#ff2d4b'; x.fillRect(0, 0, 256, 256)
        x.fillStyle = '#ffe27a'
        for (let r = 0; r < 9; r++) for (let c = 0; c < 10; c++) { x.beginPath(); x.ellipse(c * 25.6 + (r % 2) * 12.8, r * 28 + 14, 3, 5, 0, 0, Math.PI * 2); x.fill() }
      })
      const pts = [V(0, -1), V(0.3, -0.88), V(0.65, -0.4), V(0.82, 0.1), V(0.75, 0.5), V(0.45, 0.68), V(0, 0.7)]
      g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), gloss(0xffffff, { map: seeds, roughness: 0.35 })))
      for (let k = 0; k < 7; k++) {
        const l = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 4), matte(0x2f9e44, { flatShading: true }))
        const a = (k / 7) * Math.PI * 2
        l.position.set(Math.cos(a) * 0.3, 0.68, Math.sin(a) * 0.3); l.rotation.set(Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3); l.scale.z = 0.35; g.add(l)
      }
      flesh = 0xff8a8a; capR = 0.78; break
    }
    case 'peach': {
      const blush = canvasTex(256, 256, x => {
        const gr = x.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#ffd3b8'); gr.addColorStop(0.5, '#ff7a98'); gr.addColorStop(1, '#ffd3b8')
        x.fillStyle = gr; x.fillRect(0, 0, 256, 256)
      })
      const pts = [V(0, -0.9), V(0.5, -0.85), V(0.9, -0.4), V(1, 0.1), V(0.85, 0.6), V(0.45, 0.9), V(0.1, 0.95), V(0, 1.05)]
      g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), matte(0xffffff, { map: blush, roughness: 0.75 })))
      for (const sd of [-1, 1]) { const l = leaf(0.5); l.position.set(0, 1.0, 0); l.rotation.set(0, 0, sd * 1.1); g.add(l) }
      flesh = 0xffc56b; break
    }
    case 'banana': {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.0, 0.25, 0), new THREE.Vector3(-0.55, -0.3, 0), new THREE.Vector3(0.15, -0.5, 0), new THREE.Vector3(0.75, -0.2, 0), new THREE.Vector3(1.0, 0.25, 0)])
      const tube = new THREE.TubeGeometry(curve, 48, 0.28, 10)
      // taper the ends
      const pos = tube.attributes.position as THREE.BufferAttribute
      const p = new THREE.Vector3(), c = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        const seg = Math.floor(i / 11) / 48
        const k = 0.35 + 0.65 * Math.sin(Math.PI * seg)
        curve.getPoint(seg, c); p.fromBufferAttribute(pos, i).sub(c).multiplyScalar(k).add(c)
        pos.setXYZ(i, p.x, p.y, p.z)
      }
      tube.computeVertexNormals()
      g.add(new THREE.Mesh(tube, matte(0xffd93b, { roughness: 0.5, flatShading: false })))
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), matte(0x4a3420)); tip.position.copy(curve.getPoint(0)); g.add(tip)
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 8), matte(0x6b8e23)); st.position.set(1.08, 0.4, 0); st.rotation.z = -0.5; g.add(st)
      flesh = 0xfff6d5; capR = 0.3; break
    }
  }
  return { group: g, flesh, capR }
}

// ---- templates: each fruit is modelled once; games get cheap clones sharing geometry + materials ----
const templates = new Map<string, FruitModel>()
export function fruitTemplate(id: string): FruitModel {
  let t = templates.get(id)
  if (!t) { t = buildFruit(id); templates.set(id, t) }
  return t
}
export function makeFruit(id: string): FruitModel {
  const t = fruitTemplate(id)
  return { group: t.group.clone(true), flesh: t.flesh, capR: t.capR }
}

/**
 * Split a fruit into two halves along a plane (normal in the fruit's LOCAL space).
 * Each half clips its materials with a world-space plane that is updated every frame (updateHalf).
 */
export interface Half { obj: THREE.Group; plane: THREE.Plane; localN: THREE.Vector3; vel: THREE.Vector3; spin: THREE.Vector3 }

export function splitFruit(model: FruitModel, localNormal: THREE.Vector3): Half[] {
  const out: Half[] = []
  for (const sd of [1, -1]) {
    const n = localNormal.clone().multiplyScalar(sd).normalize()
    const plane = new THREE.Plane()
    const obj = model.group.clone(true)
    obj.traverse(o => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const mat = (m.material as THREE.Material).clone()
      mat.clippingPlanes = [plane]; mat.side = THREE.DoubleSide
      m.material = mat
    })
    // flesh face on the cut
    const cap = new THREE.Mesh(new THREE.CircleGeometry(model.capR, 32), new THREE.MeshStandardMaterial({ color: model.flesh, roughness: 0.6, emissive: model.flesh, emissiveIntensity: 0.15 }))
    cap.lookAt(n.clone().negate()) // faces the removed side
    obj.add(cap)
    out.push({ obj, plane, localN: n, vel: new THREE.Vector3(), spin: new THREE.Vector3() })
  }
  return out
}

const _m = new THREE.Matrix3(), _p = new THREE.Vector3()
export function updateHalf(h: Half) {
  ;(h.obj.parent ?? h.obj).updateMatrixWorld(true)
  _m.getNormalMatrix(h.obj.matrixWorld)
  const n = h.localN.clone().applyMatrix3(_m).normalize()
  _p.setFromMatrixPosition(h.obj.matrixWorld)
  h.plane.setFromNormalAndCoplanarPoint(n, _p) // keep the side the normal points to
}

// ---- pool of ready-made halves per fruit (materials with clipping planes already compiled) ----
const pool = new Map<string, Half[][]>()
const _z = new THREE.Vector3(0, 0, 1)
/** Get a pair of halves for this fruit, cut along localNormal. Return it with releaseHalves(). */
export function acquireHalves(id: string, localNormal: THREE.Vector3): Half[] {
  const list = pool.get(id) ?? []
  pool.set(id, list)
  const pair = list.pop() ?? splitFruit(fruitTemplate(id), new THREE.Vector3(1, 0, 0))
  pair.forEach((h, k) => {
    h.localN.copy(localNormal).multiplyScalar(k === 0 ? 1 : -1).normalize()
    const cap = h.obj.children[h.obj.children.length - 1]
    cap.quaternion.setFromUnitVectors(_z, h.localN.clone().negate())
    h.obj.rotation.set(0, 0, 0); h.obj.position.set(0, 0, 0)
  })
  return pair
}
export function releaseHalves(id: string, pair: Half[]) {
  for (const h of pair) h.obj.removeFromParent()
  pool.get(id)?.push(pair)
}
/** Pre-build halves so the first cut of each fruit never stalls; returns objects to precompile. */
export function warmFruits(ids: string[]) {
  const objs: THREE.Object3D[] = []
  for (const id of ids) {
    const t = fruitTemplate(id)
    objs.push(t.group.clone(true))
    const list = pool.get(id) ?? []
    while (list.length < 2) list.push(splitFruit(t, new THREE.Vector3(1, 0, 0)))
    pool.set(id, list)
    for (const pair of list) for (const h of pair) { const w = new THREE.Group(); w.add(h.obj); objs.push(w) }
  }
  return objs
}
