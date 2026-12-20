import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { BigButton, Icon, IconButton, Modal } from '../components/ui'
import { ACTIONS, ALL_ACTIONS, type Lang } from '../data/actions'
import { MODES } from '../data/stages'
import { sfx, setVolume } from '../lib/sfx'
import { onVoices, speak, stopSpeech, speechSupported, voicesFor } from '../lib/speech'
import { emptySave, type Settings as S } from '../lib/storage'

export function Settings() {
  const { go, save, update } = useStore()
  const s = save.settings
  const [, setV] = useState(0)
  const [reset, setReset] = useState(false)
  useEffect(() => onVoices(() => setV(x => x + 1)), [])
  useEffect(() => () => stopSpeech(), [])
  const set = <K extends keyof S>(k: K, v: S[K]) => update(d => ({ ...d, settings: { ...d.settings, [k]: v } }))
  const test = (lang: Lang) => speak(lang === 'en' ? 'Touch your head!' : 'レッドは あか。あかい かんばんは どこかな？', { lang, volume: s.volume, rate: s.rate, enabled: true, voiceURI: lang === 'en' ? s.enVoice : s.jaVoice })

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 py-3 last:border-0">
      <div className="font-black">{label}</div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  )
  const Seg = <T extends string>({ value, opts, onChange }: { value: T; opts: [T, string][]; onChange: (v: T) => void }) => (
    <div className="flex rounded-2xl bg-[#EEF0F6] p-1">
      {opts.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} className={`min-h-[44px] rounded-xl px-3 font-black ${value === v ? 'bg-white shadow' : 'text-ink/60'}`}>{l}</button>
      ))}
    </div>
  )
  const voiceSel = (lang: Lang) => {
    const list = voicesFor(lang)
    const key = lang === 'en' ? 'enVoice' : 'jaVoice'
    return (
      <>
        <select value={s[key]} onChange={e => set(key, e.target.value)} className="min-h-[44px] max-w-[190px] rounded-xl border-2 border-ink/10 bg-white px-2 text-base font-bold">
          <option value="">{lang==='ja'?'アプリの声（おすすめ）':'自動'}</option>
          {list.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
        </select>
        <button onClick={() => void test(lang)} className="grid h-11 w-11 place-items-center rounded-xl bg-sky text-white" aria-label={lang==='ja'?'日本語を試聴':'英語を試聴'}>{Icon.speaker(22)}</button>
      </>
    )
  }

  const recent = [...save.history].reverse().slice(0, 8)
  return (
    <div className="safe min-h-[100dvh] bg-[#EEF3FF]">
      <div className="mx-auto max-w-2xl pb-10">
        <header className="flex items-center gap-3">
          <IconButton label="もどる" onClick={() => go({ name: 'home' })}><span className="text-ink">{Icon.back()}</span></IconButton>
          <div><h1 className="text-[28px] font-black leading-none">保護者向け設定</h1><div className="mt-1 text-sm font-bold text-ink/60">お子さまが誤って変更しないよう、計算問題で保護しています</div></div>
        </header>

        <section className="mt-5 rounded-[26px] bg-white p-4">
          <h2 className="text-lg font-black text-sky">音</h2>
          <Row label={`音量 ${Math.round(s.volume * 100)}%`}>
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={e => { const v = +e.target.value; set('volume', v); setVolume(v) }} onPointerUp={() => sfx.coin()} className="w-44" />
          </Row>
          <Row label="読み上げ音声">
            <Seg value={s.voice ? 'on' : 'off'} opts={[['on', 'オン'], ['off', 'オフ']]} onChange={v => set('voice', v === 'on')} />
          </Row>
          <Row label="話す速さ">
            <Seg value={String(s.rate)} opts={[['0.75', 'ゆっくり'], ['0.9', 'ふつう'], ['1.05', 'はやめ']]} onChange={v => set('rate', +v)} />
          </Row>
          <Row label="英語の声">{voiceSel('en')}</Row>
          <Row label="日本語の声">{voiceSel('ja')}</Row>
          {!speechSupported() && <p className="text-sm font-bold text-tomato">英語の読み上げには端末の音声が必要です。</p>}
          {speechSupported() && voicesFor('en').length + voicesFor('ja').length === 0 && <p className="text-sm font-bold text-ink/60">端末の音声が見つからなくても、日本語はアプリの声で再生できます。</p>}
        </section>

        <section className="mt-4 rounded-[26px] bg-white p-4">
          <h2 className="text-lg font-black text-sky">カメラと判定</h2>
          <Row label="使うカメラ">
            <Seg value={s.facing} opts={[['user', '前面'], ['environment', '背面']]} onChange={v => set('facing', v)} />
          </Row>
          <Row label="ミニゲームの画面">
            <Seg value={s.view} opts={[['game', '3Dの世界'], ['camera', 'カメラ映像']]} onChange={v => set('view', v)} />
          </Row>
          <Row label="からだあそびで骨格の線を表示">
            <Seg value={s.skeleton ? 'on' : 'off'} opts={[['on', '表示'], ['off', '非表示']]} onChange={v => set('skeleton', v === 'on')} />
          </Row>
          <Row label="判定のきびしさ">
            <Seg value={s.sensitivity} opts={[['easy', 'やさしい'], ['normal', 'ふつう']]} onChange={v => set('sensitivity', v)} />
          </Row>
          <p className="pt-2 text-sm font-bold leading-relaxed text-ink/65">端末を立てかけ、1.5〜2m ほど離れて全身が映ると「ひざ」「しゃがむ」「かたあし」も判定できます。映像は端末内（MediaPipe）でのみ処理し、送信・保存はしません。</p>
        </section>

        <section className="mt-4 rounded-[26px] bg-white p-4">
          <h2 className="text-lg font-black text-sky">学習の進み具合</h2>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-[#FFF6DF] p-2"><div className="text-2xl font-black tabular-nums">{save.points}</div><div className="text-xs font-bold">ポイント</div></div>
            <div className="rounded-2xl bg-[#FFF6DF] p-2"><div className="text-2xl font-black tabular-nums">{save.plays}</div><div className="text-xs font-bold">プレイ回数</div></div>
            <div className="rounded-2xl bg-[#FFF6DF] p-2"><div className="text-2xl font-black tabular-nums">{save.stickers.length}</div><div className="text-xs font-bold">シール</div></div>
          </div>
          <div className="mt-2 text-sm font-bold text-ink/70">クリア：{MODES.map(m => `${m.en} ${Math.min(5, save.unlocked[m.id] - 1)}/5`).join('　')}</div>
          <table className="mt-3 w-full text-left text-[15px]">
            <thead><tr className="text-ink/60"><th className="py-1">ことば</th><th>英語 ○/もう一度</th><th>日本語 ○/もう一度</th></tr></thead>
            <tbody>
              {ALL_ACTIONS.map(a => {
                const m = save.mastery[a]
                const cell = (l: Lang) => { const x = m?.[l]; return x ? <span className={x.m > x.c / 2 ? 'text-tomato font-black' : ''}>{x.c} / {x.m}</span> : <span className="text-ink/30">—</span> }
                return <tr key={a} className="border-t border-ink/10"><td className="py-1.5 font-black">{ACTIONS[a].enWord}・{ACTIONS[a].jaWord}</td><td className="tabular-nums">{cell('en')}</td><td className="tabular-nums">{cell('ja')}</td></tr>
              })}
            </tbody>
          </table>
          <p className="mt-1 text-xs font-bold text-ink/55">赤字は何度か挑戦した言葉です。次回以降、自動的に多めに出題されます。</p>
          {recent.length > 0 && (
            <div className="mt-3">
              <div className="font-black">最近のプレイ</div>
              {recent.map(h => (
                <div key={h.at} className="flex justify-between border-t border-ink/10 py-1.5 text-sm font-bold">
                  <span>{new Date(h.at).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })} {MODES.find(m => m.id === h.mode)?.en} STAGE {h.stage}</span>
                  <span className="tabular-nums">正解 {h.correct}・もう一度 {h.misses}・{h.score}pt</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-4 rounded-[26px] bg-white p-4">
          <h2 className="text-lg font-black text-tomato">リセット</h2>
          <p className="text-sm font-bold text-ink/65">ポイント・シール・進み具合をすべて消します（設定は残ります）。</p>
          <button onClick={() => setReset(true)} className="mt-3 min-h-[48px] rounded-2xl border-2 border-tomato px-5 font-black text-tomato">データをリセット</button>
        </section>
      </div>
      {reset && (
        <Modal onClose={() => setReset(false)}>
          <h2 className="text-xl font-black">本当にリセットしますか？</h2>
          <p className="mt-2 font-bold text-ink/70">集めたシールやポイントは元に戻せません。</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <BigButton onClick={() => setReset(false)} color="#6B7699" className="text-lg">やめる</BigButton>
            <BigButton onClick={() => { update(d => ({ ...emptySave(), settings: d.settings })); setReset(false) }} color="#FF5E4D" className="text-lg">リセット</BigButton>
          </div>
        </Modal>
      )}
    </div>
  )
}
