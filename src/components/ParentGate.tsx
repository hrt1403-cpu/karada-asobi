import { useMemo, useState } from 'react'
import { Modal, tapFx } from './ui'

/** Simple grown-up check (an addition young children can't read/solve yet) before settings. */
export function ParentGate({ onPass, onClose }: { onPass: () => void; onClose: () => void }) {
  const { a, b, opts } = useMemo(() => {
    const a = 6 + Math.floor(Math.random() * 7), b = 5 + Math.floor(Math.random() * 8)
    const ans = a + b
    const set = new Set([ans])
    while (set.size < 4) set.add(ans + Math.floor(Math.random() * 9) - 4)
    return { a, b, opts: [...set].sort(() => Math.random() - 0.5) }
  }, [])
  const [wrong, setWrong] = useState(false)
  return (
    <Modal onClose={onClose}>
      <h2 className="text-2xl font-black">おうちの方へ</h2>
      <p className="mt-1 font-bold text-ink/75">先に進むには、答えを選んでください。</p>
      <p className="my-5 text-center text-5xl font-black tabular-nums">{a} + {b} = ?</p>
      <div className="grid grid-cols-2 gap-3">
        {opts.map(o => (
          <button data-touch key={o} onClick={() => { tapFx(); if (o === a + b) onPass(); else setWrong(true) }}
            className="btn3d rounded-2xl bg-[#EEF3FF] py-4 text-3xl font-black tabular-nums">{o}</button>
        ))}
      </div>
      {wrong && <p className="mt-3 text-center font-bold text-tomato">ちがうみたい。もういちど。</p>}
      <button onClick={onClose} className="mt-4 w-full rounded-2xl py-3 font-black text-ink/70">とじる</button>
    </Modal>
  )
}
