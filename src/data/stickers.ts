export interface StickerDef { id: string; name: string; how: string }

export const STICKERS: StickerDef[] = [
  { id: 'head', name: 'あたま', how: 'ステージ1を クリア' },
  { id: 'bear', name: 'くま', how: 'ステージ2を クリア' },
  { id: 'rabbit', name: 'うさぎ', how: 'ステージ3を クリア' },
  { id: 'star', name: 'ほし', how: 'ステージ4を クリア' },
  { id: 'crown', name: 'おうかん', how: 'ステージ5を クリア' },
  { id: 'heart', name: 'ハート', how: 'まちがい なしで クリア' },
  { id: 'rainbow', name: 'にじ', how: '5かい れんぞく せいかい' },
  { id: 'rocket', name: 'ロケット', how: 'えいごモードを ぜんぶ クリア' },
  { id: 'sun', name: 'おひさま', how: 'にほんごモードを ぜんぶ クリア' },
  { id: 'trophy', name: 'トロフィー', how: 'ミックスモードを ぜんぶ クリア' },
  { id: 'flower', name: 'おはな', how: '10かい あそぶ' },
  { id: 'medal', name: 'メダル', how: '1000ポイント あつめる' },
  { id: 'mole', name: 'もぐら', how: 'もぐらタッチを クリア' },
  { id: 'watermelon', name: 'すいか', how: 'ことばスラッシュを クリア' },
  { id: 'ball', name: 'ボール', how: 'シュートキーパーを クリア' },
  {id:'flight',name:'そらの パイロット',how:'そらの ほしあつめを クリア'},
  {id:'reef',name:'うみの たんけんか',how:'さんごの たからさがしを クリア'},
  { id: 'bubble', name: 'しゃぼんだま', how: 'あわ わりを クリア' },
  { id: 'bat', name: 'バット', how: 'ホームランを クリア' },
  { id: 'note', name: 'おんぷ', how: 'リズムスターを クリア' },
]
