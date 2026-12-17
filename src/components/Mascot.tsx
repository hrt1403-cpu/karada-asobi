import { motion, useReducedMotion } from 'framer-motion'

export type Mood = 'idle' | 'happy' | 'cheer' | 'think' | 'encourage' | 'wow'

/** "コン" — the original round fox mascot. Pure SVG, expression by mood. */
export function Mascot({ mood = 'idle', size = 120, bounceKey }: { mood?: Mood; size?: number; bounceKey?: number }) {
  const reduce = useReducedMotion()
  const jump = mood === 'happy' || mood === 'cheer' || mood === 'wow'
  const eyes = mood === 'happy' || mood === 'cheer'
    ? <g stroke="#2B2B3A" strokeWidth="5" fill="none" strokeLinecap="round"><path d="M70 92 q10 -12 20 0" /><path d="M110 92 q10 -12 20 0" /></g>
    : mood === 'wow'
      ? <g fill="#2B2B3A"><circle cx="80" cy="92" r="9" /><circle cx="120" cy="92" r="9" /><circle cx="83" cy="88" r="3" fill="#fff" /><circle cx="123" cy="88" r="3" fill="#fff" /></g>
      : mood === 'think'
        ? <g fill="#2B2B3A"><circle cx="80" cy="94" r="6" /><circle cx="120" cy="90" r="6" /></g>
        : <g fill="#2B2B3A"><ellipse cx="80" cy="92" rx="6.5" ry="8" /><ellipse cx="120" cy="92" rx="6.5" ry="8" /><circle cx="82" cy="89" r="2.4" fill="#fff" /><circle cx="122" cy="89" r="2.4" fill="#fff" /></g>
  const mouth = mood === 'happy' || mood === 'cheer' || mood === 'wow'
    ? <path d="M88 118 q12 16 24 0 z" fill="#C2410C" stroke="#2B2B3A" strokeWidth="3" strokeLinejoin="round" />
    : mood === 'think' ? <path d="M92 120 h16" stroke="#2B2B3A" strokeWidth="4" strokeLinecap="round" />
      : <path d="M90 116 q10 9 20 0" stroke="#2B2B3A" strokeWidth="4" fill="none" strokeLinecap="round" />
  const arms = mood === 'cheer' || mood === 'wow'
    ? <g fill="#FF8A3D" stroke="#E0661C" strokeWidth="3"><ellipse cx="34" cy="120" rx="14" ry="22" transform="rotate(35 34 120)" /><ellipse cx="166" cy="120" rx="14" ry="22" transform="rotate(-35 166 120)" /></g>
    : <g fill="#FF8A3D" stroke="#E0661C" strokeWidth="3"><ellipse cx="44" cy="160" rx="12" ry="18" transform="rotate(-20 44 160)" /><ellipse cx="156" cy="160" rx="12" ry="18" transform="rotate(20 156 160)" /></g>
  return (
    <motion.div
      key={bounceKey}
      style={{ width: size, height: size * 1.05 }}
      initial={false}
      animate={reduce ? {} : jump ? { y: [0, -size * 0.35, 0, -size * 0.12, 0], rotate: [0, -6, 6, 0, 0] } : { y: [0, -4, 0] }}
      transition={jump ? { duration: 0.8, ease: 'easeOut' } : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <svg viewBox="0 0 200 210" width="100%" height="100%" aria-label="キツネの コン">
        {/* tail */}
        <path d="M150 170 q50 -10 40 -60 q-10 30 -45 40 z" fill="#FF8A3D" stroke="#E0661C" strokeWidth="3" />
        <path d="M185 118 q2 -8 5 -8 q4 20 -12 24 z" fill="#FFF7EC" />
        {/* body */}
        <ellipse cx="100" cy="168" rx="52" ry="38" fill="#FF8A3D" stroke="#E0661C" strokeWidth="3" />
        <ellipse cx="100" cy="176" rx="30" ry="24" fill="#FFF7EC" />
        {arms}
        {/* ears */}
        <path d="M45 70 L52 12 L92 50 z" fill="#FF8A3D" stroke="#E0661C" strokeWidth="3" strokeLinejoin="round" />
        <path d="M155 70 L148 12 L108 50 z" fill="#FF8A3D" stroke="#E0661C" strokeWidth="3" strokeLinejoin="round" />
        <path d="M58 52 L60 28 L78 46 z" fill="#3A2A2A" />
        <path d="M142 52 L140 28 L122 46 z" fill="#3A2A2A" />
        {/* head */}
        <ellipse cx="100" cy="96" rx="64" ry="54" fill="#FF8A3D" stroke="#E0661C" strokeWidth="3" />
        <path d="M44 108 q56 52 112 0 q-12 38 -56 40 q-44 -2 -56 -40 z" fill="#FFF7EC" />
        <circle cx="62" cy="112" r="10" fill="#FF6B8A" opacity=".45" />
        <circle cx="138" cy="112" r="10" fill="#FF6B8A" opacity=".45" />
        {eyes}
        <ellipse cx="100" cy="106" rx="8" ry="6" fill="#2B2B3A" />
        {mouth}
      </svg>
    </motion.div>
  )
}
