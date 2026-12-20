import { Quality } from '../lib/quality'
// Three.js stage. The 3D world (sky, ground, trees…) is rendered ONCE into an image used as the canvas
// background ("baked backdrop"), so each frame only draws the few game objects. Game objects live in a
// PLAY layer aligned with the screen: 1 unit = 1 CSS pixel, so game logic stays in screen pixels.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildWorld, type WorldKind } from './worlds'

export class Stage3D {
  renderer: THREE.WebGLRenderer
  play = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(40, 1, 5, 12000)
  layer = new THREE.Group()
  cw = 1; ch = 1
  private kind: WorldKind | null
  private canvas: HTMLCanvasElement
  private dpr: number
  private quality: Quality
  private lastT = 0

  constructor(canvas: HTMLCanvasElement, kind: WorldKind | null) {
    this.canvas = canvas
    this.kind = kind
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.dpr = Math.min(1.25, window.devicePixelRatio || 1)
    this.quality = new Quality(this.dpr)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.localClippingEnabled = true
    this.renderer.setClearColor(0x000000, 0)

    this.camera.position.set(0, kind === 'ballpark' ? 260 : 230, 0)
    this.camera.rotation.x = kind === 'sunset' ? -0.05 : kind === 'concert' ? 0.06 : kind === 'ballpark' ? -0.035 : -0.14

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.play.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.play.environmentIntensity = 0.55
    this.play.add(new THREE.HemisphereLight(0xffffff, 0x8fa37a, 1.25))
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.4)
    sun.position.set(-0.5, 1, 0.9)
    this.play.add(sun)
    const rim = new THREE.DirectionalLight(kind==='concert'?0xff86e5:0x99ddff,1.15)
    rim.position.set(1,.45,-1)
    this.play.add(rim)
    this.play.add(this.layer)
    this.layer.matrixAutoUpdate = false
  }

  resize(cw: number, ch: number) {
    if (cw === this.cw && ch === this.ch) return
    this.cw = cw; this.ch = ch
    this.renderer.setSize(cw, ch, false)
    this.camera.aspect = cw / ch
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    const d = ch / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.layer.matrix.copy(this.camera.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0, -d))
    this.layer.updateMatrixWorld(true)
    this.bake()
  }

  /** Render the world once and use it as the canvas's CSS background. */
  private bake() {
    if (!this.kind) return
    const world = new THREE.Scene()
    world.add(this.camera)
    buildWorld(this.kind, world)
    this.renderer.setClearColor(0x000000, 1)
    this.renderer.render(world, this.camera)
    const url = this.canvas.toDataURL('image/jpeg', 0.9)
    this.canvas.style.background = `url(${url}) center / 100% 100% no-repeat`
    this.renderer.setClearColor(0x000000, 0)
    world.remove(this.camera)
    world.traverse(o => {
      const m = o as THREE.Mesh
      m.geometry?.dispose?.()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose() }
    })
    ;(world.background as THREE.Texture | null)?.dispose?.()
  }

  toPlay(x: number, y: number) { return new THREE.Vector3(x - this.cw / 2, this.ch / 2 - y, 0) }

  private get d() { return this.ch / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) }
  /** play-layer point that appears at screen (x, y) but lies `z` deep (z < 0 = farther away) */
  toPlayAt(x: number, y: number, z: number) {
    const k = (this.d - z) / this.d
    return new THREE.Vector3((x - this.cw / 2) * k, (this.ch / 2 - y) * k, z)
  }
  /** play-layer point for a point of the baked WORLD (same camera), so objects can stand on the scenery at true size */
  fromWorld(x: number, y: number, z: number) {
    this.camera.updateMatrixWorld()
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse)
    v.z += this.d
    return v
  }
  /** screen position (px) of a play-layer point, and how much it is scaled by distance */
  toScreen(v: THREE.Vector3) {
    const k = this.d / Math.max(1, this.d - v.z)
    return { x: this.cw / 2 + v.x * k, y: this.ch / 2 - v.y * k, k }
  }

  /** Compile shaders for these objects now, so nothing stalls the first time they appear (e.g. a cut). */
  precompile(objs: THREE.Object3D[]) {
    const tmp = new THREE.Group()
    for (const o of objs) { tmp.add(o); o.visible = true }
    tmp.position.set(0, 0, -100000)
    this.layer.add(tmp)
    this.layer.updateMatrixWorld(true)
    this.renderer.compile(this.play, this.camera)
    this.layer.remove(tmp)
    for (const o of objs) { tmp.remove(o); o.visible = false }
  }

  render() {
    // adaptive quality: if frames are consistently slow, drop the resolution a bit
    const now = performance.now()
    if (this.lastT) {
      const ratio = this.quality.sample(now-this.lastT,this.dpr)
      if (ratio!==this.dpr) {
        this.dpr=ratio
        this.renderer.setPixelRatio(ratio)
      }
    }
    this.lastT = now
    this.renderer.clear()
    this.renderer.render(this.play, this.camera)
  }

  dispose() {
    this.play.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.() })
    this.renderer.dispose()
  }
}
