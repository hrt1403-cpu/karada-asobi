import assert from 'node:assert/strict'
async function testSpeech() {
  const spoken:string[]=[]
  let cancelled=0
  class Utterance {
    constructor(public text:string) {}
    onend?:()=>void
  }
  const synth={
    getVoices:()=>[],cancel:()=>{ cancelled++ },
    speak(u:Utterance) { spoken.push(u.text);setTimeout(()=>u.onend?.(),60) },
  }
  Object.assign(globalThis,{window:{speechSynthesis:synth,setTimeout},SpeechSynthesisUtterance:Utterance})
  const {speak,stopSpeech}=await import('../src/lib/speech')
  const opts={lang:'en' as const,rate:1,volume:1,enabled:true}
  await Promise.all(['Pop the red bubbles','blue','green'].map(text=>speak(text,opts)))
  assert.deepEqual(spoken,['Pop the red bubbles','green'])
  assert.equal(cancelled,0)
  const playing=speak('one',opts)
  const queued=speak('two',opts)
  stopSpeech()
  await Promise.all([playing,queued])
  assert.equal(cancelled,1)
  assert.ok(!spoken.includes('two'))
  console.log('Speech playback and queue checks passed')
}
void testSpeech()
