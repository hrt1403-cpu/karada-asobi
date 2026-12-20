export function FruitShow() {
  return (
    <svg className="fruitShow" viewBox="0 0 620 320" aria-hidden>
      <defs>
        {[
          ['skin', '#c8ff41', '#4ec829', '#086e47'],
          ['red', '#ff9979', '#ff424e', '#ce0941'],
          ['citrus', '#fff378', '#ffa80b', '#ec4116'],
          ['berry', '#e8b0ff', '#a03af5', '#531fa3'],
        ].map(([id, a, b, c]) => (
          <radialGradient id={id} key={id} cx=".32" cy=".24" r=".8">
            <stop stopColor={a} />
            <stop offset=".53" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </radialGradient>
        ))}
        <g id="melon">
          <path d="M-131 0 A131 131 0 0 0 131 0Z" fill="url(#skin)" />
          {[-2, -1, 0, 1, 2].map((i) => (
            <path
              key={i}
              transform={'rotate(' + i * 26 + ')'}
              d="M-6 0 Q-39 82 -4 131 L12 130 Q-10 82 10 0"
              fill="#08683f"
              opacity=".67"
            />
          ))}
          <ellipse rx="131" ry="72" fill="#abf051" />
          <ellipse rx="125" ry="68" fill="#fffec4" />
          <ellipse rx="116" ry="61" fill="url(#red)" />
          {Array.from({ length: 14 }, (_, i) => (
            <ellipse
              key={i}
              cx={86 * Math.cos(i * 0.449)}
              cy={40 * Math.sin(i * 0.449)}
              rx="4.5"
              ry="8"
              transform={
                'rotate(' +
                (((i * 27) % 45) - 22) +
                ' ' +
                86 * Math.cos(i * 0.449) +
                ' ' +
                40 * Math.sin(i * 0.449) +
                ')'
              }
              fill="#420e39"
              stroke="#ff8281"
              strokeWidth="2"
            />
          ))}
          <path
            d="M-85 -24Q-60 -46 -14 -48"
            stroke="#fff"
            strokeWidth="6"
            strokeLinecap="round"
            opacity=".6"
            fill="none"
          />
        </g>
      </defs>
      <g fill="#ffda31">
        {Array.from({ length: 40 }, (_, i) => (
          <ellipse
            key={i}
            transform={'translate(300 160) rotate(' + i * 137 + ')'}
            cx={130 + ((i * 29) % 163)}
            rx={6 + (i % 11)}
            ry={2 + (i % 6)}
          />
        ))}
      </g>
      <g transform="translate(155 89) rotate(22) scale(.72)">
        <circle r="65" fill="url(#citrus)" />
        <path
          d="M-45 -22 Q-31 -47 -12 -44"
          stroke="white"
          opacity=".7"
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path d="M0 -60 Q3 -120 59 -104 Q58 -62 0 -60" fill="url(#skin)" />
      </g>
      <use href="#melon" transform="translate(369 87) rotate(158) scale(.82 .62)" />
      <use href="#melon" transform="translate(317 181) rotate(-17)" />
      <g transform="translate(507 172) rotate(22)">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle
            key={i}
            cx={[-38, 0, 38, -18, 18, 0][i]}
            cy={[0, -10, 0, 33, 33, 65][i]}
            r="26"
            fill="url(#berry)"
          />
        ))}
        <path d="M-2 -27 Q-72 -35 -70 -88 Q-17 -93 -2 -27" fill="url(#skin)" />
      </g>
      <path
        d="M7 303Q159 136 609 42 Q199 148 7 303"
        fill="#fff"
        style={{ filter: 'drop-shadow(0 0 6px white)' }}
      />
      {[
        [170, 208],
        [473, 65],
        [78, 136],
        [437, 260],
        [560, 119],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={'translate(' + x + ' ' + y + ')'}
          fill="#fff"
          d="M0 -23Q2 -2 18 0 Q2 2 0 23Q-2 2 -18 0 Q-2 -2 0 -23"
        />
      ))}
    </svg>
  )
}
