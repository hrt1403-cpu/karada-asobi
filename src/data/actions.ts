export type ActionId =
  | 'head' | 'nose' | 'mouth' | 'ears' | 'cheeks' | 'shoulders' | 'tummy' | 'knees'
  | 'rightHand' | 'leftHand' | 'bothHands' | 'armsOut' | 'squat' | 'oneLeg' | 'clap'

export type Lang = 'en' | 'ja'

export interface ActionDef {
  id: ActionId
  /** English instruction (spoken + shown) */
  en: string
  /** English key word */
  enWord: string
  /** Japanese for speech synthesis (kanji reads more naturally) */
  jaSay: string
  /** Japanese for display (hiragana so pre-readers' parents and early readers can follow) */
  jaShow: string
  /** Japanese key word */
  jaWord: string
  /** needs the lower body in frame */
  needsLegs?: boolean
  /** fine face-touch: Hand Landmarker is used for fingertip precision */
  fine?: boolean
  /** seconds the pose must be held */
  hold: number
  /** gentle hint (Japanese, spoken on hint) */
  hint: string
}

export const ACTIONS: Record<ActionId, ActionDef> = {
  head: { id: 'head', en: 'Touch your head!', enWord: 'head', jaSay: '頭を触って！', jaShow: 'あたまを さわってね！', jaWord: 'あたま', hold: 0.45, hint: 'てを あたまの うえに のせてみよう' },
  nose: { id: 'nose', en: 'Touch your nose!', enWord: 'nose', jaSay: '鼻を触って！', jaShow: 'はなを さわってね！', jaWord: 'はな', fine: true, hold: 0.45, hint: 'ゆびで おはなを ちょんって さわってね' },
  mouth: { id: 'mouth', en: 'Touch your mouth!', enWord: 'mouth', jaSay: '口を触って！', jaShow: 'くちを さわってね！', jaWord: 'くち', fine: true, hold: 0.45, hint: 'ゆびで おくちを さわってね' },
  ears: { id: 'ears', en: 'Touch your ears!', enWord: 'ears', jaSay: '耳を触って！', jaShow: 'みみを さわってね！', jaWord: 'みみ', fine: true, hold: 0.45, hint: 'かおの よこの おみみを さわってね' },
  cheeks: { id: 'cheeks', en: 'Touch your cheeks!', enWord: 'cheeks', jaSay: 'ほっぺを触って！', jaShow: 'ほっぺを さわってね！', jaWord: 'ほっぺ', fine: true, hold: 0.45, hint: 'りょうてで ほっぺを はさんでみよう' },
  shoulders: { id: 'shoulders', en: 'Touch your shoulders!', enWord: 'shoulders', jaSay: '肩を触って！', jaShow: 'かたを さわってね！', jaWord: 'かた', hold: 0.5, hint: 'くびの よこの かたに てを のせてね' },
  tummy: { id: 'tummy', en: 'Touch your tummy!', enWord: 'tummy', jaSay: 'お腹を触って！', jaShow: 'おなかを さわってね！', jaWord: 'おなか', hold: 0.5, hint: 'おへその あたりを なでなで してみよう' },
  knees: { id: 'knees', en: 'Touch your knees!', enWord: 'knees', jaSay: '膝を触って！', jaShow: 'ひざを さわってね！', jaWord: 'ひざ', needsLegs: true, hold: 0.5, hint: 'すこし かがんで ひざに てを のせてね' },
  rightHand: { id: 'rightHand', en: 'Raise your right hand!', enWord: 'right hand', jaSay: '右手を上げて！', jaShow: 'みぎてを あげてね！', jaWord: 'みぎて', hold: 0.45, hint: 'おはしを もつ ほうの てが みぎてだよ' },
  leftHand: { id: 'leftHand', en: 'Raise your left hand!', enWord: 'left hand', jaSay: '左手を上げて！', jaShow: 'ひだりてを あげてね！', jaWord: 'ひだりて', hold: 0.45, hint: 'おちゃわんを もつ ほうの てが ひだりてだよ' },
  bothHands: { id: 'bothHands', en: 'Raise both hands!', enWord: 'both hands', jaSay: '両手を上げて！', jaShow: 'りょうてを あげてね！', jaWord: 'りょうて', hold: 0.45, hint: 'ばんざーい！ って してみよう' },
  armsOut: { id: 'armsOut', en: 'Spread your arms!', enWord: 'spread', jaSay: '両手を広げて！', jaShow: 'りょうてを ひろげてね！', jaWord: 'ひろげる', hold: 0.6, hint: 'ひこうきみたいに よこに ぴーんと のばそう' },
  squat: { id: 'squat', en: 'Squat down!', enWord: 'squat', jaSay: 'しゃがんで！', jaShow: 'しゃがんでね！', jaWord: 'しゃがむ', needsLegs: true, hold: 0.5, hint: 'ひざを まげて ちいさく なってみよう' },
  oneLeg: { id: 'oneLeg', en: 'Stand on one leg!', enWord: 'one leg', jaSay: '片足で立って！', jaShow: 'かたあしで たってね！', jaWord: 'かたあし', needsLegs: true, hold: 1.0, hint: 'フラミンゴみたいに かたほうの あしを あげよう' },
  clap: { id: 'clap', en: 'Clap your hands!', enWord: 'clap', jaSay: '手を叩いて！', jaShow: 'てを たたいてね！', jaWord: 'たたく', hold: 0, hint: 'パン！パン！と 2かい たたいてね' },
}

export const ALL_ACTIONS = Object.keys(ACTIONS) as ActionId[]

export const PRAISE_EN = ['Amazing!', 'Perfect!', 'Great job!', 'Super!', 'Wonderful!', 'You did it!']
export const PRAISE_JA = ['すごい！できたね！', 'やったね！', 'じょうず！', 'かんぺき！', 'さすが！']
export const PRAISE_JA_SAY = ['すごい！できたね！', 'やったね！', '上手！', '完璧！', 'さすが！']
export const RETRY_EN = ["Let's try again!", 'Almost!', 'Nice try!']
export const RETRY_JA = ['おしい！もう いっかい やってみよう！', 'だいじょうぶ、もう いっかい！']
