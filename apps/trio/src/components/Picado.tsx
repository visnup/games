/** Papel picado: a string of cut-paper flags. */
const FLAGS = ["#e3266f", "#f6c21c", "#19b3b1", "#f28c28", "#8e44ad", "#7cc242", "#ff5fa2", "#2f6fd0"];
const W = 64;
const H = 58;

/** A flag's outline: straight top and sides, and a zigzag hem. */
const outline = `M0 0H${W}V${H - 8}${Array.from({ length: 8 }, (_, i) => `L${W - i * 8 - 4} ${H}L${W - i * 8 - 8} ${H - 8}`).join("")}Z`;

/** The cut-outs, one per pattern. */
const CUTS = [
  // a flower in a ring of dots
  <g key="flower">
    <circle cx="32" cy="24" r="5" />
    {Array.from({ length: 8 }, (_, i) => (
      <ellipse key={i} cx="32" cy="12" rx="3" ry="6" transform={`rotate(${i * 45} 32 24)`} />
    ))}
    {[8, 20, 32, 44, 56].map((x) => (
      <circle key={x} cx={x} cy="43" r="2.2" />
    ))}
  </g>,
  // a diamond with four small ones
  <g key="diamond">
    <path d="M32 10L44 24L32 38L20 24Z" />
    <path d="M32 18L37 24L32 30L27 24Z" fill="white" />
    {[
      [10, 10],
      [54, 10],
      [10, 38],
      [54, 38],
    ].map(([x, y]) => (
      <path key={`${x}${y}`} d={`M${x} ${y - 5}L${x + 4} ${y}L${x} ${y + 5}L${x - 4} ${y}Z`} />
    ))}
    <rect x="6" y="45" width="52" height="2.5" />
  </g>,
  // a sun
  <g key="sun">
    <circle cx="32" cy="24" r="7" />
    {Array.from({ length: 12 }, (_, i) => (
      <path key={i} d="M30.5 6L33.5 6L32 13Z" transform={`rotate(${i * 30} 32 24)`} />
    ))}
    {[12, 22, 32, 42, 52].map((x) => (
      <path key={x} d={`M${x - 3} 44L${x} 40L${x + 3} 44L${x} 48Z`} />
    ))}
  </g>,
];

export function Picado({ count = 16 }: { count?: number }) {
  const gap = 8;
  const width = count * (W + gap);
  return (
    <svg className="picado" viewBox={`0 0 ${width} ${H + 6}`} preserveAspectRatio="xMidYMin slice" aria-hidden>
      <defs>
        {CUTS.map((cut, i) => (
          <mask key={i} id={`cut${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <path d={outline} fill="white" />
            <g fill="black">{cut}</g>
          </mask>
        ))}
      </defs>
      <path d={`M0 3Q${width / 2} 9 ${width} 3`} stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.5" fill="none" />
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${i * (W + gap) + gap / 2} 4)`}>
          <g className="flag" style={{ animationDelay: `${-((i * 0.37) % 3)}s` }}>
            <rect width={W} height={H} fill={FLAGS[i % FLAGS.length]} mask={`url(#cut${i % CUTS.length})`} />
          </g>
        </g>
      ))}
    </svg>
  );
}
