import { useEffect, useRef, useState } from 'react'
import { useStore } from '../session'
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
  const { voice, volume } = useStore().save.settings
  const [silent, setSilent] = useState(!voice || !volume)
  useEffect(() => {
    const video = clip.current
    if (!video) return
    video.volume = volume
    video.muted = !voice || !volume
    let active = true
    void video.play().catch((error) => {
      if (!active || error.name !== 'NotAllowedError') return
      video.muted = true
      setSilent(true)
      void video.play().catch(() => setPaused(true))
    })
    return () => {
      active = false
      video.pause()
    }
  }, [voice, volume])

  function toggleSound() {
    const video = clip.current
    if (!video) return
    video.muted = !video.muted
    setSilent(video.muted)
    if (!video.muted) {
      video.currentTime = 0
      play()
    }
  }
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
            playsInline
            loop
            aria-label="スマホを台に立ててはじめるを押し、1.5〜2メートル離れて両手を上げ、手を振ってスイカを切るお手本"
            onPlaying={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onError={() => setFailed(true)}
          />
          {!failed && (
            <div className="clipControls">
              {volume > 0 && (
                <button aria-label={silent ? 'おとを だす' : 'おとを けす'} onClick={toggleSound}>
                  {silent ? '🔇' : '🔊'}
                </button>
              )}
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
            はじめる
          </button>
          <p>
            おうちの ひとと カメラを「許可」してね。
            <br />
            周りに物がないか確認してください。映像は送信・保存しません。
          </p>
        </section>
      </div>
    </div>
  )
}
