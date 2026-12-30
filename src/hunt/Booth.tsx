import { useEffect, useRef, useState } from 'react'
import { openCamera, camErrorKind, type CamError } from '../lib/vision'
import { CameraError } from '../components/CameraScreens'
import { sfx } from '../lib/sfx'

export type Portrait = HTMLCanvasElement
function Preview({ face }: { face: Portrait }) {
  const thumb = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    thumb.current!.getContext('2d')!.drawImage(face, 0, 0, 120, 120)
  }, [face])
  return <canvas width="120" height="120" ref={thumb} />
}
export function Booth({ faces, begin, exit }: { faces: Portrait[]; begin: () => void; exit: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [count, setCount] = useState(faces.length)
  const [rear, flip] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, fail] = useState<CamError>()
  useEffect(() => {
    if (error) return
    let active = true,
      stream: MediaStream | undefined
    const v = video.current!
    function stop() {
      stream?.getTracks().forEach((t) => t.stop())
    }
    async function open() {
      try {
        stream = await openCamera(rear ? 'environment' : 'user')
        if (!active) {
          stop()
          return
        }
        v.srcObject = stream
        await v.play()
        if (active) setReady(true)
      } catch (e) {
        stop()
        if (active) fail((e as { kind?: CamError }).kind ?? camErrorKind(e))
      }
    }
    void open()
    return () => {
      active = false
      stop()
      v.srcObject = null
    }
  }, [rear, error])
  function capture() {
    const v = video.current
    if (!v || !ready || v.readyState < 2 || faces.length >= 3) return
    const face = document.createElement('canvas')
    face.width = face.height = 320
    const g = face.getContext('2d')!
    const side = Math.min(v.videoWidth, v.videoHeight)
    g.beginPath()
    g.arc(160, 160, 160, 0, Math.PI * 2)
    g.clip()
    if (!rear) {
      g.translate(320, 0)
      g.scale(-1, 1)
    }
    g.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, 320, 320)
    faces.push(face)
    setCount(faces.length)
    sfx.sticker()
  }
  function remove(i: number) {
    faces.splice(i, 1)[0].width = 0
    setCount(faces.length)
    sfx.tap()
  }
  if (error) return <CameraError kind={error} onBack={exit} onRetry={() => fail(undefined)} />
  return (
    <div className="faceBooth">
      <div className="faceMirror">
        <video muted playsInline ref={video} style={{ transform: rear ? 'none' : 'scaleX(-1)' }} />
        {!ready && <span>じゅんびちゅう…</span>}
      </div>
      <div className="faceTools">
        <h2>{count === 3 ? '３にん そろった！' : 'まるに かおを あわせてね'}</h2>
        <div className="faceSlots">
          {[0, 1, 2].map((i) =>
            faces[i] ? (
              <button key={i} aria-label={i + 1 + 'ばんを けす'} onClick={() => remove(i)}>
                <Preview face={faces[i]} />
                <b>×</b>
              </button>
            ) : (
              <span key={i}>{i + 1}</span>
            ),
          )}
        </div>
        <div className="faceSnap">
          <button disabled={!ready || count === 3} onClick={capture}>
            📷 {count ? 'もうひとり' : 'とる'}
          </button>
          <button
            disabled={!ready}
            onClick={() => {
              setReady(false)
              flip(!rear)
            }}
          >
            ↻ カメラ
          </button>
        </div>
        <button className="blast" disabled={!count} onClick={begin}>
          ▶ このかおで あそぶ
        </button>
        <small>× で とりなおし。あそぶときは そとの カメラに かわるよ。</small>
      </div>
    </div>
  )
}
