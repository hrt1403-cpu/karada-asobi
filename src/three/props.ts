// 3D props: floating grass island with a hole, a mole holding a sign, a toy hammer, a knife.
import * as THREE from 'three'
import type { Word } from '../data/words'
import { svgImage } from '../lib/art'

const std = (color: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o })
const phys = (color: number, o: Partial<THREE.MeshStandardMaterialParameters> & Record<string, unknown> = {}) => {
  const { clearcoat: _c, ...rest } = o as Record<string, unknown>; void _c
  return new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...(rest as Partial<THREE.MeshStandardMaterialParameters>) })
}

/** Floating island: dirt cone, grass cap and a dark hole on top (unit radius). */
let islandT: THREE.Group | null = null
export function makeIsland() { return (islandT ??= buildIsland()).clone(true) }
function buildIsland() {
  const g = new THREE.Group()
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.35, 0.9, 9, 2), std(0x9a6b4f, { flatShading: true, roughness: 0.9 }))
  dirt.position.y = -0.5; g.add(dirt)
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), std(0x8c8c99, { flatShading: true }))
  rock.position.set(0.45, -0.75, 0.4); g.add(rock)
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.12, 0.22, 18), std(0x5fcf4a, { roughness: 0.75 }))
  grass.position.y = 0; g.add(grass)
  for (let i = 0; i < 9; i++) { // grass tufts around the rim
    const a = (i / 9) * Math.PI * 2
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), std(0x4cb83c, { flatShading: true }))
    t.position.set(Math.cos(a) * 1.05, 0.22, Math.sin(a) * 1.05); g.add(t)
  }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ color: 0x2a1a10 }))
  hole.rotation.x = -Math.PI / 2; hole.position.y = 0.115; g.add(hole)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.08, 8, 28), std(0x7a5236))
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.12; g.add(rim)
  return g
}

/** Mole (unit ≈ head radius 0.55) */
let moleT: THREE.Group | null = null
export function makeMole() { return (moleT ??= buildMole()).clone(true) }
function buildMole() {
  const g = new THREE.Group()
  const fur = phys(0x8a5a3c, { roughness: 0.55, clearcoat: 0.2 })
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 28, 20), fur); body.scale.y = 1.15; g.add(body)
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), std(0xe9c9a8)); belly.position.set(0, -0.05, 0.28); belly.scale.set(0.9, 1, 0.5); g.add(belly)
  const eyeM = phys(0x1b1b2a, { roughness: 0.1, clearcoat: 1 })
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), eyeM); e.position.set(sd * 0.2, 0.22, 0.49); g.add(e)
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hi.position.set(sd * 0.2 + 0.025, 0.25, 0.56); g.add(hi)
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), std(0xff8fa3, { transparent: true, opacity: 0.7 })); ch.position.set(sd * 0.33, 0.07, 0.45); ch.scale.z = 0.4; g.add(ch)
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), std(0xe9c9a8)); paw.position.set(sd * 0.25, -0.22, 0.5); paw.scale.set(1, 0.8, 0.7); g.add(paw)
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), phys(0xff6f91, { clearcoat: 1 })); nose.position.set(0, 0.08, 0.56); nose.scale.set(1.2, 0.9, 1); g.add(nose)
  return g
}

/** Round sign showing a colour / number / shape, front faces +z. Radius 1. Cached per word. */
const signT = new Map<string, THREE.Group>()
export function makeSign(w: Word) {
  let t = signT.get(w.id)
  if (!t) { t = buildSign(w); signT.set(w.id, t) }
  return t.clone(true)
}
function buildSign(w: Word) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256)
  if (w.cat === 'color') {
    const gr = x.createRadialGradient(100, 96, 10, 128, 128, 110); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.15, w.color!); gr.addColorStop(1, w.color!)
    x.fillStyle = gr; x.beginPath(); x.arc(128, 128, 98, 0, Math.PI * 2); x.fill()
  } else if (w.cat === 'number') {
    x.fillStyle = '#24325F'; x.font = '900 150px "M PLUS Rounded 1c", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillText(String(w.n), 128, 118)
    for (let k = 0; k < w.n!; k++) { x.fillStyle = '#FF8A3D'; x.beginPath(); x.arc(128 + (k - (w.n! - 1) / 2) * 26, 212, 9, 0, Math.PI * 2); x.fill() }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  if (w.cat === 'shape' || w.cat === 'fruit') {
    const im = svgImage(w.svg!)
    const paint = () => { x.drawImage(im, 38, 38, 180, 180); tex.needsUpdate = true }
    if (im.complete && im.naturalWidth) paint(); else im.addEventListener('load', paint, { once: true })
  }
  const g = new THREE.Group()
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.16, 40), [std(0xffffff, { roughness: 0.4 }), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), std(0xffffff)])
  disc.rotation.x = Math.PI / 2; g.add(disc)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 12, 48), phys(0x24325f, { roughness: 0.3 })); g.add(ring)
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), std(0x8a5a3c)); stick.position.y = -1.3; g.add(stick)
  return g
}

/** Toy squeaky hammer; the head centre is at the origin (that is where the hand is). */
export function makeHammer() {
  const g = new THREE.Group()
  const red = phys(0xff3b3b, { clearcoat: 1, roughness: 0.25 })
  const yel = phys(0xffd21f, { clearcoat: 1, roughness: 0.25 })
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 28), red); head.rotation.z = Math.PI / 2; g.add(head)
  for (const sd of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.22, 28), yel); cap.rotation.z = Math.PI / 2; cap.position.x = sd * 0.68; g.add(cap)
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), yel); bump.position.x = sd * 0.8; bump.scale.x = 0.4; g.add(bump)
  }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.6, 14), yel); handle.position.y = -1.15; g.add(handle)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 14), red); grip.position.y = -1.75; g.add(grip)
  return g
}

/** Chef knife; the blade's middle is at the origin, blade points along +x. */
export function makeKnife() {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(-0.9, -0.18); s.lineTo(0.9, -0.18); s.quadraticCurveTo(1.25, -0.12, 1.35, 0.22); s.lineTo(-0.9, 0.22); s.closePath()
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2 }),
    new THREE.MeshStandardMaterial({ color: 0xe8eef7, metalness: 1, roughness: 0.12 }))
  blade.position.z = -0.02; g.add(blade)
  const edge = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  edge.position.set(0.15, -0.19, 0.01); g.add(edge)
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.16), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 1, roughness: 0.25 }))
  guard.position.x = -0.95; g.add(guard)
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.85, 6, 12), phys(0x8a3b1e, { roughness: 0.4 }))
  handle.rotation.z = Math.PI / 2; handle.position.x = -1.55; g.add(handle)
  return g
}

/** Football with a classic black-and-white panel pattern (radius 1). */
let ballTex: THREE.Texture | null = null
export function makeBall(kind: 'normal' | 'fire' | 'gold' = 'normal') {
  ballTex ??= (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256)
    g.fillStyle = '#1f2433'
    const pent = (cx: number, cy: number, r: number) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) } g.closePath(); g.fill() }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) pent(i * 85 + (row % 2) * 42 + 20, 40 + row * 88, row === 1 ? 26 : 20)
    g.strokeStyle = '#c9ccd6'; g.lineWidth = 2
    for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 43, 0); g.lineTo(i * 43 + 30, 256); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
  })()
  const mat = kind === 'gold'
    ? new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.2, emissive: 0x6a4000, emissiveIntensity: 0.4, map: ballTex })
    : kind === 'fire'
      ? new THREE.MeshStandardMaterial({ color: 0xffa060, roughness: 0.35, emissive: 0xff4a00, emissiveIntensity: 0.6, map: ballTex })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, map: ballTex })
  return new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat)
}

/** Goalkeeper glove (palm faces the camera); the palm centre is at the origin. Unit ≈ palm half-height. */
let gloveT: THREE.Group | null = null
export function makeGlove() {
  gloveT ??= (() => {
    const g = new THREE.Group()
    const main = std(0x22c55e, { roughness: 0.45 }), palm = std(0xf8fafc, { roughness: 0.6 }), cuff = std(0x1f2937, { roughness: 0.5 })
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.5, 2, 2, 1), main); g.add(back)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.3, 0.12), palm); pad.position.z = 0.3; g.add(pad)
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.75, 4, 10), main)
      f.position.set(-0.55 + i * 0.37, 1.15 + (i === 1 || i === 2 ? 0.08 : 0), 0); g.add(f)
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.6, 4, 10), palm); tip.position.set(-0.55 + i * 0.37, 1.1, 0.14); tip.scale.z = 0.5; g.add(tip)
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.6, 4, 10), main); thumb.position.set(-0.95, 0.1, 0.1); thumb.rotation.z = 0.8; g.add(thumb)
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.7, 0.5, 18), cuff); c.position.y = -1.0; g.add(c)
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.06, 8, 24), std(0xffc93c)); stripe.rotation.x = Math.PI / 2; stripe.position.y = -0.95; g.add(stripe)
    return g
  })()
  return gloveT.clone(true)
}

/** Bear striker in a jersey; feet at the origin, about 2.4 units tall. The kicking leg is userData.leg. */
export function makeKicker() {
  const g = new THREE.Group()
  const fur = std(0xb7794a, { roughness: 0.7 }), shirt = std(0x3d8bff, { roughness: 0.6 }), shorts = std(0xffffff), dark = std(0x2b2b3a, { roughness: 0.3 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.5, 6, 14), shirt); body.position.y = 1.15; g.add(body)
  const num = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), shorts); num.position.set(0, 1.2, 0.46); g.add(num)
  const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.3, 14), shorts); pants.position.y = 0.7; g.add(pants)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 18), fur); head.position.y = 1.95; g.add(head)
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fur); ear.position.set(sd * 0.34, 2.32, 0); g.add(ear)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), dark); eye.position.set(sd * 0.16, 2.02, 0.43); g.add(eye)
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 10), shirt); arm.position.set(sd * 0.55, 1.2, 0); arm.rotation.z = sd * 0.5; g.add(arm)
  }
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), std(0xf3d9b8)); muzzle.position.set(0, 1.88, 0.4); muzzle.scale.z = 0.6; g.add(muzzle)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), dark); nose.position.set(0, 1.93, 0.52); g.add(nose)
  const legs: THREE.Group[] = []
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * 0.2, 0.6, 0)
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.35, 4, 10), fur); leg.position.y = -0.28; hip.add(leg)
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.38), dark); boot.position.set(0, -0.55, 0.07); hip.add(boot)
    g.add(hip); legs.push(hip)
  }
  g.userData.leg = legs[1]
  return g
}

/** Goal frame posts (white) around the screen edges; dimensions in play units (px). */
export function makeGoalFrame(cw: number, ch: number) {
  const g = new THREE.Group()
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  const r = Math.max(7, cw * 0.022)
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ch * 1.2, 16), m); p.position.set(sd * (cw / 2 - r * 0.6), -ch * 0.1, 10); g.add(p) }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, cw, 16), m); bar.rotation.z = Math.PI / 2; bar.position.set(0, ch / 2 - r * 0.6, 10); g.add(bar)
  return g
}

/** Glowing star note for the rhythm game (radius ≈ 1), in the given colour. */
const noteGeo = (() => {
  let geo: THREE.ExtrudeGeometry | null = null
  return () => {
    if (geo) return geo
    const sh = new THREE.Shape()
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.48 : 1.05; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y) }
    sh.closePath()
    geo = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3 })
    geo.translate(0, 0, -0.17)
    return geo
  }
})()
export function makeNote(color: number) {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(noteGeo(), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.1 })))
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  core.position.z = 0.25; g.add(core)
  return g
}

/** Soap bubble (radius 1): thin, iridescent, mostly transparent, with a bright highlight. Materials are shared per tint. */
const bubbleMats = new Map<number, THREE.Material>()
const bubbleGeo = new THREE.SphereGeometry(1, 24, 16)
const hiGeo = new THREE.SphereGeometry(0.16, 12, 8)
const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })
export function makeBubble(tint: number, unique = false) {
  let m = unique ? undefined : bubbleMats.get(tint)
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({
      color: tint, transparent: true, opacity: 0.38, roughness: 0.04, metalness: 0, depthWrite: false,
      iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [120, 700], envMapIntensity: 1.6,
      emissive: tint, emissiveIntensity: 0.12, side: THREE.DoubleSide,
    })
    m.forceSinglePass = true
    if (!unique) bubbleMats.set(tint, m)
  }
  const g = new THREE.Group()
  const shell = new THREE.Mesh(bubbleGeo, m); shell.renderOrder = 2; g.add(shell)
  const hi = new THREE.Mesh(hiGeo, hiMat); hi.position.set(-0.42, 0.45, 0.78); hi.scale.set(1.2, 0.7, 0.4); hi.renderOrder = 3; g.add(hi)
  const hi2 = new THREE.Mesh(hiGeo, hiMat); hi2.position.set(0.5, -0.5, 0.7); hi2.scale.setScalar(0.45); hi2.renderOrder = 3; g.add(hi2)
  g.userData.mat = m
  return g
}

/** Baseball (radius 1) with red stitches; kinds: normal, fast (fiery), gold. */
let baseTex: THREE.CanvasTexture | null = null
export function makeBaseball(kind: 'normal' | 'fast' | 'curve' | 'gold' = 'normal') {
  baseTex ??= (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, 512, 256)
    g.strokeStyle = '#d8323a'; g.lineWidth = 5
    for (const off of [0, 256]) { // two seams as sine curves, with stitches
      g.beginPath()
      for (let x = 0; x <= 256; x += 4) { const y = 128 + Math.sin((x / 256) * Math.PI * 2) * 70 * (off ? -1 : 1); if (x === 0) g.moveTo(x + off, y); else g.lineTo(x + off, y) }
      g.stroke()
      for (let x = 6; x < 256; x += 14) {
        const y = 128 + Math.sin((x / 256) * Math.PI * 2) * 70 * (off ? -1 : 1)
        g.beginPath(); g.moveTo(x + off - 6, y - 7); g.lineTo(x + off + 6, y + 7); g.moveTo(x + off - 6, y + 7); g.lineTo(x + off + 6, y - 7); g.stroke()
      }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
  })()
  const mat = kind === 'gold'
    ? new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.22, emissive: 0x6a4000, emissiveIntensity: 0.5, map: baseTex })
    : kind === 'fast'
      ? new THREE.MeshStandardMaterial({ color: 0xffb080, roughness: 0.4, emissive: 0xff4a00, emissiveIntensity: 0.55, map: baseTex })
      : kind === 'curve'
        ? new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: 0.4, emissive: 0x2266ff, emissiveIntensity: 0.35, map: baseTex })
        : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, map: baseTex })
  return new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat)
}

/** Wooden bat; the grip end is at the origin and the bat points along +Y. Length ≈ 1. */
let batT: THREE.Group | null = null
export function makeBat() {
  batT ??= (() => {
    const g = new THREE.Group()
    const wood = std(0xd9a066, { roughness: 0.35, metalness: 0.05 })
    const pts: THREE.Vector2[] = []
    const prof = [[0, 0.03], [0.02, 0.045], [0.05, 0.028], [0.35, 0.03], [0.6, 0.055], [0.85, 0.075], [0.97, 0.072], [1, 0]]
    for (const [y, r] of prof) pts.push(new THREE.Vector2(r, y))
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), wood); g.add(body)
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.22, 16), std(0x24325f, { roughness: 0.8 })); tape.position.y = 0.15; g.add(tape)
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), std(0x24325f)); knob.scale.y = 0.5; g.add(knob)
    return g
  })()
  return batT.clone()
}

/** Bear pitcher with cap and glove. userData.arm is the throwing-arm pivot (rotate x), userData.knee the lifted leg. Height ≈ 2.6. */
export function makePitcher() {
  const g = new THREE.Group()
  const fur = std(0xb7794a, { roughness: 0.7 }), shirt = std(0xffffff, { roughness: 0.6 }), red = std(0xe23b3b, { roughness: 0.5 }), dark = std(0x2b2b3a, { roughness: 0.3 }), navy = std(0x24325f, { roughness: 0.6 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.47, 0.5, 6, 14), shirt); body.position.y = 1.15; g.add(body)
  const num = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18), red); num.position.set(0, 1.22, 0.47); g.add(num)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 16), navy); belt.position.y = 0.82; g.add(belt)
  const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.47, 0.3, 14), shirt); pants.position.y = 0.68; g.add(pants)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 18), fur); head.position.y = 1.95; g.add(head)
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 2.05; g.add(cap)
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20, 1, false, -Math.PI / 2, Math.PI), red); brim.position.set(0, 2.06, 0.36); brim.scale.z = 1.3; g.add(brim)
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), fur); ear.position.set(sd * 0.36, 2.3, -0.05); g.add(ear)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), dark); eye.position.set(sd * 0.16, 1.98, 0.43); g.add(eye)
  }
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), std(0xf3d9b8)); muzzle.position.set(0, 1.85, 0.4); muzzle.scale.z = 0.6; g.add(muzzle)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), dark); nose.position.set(0, 1.9, 0.52); g.add(nose)
  // glove arm (screen left from the batter's view = pitcher's right)
  const gArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.45, 4, 10), shirt); gArm.position.set(0.6, 1.25, 0.15); gArm.rotation.z = 0.9; g.add(gArm)
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), std(0x8a4b22, { roughness: 0.6 })); glove.position.set(0.82, 1.45, 0.3); glove.scale.set(1, 1.1, 0.6); g.add(glove)
  // throwing arm pivots at the shoulder
  const arm = new THREE.Group(); arm.position.set(-0.55, 1.45, 0)
  const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 10), shirt); up.position.y = -0.3; arm.add(up)
  const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), fur); paw.position.y = -0.62; arm.add(paw)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), std(0xffffff)); ball.position.set(0, -0.72, 0.05); arm.add(ball)
  g.add(arm)
  const legs: THREE.Group[] = []
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * 0.2, 0.58, 0)
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.33, 4, 10), shirt); leg.position.y = -0.26; hip.add(leg)
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.38), dark); boot.position.set(0, -0.53, 0.07); hip.add(boot)
    g.add(hip); legs.push(hip)
  }
  g.userData.arm = arm; g.userData.ball = ball; g.userData.knee = legs[1]
  return g
}
