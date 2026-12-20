import { BodyFigure } from './BodyFigure'
import type { ActionId } from '../data/actions'
export function ActionTarget({ action, progress }: { action: ActionId | 'idle'; progress: number }) {
  const ring = 2 * Math.PI * 44
  return (
    <div className="relative grid h-[112px] w-[112px] place-items-center rounded-full bg-white">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="none" stroke="#EEF0F6" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke="#22C3A6"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={ring}
          strokeDashoffset={ring * (1 - progress)}
          style={{ transition: 'stroke-dashoffset .1s' }}
        />
      </svg>
      <BodyFigure action={action} size={70} />
    </div>
  )
}
