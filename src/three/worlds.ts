// Stylised 3D backdrops: sky gradient, rolling ground, trees / bamboo, clouds, sun. Low-poly and cheap.
import * as THREE from 'three'

export type WorldKind = 'meadow' | 'garden' | 'sunset' | 'stadium' | 'concert' | 'ballpark'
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
  if (kind === 'stadium') return buildStadium(scene)
  if (kind === 'concert') return buildConcert(scene)
  if (kind === 'ballpark') return buildBallpark(scene)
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

/** Football stadium at dusk: striped pitch with lines, packed stands, floodlights. Seen from the goal. */
function buildStadium(scene: THREE.Scene): WorldHandle {
  scene.background = skyTexture([[0, '#1B2A6B'], [0.5, '#3E62C2'], [1, '#9CC8FF']])
  scene.fog = new THREE.Fog(0x6f93d8, 4000, 12000)
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2f6b2f, 1.3))
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(0.4, 1.2, 0.8); scene.add(key)
  // pitch with mowing stripes
  const stripes = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 1024
    const g = c.getContext('2d')!
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#3f9e3f' : '#4cb34a'; g.fillRect(0, i * 64, 64, 64) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  })()
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.95 }))
  pitch.rotation.x = -Math.PI / 2; pitch.position.z = -3800; scene.add(pitch)
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const line = (w: number, d: number, x: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), white); m.rotation.x = -Math.PI / 2; m.position.set(x, 1, z); scene.add(m) }
  line(4000, 16, 0, -200) // goal line
  line(3300, 16, 0, -1700); line(16, 1500, -1650, -950); line(16, 1500, 1650, -950) // penalty box
  line(1500, 16, 0, -750); line(16, 550, -750, -475); line(16, 550, 750, -475) // goal area
  const spot = new THREE.Mesh(new THREE.CircleGeometry(22, 20), white); spot.rotation.x = -Math.PI / 2; spot.position.set(0, 1, -1150); scene.add(spot)
  const arc = new THREE.Mesh(new THREE.RingGeometry(900, 916, 48, 1, Math.PI * 0.2, Math.PI * 0.6), white); arc.rotation.x = -Math.PI / 2; arc.position.set(0, 1, -1150); arc.rotation.z = Math.PI; scene.add(arc)
  // stands packed with a colourful crowd
  const crowd = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#26315e'; g.fillRect(0, 0, 1024, 256)
    const cols = ['#ff5e4d', '#ffc93c', '#ffffff', '#3d8bff', '#22c3a6', '#ff8fb8', '#8b6cff']
    for (let y = 6; y < 256; y += 13) for (let x = 4 + (y % 2) * 6; x < 1024; x += 12) { g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1)
    return t
  })()
  const standMat = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1 })
  const stand = new THREE.Mesh(new THREE.BoxGeometry(9000, 1300, 900), [standMat, standMat, new THREE.MeshStandardMaterial({ color: 0x1d2550 }), standMat, standMat, standMat])
  stand.position.set(0, 500, -6600); stand.rotation.x = 0.35; scene.add(stand)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(9400, 60, 1300), new THREE.MeshStandardMaterial({ color: 0xdde3f0, roughness: 0.6 }))
  roof.position.set(0, 1350, -6900); scene.add(roof)
  const board = new THREE.Mesh(new THREE.BoxGeometry(8000, 90, 20), new THREE.MeshStandardMaterial({ color: 0xff5e4d, emissive: 0xff5e4d, emissiveIntensity: 0.5 }))
  board.position.set(0, 45, -5600); scene.add(board)
  for (const sd of [-1, 1]) { // side stands
    const side = new THREE.Mesh(new THREE.BoxGeometry(900, 1000, 6000), standMat)
    side.position.set(sd * 4300, 400, -3500); side.rotation.z = sd * 0.3; scene.add(side)
  }
  // floodlights
  for (const x of [-3800, 3800]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(30, 40, 2600, 8), new THREE.MeshStandardMaterial({ color: 0x9aa3b5 }))
    pole.position.set(x, 1300, -6200); scene.add(pole)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(600, 300, 60), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d0, emissiveIntensity: 2 }))
    lamp.position.set(x, 2650, -6150); scene.add(lamp)
  }
  return { tick() {} }
}

/** Night concert stage: glossy floor, light truss, coloured beams, speaker stacks, sparkling backdrop. */
function buildConcert(scene: THREE.Scene): WorldHandle {
  scene.background = skyTexture([[0, '#0B0730'], [0.55, '#2A0F5C'], [1, '#5B1E8A']])
  scene.fog = new THREE.Fog(0x2a0f5c, 3000, 11000)
  scene.add(new THREE.HemisphereLight(0x9f8cff, 0x200a40, 1.0))
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(0, 1, 1); scene.add(key)
  // stage floor with neon grid
  const grid = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512
    const g = c.getContext('2d')!
    g.fillStyle = '#1a0b3d'; g.fillRect(0, 0, 512, 512)
    g.strokeStyle = '#ff4dd8'; g.lineWidth = 4
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14)
    return t
  })()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), new THREE.MeshStandardMaterial({ map: grid, roughness: 0.25, metalness: 0.3, emissiveMap: grid, emissive: 0xffffff, emissiveIntensity: 0.35 }))
  floor.rotation.x = -Math.PI / 2; floor.position.z = -5000; scene.add(floor)
  // backdrop wall with stars
  const wall = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512
    const g = c.getContext('2d')!
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#120840'); gr.addColorStop(1, '#3b1478')
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512)
    for (let i = 0; i < 260; i++) { g.fillStyle = ['#fff', '#ffe14d', '#7df9ff', '#ff8fd8'][i % 4]; g.globalAlpha = Math.random() * 0.8 + 0.2; g.beginPath(); g.arc(Math.random() * 1024, Math.random() * 512, Math.random() * 2.5 + 0.5, 0, Math.PI * 2); g.fill() }
    g.globalAlpha = 1
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
  })()
  const back = new THREE.Mesh(new THREE.PlaneGeometry(11000, 5000), new THREE.MeshBasicMaterial({ map: wall, fog: false }))
  back.position.set(0, 2300, -7000); scene.add(back)
  // light truss + lamps + beams
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3b5, metalness: 0.8, roughness: 0.35 })
  const truss = new THREE.Mesh(new THREE.BoxGeometry(7000, 80, 80), metal); truss.position.set(0, 2300, -3600); scene.add(truss)
  const colors = [0xff4d6d, 0xffe14d, 0x3ddc84, 0x3d8bff, 0x9b5cff, 0xff8fd8, 0x7df9ff]
  for (let i = 0; i < 7; i++) {
    const x = -3000 + i * 1000, col = colors[i]
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(70, 90, 140, 16), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2 }))
    lamp.position.set(x, 2200, -3600); scene.add(lamp)
    const beam = new THREE.Mesh(new THREE.ConeGeometry(420, 2600, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }))
    beam.position.set(x + (i - 3) * 160, 900, -3600); beam.rotation.z = (i - 3) * -0.12; scene.add(beam)
  }
  // speaker stacks
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(520, 520, 400), new THREE.MeshStandardMaterial({ color: 0x14141f, roughness: 0.5 }))
    box.position.set(sd * 2700, 260 + k * 530, -3000); scene.add(box)
    for (const y of [-120, 120]) { const cone = new THREE.Mesh(new THREE.CircleGeometry(140, 24), new THREE.MeshStandardMaterial({ color: 0x2f2f45, emissive: 0x7d3cff, emissiveIntensity: 0.5 })); cone.position.set(sd * 2700, 260 + k * 530 + y, -2795); scene.add(cone) }
  }
  return { tick() {} }
}

/** Ballpark seen from home plate (60 units ≈ 1 m): striped outfield, dirt diamond, mound at 18 m,
 *  outfield fence at ~100 m with distance marks, packed stands, scoreboard and light towers. */
function buildBallpark(scene: THREE.Scene): WorldHandle {
  scene.background = skyTexture([[0, '#2F7BE0'], [0.55, '#7CC3FF'], [1, '#E3F4FF']])
  scene.fog = new THREE.Fog(0xbfe3ff, 6000, 14000)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4f8a3a, 1.35))
  const key = new THREE.DirectionalLight(0xfff2d8, 2.4); key.position.set(-0.5, 1.2, 0.6); scene.add(key)
  const M = 60
  const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d')!)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    return t
  }
  // grass with checker mowing
  const grass = tex(512, 512, g => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#3fa346' : '#4dbb52'; g.fillRect(i * 64, j * 64, 64, 64) } })
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(12, 12)
  const field = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }))
  field.rotation.x = -Math.PI / 2; field.position.z = -6000; scene.add(field)
  const dirt = new THREE.MeshStandardMaterial({ color: 0xc98b55, roughness: 1 })
  // infield dirt: a big rounded fan around the diamond
  const fan = new THREE.Mesh(new THREE.CircleGeometry(29 * M, 64, Math.PI * 0.25, Math.PI * 0.5), dirt)
  fan.rotation.x = -Math.PI / 2; fan.rotation.z = 0; fan.position.set(0, 1, 0)
  fan.rotation.order = 'YXZ'; fan.rotation.y = 0; scene.add(fan)
  // infield grass square (rotated 45°) on top of the dirt
  const side = 27.4 * M
  const inGrass = new THREE.Mesh(new THREE.PlaneGeometry(side * 0.78, side * 0.78), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }))
  inGrass.rotation.x = -Math.PI / 2; inGrass.rotation.z = Math.PI / 4; inGrass.position.set(0, 2, -side * 0.7071); scene.add(inGrass)
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff })
  // foul lines out to the fence
  for (const sd of [-1, 1]) {
    const len = 100 * M
    const l = new THREE.Mesh(new THREE.PlaneGeometry(14, len), white)
    l.rotation.x = -Math.PI / 2; l.rotation.z = -sd * Math.PI / 4; l.position.set(sd * len / 2 * 0.7071, 3, -len / 2 * 0.7071); scene.add(l)
  }
  // bases and mound
  const base = (x: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(46, 10, 46), std2(0xffffff)); b.position.set(x, 5, z); b.rotation.y = Math.PI / 4; scene.add(b) }
  base(side * 0.7071, -side * 0.7071); base(-side * 0.7071, -side * 0.7071); base(0, -side * 1.414)
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.3 * M, 2.6 * M, 22, 40), dirt); mound.position.set(0, 8, -18.4 * M); scene.add(mound)
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(60, 8, 15), std2(0xffffff)); rubber.position.set(0, 21, -18.4 * M); scene.add(rubber)
  // outfield fence: an arc at ~100 m with yellow top and distance marks
  const R = 100 * M
  const wallTex = tex(2048, 128, g => {
    g.fillStyle = '#1f6f4a'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#ffd23c'; g.fillRect(0, 0, 2048, 12)
    g.fillStyle = '#ffffff'; g.font = '900 64px sans-serif'; g.textAlign = 'center'
    ;[['90', 160], ['100', 1024], ['90', 1888], ['95', 590], ['95', 1458]].forEach(([t, x]) => g.fillText(String(t), Number(x), 96))
  })
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.x = -1 // inside of the cylinder: unmirror the numbers
  const fence = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 260, 96, 1, true, -Math.PI * 0.25, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: wallTex, side: THREE.BackSide, roughness: 0.8 }))
  fence.position.set(0, 130, 0); fence.rotation.y = Math.PI; scene.add(fence)
  // stands behind the fence: crowd texture on a tilted ring
  const crowd = tex(2048, 256, g => {
    g.fillStyle = '#26315e'; g.fillRect(0, 0, 2048, 256)
    const cols = ['#ff5e4d', '#ffc93c', '#ffffff', '#3d8bff', '#22c3a6', '#ff8fb8', '#8b6cff']
    for (let y = 6; y < 256; y += 13) for (let x = 4 + (y % 2) * 6; x < 2048; x += 12) { g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill() }
  })
  crowd.wrapS = THREE.RepeatWrapping; crowd.repeat.x = -1
  const stands = new THREE.Mesh(new THREE.CylinderGeometry(R + 1500, R + 300, 950, 96, 1, true, -Math.PI * 0.3, Math.PI * 0.6), new THREE.MeshStandardMaterial({ map: crowd, side: THREE.BackSide, roughness: 1 }))
  stands.position.set(0, 600, 0); stands.rotation.y = Math.PI; scene.add(stands)
  // scoreboard in centre field
  const sbTex = tex(1024, 512, g => {
    g.fillStyle = '#10183a'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#ffd23c'; g.lineWidth = 16; g.strokeRect(8, 8, 1008, 496)
    g.fillStyle = '#ffd23c'; g.font = '900 120px sans-serif'; g.textAlign = 'center'; g.fillText('BEAR PARK', 512, 200)
    g.fillStyle = '#ffffff'; g.font = '900 96px sans-serif'; g.fillText('くま スタジアム', 512, 360)
    for (let i = 0; i < 24; i++) { g.fillStyle = ['#ff5e4d', '#3d8bff', '#22c3a6', '#ffd23c'][i % 4]; g.beginPath(); g.arc(60 + i * 39, 440, 12, 0, Math.PI * 2); g.fill() }
  })
  const sb = new THREE.Mesh(new THREE.BoxGeometry(2400, 1100, 80), [std2(0x222a4a), std2(0x222a4a), std2(0x222a4a), std2(0x222a4a), new THREE.MeshBasicMaterial({ map: sbTex }), std2(0x222a4a)])
  sb.position.set(0, 1650, -R - 2000); scene.add(sb)
  for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(120, 1200, 120), std2(0x9aa3b5)); leg.position.set(sd * 900, 600, -R - 2000); scene.add(leg) }
  // light towers
  for (const sd of [-1, 1]) {
    const x = sd * 4600, z = -R * 0.72
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(40, 60, 3600, 8), std2(0x9aa3b5)); pole.position.set(x, 1800, z); scene.add(pole)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(800, 380, 60), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d0, emissiveIntensity: 2 })); lamp.position.set(x, 3700, z); lamp.lookAt(0, 0, 0); scene.add(lamp)
  }
  // flags on the stands
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.22 + i * (Math.PI * 0.44 / 8)
    const f = new THREE.Mesh(new THREE.PlaneGeometry(220, 140), std2([0xff5e4d, 0xffd23c, 0x3d8bff][i % 3]))
    f.position.set(Math.sin(a) * (R + 1600), 1250, -Math.cos(a) * (R + 1600)); f.lookAt(0, 1250, 0); scene.add(f)
    const p = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 500, 6), std2(0xdddddd)); p.position.set(f.position.x, 1100, f.position.z); scene.add(p)
  }
  for (let i = 0; i < 7; i++) { const c = cloud(); c.position.set(-6000 + i * 2000 + Math.random() * 600, 3200 + Math.random() * 900, -11000); c.scale.setScalar(3); scene.add(c) }
  return { tick() {} }
}
const std2 = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
