// Three.js stage: a 3D "world" scene (sky, ground, trees…) plus a PLAY layer that is attached to the
// camera and aligned with the screen, so 1 play-unit = 1 CSS pixel. Game logic keeps working in screen
// pixels (hand positions come in pixels) while everything is rendered as real 3D.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildWorld, type WorldKind, type WorldHandle } from './worlds'

export class Stage3D {
  renderer: THREE.WebGLRenderer
  world = new THREE.Scene()
  play = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(40, 1, 5, 12000)
  /** children of this group live in screen pixels: x right, y DOWN converted by toPlay() */
  layer = new THREE.Group()
  cw = 1; ch = 1
  private worldH: WorldHandle | null = null
  private t0 = performance.now()

  constructor(canvas: HTMLCanvasElement, kind: WorldKind | null) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: kind === null, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    // Neutral tone mapping keeps fruit colours true (ACES washed reds out to pink)
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.localClippingEnabled = true
    this.renderer.autoClear = false
    if (kind === null) this.renderer.setClearColor(0x000000, 0)

    // the camera looks slightly down over the world; the play layer rides along in front of it
    this.camera.position.set(0, 230, 0)
    this.camera.rotation.x = kind === 'sunset' ? -0.05 : -0.14
    this.world.add(this.camera)
    if (kind) this.worldH = buildWorld(kind, this.world)

    // play scene: own lights + a soft studio environment for glossy fruit / metal reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.play.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.play.environmentIntensity = 0.5
    this.play.add(new THREE.HemisphereLight(0xffffff, 0x8fa37a, 1.2))
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.4)
    sun.position.set(-0.5, 1, 0.9)
    this.play.add(sun)
    this.play.add(this.layer)
  }

  resize(cw: number, ch: number) {
    if (cw === this.cw && ch === this.ch) return
    this.cw = cw; this.ch = ch
    this.renderer.setSize(cw, ch, false)
    this.camera.aspect = cw / ch
    this.camera.updateProjectionMatrix()
    // place the play layer where 1 unit = 1 px
    const d = ch / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.layer.position.set(0, 0, -d)
    this.layer.userData.d = d
  }

  /** screen px -> play-layer coordinates */
  toPlay(x: number, y: number) { return new THREE.Vector3(x - this.cw / 2, this.ch / 2 - y, 0) }

  /** Put the play layer in front of the camera (call before reading world matrices of play objects). */
  syncLayer() {
    this.camera.updateMatrixWorld()
    const d = (this.layer.userData.d as number) ?? 1000
    this.layer.matrixAutoUpdate = false
    this.layer.matrix.copy(this.camera.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0, -d))
    this.layer.matrixWorldNeedsUpdate = true
    this.layer.updateMatrixWorld(true)
  }

  /** advance the world (camera sway, clouds); call once per frame before syncLayer()/render() */
  tick() {
    const t = (performance.now() - this.t0) / 1000
    this.worldH?.tick(t, this.camera)
  }

  render() {
    // the play layer must follow the camera (it is in another scene)
    this.camera.updateMatrixWorld()
    this.layer.matrixAutoUpdate = false
    const d = (this.layer.userData.d as number) ?? 1000
    this.layer.matrix.copy(this.camera.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0, -d))
    this.layer.matrixWorldNeedsUpdate = true
    this.renderer.clear()
    if (this.worldH) this.renderer.render(this.world, this.camera)
    this.renderer.clearDepth()
    this.renderer.render(this.play, this.camera)
  }

  dispose() {
    this.renderer.dispose()
    this.world.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.() })
    this.play.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.() })
  }
}
