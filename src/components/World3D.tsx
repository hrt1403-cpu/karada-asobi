import { useEffect, useRef } from 'react'
import { Stage3D } from '../three/stage'
import type { WorldKind } from '../three/worlds'

/** Animated 3D backdrop (no gameplay objects). Pauses while the tab is hidden. */
export function World3D({ kind }: { kind: WorldKind }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    let stage: Stage3D
    try { stage = new Stage3D(c, kind) } catch { return } // no WebGL: the plain background stays
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) return
      stage.resize(c.clientWidth, c.clientHeight)
      stage.tick()
      stage.render()
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); stage.dispose() }
  }, [kind])
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />
}
