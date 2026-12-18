// Stylised 3D backdrops: sky gradient, rolling ground, trees / bamboo, clouds, sun. Low-poly and cheap.
import * as THREE from 'three'

export type WorldKind = 'meadow' | 'garden' | 'sunset'
export interface WorldHandle { tick: (t: number, cam: THREE.Camera) => void }

function skyTexture(stops: [number, string][]) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 0, 512)
  for (const [o, col] of stops) gr.addColorStop(o, col)
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

const lam = (color: number | string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra })

function ground(color: number, color2: number) {
  const geo = new THREE.PlaneGeometry(16000, 12000, 80, 60)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const cols: number[] = []
  const a = new THREE.Color(color), b = new THREE.Color(color2), tmp = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const h = Math.sin(x * 0.0011) * 70 + Math.cos(z * 0.0014 + x * 0.0004) * 90 + Math.sin(x * 0.004 + z * 0.003) * 18
    pos.setY(i, h - (z > -600 ? 0 : 0))
    tmp.copy(a).lerp(b, (Math.sin(x * 0.002) * Math.cos(z * 0.0017) + 1) / 2)
    cols.push(tmp.r, tmp.g, tmp.b)
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, lam(0xffffff, { vertexColors: true }))
  m.position.z = -5000
  return m
}

function tree(scale: number, leaf: number) {
  const g = new THREE.Group()
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(14, 20, 120, 7), lam(0x8a5a3c))
  trunk.position.y = 60
  g.add(trunk)
  const crown = lam(leaf)
  for (const [x, y, z, r] of [[0, 170, 0, 85], [-45, 140, 10, 60], [48, 145, -8, 62], [0, 225, 0, 55]]) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), crown)
    s.position.set(x, y, z); g.add(s)
  }
  g.scale.setScalar(scale)
  return g
}

function cloud() {
  const g = new THREE.Group()
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25, flatShading: true })
  for (const [x, y, r] of [[0, 0, 90], [-95, -20, 65], [95, -15, 70], [40, 40, 60], [-40, 30, 55]]) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m)
    s.position.set(x, y, 0); s.scale.y = 0.75; g.add(s)
  }
  return g
}

function bamboo(h: number) {
  const g = new THREE.Group()
  const m = lam(0x3c9a55, { flatShading: false, roughness: 0.6 })
  const ring = lam(0x2b7140)
  const n = Math.ceil(h / 140)
  for (let i = 0; i < n; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 136, 10), m)
    seg.position.y = i * 140 + 68; g.add(seg)
    const r = new THREE.Mesh(new THREE.TorusGeometry(17, 4, 6, 14), ring)
    r.rotation.x = Math.PI / 2; r.position.y = i * 140 + 138; g.add(r)
  }
  const leaf = lam(0x52b96b, { side: THREE.DoubleSide })
  for (let k = 0; k < 4; k++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(14, 120, 4), leaf)
    l.position.set(0, h * (0.5 + k * 0.12), 0); l.rotation.z = (k % 2 ? 1 : -1) * 1.2; l.position.x = (k % 2 ? -1 : 1) * 55
    l.scale.z = 0.25; g.add(l)
  }
  return g
}

export function buildWorld(kind: WorldKind, scene: THREE.Scene): WorldHandle {
  const sunset = kind === 'sunset'
  scene.background = skyTexture(sunset
    ? [[0, '#4B3BC8'], [0.45, '#C65BC7'], [0.7, '#FF7A8A'], [1, '#FFC46B']]
    : [[0, '#3FA4F5'], [0.55, '#8DD3FF'], [1, '#E6F7FF']])
  scene.fog = new THREE.Fog(sunset ? 0xff9a8a : 0xcfeeff, 2500, 9000)
  scene.add(new THREE.HemisphereLight(sunset ? 0xffd6b0 : 0xffffff, sunset ? 0x553388 : 0x6fae5a, sunset ? 1.0 : 1.3))
  const sun = new THREE.DirectionalLight(sunset ? 0xffb37a : 0xfff4e0, sunset ? 2.2 : 2.6)
  sun.position.set(-1, 1.4, 0.6); scene.add(sun)

  scene.add(sunset ? ground(0x7a4fa8, 0x9a66b8) : ground(kind === 'garden' ? 0x6fd15a : 0x63c456, kind === 'garden' ? 0x9be36e : 0x8fdc6c))

  const clouds: THREE.Object3D[] = []
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  // distant mountains
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(rnd(700, 1200), rnd(700, 1300), 6), lam(sunset ? 0x6a3f9e : 0x7fb3d9))
    m.position.set(-5200 + i * 1300 + rnd(-200, 200), 300, -7800 + rnd(-300, 300)); scene.add(m)
  }
  if (sunset) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshBasicMaterial({ color: 0xffe08a, fog: false }))
    disc.position.set(0, 600, -9500); scene.add(disc)
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1
      const b = bamboo(rnd(1400, 2400))
      b.position.set(side * rnd(700, 2200), 0, rnd(-900, -3200)); scene.add(b)
    }
    for (let i = 0; i < 8; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff8a3d, emissive: 0xff6a00, emissiveIntensity: 1.4 }))
      l.position.set(rnd(-1600, 1600), rnd(300, 600), rnd(-1500, -3000)); l.scale.y = 1.3; scene.add(l)
    }
  } else {
    for (let i = 0; i < 46; i++) {
      const t = tree(rnd(1.2, 2.4), [0x3fa34d, 0x4cb85a, 0x2f8f45][i % 3])
      const side = i % 2 ? 1 : -1
      t.position.set(side * rnd(500, 4200), 0, rnd(-1100, -6000)); t.rotation.y = rnd(0, 6); scene.add(t)
    }
    if (kind === 'garden') {
      const wood = lam(0xc98a55)
      for (let i = -14; i <= 14; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(34, 150, 20), wood); p.position.set(i * 110, 75, -1000); scene.add(p)
        const tip = new THREE.Mesh(new THREE.ConeGeometry(25, 34, 4), wood); tip.position.set(i * 110, 165, -1000); tip.rotation.y = Math.PI / 4; scene.add(tip)
      }
      for (const y of [50, 115]) { const r = new THREE.Mesh(new THREE.BoxGeometry(3300, 16, 12), wood); r.position.set(0, y, -985); scene.add(r) }
      // mushrooms and flowers in front of the fence
      for (let i = 0; i < 24; i++) {
        const fl = new THREE.Group()
        const head = new THREE.Mesh(new THREE.IcosahedronGeometry(16, 0), lam([0xff6fae, 0xffd21f, 0xffffff, 0xff8a3d][i % 4]))
        head.position.y = 40; fl.add(head)
        const st = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 40, 5), lam(0x3b9a48)); st.position.y = 20; fl.add(st)
        fl.position.set(rnd(-1400, 1400), 0, rnd(-700, -950)); scene.add(fl)
      }
    }
    const sunM = new THREE.Mesh(new THREE.CircleGeometry(260, 40), new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }))
    sunM.position.set(2600, 2300, -8000); scene.add(sunM)
  }
  for (let i = 0; i < 9; i++) {
    const c = cloud()
    c.position.set(rnd(-3500, 3500), rnd(900, 1800), rnd(-2500, -5500)); c.scale.setScalar(rnd(1.4, 2.6))
    c.userData.speed = rnd(10, 30)
    clouds.push(c); scene.add(c)
  }
  return {
    tick(t, cam) {
      for (const c of clouds) { c.position.x += c.userData.speed * 0.016; if (c.position.x > 4200) c.position.x = -4200 }
      cam.position.x = Math.sin(t * 0.15) * 40
      cam.position.y = 230 + Math.sin(t * 0.23) * 10
    },
  }
}
