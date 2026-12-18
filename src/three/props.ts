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
