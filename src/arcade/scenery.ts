export const parks = {
  hoops: ['#752d95', '#ffae56', '#ef5025', '#ffdf58', 'サンセット コート'],
  racer: ['#0e0632', '#492c9c', '#5237de', '#ffdf58', 'オーロラ かいどう'],
  boxing: ['#100835', '#633aa9', '#26145c', '#ffcd37', 'ほしぞら リング'],
  daruma: ['#603894', '#ffaf72', '#531339', '#ffe29b', 'さくらの さんどう'],
  jump: ['#096bea', '#63eaff', '#113c91', '#ffdf31', 'にじいろ スタジアム'],
  kick: ['#2755cd', '#f8d965', '#112968', '#adff75', 'そらの サッカーじょう'],
  ski: ['#2149a6', '#8bfbef', '#173576', '#ffda78', 'ほしふる ゲレンデ'],
  picnic: ['#3bbadb', '#fff5ac', '#226047', '#ffec82', 'おやつの おか'],
  pop: ['#7657ec', '#ffb3af', '#702c84', '#a0faf9', 'ゆめの そら'],

  mole: ['#157e89', '#c4f883', '#104e56', '#ffe564', 'きのこの もり'],
  slash: ['#5c39ac', '#ff996d', '#50202c', '#ffe157', 'くだもの どうじょう'],
  keeper: ['#4765cb', '#75f2ff', '#214da1', '#6cfff1', 'こおりの スタジアム'],
  rhythm: ['#130c45', '#8425b7', '#150d43', '#ff89e8', 'ぎんが ライブ'],
  bubble: ['#22dacf', '#0968b6', '#152477', '#83fff0', 'うみの おしろ'],
  homerun: ['#f24d5d', '#ffda77', '#882f41', '#fff08b', 'ゆうやけ ボールパーク'],
} as const
export type Park = keyof typeof parks
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const dot = (x: number, y: number, r: number, c: string) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
const path = (d: string, c: string) => '<path d="' + d + '" fill="' + c + '"/>'
const group = (x: number, y: number, scale: number, art: string) =>
  '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' + art + '</g>'
const star = '<path d="M0 -12Q2 -1 9 0Q2 1 0 12Q-2 1 -9 0Q-2 -1 0 -12" fill="#fff"/>'
const hill = (c: string, y: number, r: number) =>
  path(
    'M0 900' +
      repeat(61, (i) => ' L' + i * 20 + ' ' + (y + r * Math.sin(i * 0.28) + Math.cos(i * 0.55) * r * 0.4)) +
      'V900Z',
    c,
  )
const fans = (y: number) =>
  repeat(7, (j) =>
    repeat(70, (i) =>
      dot(
        17 * i + (j % 2) * 7,
        y + j * 13 - 50 * ((i - 35) / 35) ** 2,
        5 + ((i + j) % 3),
        ['#e1fffe', '#4ed6ef', '#ed5e75', '#ffca41', '#7654ec'][(j * 13 + i * i) % 5],
      ),
    ),
  )
function arena(snow: boolean) {
  const y = snow ? 383 : 358
  return (
    repeat(17, (i) =>
      snow
        ? group(
            i * 80,
            370,
            0.7 + 0.35 * Math.sin(i * 3),
            path('M-160 0L0 -245L160 0Z', '#88b6f0') +
              path('M0 -245L79 -124L15 -141L-4 -98L-42 -148L-79 -124Z', '#eefaff'),
          )
        : group(
            i * 78,
            390,
            1,
            path('M-62 0L-42 -' + (104 + 60 * Math.sin(i * 7)) + 'h62L74 0Z', i % 2 ? '#b64350' : '#da6755'),
          ),
    ) +
    path('M0 280Q600 432 1200 280V530H0Z', snow ? '#4050ae' : '#6c3559') +
    fans(y) +
    repeat(2, (i) =>
      group(
        287 + i * 626,
        315,
        1,
        '<rect x="-6" y="-74" width="12" height="158" fill="#353665"/><rect x="-69" y="-105" width="138" height="66" rx="10" fill="#343059"/>' +
          repeat(18, (k) => dot(-53 + (k % 6) * 21, -92 + Math.floor(k / 6) * 20, 8, '#fff8ca')) +
          dot(0, -70, 140, 'url(#glow)'),
      ),
    ) +
    path('M0 420Q600 524 1200 420V900H0Z', snow ? '#7cdeff' : '#59b369') +
    path('M0 433Q600 537 1200 433V900H0Z', snow ? 'url(#ice)' : '#419664') +
    repeat(11, (i) => path('M600 442L' + (i * 175 - 320) + ' 900h90Z', '#ffffff14')) +
    (snow
      ? '<g fill="none" stroke="#fff" stroke-width="8" opacity=".8"><ellipse cx="600" cy="588" rx="231" ry="55"/><path d="M0 588H1200M600 484V900M145 920V685H1055V920"/></g>'
      : '<path d="M600 470L1150 900H50Z" fill="#c77852"/><path d="M600 508L937 725L600 888L263 725Z" fill="#69b866" stroke="#fff9cf" stroke-width="7"/><ellipse cx="600" cy="554" rx="106" ry="26" fill="#ffd48b"/><path d="M544 826H656L632 866L600 879L568 866Z" fill="#fff"/>')
  )
}
function forest() {
  const cap =
    path('M-81 -52Q-60 -158 0 -162Q60 -158 81 -52Q84 -21 0 -28Q-84 -21 -81 -52Z', 'url(#cap)') +
    dot(-28, -111, 16, '#ffeed6') +
    dot(25, -78, 12, '#ffeed6') +
    dot(29, -128, 8, '#fff2c6')
  return (
    hill('#68bc84', 391, 60) +
    repeat(13, (i) =>
      group(
        i * 103,
        464,
        1,
        '<path d="M-63 20Q-16 -106 -66 -515H49Q14 -110 83 10Z" fill="#275c5a"/>' +
          dot(0, -346 + Math.sin(i) * 66, 143, '#1e876b') +
          dot(22, -389, 142, '#39af6d'),
      ),
    ) +
    hill('#79d763', 460, 54) +
    hill('#329d63', 575, 66) +
    hill('#236b57', 785, 44) +
    repeat(9, (i) =>
      group(
        i * 153,
        490 + 60 * Math.sin(i * 4),
        i === 4 ? 0.47 : 1.1 + 0.6 * Math.cos(i * 3),
        '<rect x="-31" y="-72" width="62" height="80" rx="23" fill="#ffedb0"/>' + cap,
      ),
    ) +
    repeat(72, (i) =>
      group(
        (i * 113) % 1200,
        563 + ((i * 79) % 337),
        0.45 + (i % 4) * 0.22,
        repeat(5, (j) =>
          dot(Math.cos(j * 1.257) * 11, Math.sin(j * 1.257) * 11, 7, i % 3 ? '#fff6ba' : '#fd9ab2'),
        ) + dot(0, 0, 6, '#ffc321'),
      ),
    )
  )
}
function festival() {
  return `<defs>
 <linearGradient id="wood"><stop stop-color="#341727"/><stop offset=".04" stop-color="#98502f"/><stop offset=".28" stop-color="#84402b"/><stop offset=".95" stop-color="#602c22"/><stop offset="1" stop-color="#361521"/></linearGradient>
 <radialGradient id="shade"><stop stop-color="#fc8b32" stop-opacity=".1"/><stop offset="1" stop-color="#130817" stop-opacity=".77"/></radialGradient>
 <pattern id="grain" width="150" height="900" patternUnits="userSpaceOnUse">
 <rect width="150" height="900" fill="url(#wood)"/>
 ${repeat(44, (i) => `<path d="M${i * 3.4} 0 q${Math.round(14 * Math.sin(i * 0.15))} 180 0 350 t0 300 t0 250" fill="none" stroke="${i % 3 ? '#270d12' : '#ffc271'}" opacity=".14" stroke-width="${0.5 + (i % 4) * 0.46}"/>`)}
 </pattern></defs>
 <rect width="1200" height="900" fill="url(#grain)"/>
 ${repeat(8, (i) =>
   group(
     150 * i + 75,
     100 + ((i * 271) % 700),
     1,
     repeat(
       5,
       (j) =>
         `<ellipse rx="${4 + j * 4}" ry="${11 + j * 13}" fill="none" stroke="#2c0e18" stroke-width="3" opacity=".19"/>`,
     ),
   ),
 )}
 <rect width="1200" height="900" fill="url(#shade)"/>
 <g transform="translate(600 450)" opacity=".15" stroke="#ffca72" fill="none" stroke-width="8">
 <circle r="182" stroke-dasharray="7 9"/><circle r="162"/><circle r="135"/>
 ${repeat(8, (i) => `<path transform="rotate(${i * 45})" d="M0 19L0 135 M18 84Q40 59 33 43Q12 58 18 84" />`)}
 </g>`
}

function galaxy() {
  return (
    repeat(116, (i) => group((i * 177) % 1200, (i * 91) % 660, 0.2 + (i % 5) * 0.19, star)) +
    '<g transform="translate(754 255) rotate(-22)"><ellipse rx="196" ry="42" fill="none" stroke="#fd95ff" stroke-width="13"/>' +
    dot(0, 0, 112, 'url(#planet)') +
    '<path d="M-196 0A196 42 0 0 0 196 0" fill="none" stroke="#ffd4ff" stroke-width="14"/></g>' +
    repeat(
      32,
      (i) =>
        '<rect x="' +
        i * 39 +
        '" y="' +
        (428 - 72 * Math.sin(i * 23)) +
        '" width="35" height="230" fill="#321366"/>',
    ) +
    path('M0 528H1200V900H0Z', '#1a1454') +
    '<g stroke="#ac6aff" stroke-width="3" opacity=".65">' +
    repeat(19, (i) => '<path d="M600 528L' + (i * 156 - 804) + ' 900"/>') +
    repeat(10, (i) => '<path d="M0 ' + (528 + i * i * 4.5) + 'h1200"/>') +
    '</g>'
  )
}
function reef() {
  return (
    repeat(12, (i) => path('M683 -30L' + (i * 150 - 330) + ' 900h70Z', '#afffff21')) +
    repeat(12, (i) =>
      group(
        i * 115,
        695,
        0.45 + (i % 4) * 0.32,
        '<path d="M-54 0V-336L0 -432L54 -336V0Z" fill="#0b6a9e"/><path d="M-18 -208V-288Q0 -330 18 -288V-208Z" fill="#86eff6"/>',
      ),
    ) +
    hill('#178cc3', 625, 47) +
    hill('#204788', 751, 52) +
    repeat(19, (i) =>
      group(
        i * 73,
        863 + 45 * Math.sin(i * 2),
        0.55 + (i % 5) * 0.33,
        '<path d="M0 0Q18 -60 0 -136M4 -57Q-47 -56 -42 -105M8 -84Q51 -95 44 -144" stroke="' +
          ['#f67d94', '#995bea', '#ffac64'][i % 3] +
          '" stroke-width="18" fill="none" stroke-linecap="round"/>',
      ),
    ) +
    repeat(29, (i) =>
      group(
        (i * 79) % 1200,
        817 + ((i * 57) % 93),
        0.5 + (i % 3) * 0.35,
        dot(0, 0, 48, '#163464') + dot(12, -20, 27, '#3554a0'),
      ),
    )
  )
}
export function panorama(id: Park) {
  const [top, bottom] = parks[id]
  const grad = (key: string, a: string, b: string) =>
    '<linearGradient id="' +
    key +
    '" x2="0" y2="1"><stop stop-color="' +
    a +
    '"/><stop offset="1" stop-color="' +
    b +
    '"/></linearGradient>'
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900"><defs>' +
    grad('sky', top, bottom) +
    grad('cap', '#ffa569', '#e63968') +
    grad('ice', '#8ef1fe', '#2861c8') +
    grad('planet', '#ff9de3', '#672bda') +
    '<radialGradient id="glow"><stop stop-color="#fff8ad" stop-opacity=".68"/><stop offset="1" stop-color="#fff8ad" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="900" fill="' +
    bottom +
    '"/><rect width="1200" height="540" fill="url(#sky)"/>' +
    dot(540, 270, 340, 'url(#glow)') +
    (id === 'racer'
      ? racerArt()
      : id === 'hoops'
        ? hoopsArt()
        : id === 'boxing'
          ? boxingRing()
          : id === 'daruma'
            ? hill('#a65082', 511, 35) + hill('#663f76', 597, 42)
            : id === 'jump' || id === 'kick' || id === 'ski' || id === 'pop' || id === 'picnic'
              ? outdoors(id)
              : id === 'rhythm'
                ? galaxy()
                : id === 'bubble'
                  ? reef()
                  : id === 'mole'
                    ? forest()
                    : id === 'slash'
                      ? festival()
                      : arena(id === 'keeper')) +
    '</svg>'
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}

function outdoors(id: Park) {
  const clouds = repeat(8, (i) =>
    group(
      55 + 155 * i,
      90 + ((i * 91) % 253),
      0.55 + (i % 3) * 0.25,
      dot(-40, 0, 36, '#ffffff99') + dot(0, -23, 52, '#ffffff99') + dot(52, -4, 31, '#ffffff99'),
    ),
  )
  if (id === 'jump' || id === 'kick')
    return (
      clouds +
      fans(320) +
      path('M0 440H1200V900H0Z', '#19b27c') +
      repeat(6, (i) =>
        path('M' + i * 200 + ' 900l' + (600 - i * 200) * 0.7 + ' -460h30L' + (i * 200 + 100) + ' 900Z', '#149f66'),
      ) +
      '<ellipse cx="600" cy="740" rx="260" ry="78" fill="none" stroke="white" stroke-opacity=".55" stroke-width="9"/>'
    )
  if (id === 'ski')
    return (
      repeat(80, (i) => dot((i * 137) % 1200, (i * 71) % 410, 1 + (i % 3), 'white')) +
      repeat(9, (i) =>
        group(
          150 * i,
          415,
          1 + (i % 4) * 0.21,
          path('M-173 0L0 -171L188 0Z', '#839ae5') +
            path('M-80 -92L0 -171L94 -86L33 -105L4 -75L-31 -111Z', '#efffff'),
        ),
      ) +
      hill('#ecffff', 399, 20) +
      path('M495 398H705L1170 900H30Z', '#bee6ff') +
      repeat(26, (i) =>
        group(
          600 + (i % 2 ? 1 : -1) * (160 + i * 21),
          409 + i * 18,
          0.4 + i * 0.04,
          path('M-64 0L0 -155L64 0Z', '#138698') + path('M-45 -59L0 -157L45 -59Z', '#fff'),
        ),
      )
    )
  if (id === 'pop')
    return (
      clouds +
      hill('#ff9bce', 573, 46) +
      hill('#ba88ed', 672, 32) +
      hill('#886dda', 766, 48) +
      repeat(44, (i) => group((i * 163) % 1200, (i * 251) % 900, 0.4 + (i % 3) * 0.4, star))
    )
  return (
    clouds +
    hill('#8fcf64', 425, 56) +
    hill('#68c755', 536, 35) +
    hill('#c1f36c', 679, 45) +
    repeat(9, (i) =>
      group(
        i * 150,
        560 + (i % 3) * 37,
        0.65 + (i % 4) * 0.12,
        path('M-14 0L-9 -100H9L14 0Z', '#9c5435') +
          dot(0, -125, 78, '#219e62') +
          dot(-17, -154, 52, '#45c860') +
          dot(-38, -129, 15, '#ff4254') +
          dot(37, -99, 17, '#ff9941'),
      ),
    ) +
    repeat(60, (i) => dot((i * 73) % 1200, 705 + ((i * 31) % 195), 5 + (i % 6), i % 2 ? '#fff' : '#ffbe36'))
  )
}

function boxingRing() {
  return (
    `<rect width="1200" height="900" fill="url(#sky)"/>
 <path d="M0 620L1200 620V900H0Z" fill="#201953"/>
 <ellipse cx="600" cy="825" rx="400" ry="134" fill="#342b81" stroke="#716ae0" stroke-width="8"/>
 <path d="M180 900L455 620M1020 900L745 620" stroke="#8f83fe" stroke-width="5"/>
 <path d="M0 298Q600 495 1200 298V620H0" fill="#17103d"/>` +
    repeat(190, (i) =>
      dot(
        (i * 103) % 1200,
        403 + ((i * 71) % 201),
        3 + (i % 4),
        ['#8059dc', '#255493', '#ed628c', '#ffb84e'][i % 4],
      ),
    ) +
    repeat(
      3,
      (i) =>
        `<path d="M0 ${420 + i * 68} Q600 ${545 + i * 68} 1200 ${420 + i * 68}" stroke="${['#ff315b', '#fff6da', '#358bff'][i]}" stroke-width="13" fill="none"/>`,
    ) +
    repeat(
      2,
      (i) =>
        `<g transform="translate(${i * 1200} 0) scale(${i ? -1 : 1} 1)"><path d="M280 77L405 77 820 700 455 700Z" fill="#b1edff" opacity=".13"/>
 <rect x="256" y="40" width="190" height="67" rx="20" fill="#1b133b"/>` +
        repeat(4, (j) => dot(284 + j * 44, 74, 17, '#fffce1') + dot(284 + j * 44, 74, 63, 'url(#glow)')) +
        '</g>',
    )
  )
}

function hoopsArt() {
  return (
    dot(600, 340, 160, '#ffe892') +
    dot(600, 340, 265, 'url(#glow)') +
    repeat(40, (i) => {
      const h = 50 + ((i * 137) % 205),
        x = i * 31
      return (
        `<rect x="${x}" y="${540 - h}" width="34" height="${h}" fill="${i % 2 ? '#6f3881' : '#854683'}"/>` +
        repeat(4, (j) => dot(x + 9 + (j % 2) * 12, 550 - h + Math.floor(j / 2) * 14, 3, '#ffd597'))
      )
    }) +
    '<path d="M0 510H1200V900H0Z" fill="#321b60"/>' +
    repeat(6, (i) => `<path d="M0 ${515 + i * 11}H1200" stroke="#ed7466" opacity=".46" stroke-width="3"/>`) +
    '<path d="M0 900L375 585H825L1200 900Z" fill="#d05a54"/><path d="M360 900L540 585H660L840 900Z" fill="#88326b" stroke="#ffc48c" stroke-width="5"/>' +
    repeat(
      18,
      (i) =>
        `<path d="M${600 + (i - 9) * 89} 900L${600 + (i - 9) * 13} 585" stroke="#69254d" opacity=".4" stroke-width="3"/>`,
    ) +
    '<ellipse cx="600" cy="765" rx="310" ry="104" stroke="#fff1cc" fill="none" stroke-width="6"/>' +
    repeat(
      2,
      (i) =>
        `<g transform="translate(${i * 1200} 0) scale(${i ? -1 : 1} 1)"><path d="M370 557V230" stroke="#311947" stroke-width="13"/><rect x="305" y="177" width="130" height="67" rx="10" fill="#301e4d"/>` +
        repeat(8, (j) => dot(326 + (j % 4) * 29, 196 + Math.floor(j / 4) * 28, 11, '#fff9cb')) +
        dot(370, 212, 165, 'url(#glow)') +
        '</g>',
    )
  )
}

function racerArt() {
  return (
    '<rect width="1200" height="900" fill="url(#sky)"/>' +
    repeat(145, (i) =>
      dot((i * 997) % 1200, (i * i * 37) % 510, i % 5 === 0 ? 2.7 : 1.2, i % 2 ? '#a1eaff' : '#ffffff'),
    ) +
    '<g transform="translate(630 204) rotate(-19)"><circle r="106" fill="url(#planet)"/><ellipse rx="191" ry="26" stroke="#ffc1ef" fill="none" stroke-width="9"/><ellipse rx="210" ry="32" stroke="#ae8bfa" fill="none" stroke-width="4"/><path d="M-106 0A106 106 0 0 1 106 0Z" fill="url(#planet)"/></g>' +
    repeat(44, (i) => {
      const x = i * 28,
        y = 310 + ((i * 19) % 118)
      return (
        `<rect x="${x}" y="${y}" width="26" height="250" fill="#130b3d" stroke="#6933b5" stroke-width="2"/>` +
        repeat(6, (k) =>
          dot(x + 8 + (k % 2) * 10, y + 10 + Math.floor(k / 2) * 12, 2.4, i % 2 ? '#38ffe9' : '#ff70d7'),
        )
      )
    }) +
    '<path d="M0 425H1200V900H0Z" fill="#110939"/><path d="M509 407H691L1200 820V900H0V820Z" fill="#24135b"/>' +
    repeat(
      12,
      (i) =>
        `<path d="M${600 + (i - 5.5) * 16} 408L${600 + (i - 5.5) * 138} 900" stroke="#4c369e" stroke-width="3"/>`,
    ) +
    repeat(
      2,
      (i) =>
        `<path d="M${i ? 692 : 508} 408L${i ? 1310 : -110} 900" stroke="${i ? '#28f6ff' : '#ff329d'}" stroke-width="11"/>`,
    )
  )
}
