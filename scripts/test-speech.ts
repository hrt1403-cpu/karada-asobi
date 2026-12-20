import assert from 'node:assert/strict'
async function testSpeech() {
  const spoken: string[] = []
  let cancelled = 0
  class Utterance {
    constructor(public text: string) {}
    onend?: () => void
  }
  const synth = {
    getVoices: () => [],
    cancel: () => {
      cancelled++
    },
    speak(u: Utterance) {
      spoken.push(u.text)
      setTimeout(() => u.onend?.(), 60)
    },
  }
  Object.assign(globalThis, {
    window: { speechSynthesis: synth, setTimeout },
    SpeechSynthesisUtterance: Utterance,
  })
  const { speak, stopSpeech } = await import('../src/lib/speech')
  const opts = { lang: 'en' as const, rate: 1, volume: 1, enabled: true }
  await Promise.all(['Pop the red bubbles', 'blue', 'green'].map((text) => speak(text, opts)))
  assert.deepEqual(spoken, ['Pop the red bubbles', 'green'])
  assert.equal(cancelled, 0)
  const playing = speak('one', opts)
  const queued = speak('two', opts)
  stopSpeech()
  await Promise.all([playing, queued])
  assert.equal(cancelled, 1)
  assert.ok(!spoken.includes('two'))
  const clips: string[] = []
  class AudioClip {
    src = ''
    playbackRate = 1
    preservesPitch = false
    onended?: () => void
    onplaying?: () => void
    pause() {}
    async play() {
      clips.push(this.src)
      if (clips.length === 2) throw new Error('unavailable')
      this.onplaying?.()
      setTimeout(() => this.onended?.(), 30)
    }
  }
  Object.assign(globalThis, { Audio: AudioClip })
  const ja = { ...opts, lang: 'ja' as const, rate: 0.9 }
  await speak('頭を触って！', ja)
  assert.deepEqual(clips, ['./voice/ja/034.mp3?v=2'])
  await speak('鼻を触って！', ja)
  assert.equal(spoken.at(-1), '鼻を触って！')
  await speak('頭を触って！', { ...ja, voiceURI: 'parent-choice' })
  assert.equal(spoken.at(-1), '頭を触って！')
  await speak('鼻を触って！', { ...ja, enabled: false })
  assert.equal(clips.length, 2)
  console.log('Speech playback and queue checks passed')
}
void testSpeech()

import { readFileSync } from 'node:fs'
import { narration, spokenJapanese } from '../src/data/narration'
import { ACTIONS, PRAISE_JA_SAY, RETRY_JA } from '../src/data/actions'
import { COLORS, NUMBERS, SHAPES, touchPrompt } from '../src/data/words'

const phrases = [
  ...Object.keys(spokenJapanese),
  ...Object.values(ACTIONS).flatMap((a) => [a.jaSay, a.hint, a.jaWord]),
  ...PRAISE_JA_SAY,
  ...RETRY_JA,
  ...[...COLORS, ...NUMBERS, ...SHAPES].map((w) => touchPrompt(w, 'ja').say),
  ...COLORS.map((w) => w.jaSay + 'の あわを わってね'),
  ...Array.from({ length: 114 }, (_, i) => 35 + i + 'メートル！'),
]
for (const line of phrases) assert.ok(narration[line], line)
assert.equal(narration['金の りんご'], narration['きんの りんご'])
const files = new Set(Object.values(narration))
for (const id of files) {
  const audio = readFileSync('public/voice/ja/' + id + '.mp3')
  assert.ok(audio.length > 2000 && audio.subarray(0, 3).toString() === 'ID3', id)
}
console.log(files.size, 'Japanese voice clips checked')
