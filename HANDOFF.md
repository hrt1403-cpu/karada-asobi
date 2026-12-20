# 引き継ぎメモ（次に担当するAI・開発者向け）

このリポジトリは、Claude（Anthropic）が持ち主と会話しながら作った子ども向けWebアプリ「からだで えいご！」です。持ち主はプログラミングをしない方なので、作業の結果は**動くURLと、日本語のやさしい説明**で返してください。

- 公開中のURL：https://j6v927pvjg-tech.github.io/karada-asobi/
- 公開方法：GitHub Pages。main ブランチの `/docs` フォルダを配信しています。
- アプリの全体の仕様：`handoff/app-spec.md`（ゼロから作り直すときの指示書。何があるかの一覧としても使えます）
- 紹介動画の仕様：`handoff/promo-video-spec.md`

---

## 1. 絶対に守ること（持ち主の要望）

- カメラの映像は外に送らない・保存しない。姿勢と手の認識は MediaPipe ですべて端末の中で行う。
- 広告、外部へのリンク、ログイン、不要な個人情報の入力は入れない。
- 認識をダミーにしない。正解の判定をランダムにしない。存在しないAPIやライブラリを前提にしない。
- 既存の流行曲、既存のキャラクター、他社のロゴは使わない。曲は、著作権の切れたメロディーを自分で編曲したものか、オリジナル曲にする。
- 子ども（3〜10歳）向けの画面にする。ひらがな中心、大きな文字とボタン。失敗しても減点せず、励ます言葉にする。
- 遊んだときの気持ちよさ（反応の速さ、手の追従、当たったときの演出）を大事にする。重くならないようにする。

## 2. 技術

React 18 + TypeScript + Vite 6 + Tailwind 3 + Framer Motion + `@mediapipe/tasks-vision` 1.4.0（PoseLandmarker lite・HandLandmarker） + three.js。
音声の読み上げは Web Speech API、音楽と効果音は WebAudio でその場で合成しています（音声ファイルはありません）。
保存は localStorage だけです。

```bash
npm install
npm run dev        # http://localhost:5173 （?mock を付けるとテスト用の操作を受け付ける）
npm test           # 判定ロジックの単体テスト（test-detect: 870件 / test-face: 75件）
npm run build      # tsc の型チェックをして dist/ に出力（base: './'）
```

### 公開の手順
1. `npm run build`
2. `docs/` を消して `dist/` の中身を `docs/` にコピーし、`docs/.nojekyll` を置く
3. commit して main に push
4. 1〜2分後に、公開URLが新しい `assets/index-*.js` を読んでいるか確認する

## 3. ファイルの地図

| 場所 | 中身 |
|---|---|
| `src/App.tsx` | 画面の切り替え（Screen 型）。ストア（useStore）で保存データ・設定・go() を配る |
| `src/screens/Game.tsx` | からだあそび（メインゲーム）。カメラ映像と骨格を表示し、体の部位をタッチ |
| `src/lib/detect.ts` | 部位の判定（肩幅 S・顔の幅 E で正規化、FaceAnchor、伸びた指先と手のひらでスコアを付ける）。テストは `scripts/test-*.ts` |
| `src/lib/vision.ts` / `useCameraPose.ts` | MediaPipe の読み込み（GPU が使えなければ CPU）／ミニゲーム用のカメラ・姿勢フック |
| `src/lib/handTrack.ts` | 手の追従（One Euro フィルター、80ms の予測、220ms の見失いは許容） |
| `src/three/stage.ts` | Stage3D。背景の世界は一度だけ描いて CSS 背景にし、遊ぶための層は 1単位=1px。`toPlay`、`toPlayAt`、`toScreen`、`fromWorld` |
| `src/three/worlds.ts` | 背景の世界：meadow、garden、sunset、stadium、concert、ballpark |
| `src/three/fruits.ts` / `props.ts` | 3Dモデル（フルーツと切り口、もぐら、ハンマー、ナイフ、ボール、グローブ、クマ、ゴール、星、しゃぼん玉、野球ボール、バット、ピッチャー） |
| `src/screens/*Game.tsx` | ミニゲーム：Mole（もぐらタッチ）、Slash（スラッシュ）、Keeper（キーパー）、Rhythm（リズム）、Bubble（あわ わり）、HomeRun（ホームラン） |
| `src/screens/SongSelect.tsx`, `src/lib/songs.ts`, `music.ts` | リズムゲームの5曲。曲の定義、編曲、譜面の自動生成。音楽の時計（AudioContext）とゲームの時計を同じにしている |
| `src/lib/mini.ts` | ミニゲームの一覧（MINI_INFO）、保存（saveMini）、シール |
| `src/components/MiniShell.tsx` | ミニゲーム共通の枠（待ち画面、タイマー、終了確認） |
| `src/lib/sfx.ts` | 合成の効果音 |
| `src/data/*` | 言葉（色、数、形、くだもの）、シール、SVG のイラスト |

### 新しいミニゲームを足すとき
`MiniId` と `MINI_INFO`（mini.ts）、シール（data/stickers.ts と components/StickerIcon.tsx）、画面の種類と表示（App.tsx）、メニューのイラスト（MiniSelect.tsx の Art）の4か所に追加します。

## 4. テストの仕組み

- 開発ビルドで `?mock` を付けると、`window.__mockHands = [{id:'R', x, y}]`（画面座標 px）と `window.__mockPose` で手と体を偽装できます。`window.__mini` でゲームの状態を読めます。`window.__forceNext` を使うと、次に出るもの（例：'rainbow'、'gold'）を指定できます。いずれも本番ビルドには含まれません。
- `handoff/e2e-example.py`：Playwright で各ミニゲームを自動で最後まで遊ぶテストの例です（Chrome は SwiftShader で動かします）。
- `handoff/promo-tools/`：紹介動画を作ったスクリプト一式です。
  - `shim.js`：時計を仮想化して1フレームずつ進める
  - `bots.js`：各ゲームの自動プレイ
  - `capture.py`：ゲーム画面を撮る
  - `compose.py`：リビングのイラスト、子ども、文字と合成する

## 5. いまの状態

- 6つのミニゲームとメインゲームは、すべて自動テストで最後まで動くことを確認済みです。
- **まだ確認していないこと**：本物のカメラの前で子どもが遊んだときの手応え（ホームランの当たりやすさ、あわ わりの難しさなど）。持ち主から感想が来たら、そこを調整してください。
- 判定の主な数値：
  - スラッシュ：手の最低速度 max(330px/s, 2.4×肩幅)
  - ホームラン：ボールが届く0.26秒前〜0.18秒後が打てる範囲。飛距離 = 35 + 105 × q^0.7 × (0.6 + 0.4p)（q：タイミングの良さ、p：振りの強さ）
  - リズム：PERFECT ±0.12秒、GREAT ±0.22秒、GOOD ±0.32秒
- 紹介動画（縦・60秒）は作成済みです。ファイルはリポジトリに入れていません（持ち主が持っています）。
