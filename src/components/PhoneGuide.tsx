import { useRef, useState } from 'react'
import movie from './phone-guide.mp4'
import poster from './phone-poster.jpg'
import './phoneGuide.css'

export function PhoneGuide({
  rear,
  replay,
  onDemo,
  onStart,
}: {
  rear: boolean
  replay: boolean
  onDemo: () => void
  onStart: () => void
}) {
  const clip = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(true)
  const [failed, setFailed] = useState(false)
  function play() {
    void clip.current?.play().catch(() => setPaused(true))
  }
  return (
    <div className="phoneGuide">
      <div>
        <section>
          <video
            ref={clip}
            src={movie}
            poster={poster}
            autoPlay
            muted
            playsInline
            loop
            aria-label="スマホを台に立ててカメラを押し、1.5〜2メートル離れて両手を上げ、手を振ってスイカを切るお手本"
            onPlaying={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onError={() => setFailed(true)}
          />
          {!failed && (
            <div className="clipControls">
              <button
                aria-label={paused ? 'さいせい' : 'いちじていし'}
                onClick={() => (paused ? play() : clip.current?.pause())}
              >
                {paused ? '▶' : 'Ⅱ'}
              </button>
              <button
                aria-label="さいしょから"
                onClick={() => {
                  if (clip.current) clip.current.currentTime = 0
                  play()
                }}
              >
                ↻
              </button>
            </div>
          )}
          {failed && <p>スマホを たてて はなれよう。かおと りょうてを うつしてね。</p>}
        </section>
        <section>
          {rear && <p>うしろの カメラを じぶんに むけてね</p>}
          <button onClick={onDemo}>▶ {replay ? 'もういちど みる' : 'あそびかたを みる'}</button>
          <button className="cameraGo" onClick={onStart}>
            <svg width="42" height="36" viewBox="0 0 42 36" aria-hidden="true">
              <rect x="1" y="6" width="40" height="28" rx="6" fill="currentColor" />
              <rect x="11" y="1" width="20" height="10" rx="3" fill="currentColor" />
              <circle cx="21" cy="20" r="8" stroke="white" strokeWidth="4" />
            </svg>
            カメラを つける
          </button>
          <p>
            おうちの ひとと「許可」を おしてね。
            <br />
            周りに物がないか確認してください。映像は送信・保存しません。
          </p>
        </section>
      </div>
    </div>
  )
}
