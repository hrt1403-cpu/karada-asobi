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

let token = 0

/** Speak text; resolves when finished (or after a safety timeout). Cancels anything currently speaking. */
export function speak(text: string, o: SpeakOpts): Promise<void> {
  const my = ++token
  if (!synth || !o.enabled || o.volume <= 0) return Promise.resolve()
  synth.cancel()
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = o.lang === 'en' ? 'en-US' : 'ja-JP'
    const v = pickVoice(o.lang, o.voiceURI ?? '')
    if (v) u.voice = v
    u.volume = o.volume
    u.rate = o.rate * (o.lang === 'en' ? 0.95 : 1)
    u.pitch = 1.1
    let done = false
    const finish = () => { if (!done) { done = true; clearTimeout(timer); resolve() } }
    const timer = setTimeout(finish, 1800 + text.length * 140)
    u.onend = finish
    u.onerror = finish
    // Chrome sometimes drops an utterance queued in the same tick as cancel()
    setTimeout(() => { if (my === token) synth.speak(u); else finish() }, 30)
  })
}

export function stopSpeech() { token++; synth?.cancel() }

/** iOS Safari only lets speech start from a user gesture once; call this from the first tap. */
export function unlockSpeech() {
  if (!synth) return
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u) } catch { /* ignore */ }
}
