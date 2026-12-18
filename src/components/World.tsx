// Game-world backdrops shown instead of the camera image. Pure SVG + light CSS motion.
export type Scene = 'meadow' | 'garden' | 'sunset'

const clouds = (fill: string) => (
  <g fill={fill}>
    <g className="world-drift"><ellipse cx="80" cy="120" rx="46" ry="18" /><ellipse cx="110" cy="108" rx="30" ry="20" /><ellipse cx="58" cy="112" rx="22" ry="14" /></g>
    <g className="world-drift2"><ellipse cx="300" cy="70" rx="40" ry="15" /><ellipse cx="325" cy="60" rx="24" ry="16" /></g>
  </g>
)

export function World({ scene }: { scene: Scene }) {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <style>{`.world-drift{animation:wd 26s linear infinite alternate}.world-drift2{animation:wd 34s linear infinite alternate-reverse}@keyframes wd{from{transform:translateX(-30px)}to{transform:translateX(40px)}}@media (prefers-reduced-motion:reduce){.world-drift,.world-drift2{animation:none}}`}</style>
      {scene === 'meadow' && (
        <>
          <defs><linearGradient id="skyM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7CC8FF" /><stop offset="1" stopColor="#D9F1FF" /></linearGradient></defs>
          <rect width="400" height="800" fill="url(#skyM)" />
          <circle cx="335" cy="150" r="46" fill="#FFE27A" /><circle cx="335" cy="150" r="62" fill="#FFE27A" opacity=".3" />
          {clouds('#fff')}
          <path d="M0 520 Q100 450 210 500 T400 480 V800 H0Z" fill="#8EDB7A" />
          <path d="M0 600 Q140 540 260 590 T400 570 V800 H0Z" fill="#5FC45A" />
          <path d="M0 690 Q200 650 400 690 V800 H0Z" fill="#46AE4A" />
          {[[40, 620], [120, 700], [300, 640], [360, 720], [210, 740], [70, 760]].map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r="5" fill={['#FF7EB6', '#FFD21F', '#fff'][i % 3]} /><circle cx={x} cy={y} r="2" fill="#FF8A1F" /></g>
          ))}
        </>
      )}
      {scene === 'garden' && (
        <>
          <rect width="400" height="800" fill="#9BE07A" />
          <rect width="400" height="150" fill="#8FD3FF" />
          {clouds('#ffffffcc')}
          <g fill="#C98A55" stroke="#8A5A3C" strokeWidth="3">
            {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${i * 40 + 6} 190 V140 l12 -12 l12 12 V190Z`} />)}
            <rect x="0" y="152" width="400" height="10" /><rect x="0" y="176" width="400" height="10" />
          </g>
          {Array.from({ length: 8 }, (_, i) => <rect key={i} y={200 + i * 80} width="400" height="40" fill="#8DD46C" />)}
          {[[50, 300], [340, 260], [90, 520], [320, 480], [200, 640], [40, 720], [370, 700]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="0" cy="-7" rx="5" ry="8" fill={['#FF7EB6', '#FFFFFF', '#FFD21F'][i % 3]} transform={`rotate(${a})`} />)}
              <circle r="4" fill="#FF8A1F" />
            </g>
          ))}
        </>
      )}
      {scene === 'sunset' && (
        <>
          <defs><linearGradient id="skyS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6C5CE7" /><stop offset=".45" stopColor="#FF7AA2" /><stop offset="1" stopColor="#FFC16B" /></linearGradient></defs>
          <rect width="400" height="800" fill="url(#skyS)" />
          <circle cx="200" cy="560" r="90" fill="#FFE08A" opacity=".85" />
          {clouds('#ffffff55')}
          <path d="M0 600 L70 520 L130 580 L210 490 L290 570 L350 520 L400 560 V800 H0Z" fill="#7A4FA8" opacity=".7" />
          <path d="M0 680 Q200 630 400 680 V800 H0Z" fill="#5A3A86" />
          {[18, 48, 352, 384].map((x, i) => (
            <g key={x} fill="#2F7A4A">
              <rect x={x - 7} y={i % 2 ? 120 : 60} width="14" height="740" rx="6" />
              {[200, 330, 460, 590].map(y => <rect key={y} x={x - 9} y={y + (i % 2) * 40} width="18" height="6" rx="3" fill="#24603A" />)}
              <path d={`M${x} ${260 + i * 30} q${i < 2 ? 40 : -40} -20 ${i < 2 ? 60 : -60} 0 q${i < 2 ? -30 : 30} 4 ${i < 2 ? -60 : 60} 0Z`} fill="#3FA864" />
            </g>
          ))}
        </>
      )}
    </svg>
  )
}
