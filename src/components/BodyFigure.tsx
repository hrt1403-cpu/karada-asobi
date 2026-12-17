import { motion, useReducedMotion } from 'framer-motion'
import type { ActionId } from '../data/actions'

type Pt = [number, number]
interface Fig { lh: Pt; rh: Pt; le?: Pt; re?: Pt; dy?: number; lk?: Pt; rk?: Pt; lf?: Pt; rf?: Pt; mark?: Pt[] }

// Drawn as a MIRROR image, exactly like the child sees themself in the (mirrored) camera:
// the child's RIGHT hand is on the screen's RIGHT. Screen-left = child's left (l*), screen-right = child's right (r*).
const SH_L: Pt = [72, 112], SH_R: Pt = [128, 112]
const FIGS: Record<ActionId | 'idle', Fig> = {
  idle: { lh: [50, 178], rh: [150, 178] },
  head: { lh: [86, 22], rh: [114, 22], le: [52, 60], re: [148, 60], mark: [[100, 26]] },
  nose: { lh: [50, 178], rh: [104, 66], re: [146, 128], mark: [[100, 64]] },
  mouth: { lh: [50, 178], rh: [104, 82], re: [146, 136], mark: [[100, 80]] },
  ears: { lh: [58, 64], rh: [142, 64], le: [40, 108], re: [160, 108], mark: [[62, 62], [138, 62]] },
  cheeks: { lh: [76, 78], rh: [124, 78], le: [56, 124], re: [144, 124], mark: [[80, 74], [120, 74]] },
  shoulders: { lh: [126, 110], rh: [74, 110], le: [92, 138], re: [108, 138], mark: [SH_L, SH_R] },
  tummy: { lh: [92, 158], rh: [108, 158], le: [60, 150], re: [140, 150], mark: [[100, 158]] },
  knees: { lh: [84, 218], rh: [116, 218], le: [66, 170], re: [134, 170], dy: 6, mark: [[84, 220], [116, 220]] },
  rightHand: { lh: [50, 178], rh: [152, 14], re: [146, 64], mark: [[152, 14]] },
  leftHand: { lh: [48, 14], rh: [150, 178], le: [54, 64], mark: [[48, 14]] },
  bothHands: { lh: [48, 14], rh: [152, 14], le: [54, 64], re: [146, 64], mark: [[48, 14], [152, 14]] },
  armsOut: { lh: [8, 110], rh: [192, 110], le: [40, 111], re: [160, 111], mark: [[8, 110], [192, 110]] },
  squat: { lh: [70, 182], rh: [130, 182], dy: 34, lk: [62, 222], rk: [138, 222], lf: [84, 252], rf: [116, 252], mark: [[62, 222], [138, 222]] },
  oneLeg: { lh: [22, 132], rh: [178, 132], le: [44, 122], re: [156, 122], rk: [128, 202], rf: [118, 236], mark: [[128, 202]] },
  clap: { lh: [95, 128], rh: [105, 128], le: [62, 152], re: [138, 152], mark: [[100, 128]] },
}

export function BodyFigure({ action, size = 150, showLabels = false }: { action: ActionId | 'idle'; size?: number; showLabels?: boolean }) {
  const reduce = useReducedMotion()
  const f = FIGS[action]
  const dy = f.dy ?? 0
  const sh = (p: Pt): Pt => [p[0], p[1] + dy]
  const lsh = sh(SH_L), rsh = sh(SH_R)
  const hip: [Pt, Pt] = [[86, 186 + dy], [114, 186 + dy]]
  const lk = f.lk ?? [86, 220], rk = f.rk ?? [114, 220]
  const lf = f.lf ?? [86, 252], rf = f.rf ?? [114, 252]
  const arm = (s: Pt, e: Pt | undefined, h: Pt) => {
    const el = e ?? [(s[0] + h[0]) / 2 + (h[0] < 100 ? -6 : 6), (s[1] + h[1]) / 2]
    return `M${s[0]} ${s[1]} Q${el[0]} ${el[1]} ${h[0]} ${h[1]}`
  }
  const lh = sh(f.lh), rh = sh(f.rh)
  const le = f.le && sh(f.le), re = f.re && sh(f.re)
  return (
    <svg viewBox="-6 -6 212 272" width={size} height={size * 1.28} aria-hidden="true">
      <g stroke="#24325F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* legs */}
        <path d={`M${hip[0][0]} ${hip[0][1]} L${lk[0]} ${lk[1]} L${lf[0]} ${lf[1]}`} stroke="#3D8BFF" strokeWidth="16" fill="none" />
        <path d={`M${hip[1][0]} ${hip[1][1]} L${rk[0]} ${rk[1]} L${rf[0]} ${rf[1]}`} stroke="#3D8BFF" strokeWidth="16" fill="none" />
        <ellipse cx={lf[0] - 4} cy={lf[1] + 4} rx="11" ry="6" fill="#24325F" />
        <ellipse cx={rf[0] + 4} cy={rf[1] + 4} rx="11" ry="6" fill="#24325F" />
        {/* body */}
        <rect x="70" y={104 + dy} width="60" height={86} rx="22" fill="#FFC93C" />
        {/* arms */}
        <path d={arm(lsh, le, lh)} stroke="#FFC93C" strokeWidth="15" fill="none" />
        <path d={arm(rsh, re, rh)} stroke="#FFC93C" strokeWidth="15" fill="none" />
        {/* head */}
        <circle cx="62" cy={62 + dy} r="9" fill="#FFD9BA" />
        <circle cx="138" cy={62 + dy} r="9" fill="#FFD9BA" />
        <circle cx="100" cy={60 + dy} r="38" fill="#FFD9BA" />
        <path d={`M64 ${52 + dy} q36 -48 72 0 q-14 -12 -36 -10 q-22 -2 -36 10z`} fill="#5B3A29" strokeWidth="2" />
        <circle cx="86" cy={60 + dy} r="4" fill="#24325F" stroke="none" />
        <circle cx="114" cy={60 + dy} r="4" fill="#24325F" stroke="none" />
        <circle cx="100" cy={68 + dy} r="3" fill="#E9A27A" stroke="none" />
        <path d={`M92 ${80 + dy} q8 7 16 0`} fill="none" strokeWidth="3" />
        <circle cx="80" cy={74 + dy} r="5" fill="#FF8FA3" opacity=".5" stroke="none" />
        <circle cx="120" cy={74 + dy} r="5" fill="#FF8FA3" opacity=".5" stroke="none" />
        {/* hands */}
        <circle cx={lh[0]} cy={lh[1]} r="10" fill="#FFD9BA" />
        <circle cx={rh[0]} cy={rh[1]} r="10" fill="#FFD9BA" />
      </g>
      {f.mark?.map((m, i) => (
        <motion.circle key={action + i} cx={m[0]} cy={m[1] + (action === 'squat' ? 0 : dy)} r="17" fill="none" stroke="#FF5E4D" strokeWidth="5"
          initial={{ opacity: 0.9, scale: 1 }}
          animate={reduce ? {} : { opacity: [0.95, 0.35, 0.95], scale: [1, 1.25, 1] }}
          transition={{ duration: 1.2, repeat: Infinity }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      ))}
      {showLabels && (
        <g fontSize="15" fontWeight="800" fill="#24325F" fontFamily="inherit">
          <text x="-2" y="258">ひだり</text>
          <text x="164" y="258">みぎ</text>
        </g>
      )}
    </svg>
  )
}
