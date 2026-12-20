import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface ChaseView {
  distance: number
  clock: number
  turn: number
  bots: number[]
  swing: number
  reach: number
  aspect: number
}
const gold = 0xffbd39,
  ink = 0x301934,
  red = 0xef233d,
  ivory = 0xfff2d6,
  wood = 0x892a3b,
  peach = 0xffb079
const sides = [-1, 1]
const group = (root: T.Object3D, x = 0, y = 0, z = 0) => {
  const obj = new T.Group()
  root.add(obj)
  obj.position.set(x, y, z)
  return obj
}
// Merge all non-articulated pieces in each local coordinate system into one draw call.
function sculpt(root: T.Object3D, build: (ball: Part, box: Part) => void) {
  const bits: T.BufferGeometry[] = []
  function part(round: boolean): Part {
    return (color, x, y, z, a, b = a, c = a, angle = 0) => {
      const geo = (round ? new T.SphereGeometry(1, 16, 10) : new T.BoxGeometry(2, 2, 2)).toNonIndexed()
      geo.scale(a, b, c)
      geo.rotateZ(angle)
      geo.translate(x, y, z)
      const shade = new T.Color(color),
        rgb = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < rgb.length; i += 3) shade.toArray(rgb, i)
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
      bits.push(geo)
    }
  }
  build(part(true), part(false))
  const mesh = new T.Mesh(
    mergeGeometries(bits),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.63 }),
  )
  root.add(mesh)
  return mesh
}
type Part = (
  color: number,
  x: number,
  y: number,
  z: number,
  a: number,
  b?: number,
  c?: number,
  angle?: number,
) => void
export class DarumaWorld {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(58, 1, 0.025, 65)
  private doll = group(this.scene, 0, 1.28)
  private players: ReturnType<DarumaWorld['runner']>[] = []
  private arms: T.Group[] = []
  constructor() {
    const world = this.scene
    world.add(this.camera)
    world.fog = new T.FogExp2(0xffbba0, 0.046)
    world.add(new T.HemisphereLight(0xfff3ea, 0xf3afbe, 1.7))
    const sun = new T.DirectionalLight(0xffebc2, 2.05)
    sun.position.set(-6, 8, 5)
    world.add(sun)
    const rim = new T.DirectionalLight(0xff9787, 2)
    rim.position.set(3, 3, -5)
    world.add(rim)
    sculpt(world, (o, b) => {
      b(0x70445c, 0, -0.13, 4, 22, 0.1, 24)
      for (let i = -7; i < 22; i++) {
        for (let j = -1; j <= 1; j++) b((i + j) % 2 ? 0xb58386 : 0xd89989, j * 1.42, 0, i, 0.699, 0.027, 0.488)
        for (const s of sides) {
          b(0xffc36a, s * 2.13, 0.03, i, 0.026, 0.022, 0.5)
          b(wood, s * 2.43, 0.34, i, 0.071, 0.37, 0.073)
          b(red, s * 2.43, 0.65, i, 0.1, 0.065, 0.51)
          if (i % 3 === 0) {
            const x = s * 2.44
            b(ink, x, 0.78, i, 0.25, 0.07, 0.24)
            b(0xffc25b, x, 1.11, i, 0.18, 0.29, 0.18)
            for (const k of sides) b(wood, x + k * 0.17, 1.11, i + 0.18, 0.018, 0.28, 0.018)
            b(ink, x, 1.41, i, 0.27, 0.052, 0.26)
            b(wood, x, 1.49, i, 0.19, 0.05, 0.18)
            o(gold, x, 1.61, i, 0.076)
          }
        }
      }
      for (const s of sides) {
        for (let i = 0; i < 8; i++) {
          const z = 16 - 3.65 * i,
            x = s * (3.8 + 0.5 * Math.sin(i))
          b(0x562440, x, 1.87, z, 0.26, 2.1, 0.24, s * 0.14)
          b(0x642744, x - s * 0.43, 2.78, z, 0.135, 1.23, 0.13, s * -0.82)
          for (let j = 0; j < 7; j++)
            o(
              [0xff92af, 0xf44f83, 0xffbbcf, 0xef668e][j % 4],
              x + Math.cos(4 * j) * 1.47,
              3.95 + 0.66 * Math.sin(i + j * 3),
              z + 1.42 * Math.sin(j),
              1.56,
              1,
              1.47,
            )
          o(0x305874, x, 0.34, z, 1.1, 0.75, 2.2)
        }
        b(red, s * 2.35, 2.38, -1.7, 0.22, 2.44, 0.24)
        b(ink, s * 2.35, 0.34, -1.7, 0.27, 0.38, 0.27)
        b(gold, s * 2.35, 3.65, -1.7, 0.25, 0.07, 0.26)
        b(ink, s * 3.73, 5.15, -1.7, 0.68, 0.135, 0.44, s * 0.21)
      }
      b(red, 0, 3.94, -1.7, 3.46, 0.13, 0.18)
      b(red, 0, 4.81, -1.7, 3.98, 0.19, 0.35)
      b(ink, 0, 5.03, -1.7, 4.09, 0.15, 0.46)
      b(ink, 0, 4.38, -1.46, 0.36, 0.46, 0.07)
      b(gold, 0, 4.38, -1.36, 0.2, 0.21, 0.04, 0.78)
      o(ink, 0, 0.07, 0, 1.22, 0.12, 0.92)
      o(gold, 0, 0.23, 0, 1.16, 0.14, 0.9)
    })
    sculpt(this.doll, (o) => {
      o(red, 0, 0, 0, 1.04, 1.12, 0.9)
      o(0xffdf9b, 0, 0.17, 0.52, 0.86, 0.75, 0.413)
      o(ivory, 0, 0.19, 0.58, 0.79, 0.68, 0.375)
      for (const s of sides) {
        o(ink, s * 0.32, 0.27, 0.932, 0.129, 0.161, 0.061)
        o(0xffffff, s * 0.288, 0.319, 0.99, 0.036)
        o(ink, s * 0.36, 0.55, 0.85, 0.29, 0.081, 0.063, s * 0.32)
        o(0xff7454, s * 0.55, 0.014, 0.871, 0.126, 0.069, 0.04)
        o(ink, s * 0.167, -0.025, 0.955, 0.209, 0.048, 0.034, s * -0.22)
        for (let j = 0; j < 3; j++)
          o(gold, s * (0.48 + 0.14 * j), -0.59 + j * 0.12, 0.651, 0.045, 0.158, 0.046, -s * 0.42)
      }
      o(ink, 0, -0.208, 0.89, 0.119, 0.035, 0.034)
      o(gold, 0, -0.65, 0.728, 0.236, 0.235, 0.04)
      o(red, 0, -0.65, 0.76, 0.152, 0.15, 0.04)
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4
        o(gold, 0.38 * Math.cos(a), 0.38 * Math.sin(a), -0.832, 0.275, 0.127, 0.06, a)
      }
      o(0xfff6a1, 0, 0, -0.91, 0.21, 0.21, 0.066)
    })
    for (const s of sides) {
      this.players.push(this.runner(s))
      const hand = group(this.camera)
      sculpt(hand, (o, b) => {
        o(s < 0 ? 0x2474fa : 0xff4758, 0, -0.155, 0.045, 0.073, 0.181, 0.085)
        o(ink, 0, -0.045, 0, 0.078, 0.047, 0.081)
        o(gold, 0, -0.015, 0, 0.078, 0.026, 0.081)
        o(peach, 0, 0.053, 0, 0.067, 0.082, 0.056)
        o(peach, -s * 0.055, 0.056, -0.023, 0.029, 0.062, 0.028, s * -0.51)
        for (let j = 0; j < 4; j++)
          o(peach, (j - 1.5) * 0.029, 0.11, -0.025, 0.018, 0.044 - 0.005 * Math.abs(j - 1), 0.039)
        b(ivory, 0, -0.102, 0.125, 0.032, 0.009, 0.004)
      })
      this.arms.push(hand)
    }
  }
  private runner(s: number) {
    const root = group(this.scene),
      joints: T.Group[] = [],
      color = s < 0 ? 0x00bfbf : 0x9861ff
    sculpt(root, (o, b) => {
      o(0x553657, 0, 0.025, 0, 0.174, 0.016, 0.29)
      o(color, 0, 0.795, 0, 0.224, 0.313, 0.172)
      o(0xffd576, 0, 1.22, 0, 0.269, 0.283, 0.25)
      o(ink, 0, 1.28, 0.035, 0.282, 0.265, 0.259)
      o(color, 0, 1.39, 0, 0.301, 0.224, 0.29)
      o(gold, 0, 1.59, 0, 0.051)
      o(color, 0, 1.38, -0.254, 0.277, 0.035, 0.132)
      b(gold, 0, 0.782, 0.162, 0.121, 0.132, 0.036)
      b(ivory, 0, 0.798, 0.204, 0.052, 0.052, 0.012, 0.78)
      for (const k of sides) o(peach, k * 0.256, 1.21, 0, 0.056)
      if (s > 0) for (const k of sides) o(ink, k * 0.24, 1.21, 0.155, 0.106, 0.13, 0.1)
    })
    for (const k of sides) {
      const arm = group(root, k * 0.209, 0.95),
        leg = group(root, k * 0.1, 0.59)
      sculpt(arm, (o) => {
        o(color, k * 0.038, -0.137, 0, 0.082, 0.215, 0.079)
        o(peach, k * 0.058, -0.31, -0.056, 0.076, 0.092, 0.089)
      })
      sculpt(leg, (o) => {
        o(ink, 0, -0.235, 0, 0.091, 0.279, 0.101)
        o(ivory, 0, -0.472, -0.051, 0.1, 0.088, 0.164)
      })
      joints.push(arm, leg)
    }
    return { root, joints }
  }
  update(v: ChaseView) {
    const { aspect, turn, clock } = v,
      cam = this.camera
    cam.aspect = aspect
    cam.fov = aspect < 0.84 ? 76 : 59
    cam.updateProjectionMatrix()
    const h = Math.tan((cam.fov * Math.PI) / 360) * 0.55,
      w = h * aspect
    cam.position.set(
      0.032 * v.swing,
      1.43 + 0.04 * Math.abs(v.swing),
      12.5 - v.distance * 10.1 + (1 - Math.min(1, aspect)) * 1.32,
    )
    cam.rotation.x = -0.055
    this.doll.rotation.y = Math.PI * (1 - turn)
    this.doll.position.y = 1.36 + 0.05 * Math.sin(clock * 3)
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        bot = this.players[i],
        z = v.bots[i],
        a = z * 4
      bot.root.position.set(
        s * Math.min(1.23, Math.max(0.72, aspect * 1.3)),
        0.04 + 0.048 * Math.abs(Math.sin(a)),
        9.6 - z,
      )
      bot.joints.forEach(
        (joint, j) => (joint.rotation.x = Math.sin(a) * (j < 2 ? 1 : -1) * (j % 2 ? 0.58 : -0.52)),
      )
      const arm = this.arms[i],
        reach = i ? v.reach : 0
      arm.scale.setScalar(Math.min(1, aspect * 1.22))
      arm.position.set(
        s * Math.min(0.36, w * 0.65) * (1 - reach),
        -h * (0.83 - 0.09 * s * v.swing) * (1 - reach) - 0.084 * reach,
        -0.55 - reach * 0.12,
      )
      arm.rotation.set(-0.48 + 0.16 * s * v.swing, 0, s * (0.52 - 0.41 * reach))
    }
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
}
