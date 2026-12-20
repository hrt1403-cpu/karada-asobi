import type { LM } from './detect'

export type Jumper = { left: number; right: number; hip: number; shoulder: number }
export function jumpLanes(poses: LM[][], mirror: boolean, duo: boolean) {
  const lanes = Array<Jumper | null>(duo ? 2 : 1).fill(null)
  for (const p of poses) {
    if (
      ![11, 12, 23, 24, 27, 28].every(
        (i) => p[i] && (p[i].visibility ?? 1) > 0.55 && p[i].y > 0.01 && p[i].y < 0.99 && p[i].x > 0 && p[i].x < 1,
      )
    )
      continue
    const x = (p[11].x + p[12].x) / 2
    if (duo && Math.abs(x - 0.5) < 0.055) continue
    const i = duo && (mirror ? 1 - x : x) > 0.5 ? 1 : 0
    const j = { left: p[27].y, right: p[28].y, hip: (p[23].y + p[24].y) / 2, shoulder: (p[11].y + p[12].y) / 2 }
    if (!lanes[i] && j.hip > j.shoulder && Math.min(j.left, j.right) - j.shoulder > 0.22) lanes[i] = j
  }
  return lanes
}

// Camera coordinates grow downwards. Compare both ankles and torso to the player's own standing pose.
export class Takeoff {
  private floor?: Jumper
  private previous = -1
  private grounded = 0
  private airborne = false
  private riseAt = -1
  private leftGround = 0
  sample(j: Jumper | null, now: number) {
    if (!j || now - this.previous > 350) {
      this.floor = undefined
      this.airborne = false
      this.grounded = 0
      this.riseAt = -1
    }
    if (!j || now <= this.previous) return false
    const dt = Math.min(100, now - this.previous)
    this.previous = now
    if (!this.floor) {
      this.floor = { ...j }
      return false
    }
    const b = this.floor,
      S = (b.left + b.right) * 0.5 - b.shoulder
    const feet = Math.min(b.left - j.left, b.right - j.right) / S
    const hips = (b.hip - j.hip) / S,
      chest = (b.shoulder - j.shoulder) / S
    if (this.airborne) {
      if (feet < 0.018 && hips < 0.04) {
        this.airborne = false
        this.grounded = 0
        this.riseAt = -1
      } else if (now - this.leftGround > 1200) {
        this.floor = undefined
      }
      return false
    }
    if (feet < 0.018) {
      this.riseAt = -1
      if (Math.abs(b.left - j.left) < 0.045 * S && Math.abs(b.right - j.right) < 0.045 * S) this.grounded += dt
      const a = Math.min(0.2, dt / 650)
      for (const k of ['left', 'right', 'hip', 'shoulder'] as const) {
        if (Math.abs(j[k] - b[k]) < 0.07 * S) b[k] += a * (j[k] - b[k])
      }
      if (feet < -0.14) this.floor = undefined
      return false
    }
    if (this.riseAt < 0) this.riseAt = now
    if (
      this.grounded >= 180 &&
      feet > 0.034 &&
      hips > 0.03 &&
      chest > 0.012 &&
      now - this.riseAt <= 320 &&
      now > this.riseAt
    ) {
      this.airborne = true
      this.leftGround = now
      return true
    }
    if (now - this.riseAt > 600) this.floor = undefined
    return false
  }
}
