import type { ReactNode } from 'react'
import { sfx, unlockAudio } from '../lib/sfx'
import { unlockSpeech } from '../lib/speech'

let unlocked = false
/** first tap anywhere unlocks WebAudio + speech on iOS */
export function tapFx() {
  if (!unlocked) { unlocked = true; unlockAudio(); unlockSpeech() }
  sfx.tap()
}

export function BigButton({ children, onClick, color = '#3D8BFF', className = '', label }: { children: ReactNode; onClick: () => void; color?: string; className?: string; label?: string }) {
  return (
    <button aria-label={label} onClick={() => { tapFx(); onClick() }}
      className={`btn3d rounded-[28px] px-6 py-4 text-white font-black ${className}`} style={{ background: color }}>
      {children}
    </button>
  )
}

export function IconButton({ children, onClick, label, className = '', color = '#fff' }: { children: ReactNode; onClick: () => void; label: string; className?: string; color?: string }) {
  return (
    <button aria-label={label} title={label} onClick={() => { tapFx(); onClick() }}
      className={`btn3d grid place-items-center rounded-2xl w-14 h-14 ${className}`} style={{ background: color }}>
      {children}
    </button>
  )
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
export const Icon = {
  back: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M19 7 L10 16 L19 25" {...P} strokeWidth={4} /></svg>,
  home: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M5 15 L16 6 L27 15 M9 13 V26 H23 V13" {...P} /></svg>,
  gear: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32"><circle cx="16" cy="16" r="5" {...P} /><path d="M16 3v5M16 24v5M3 16h5M24 16h5M6.8 6.8l3.5 3.5M21.7 21.7l3.5 3.5M6.8 25.2l3.5-3.5M21.7 10.3l3.5-3.5" {...P} /></svg>,
  speaker: (s = 30) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" {...P} fill="currentColor" /><path d="M21 11 q4 5 0 10 M24.5 8 q7 8 0 16" {...P} /></svg>,
  bulb: (s = 30) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M11 20 C7 17 7 9 12 6.5 C16 4.5 22 5.5 23.5 11 C24.5 15 22 18 21 20 Z" {...P} fill="currentColor" fillOpacity=".25" /><path d="M12 24 H20 M13 28 H19" {...P} /></svg>,
  next: (s = 30) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M7 7 L18 16 L7 25 Z M20 7 V25" {...P} fill="currentColor" /></svg>,
  lock: (s = 26) => <svg width={s} height={s} viewBox="0 0 32 32"><rect x="7" y="14" width="18" height="13" rx="3" fill="currentColor" /><path d="M11 14 V10 a5 5 0 0 1 10 0 V14" {...P} /></svg>,
  star: (s = 22, on = true) => <svg width={s} height={s} viewBox="0 0 20 20"><path d="M10 1 L12.6 7 L19 7.4 L14 11.6 L15.8 18.4 L10 14.6 L4.2 18.4 L6 11.6 L1 7.4 L7.4 7 Z" fill={on ? '#FFC93C' : '#E3E5EE'} stroke={on ? '#E5A400' : '#CDD0DC'} strokeWidth="1.2" strokeLinejoin="round" /></svg>,
  book: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M6 6 H14 a2 2 0 0 1 2 2 V26 a2 2 0 0 0 -2 -2 H6 Z M26 6 H18 a2 2 0 0 0 -2 2 V26 a2 2 0 0 1 2 -2 H26 Z" {...P} /></svg>,
  play: (s = 30) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M10 6 L26 16 L10 26 Z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /></svg>,
  retry: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M25 16 a9 9 0 1 1 -3 -6.7 M23 4 V10 H17" {...P} /></svg>,
  camera: (s = 40) => <svg width={s} height={s} viewBox="0 0 40 40"><rect x="4" y="11" width="32" height="22" rx="6" fill="currentColor" /><path d="M14 11 L17 6 H23 L26 11" fill="currentColor" /><circle cx="20" cy="22" r="7" fill="#fff" /><circle cx="20" cy="22" r="4" fill="currentColor" /></svg>,
  mute: (s = 20) => <svg width={s} height={s} viewBox="0 0 32 32"><path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" fill="currentColor" /><path d="M21 12 L29 20 M29 12 L21 20" {...P} /></svg>,
}

export function Modal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(36,50,95,.45)] p-5" onClick={onClose}>
      <div className="w-full max-w-md rounded-[32px] bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  )
}
