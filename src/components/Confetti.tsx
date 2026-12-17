import { motion, useReducedMotion } from 'framer-motion'
import { useMemo } from 'react'

const COLORS = ['#FF5E4D', '#FFC93C', '#22C3A6', '#3D8BFF', '#8B6CFF', '#FF8FB8']

/** Short burst of stars + confetti from the centre. Re-mount (key) to replay. */
export function Confetti({ count = 34 }: { count?: number }) {
  const reduce = useReducedMotion()
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4
    const d = 140 + Math.random() * 220
    return { x: Math.cos(a) * d, y: Math.sin(a) * d - 80, r: Math.random() * 540 - 270, c: COLORS[i % COLORS.length], star: i % 3 === 0, s: 12 + Math.random() * 14 }
  }), [count])
  if (reduce) return null
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
      {bits.map((b, i) => (
        <motion.div key={i} className="absolute" style={{ width: b.s, height: b.s }}
          initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 160], scale: 1, opacity: [1, 1, 0], rotate: b.r }}
          transition={{ duration: 1.3, ease: 'easeOut' }}>
          {b.star
            ? <svg viewBox="0 0 20 20" width="100%" height="100%"><path d="M10 0 L12.6 7 L20 7.4 L14.2 12 L16.2 19.4 L10 15.2 L3.8 19.4 L5.8 12 L0 7.4 L7.4 7 Z" fill={b.c} /></svg>
            : <div style={{ width: '100%', height: '55%', background: b.c, borderRadius: 3 }} />}
        </motion.div>
      ))}
    </div>
  )
}
