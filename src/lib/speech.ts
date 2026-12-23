import { narration, spokenJapanese } from '../data/narration'
// Shared queue for local narration and Web Speech: one utterance at a time, promise-based so the game can sequence
// prompts and praise without them talking over each other. Falls back silently (the UI shows text).
import type { Lang } from '../data/actions'

let voices: SpeechSynthesisVoice[] = []
const listeners = new Set<() => void>()
const synth: SpeechSynthesis | null =
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null

function refresh() {
  if (!synth) return
  voices = synth.getVoices()
  listeners.forEach((f) => f())
}
if (synth) {
  refresh()
  synth.addEventListener?.('voiceschanged', refresh)
}

export function onVoices(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export function speechSupported() {
  return !!synth
}
export function voicesFor(lang: Lang) {
  const pre = lang === 'en' ? 'en' : 'ja'
  return voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(pre))
}
export function hasVoice(lang: Lang) {
  return (
    (lang === 'ja' && typeof Audio !== 'undefined') ||
    (!!synth && (voices.length === 0 || voicesFor(lang).length > 0))
  )
}

const PREFER: Record<Lang, RegExp[]> = {
  en: [/en-US.*(Samantha|Google US|Aria|Jenny|Ava|Allison)/i, /en-US/i, /en-GB/i, /en/i],
  ja: [
    /Premium|Enhanced|高品質|拡張|Nanami|Natural/i,
    /(Kyoko|O-Ren|Google 日本語|Nanami|Haruka)/i,
    /ja-JP/i,
    /ja/i,
  ],
}

export function pickVoice(lang: Lang, uri: string): SpeechSynthesisVoice | undefined {
  const list = voicesFor(lang)
  if (uri) {
    const v = list.find((v) => v.voiceURI === uri)
    if (v) return v
  }
  for (const re of PREFER[lang]) {
    const v = list.find((v) => re.test(`${v.lang} ${v.name}`))
    if (v) return v
  }
  return list[0]
}

export interface SpeakOpts {
  lang: Lang
  volume: number
  rate: number
  voiceURI?: string
  enabled: boolean
}

type Line = { text: string; options: SpeakOpts; resolve: () => void }
let pending: Line | undefined
let current: Line | undefined
let watchdog: number | undefined
let cancelledAt = -Infinity

// Finish the spoken word. Keep only the newest pending event during a burst of hits.
let player: HTMLAudioElement | undefined
function resetClip() {
  if (!player) return
  player.onended = player.onerror = player.onplaying = null
  player.pause()
}
function playNext() {
  if (current || !pending) return
  const line = (current = pending)
  pending = undefined
  const { text, options: o } = line
  let local = true
  const finish = () => {
    if (current !== line) return
    clearTimeout(watchdog)
    if (local) resetClip()
    current = undefined
    line.resolve()
    setTimeout(playNext, 20)
  }
  function systemVoice() {
    if (current !== line || !local) return
    local = false
    clearTimeout(watchdog)
    resetClip()
    if (!synth) {
      finish()
      return
    }
    try {
      const u = new SpeechSynthesisUtterance(
        o.lang === 'ja' ? (spokenJapanese[text] ?? text.replace(/ +/g, '')) : text,
      )
      u.lang = o.lang === 'en' ? 'en-US' : 'ja-JP'
      const voice = pickVoice(o.lang, o.voiceURI ?? '')
      if (voice) u.voice = voice
      u.volume = o.volume
      u.rate = o.rate * (o.lang === 'en' ? 0.95 : 1)
      u.pitch = o.lang === 'ja' ? 1 : 1.1
      u.onend = u.onerror = finish
      watchdog = window.setTimeout(
        () => {
          if (current !== line) return
          finish()
          cancelledAt = performance.now()
          synth.cancel()
        },
        3500 + (text.length * 210) / Math.max(0.5, u.rate),
      )
      const start = () => {
        if (current !== line) return
        try {
          synth.speak(u)
        } catch {
          finish()
        }
      }
      const delay = cancelledAt + 40 - performance.now()
      if (delay > 0) setTimeout(start, delay)
      else start()
    } catch {
      finish()
    }
  }
  const file = o.lang === 'ja' && !o.voiceURI ? narration[text] : undefined
  if (!file || typeof Audio === 'undefined') {
    systemVoice()
    return
  }
  try {
    const audio = (player ??= new Audio())
    audio.src = (import.meta.env?.DEV ? '/voice/ja/' : './voice/ja/') + file + '.mp3?v=3'
    audio.volume = o.volume
    audio.preservesPitch = true
    audio.playbackRate = o.rate / 0.9
    audio.onended = finish
    audio.onerror = systemVoice
    watchdog = window.setTimeout(systemVoice, 3500)
    audio.onplaying = () => {
      if (current !== line || !local) return
      clearTimeout(watchdog)
      watchdog = window.setTimeout(finish, 12000)
    }
    void audio.play().catch(systemVoice)
  } catch {
    systemVoice()
  }
}

export function speak(text: string, options: SpeakOpts): Promise<void> {
  if (!options.enabled || options.volume <= 0) return Promise.resolve()
  return new Promise((resolve) => {
    pending?.resolve()
    pending = { text, options, resolve }
    playNext()
  })
}

export function stopSpeech() {
  resetClip()
  clearTimeout(watchdog)
  current?.resolve()
  pending?.resolve()
  current = pending = undefined
  cancelledAt = performance.now()
  synth?.cancel()
}

/** iOS Safari only lets speech start from a user gesture once; call this from the first tap. */
export function unlockSpeech() {
  // Reuse the element unlocked by this gesture for later automatic prompts on iOS.
  if (!player && typeof Audio !== 'undefined') {
    try {
      player = new Audio(
        'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==',
      )
      void player.play().catch(() => {})
    } catch {
      /* system voice remains available */
    }
  }
  if (!synth) return
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    synth.speak(u)
  } catch {
    /* ignore */
  }
}
