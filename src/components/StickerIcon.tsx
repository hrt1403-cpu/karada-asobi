// Original sticker artwork (simple SVG). Unearned stickers render as a grey silhouette.
export function StickerIcon({ id, size = 72, locked = false }: { id: string; size?: number; locked?: boolean }) {
  const c = (col: string) => (locked ? '#C9CBD6' : col)
  const ink = locked ? '#B0B3C2' : '#24325F'
  const art: Record<string, JSX.Element> = {
    hoops:<g stroke={ink} strokeWidth="4" transform="rotate(-26 50 50)"><circle cx="50" cy="50" r="43" fill={c('#ff7626')}/><path d="M7 50H93M50 7V93M21 19Q53 50 21 81M79 19Q47 50 79 81" fill="none"/><path d="M28 18Q39 10 45 13" stroke={c('#ffd875')} strokeLinecap="round"/></g>,
    racer:<g stroke={ink} strokeWidth="4" strokeLinejoin="round" transform="rotate(29 50 50)"><path fill={c('#ffb530')} d="M33 59Q35 80 50 96Q65 80 67 59Z"/><path fill={c('#fa3764')} d="M38 38L12 78L50 65L88 78L62 38Z"/><path fill={c('#f1faff')} d="M30 66Q24 29 50 5Q76 29 70 66Z"/><circle fill={c('#12d9ff')} cx="50" cy="40" r="12"/></g>,
    boxing:<g stroke={ink} strokeWidth="4" strokeLinejoin="round" transform="rotate(15 50 50)"><path fill={c('#ff294d')} d="M28 70Q2 50 16 37Q22 31 29 40Q22 7 55 6Q94 6 84 46L72 72Z"/><rect x="27" y="68" width="46" height="22" rx="6" fill={c('#ffc731')}/><path stroke="none" fill={c('#fff')} d="M55 19l6 12 14 2-10 10 2 13-12-6-12 6 2-13-10-10 14-2Z"/></g>,
    daruma:<g><ellipse cx="50" cy="52" rx="43" ry="46" fill={c('#f32643')}/><ellipse cx="50" cy="43" rx="35" ry="28" fill={c('#fff4ce')}/>{[34,66].map(x=><g key={x}><circle cx={x} cy="44" r="7" fill={ink}/><circle cx={x-2} cy="42" r="2" fill="white"/></g>)}<path d="M22 26L42 32M58 32L78 26M41 59Q50 54 59 59" stroke={ink} strokeLinecap="round" strokeWidth="5" fill="none"/><circle cx="50" cy="83" r="9" fill={c('#ffd245')}/></g>,
    jump:<g stroke={ink} strokeWidth="3" strokeLinejoin="round"><path d="M17 48v36H9h20M83 48v36H72h20" strokeWidth="7" fill="none"/><rect x="6" y="36" width="88" height="20" rx="5" fill={c('#fff9d8')}/>{[15,40,65].map(x=><path key={x} d={`M${x} 54l10 -16h13l-10 16Z`} stroke="none" fill={c('#ff3e6a')}/>)}<path d="M35 25L50 7L65 25H55V33H45V25Z" fill={c('#ffdb2c')}/></g>,
    kick:<g stroke={ink} strokeWidth="4"><path d="M8 78V23H92V78" fill="none"/><path d="M12 33L54 78M36 25L88 77M60 25L90 55M88 34L44 78M64 25L14 75" stroke={c('#fff')}/><circle cx="55" cy="64" r="25" fill={c('#ffffff')}/><path d="M55 51L68 61L62 76H47L42 61Z" fill={ink}/></g>,
    ski:<g transform="rotate(27 50 50)" stroke={ink} strokeWidth="3">{[28,55].map((x,i)=><g key={x}><rect x={x} y={6} width={18} height={88} rx={9} fill={c(i?'#ffd439':'#ff417a')}/><rect x={x} y={40} width={18} height={22} rx={4} fill={c('#fff')}/></g>)}</g>,
    picnic:<g stroke={ink} strokeWidth="3"><path d="M50 35Q42 6 76 10Q70 35 50 35Z" fill={c('#74db4e')}/><path d="M50 32C10 9 -3 72 33 88Q42 91 50 87C91 103 105 11 50 32" fill={c('#ff3855')}/><path d="M26 51Q29 41 37 41" stroke={c('#fff')} strokeWidth="7" strokeLinecap="round"/></g>,
    pop:<g stroke={ink} strokeWidth="3">{[28,70].map((x,i)=><g key={x} transform={'translate('+x+' '+(i?30:44)+')'}><path d="M0 22Q-15 42 2 54" fill="none"/><ellipse rx="23" ry="28" fill={c(i?'#ff6795':'#30cbff')}/><ellipse cx="-9" cy="-10" rx="5" ry="8" fill={c('#fff')} stroke="none"/></g>)}</g>,
    head: <g><circle cx="50" cy="52" r="30" fill={c('#FFD9BA')} /><path d="M22 46 q28 -44 56 0 q-12 -10 -28 -8 q-16 -2 -28 8z" fill={c('#5B3A29')} /><circle cx="40" cy="54" r="4" fill={ink} /><circle cx="60" cy="54" r="4" fill={ink} /><path d="M42 66 q8 7 16 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" /></g>,
    bear: <g><circle cx="26" cy="28" r="12" fill={c('#B7794A')} /><circle cx="74" cy="28" r="12" fill={c('#B7794A')} /><circle cx="50" cy="54" r="32" fill={c('#C98A55')} /><ellipse cx="50" cy="64" rx="15" ry="11" fill={c('#F3D9B8')} /><circle cx="39" cy="48" r="4" fill={ink} /><circle cx="61" cy="48" r="4" fill={ink} /><ellipse cx="50" cy="60" rx="5" ry="4" fill={ink} /></g>,
    rabbit: <g><ellipse cx="38" cy="26" rx="9" ry="22" fill={c('#FFFFFF')} stroke={ink} strokeWidth="2" /><ellipse cx="62" cy="26" rx="9" ry="22" fill={c('#FFFFFF')} stroke={ink} strokeWidth="2" /><ellipse cx="38" cy="28" rx="4" ry="14" fill={c('#FFB3C4')} /><ellipse cx="62" cy="28" rx="4" ry="14" fill={c('#FFB3C4')} /><circle cx="50" cy="62" r="28" fill={c('#FFFFFF')} stroke={ink} strokeWidth="2" /><circle cx="41" cy="58" r="3.5" fill={ink} /><circle cx="59" cy="58" r="3.5" fill={ink} /><path d="M46 68 l4 3 l4 -3" stroke={ink} strokeWidth="2.5" fill="none" /></g>,
    star: <path d="M50 10 L61 37 L90 38 L67 56 L75 85 L50 68 L25 85 L33 56 L10 38 L39 37 Z" fill={c('#FFC93C')} stroke={locked ? 'none' : '#E5A400'} strokeWidth="3" strokeLinejoin="round" />,
    crown: <g><path d="M14 72 L18 30 L36 50 L50 22 L64 50 L82 30 L86 72 Z" fill={c('#FFC93C')} stroke={locked ? 'none' : '#E5A400'} strokeWidth="3" strokeLinejoin="round" /><rect x="14" y="70" width="72" height="12" rx="4" fill={c('#FF8A3D')} /><circle cx="50" cy="56" r="6" fill={c('#FF5E4D')} /></g>,
    heart: <path d="M50 84 C20 62 10 46 18 32 C26 18 44 20 50 34 C56 20 74 18 82 32 C90 46 80 62 50 84 Z" fill={c('#FF5E7A')} />,
    rainbow: <g fill="none" strokeWidth="9" strokeLinecap="round"><path d="M12 76 A38 38 0 0 1 88 76" stroke={c('#FF5E4D')} /><path d="M22 76 A28 28 0 0 1 78 76" stroke={c('#FFC93C')} /><path d="M32 76 A18 18 0 0 1 68 76" stroke={c('#22C3A6')} /></g>,
    rocket: <g><path d="M50 8 C70 24 72 50 64 72 H36 C28 50 30 24 50 8 Z" fill={c('#E9EEF8')} stroke={ink} strokeWidth="2.5" /><circle cx="50" cy="38" r="9" fill={c('#3D8BFF')} stroke={ink} strokeWidth="2.5" /><path d="M36 60 L22 78 L36 74 Z M64 60 L78 78 L64 74 Z" fill={c('#FF5E4D')} /><path d="M42 74 Q50 96 58 74 Z" fill={c('#FFC93C')} /></g>,
    sun: <g><g stroke={c('#FFB020')} strokeWidth="6" strokeLinecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map(a => <line key={a} x1="50" y1="12" x2="50" y2="22" transform={`rotate(${a} 50 50)`} />)}</g><circle cx="50" cy="50" r="22" fill={c('#FFC93C')} /><path d="M42 54 q8 7 16 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="42" cy="46" r="3" fill={ink} /><circle cx="58" cy="46" r="3" fill={ink} /></g>,
    trophy: <g><path d="M30 16 H70 V40 C70 56 60 62 50 62 C40 62 30 56 30 40 Z" fill={c('#FFC93C')} /><path d="M30 22 H16 C16 40 26 44 32 44 M70 22 H84 C84 40 74 44 68 44" stroke={c('#E5A400')} strokeWidth="5" fill="none" /><rect x="44" y="60" width="12" height="14" fill={c('#E5A400')} /><rect x="32" y="74" width="36" height="10" rx="3" fill={c('#8B6CFF')} /></g>,
    flower: <g>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="50" cy="28" rx="13" ry="18" fill={c('#FF8FB8')} transform={`rotate(${a} 50 50)`} />)}<circle cx="50" cy="50" r="12" fill={c('#FFC93C')} /></g>,
    mole: <g><ellipse cx="50" cy="60" rx="30" ry="30" fill={c('#9A6B4F')} /><ellipse cx="50" cy="70" rx="17" ry="13" fill={c('#E9C9A8')} /><circle cx="40" cy="54" r="4" fill={ink} /><circle cx="60" cy="54" r="4" fill={ink} /><ellipse cx="50" cy="64" rx="6" ry="4.5" fill={c('#FF7A9A')} /><ellipse cx="50" cy="90" rx="34" ry="7" fill={c('#5E3B28')} /></g>,
    watermelon: <g><path d="M10 40 A40 40 0 0 0 90 40 Z" fill={c('#3BA55C')} /><path d="M17 40 A33 33 0 0 0 83 40 Z" fill={c('#FF4D6D')} />{[[36, 52], [50, 62], [64, 52]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="2.5" ry="4" fill={ink} />)}</g>,
    ball: <g><circle cx="50" cy="50" r="38" fill={c('#ffffff')} stroke={ink} strokeWidth="3" /><path d="M50 32 L61 40 L57 53 L43 53 L39 40 Z" fill={c('#1f2433')} /><path d="M50 32 V14 M61 40 L78 34 M57 53 L68 68 M43 53 L32 68 M39 40 L22 34" stroke={c('#1f2433')} strokeWidth="3" /></g>,
    flight:<g transform="rotate(28 50 50)" stroke={ink} strokeWidth="3" strokeLinejoin="round">
      <path fill={c('#fff4de')} d="M8 47 L50 29 92 47V59L50 53 8 59Z"/>
      <path fill={c('#ff4555')} d="M37 37Q37 8 50 8T63 37L56 70 69 79V86L50 82 31 86V79L44 70Z"/>
      <ellipse fill={c('#5ce7ff')} cx="50" cy="34" rx="8" ry="11"/>
    </g>,
    reef:<g stroke={ink} strokeWidth="3" strokeLinejoin="round">
      <path fill={c('#ff7250')} d="M46 41V15H65V25H56V41ZM27 55L7 40V72Z"/>
      <rect fill={c('#ffbf16')} x="18" y="31" width="74" height="51" rx="25"/>
      <circle cx="65" cy="56" r="17" fill={c('#58e2fb')}/><circle cx="60" cy="51" r="5" fill="white" stroke="none"/>
      <path d="M28 51H40M28 59H40" strokeWidth="5" strokeLinecap="round"/>
    </g>,
    bubble: <g><circle cx="44" cy="54" r="30" fill={c('#9FD8FF')} fillOpacity=".55" stroke={c('#3D8BFF')} strokeWidth="5" /><circle cx="72" cy="28" r="14" fill={c('#FFB3D9')} fillOpacity=".6" stroke={c('#FF4DA6')} strokeWidth="4" /><ellipse cx="34" cy="42" rx="9" ry="5" fill="#fff" transform="rotate(-35 34 42)" /></g>,
    bat: <g><path d="M22 80 L70 20" stroke={c('#C98A55')} strokeWidth="14" strokeLinecap="round" /><path d="M22 80 L34 65" stroke={c('#24325F')} strokeWidth="9" strokeLinecap="round" /><circle cx="76" cy="66" r="13" fill="#fff" stroke={c('#E23B3B')} strokeWidth="3" /></g>,
    note: <g><path d="M40 22 L78 14 V62" stroke={c('#7C3AED')} strokeWidth="7" fill="none" strokeLinecap="round" /><path d="M40 22 V70" stroke={c('#7C3AED')} strokeWidth="7" strokeLinecap="round" /><ellipse cx="30" cy="72" rx="13" ry="10" fill={c('#FF4DD8')} /><ellipse cx="68" cy="64" rx="13" ry="10" fill={c('#3D8BFF')} /></g>,
    medal: <g><path d="M34 8 L46 40 H54 L66 8 Z" fill={c('#3D8BFF')} /><circle cx="50" cy="62" r="24" fill={c('#FFC93C')} stroke={locked ? 'none' : '#E5A400'} strokeWidth="4" /><path d="M50 50 L54 59 L63 59 L56 65 L59 74 L50 68 L41 74 L44 65 L37 59 L46 59 Z" fill={c('#FFF4C2')} /></g>,
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {!locked && <circle cx="50" cy="50" r="48" fill="#fff" opacity=".9" />}
      {locked && <circle cx="50" cy="50" r="48" fill="#EEF0F6" />}
      {art[id] ?? art.star}
    </svg>
  )
}
