import type { Detection } from '@mediapipe/tasks-vision'
export const objects: Record<string, string> = {
  cup: '☕ コップ',
  bottle: '🍶 ボトル',
  chair: '🪑 いす',
  couch: '🛋️ ソファ',
  book: '📕 ほん',
  clock: '🕒 とけい',
  tv: '📺 テレビ',
  laptop: '💻 パソコン',
  mouse: '🖱️ マウス',
  keyboard: '⌨️ キーボード',
  remote: '📺 リモコン',
  backpack: '🎒 リュック',
  umbrella: '☂️ かさ',
  bowl: '🥣 おわん',
  banana: '🍌 バナナ',
  apple: '🍎 りんご',
  orange: '🍊 みかん',
  'teddy bear': '🧸 ぬいぐるみ',
  'potted plant': '🪴 うえき',
  'sports ball': '⚽ ボール',
  vase: '🏺 かびん',
  bed: '🛏️ ベッド',
  'dining table': '🍴 テーブル',
  'cell phone': '📱 スマホ',
  refrigerator: '🧊 れいぞうこ',
}
export const colors = ['🔴 あか', '🔵 あお', '🟢 みどり', '🟡 きいろ']
export type Target = { x: number; y: number; name: string }
export function locate(ds: Detection[], w: number, h: number) {
  const targets: Target[] = []
  const blocked = ds.filter((d) => ['person', 'cat', 'dog', 'bird'].includes(d.categories[0]?.categoryName))
  for (const d of ds) {
    const box = d.boundingBox,
      c = d.categories[0]
    if (!box || !c || !objects[c.categoryName] || c.score < 0.45) continue
    const x = box.originX + box.width / 2,
      y = box.originY + box.height / 2
    if (
      blocked.some(
        ({ boundingBox: b }) =>
          b && x >= b.originX && x <= b.originX + b.width && y >= b.originY && y <= b.originY + b.height,
      )
    )
      continue
    targets.push({ x: x / w, y: y / h, name: objects[c.categoryName] })
  }
  return targets
}
// Find a contiguous patch instead of averaging unrelated objects of the same color.
export function patch(data: Uint8ClampedArray, w: number, h: number, color: number): Target[] {
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < mask.length; i++) {
    const r = data[4 * i],
      g = data[4 * i + 1],
      b = data[4 * i + 2]
    if (Math.max(r, g, b) < 65) continue
    mask[i] = Number(
      color === 0
        ? r > 1.6 * g && r > 1.35 * b
        : color === 1
          ? b > 1.3 * r && b > 1.18 * g
          : color === 2
            ? g > 1.22 * r && g > 1.2 * b
            : r > 1.6 * b && g > 1.6 * b && Math.abs(r - g) < 0.35 * r,
    )
  }
  const queue = new Int32Array(mask.length)
  let best = mask.length * 0.012,
    at = -1
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    let n = 1,
      x = 0,
      y = 0
    queue[0] = i
    mask[i] = 0
    for (let k = 0; k < n; k++) {
      const p = queue[k],
        u = p % w
      x += u
      y += Math.floor(p / w)
      for (const j of [p - w, p + w, u ? p - 1 : -1, u < w - 1 ? p + 1 : -1])
        if (mask[j]) {
          mask[j] = 0
          queue[n++] = j
        }
    }
    if (n <= best) continue
    best = n
    let distance = Infinity
    for (let k = 0; k < n; k++) {
      const p = queue[k],
        d = ((p % w) - x / n) ** 2 + (Math.floor(p / w) - y / n) ** 2
      if (d < distance) {
        distance = d
        at = p
      }
    }
  }
  return at < 0 ? [] : [{ name: colors[color], x: ((at % w) + 0.5) / w, y: (Math.floor(at / w) + 0.5) / h }]
}
