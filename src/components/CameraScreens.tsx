import { Mascot } from './Mascot'
import { BigButton } from './ui'
import type { CamError } from '../lib/vision'
const ERR: Record<CamError, { t: string; d: string }> = {
  insecure: {
    t: 'カメラが つかえない ページです',
    d: 'おうちの方へ：カメラは HTTPS か localhost で開いたページでのみ使えます。HTTPS のURLで開き直してください。',
  },
  unsupported: {
    t: 'この ブラウザでは カメラが つかえないよ',
    d: 'おうちの方へ：Safari / Chrome の最新版でお試しください。アプリ内ブラウザ（LINEなど）では使えないことがあります。',
  },
  denied: {
    t: 'カメラの きょかが ないみたい',
    d: 'おうちの方へ：ブラウザのアドレスバー横の設定、または端末の「設定 > ブラウザ > カメラ」で許可してから、もう一度お試しください。',
  },
  notfound: {
    t: 'カメラが みつからないよ',
    d: 'おうちの方へ：カメラ付きの端末か、カメラが接続されているかご確認ください。',
  },
  busy: {
    t: 'カメラが ほかで つかわれているよ',
    d: 'おうちの方へ：ビデオ通話など、カメラを使っている他のアプリを閉じてください。',
  },
  model: {
    t: 'AIの よみこみに しっぱいしたよ',
    d: 'おうちの方へ：初回はモデル（約5MB）のダウンロードにインターネット接続が必要です。電波の良い場所でもう一度お試しください。',
  },
  unknown: {
    t: 'うまく はじめられなかったよ',
    d: 'おうちの方へ：ページを再読み込みして、もう一度お試しください。',
  },
}

export function CameraError({
  kind,
  onRetry,
  onBack,
}: {
  kind: CamError
  onRetry: () => void
  onBack: () => void
}) {
  const e = ERR[kind]
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#2C3B73] p-5 text-center">
      <div className="max-w-sm">
        <Mascot mood="encourage" size={100} />
        <h2 className="mt-3 text-2xl font-black">{e.t}</h2>
        <p className="mt-2 rounded-2xl bg-white/10 p-3 text-left text-[15px] font-bold leading-relaxed">{e.d}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <BigButton onClick={onRetry} color="#FF5E4D" className="text-xl">
            もういちど
          </BigButton>
          <BigButton onClick={onBack} color="#6B7699" className="text-xl">
            もどる
          </BigButton>
        </div>
      </div>
    </div>
  )
}
