import './phoneGuide.css'

function Player() {
  return (
    <g strokeLinecap="round">
      <path d="M-10 35L-15 74H-22M10 35L15 74H22" stroke="#302570" strokeWidth="13" fill="none" />
      {[-1, 1].map((side) => (
        <g key={side} transform={'scale(' + side + ' 1)'}>
          <g className="raiseArm">
            <path d="M14 0L34 -10L46 -36" stroke="#ffb780" strokeWidth="11" fill="none" />
            <circle cx="46" cy="-37" r="8" fill="#ffbc87" />
            <path d="M12 0L23 -5" stroke="#ff752e" strokeWidth="17" />
          </g>
        </g>
      ))}
      <rect x="-18" y="-8" width="36" height="52" rx="10" fill="#ffb81c" />
      <path d="M-7 14L0 22L8 12" stroke="white" strokeWidth="5" fill="none" />
      <circle cy="-28" r="24" fill="#372039" />
      <circle cy="-24" r="21" fill="#ffc291" />
      <path d="M-21 -26Q-23 -55 0 -49Q23 -48 22 -24L8 -36Q0 -28 -21 -26" fill="#372039" />
      <circle cx="-8" cy="-23" r="2.5" />
      <circle cx="8" cy="-23" r="2.5" />
      <path d="M-5 -16Q0 -10 5 -16" stroke="#9c2443" strokeWidth="3" fill="none" />
    </g>
  )
}
export function PhoneGuide({
  rear,
  replay,
  onDemo,
  onStart,
}: {
  rear: boolean
  replay: boolean
  onDemo: () => void
  onStart: () => void
}) {
  return (
    <div className="phoneGuide">
      <div>
        <section>
          <h2>
            スマホの カメラに
            <br />
            <em>じぶんを うつして</em> あそぶよ！
          </h2>
          <svg
            viewBox="0 0 360 170"
            role="img"
            aria-label="台に立てたスマホから1.5〜2メートル離れ、画面の中央に顔と両手が映るお手本"
          >
            <rect width="360" height="170" rx="22" fill="#c1f6ff" />
            <path d="M0 122H360V148Q360 170 338 170H22Q0 170 0 148Z" fill="#79dccc" />
            <path d="M79 42L330 4V130L79 70Z" fill="#fff" opacity=".65" />
            <path d="M13 115H126V126H13ZM26 125H39V170H26ZM102 125H115V170H102Z" fill="#aa623d" />
            <path d="M26 112L37 71L48 112" fill="#484088" />
            <g transform="translate(37 10) skewX(5)">
              <rect width="66" height="104" rx="10" fill="#241849" />
              <rect x="4" y="9" width="58" height="86" rx="6" fill="#77ddff" />
              <circle cx="33" cy="5" r="2" fill="#5bf6de" />
              <g transform="translate(33 43) scale(.51)">
                <Player />
              </g>
            </g>
            <ellipse cx="281" cy="151" rx="40" ry="6" fill="#48b4b6" />
            <g transform="translate(281 75)">
              <Player />
            </g>
            <path
              d="M128 137H240M136 131L128 137L136 143M232 131L240 137L232 143"
              fill="none"
              stroke="#322467"
              strokeWidth="3"
            />
            <text x="184" y="160" fontSize="17" fontWeight="900" textAnchor="middle" fill="#302063">
              1.5〜2 m
            </text>
          </svg>
        </section>
        <section>
          <ol>
            <li>
              {rear ? 'うしろの カメラを じぶんに むけてね' : 'がめんを じぶんに むけてね'}
              <small>おとなと いっしょに、むねの たかさの だいに スタンドで たてよう。</small>
            </li>
            <li>
              カメラを つけて はなれよう<small>まわりを みて、てを ふっても ぶつからない ところに たとう。</small>
            </li>
            <li>
              まんなかで りょうてを あげよう<small>かお・かた・りょうてが うつれば OK！</small>
            </li>
          </ol>
          <button onClick={onDemo}>▶ {replay ? 'もういちど みる' : 'あそびかたを みる'}</button>
          <button onClick={onStart}>カメラを つける</button>
          <p>
            おうちの ひとと「許可」を おしてね。
            <br />
            えいぞうは おくらないよ。ほぞんも しないよ。
          </p>
        </section>
      </div>
    </div>
  )
}
