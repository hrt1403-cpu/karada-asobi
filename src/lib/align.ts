import type { LM } from './detect'

export function direction(p: LM[] | undefined, mirror: boolean, aspect: number) {
  const visible = (i:number) => p?.[i] && (p[i].visibility ?? 1) > .5 && p[i].x > 0 && p[i].x < 1 && p[i].y > 0 && p[i].y < 1
  if (!p || ![0,11,12].every(visible)) return 'かおと かたを みせてね'
  const x = ((p[11].x+p[12].x)/2-.5)*(mirror?-1:1)
  const width = Math.abs(p[11].x-p[12].x)*aspect
  if (width > .38 || p[0].y < .09) return 'うしろを みて すこし さがろう'
  if (width < .105) return 'すこし ちかづいてね'
  if (Math.abs(x) > .14) return x < 0 ? 'みぎへ →' : '← ひだりへ'
  if (visible(15) && !visible(16)) return 'みぎてを みせてね'
  if (visible(16) && !visible(15)) return 'ひだりてを みせてね'
  const left = visible(15) && p[15].y < p[11].y
  const right = visible(16) && p[16].y < p[12].y
  if (left && !right) return 'みぎてを あげてね'
  if (right && !left) return 'ひだりてを あげてね'
  return left && right ? '✨ ばっちり！' : 'りょうてを あげてね'
}
