# からだで えいご！ — 体を動かして英語・日本語を覚えるゲーム

▶ 遊ぶ: https://j6v927pvjg-tech.github.io/karada-asobi/ （`docs/` がビルド済みの公開用ファイルです。更新時は `npm run build` 後に `dist/` の中身を `docs/` にコピーします）

3〜6歳向け（7〜10歳も可）。スマホ / タブレットのカメラの前で「Touch your head!」「りょうてを あげてね！」などの指示どおりに体を動かすと、MediaPipe が端末内で姿勢を認識して正解を判定します。

## すぐ遊ぶ（ビルド済み `dist/` を使う）
カメラは **HTTPS または localhost** でしか動きません。

- **Netlify Drop**: https://app.netlify.com/drop に `dist` フォルダをドラッグ → 発行された https URL をスマホで開く
- **GitHub Pages / Cloudflare Pages / Vercel**: `dist` の中身をそのまま公開（相対パスでビルド済みなのでサブパスでも動きます）
- **PCで試す**: `npx vite preview` または `npx serve dist` → http://localhost:… を開く

初回のみ、姿勢認識モデル（約5.5MB）と手の認識モデル（約7.5MB）を Google の公式配布元からダウンロードします。
オフライン/社内配信したい場合は `npm run fetch-model` で `public/models/` に保存してからビルドすると、そちらが優先されます。

## 開発
```
npm install
npm run dev        # http://localhost:5173 （スマホ実機は同一LANの https が必要なため、実機確認は上記の公開方法がおすすめ）
npm test           # 動作判定のユニットテスト（合成した骨格 866 ケース）
npm run build      # dist/ を生成
```
`npm run dev` で `?mock` を付けると、カメラ認識の代わりに `window.__mockPose` のランドマークを使うテスト用モードになります（E2Eテスト用。本番ビルドには含まれません）。

## 構成
React 18 + TypeScript + Vite + Tailwind CSS + Framer Motion + MediaPipe Tasks Vision (Pose Landmarker lite, Hand Landmarker) + Web Speech API + WebAudio + localStorage

| ファイル | 役割 |
|---|---|
| `src/lib/detect.ts` | 判定ロジック（純粋関数）。肩幅S・顔幅Eで正規化、visibility確認、平滑化、保持時間、拍手イベント、しゃがみの自己キャリブレーション、「おしい」判定 |
| `src/lib/vision.ts` | MediaPipe 読み込み（GPU→CPUフォールバック、進捗付きダウンロード）、カメラ起動とエラー分類 |
| `src/lib/game.ts` | 出題順（易→難、苦手な言葉を多めに、間違えた言葉は最後にもう一度）、難易度の自動調整、得点 |
| `src/lib/speech.ts` / `sfx.ts` | 読み上げ（1つずつ順番に再生、iOS対策）/ 効果音（合成音） |
| `src/screens/*` | ホーム、モード選択、ステージ選択、ゲーム、クリア、シール帳、保護者設定 |

## 判定の考え方
- 座標はピクセルに直してから **肩幅・顔幅で割る** → 体格・カメラ距離に依存しない
- 鼻・口・耳・ほっぺは近いので「指先に**一番近い**顔パーツが目標で、かつ十分近い」ときだけ正解。指先は Hand Landmarker の指先、使えない場合は Pose の手首→人差し指を延長して推定
- 「頭を触る」と「手を上げる」は手首の高さで区別（頭に手を置いた状態は挙手にならない）
- 左右は MediaPipe の解剖学的な左右（15=左手首, 16=右手首）で判定。鏡像は表示だけ。イラストも鏡像で描いています
- 0.45〜1秒（片足は1秒）保持で正解、一瞬のブレは無視。拍手は「離す→合わせる」を2回
- 別の動作を1秒以上続けたら「おしい！それは〇〇だよ」と優しく伝え、その言葉は最後にもう一度出題（減点なし）
- 体の一部が映っていないときは「あしまで うつしてね」などを表示

## プライバシー
映像は端末内でのみ処理し、送信・保存しません。広告・外部リンク・ログイン・個人情報入力はありません。進捗とシールは端末の localStorage に保存します。
