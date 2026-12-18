// Original SVG art as strings, so the same picture can be an <img> in the UI and drawn on the game canvas.

const wrap = (body: string, vb = '0 0 100 100') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`
const OL = 'stroke="#2B2B3A" stroke-width="3" stroke-linejoin="round"'

export const FRUIT_SVG: Record<string, string> = {
  apple: wrap(`<path d="M50 30 C30 18 10 32 14 56 C18 80 36 92 50 86 C64 92 82 80 86 56 C90 32 70 18 50 30 Z" fill="#FF4D4D" ${OL}/><path d="M50 30 Q52 18 58 10" stroke="#6B3E1E" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M56 20 Q72 8 82 18 Q70 30 56 20 Z" fill="#3FBF5A" ${OL}/><ellipse cx="32" cy="46" rx="6" ry="11" fill="#fff" opacity=".45"/>`),
  banana: wrap(`<path d="M18 30 C22 70 54 88 86 72 C90 70 90 64 86 62 C60 70 38 58 30 28 Z" fill="#FFD43B" ${OL}/><path d="M18 30 L14 22 L24 22 Z" fill="#6B4A1E" ${OL}/><path d="M86 62 L92 66 L88 72 Z" fill="#6B4A1E"/><path d="M34 40 C40 58 56 68 76 68" stroke="#E5B800" stroke-width="3" fill="none"/>`),
  grapes: wrap(`${[[38, 34], [56, 34], [30, 50], [48, 50], [66, 50], [38, 66], [56, 66], [47, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#8B5CF6" ${OL}/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#fff" opacity=".5"/>`).join('')}<path d="M48 22 Q50 12 56 6" stroke="#6B3E1E" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M52 18 Q68 6 78 16 Q64 26 52 18Z" fill="#3FBF5A" ${OL}/>`),
  strawberry: wrap(`<path d="M50 92 C26 78 14 54 20 38 C28 22 72 22 80 38 C86 54 74 78 50 92 Z" fill="#FF3B5C" ${OL}/><path d="M30 30 L40 18 L50 28 L60 18 L70 30 L60 34 L50 30 L40 34 Z" fill="#3FBF5A" ${OL}/>${[[36, 46], [50, 44], [64, 46], [42, 60], [58, 60], [50, 74], [32, 58], [68, 58]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3" fill="#FFE27A"/>`).join('')}`),
  orange: wrap(`<circle cx="50" cy="56" r="34" fill="#FF9A1F" ${OL}/><path d="M50 22 Q60 10 74 14 Q66 28 50 22Z" fill="#3FBF5A" ${OL}/><circle cx="50" cy="24" r="3" fill="#6B3E1E"/>${[[38, 46], [60, 42], [66, 64], [42, 70], [52, 58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#E07800"/>`).join('')}<ellipse cx="36" cy="44" rx="6" ry="10" fill="#fff" opacity=".35"/>`),
  peach: wrap(`<path d="M50 28 C24 20 12 46 20 66 C28 86 44 90 50 88 C56 90 72 86 80 66 C88 46 76 20 50 28 Z" fill="#FFB3A7" ${OL}/><path d="M50 30 Q42 56 50 86" stroke="#F08A7E" stroke-width="3" fill="none"/><path d="M50 28 Q36 10 24 16 Q34 32 50 28Z" fill="#3FBF5A" ${OL}/><path d="M50 28 Q62 12 74 18 Q64 32 50 28Z" fill="#3FBF5A" ${OL}/>`),
  lemon: wrap(`<path d="M10 54 C14 30 40 20 60 24 C78 26 88 40 90 50 C86 74 62 84 42 80 C24 78 12 66 10 54 Z" fill="#FFE14D" ${OL}/><path d="M10 54 L4 56 M90 50 L96 48" stroke="#2B2B3A" stroke-width="4" stroke-linecap="round"/><ellipse cx="38" cy="42" rx="10" ry="5" fill="#fff" opacity=".45"/>`),
  watermelon: wrap(`<path d="M8 40 A42 42 0 0 0 92 40 Z" fill="#3BA55C" ${OL}/><path d="M15 40 A35 35 0 0 0 85 40 Z" fill="#FF4D6D"/>${[[34, 52], [50, 62], [66, 52], [42, 48], [58, 48]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.5" ry="4" fill="#2B2B3A"/>`).join('')}<path d="M8 40 H92" stroke="#2B2B3A" stroke-width="3"/>`, '0 10 100 80'),
  golden: wrap(`<path d="M50 30 C30 18 10 32 14 56 C18 80 36 92 50 86 C64 92 82 80 86 56 C90 32 70 18 50 30 Z" fill="#FFC83A" ${OL}/><path d="M50 30 Q52 18 58 10" stroke="#6B3E1E" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M56 20 Q72 8 82 18 Q70 30 56 20 Z" fill="#3FBF5A" ${OL}/><ellipse cx="32" cy="46" rx="6" ry="11" fill="#fff" opacity=".7"/><path d="M70 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#fff"/>`),
  starfruit: wrap(`<defs><linearGradient id="rb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d6d"/><stop offset=".25" stop-color="#ff9f1c"/><stop offset=".45" stop-color="#ffe14d"/><stop offset=".65" stop-color="#3ddc84"/><stop offset=".85" stop-color="#3d8bff"/><stop offset="1" stop-color="#9b5cff"/></linearGradient></defs><path d="M50 6 L62 38 L96 39 L69 59 L79 92 L50 72 L21 92 L31 59 L4 39 L38 38 Z" fill="url(#rb)" ${OL}/>`),
  cherry: wrap(`<path d="M34 64 Q40 30 62 14 M66 64 Q62 34 62 14" stroke="#4E7A27" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M62 14 Q76 6 84 14 Q74 22 62 14Z" fill="#3FBF5A" ${OL}/><circle cx="32" cy="72" r="16" fill="#D7263D" ${OL}/><circle cx="68" cy="72" r="16" fill="#D7263D" ${OL}/><circle cx="27" cy="67" r="4" fill="#fff" opacity=".5"/><circle cx="63" cy="67" r="4" fill="#fff" opacity=".5"/>`),
}

export const SHAPE_SVG: Record<string, string> = {
  circle: wrap(`<circle cx="50" cy="50" r="34" fill="#3D8BFF" ${OL}/>`),
  triangle: wrap(`<path d="M50 14 L88 82 H12 Z" fill="#22C3A6" ${OL}/>`),
  square: wrap(`<rect x="18" y="18" width="64" height="64" rx="6" fill="#FF8A3D" ${OL}/>`),
  star: wrap(`<path d="M50 8 L61 37 L92 38 L67 57 L76 88 L50 70 L24 88 L33 57 L8 38 L39 37 Z" fill="#FFC93C" ${OL}/>`),
  heart: wrap(`<path d="M50 86 C18 64 8 46 16 30 C24 16 44 18 50 32 C56 18 76 16 84 30 C92 46 82 64 50 86 Z" fill="#FF5E7A" ${OL}/>`),
}

const arrow = (rot: number) => wrap(`<g transform="rotate(${rot} 50 50)"><path d="M50 10 L86 50 H64 V88 H36 V50 H14 Z" fill="#3D8BFF" ${OL}/></g>`)
export const DIR_SVG: Record<string, string> = {
  up: arrow(0), right: arrow(90), down: arrow(180), left: arrow(270),
  middle: wrap(`<circle cx="50" cy="50" r="38" fill="#fff" ${OL}/><circle cx="50" cy="50" r="24" fill="#FF5E4D" ${OL}/><circle cx="50" cy="50" r="9" fill="#fff"/>`),
}
export const BALL_SVG = wrap(`<circle cx="50" cy="50" r="40" fill="#fff" ${OL}/><path d="M50 30 L62 39 L58 53 L42 53 L38 39 Z" fill="#1f2433"/><path d="M50 30 V12 M62 39 L80 32 M58 53 L70 70 M42 53 L30 70 M38 39 L20 32" stroke="#1f2433" stroke-width="3"/>`)

export const MOLE_SVG = wrap(`
  <ellipse cx="50" cy="62" rx="34" ry="34" fill="#9A6B4F" stroke="#5E3B28" stroke-width="3"/>
  <ellipse cx="50" cy="72" rx="20" ry="16" fill="#E9C9A8"/>
  <circle cx="38" cy="54" r="5" fill="#2B2B3A"/><circle cx="62" cy="54" r="5" fill="#2B2B3A"/>
  <circle cx="39.5" cy="52.5" r="1.8" fill="#fff"/><circle cx="63.5" cy="52.5" r="1.8" fill="#fff"/>
  <ellipse cx="50" cy="66" rx="7" ry="5" fill="#FF7A9A" stroke="#2B2B3A" stroke-width="2"/>
  <path d="M44 78 q6 5 12 0" stroke="#2B2B3A" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <circle cx="28" cy="68" r="5" fill="#FF8FA3" opacity=".55"/><circle cx="72" cy="68" r="5" fill="#FF8FA3" opacity=".55"/>`)

export const svgUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

const cache = new Map<string, HTMLImageElement>()
/** An <img> for canvas drawing (cached). */
export function svgImage(svg: string): HTMLImageElement {
  let im = cache.get(svg)
  if (!im) { im = new Image(); im.src = svgUrl(svg); cache.set(svg, im) }
  return im
}
