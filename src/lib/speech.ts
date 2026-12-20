// Web Speech API wrapper: one utterance at a time, promise-based so the game can sequence
// prompts and praise without them talking over each other. Falls back silently (the UI shows text).
import type { Lang } from '../data/actions'

let voices: SpeechSynthesisVoice[] = []
const listeners = new Set<() => void>()
const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null

function refresh() {
  if (!synth) return
  voices = synth.getVoices()
  listeners.forEach(f => f())
}
if (synth) {
  refresh()
  synth.addEventListener?.('voiceschanged', refresh)
}

export function onVoices(f: () => void) { listeners.add(f); return () => { listeners.delete(f) } }
export function speechSupported() { return !!synth }
export function voicesFor(lang: Lang) {
  const pre = lang === 'en' ? 'en' : 'ja'
  return voices.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(pre))
}
export function hasVoice(lang: Lang) { return !!synth && (voices.length === 0 || voicesFor(lang).length > 0) }

const PREFER: Record<Lang, RegExp[]> = {
  en: [/en-US.*(Samantha|Google US|Aria|Jenny|Ava|Allison)/i, /en-US/i, /en-GB/i, /en/i],
  ja: [/(Kyoko|O-Ren|Google 日本語|Nanami|Haruka)/i, /ja-JP/i, /ja/i],
}

export function pickVoice(lang: Lang, uri: string): SpeechSynthesisVoice | undefined {
  const list = voicesFor(lang)
  if (uri) { const v = list.find(v => v.voiceURI === uri); if (v) return v }
  for (const re of PREFER[lang]) {
    const v = list.find(v => re.test(`${v.lang} ${v.name}`))
    if (v) return v
  }
  return list[0]
}

export interface SpeakOpts { lang: Lang; volume: number; rate: number; voiceURI?: string; enabled: boolean }

type Line = {text:string; options:SpeakOpts; resolve:()=>void}
let pending: Line | undefined
let current: Line | undefined
let watchdog: number | undefined
let cancelledAt = -Infinity

// Finish the spoken word. Keep only the newest pending event during a burst of hits.
function playNext(){
  if(!synth || current || !pending) return
  const line=current=pending
  pending=undefined
  const {text,options:o}=line
  const u=new SpeechSynthesisUtterance(text)
  u.lang=o.lang==='en'?'en-US':'ja-JP'
  const voice=pickVoice(o.lang,o.voiceURI??'')
  if(voice) u.voice=voice
  u.volume=o.volume
  u.rate=o.rate*(o.lang === 'en' ? .95 : 1)
  u.pitch=1.1
  const finish=()=>{
    if(current!==line)return
    clearTimeout(watchdog)
    current=undefined
    line.resolve()
    setTimeout(playNext,20)
  }
  u.onend=finish
  u.onerror=finish
  watchdog=window.setTimeout(()=>{
    if(current!==line)return
    finish()
    cancelledAt=performance.now()
    synth.cancel()
  },3500+text.length*210/Math.max(.5,u.rate))
  const start=()=>{
    if(current!==line)return
    try {synth.speak(u)} catch {finish()}
  }
  const delay=cancelledAt+40-performance.now()
  if(delay>0)setTimeout(start,delay)
  else start()
}

export function speak(text:string,options:SpeakOpts):Promise<void>{
  if(!synth || !options.enabled || options.volume<=0)return Promise.resolve()
  return new Promise(resolve=>{
    pending?.resolve()
    pending={text,options,resolve}
    playNext()
  })
}

export function stopSpeech(){
  clearTimeout(watchdog)
  current?.resolve()
  pending?.resolve()
  current=pending=undefined
  cancelledAt=performance.now()
  synth?.cancel()
}

/** iOS Safari only lets speech start from a user gesture once; call this from the first tap. */
export function unlockSpeech() {
  if (!synth) return
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u) } catch { /* ignore */ }
}
