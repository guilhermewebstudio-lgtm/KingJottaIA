import type { GameSlug } from "@/lib/games";

/** Ilustrações originais (SVG) para os cartões dos jogos. */
export function GameArt({ game }: { game: GameSlug }) {
  if (game === "football-studio") return <FootballArt />;
  if (game === "bac-bo") return <BacBoArt />;
  return <RouletteArt />;
}

function Frame({ children, id }: { children: React.ReactNode; id: string }) {
  return (
    <svg viewBox="0 0 320 180" className="h-full w-full" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`${id}bg`} cx="70%" cy="20%" r="90%">
          <stop offset="0" stopColor="#2b1a0c" />
          <stop offset="0.6" stopColor="#121215" />
          <stop offset="1" stopColor="#0a0a0c" />
        </radialGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${id}bg)`} />
      {children}
    </svg>
  );
}

function FootballArt() {
  return (
    <Frame id="fs">
      {/* linhas de campo */}
      <g stroke="#ffffff" strokeOpacity="0.07" fill="none" strokeWidth="2">
        <circle cx="160" cy="90" r="46" />
        <line x1="160" y1="0" x2="160" y2="180" />
        <rect x="-10" y="50" width="52" height="80" />
        <rect x="278" y="50" width="52" height="80" />
      </g>
      <g transform="translate(112 96) rotate(-12)">
        <rect x="-38" y="-54" width="76" height="108" rx="10" fill="#1d4ed8" stroke="#93b4ff" strokeOpacity="0.5" />
        <circle cx="0" cy="0" r="16" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" />
        <path d="M-6 -6 L6 -6 L9 3 L0 9 L-9 3 Z" fill="#fff" fillOpacity="0.55" />
      </g>
      <g transform="translate(206 90) rotate(10)">
        <rect x="-38" y="-54" width="76" height="108" rx="10" fill="#dc2626" stroke="#ffa0a0" strokeOpacity="0.5" />
        <circle cx="0" cy="0" r="16" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" />
        <path d="M-6 -6 L6 -6 L9 3 L0 9 L-9 3 Z" fill="#fff" fillOpacity="0.55" />
      </g>
    </Frame>
  );
}

function Die({ x, y, rot, color, pips }: { x: number; y: number; rot: number; color: string; pips: [number, number][] }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x="-34" y="-34" width="68" height="68" rx="14" fill={color} stroke="#fff" strokeOpacity="0.35" />
      <rect x="-34" y="-34" width="68" height="34" rx="14" fill="#fff" fillOpacity="0.08" />
      {pips.map(([px, py], i) => (
        <circle key={i} cx={px} cy={py} r="5.5" fill="#fff" />
      ))}
    </g>
  );
}

function BacBoArt() {
  return (
    <Frame id="bb">
      <g stroke="#ff7a1a" strokeOpacity="0.18" fill="none" strokeWidth="1.5">
        <ellipse cx="160" cy="150" rx="140" ry="30" />
        <ellipse cx="160" cy="150" rx="100" ry="20" />
      </g>
      <Die x={118} y={86} rot={-14} color="#1d4ed8" pips={[[-16, -16], [16, 16], [0, 0], [-16, 16], [16, -16]]} />
      <Die x={204} y={92} rot={12} color="#dc2626" pips={[[-14, -14], [14, 14], [0, 0]]} />
    </Frame>
  );
}

function RouletteArt() {
  const reds = new Set([0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
  const segs = Array.from({ length: 24 }, (_, i) => i);
  const polar = (r: number, a: number) => [160 + r * Math.cos(a), 90 + r * Math.sin(a)];
  return (
    <Frame id="rl">
      <g className="origin-center" style={{ transformOrigin: "160px 90px" }}>
        {segs.map((i) => {
          const a0 = (i / 24) * Math.PI * 2 - Math.PI / 2;
          const a1 = ((i + 1) / 24) * Math.PI * 2 - Math.PI / 2;
          const [x0, y0] = polar(74, a0);
          const [x1, y1] = polar(74, a1);
          const [x2, y2] = polar(46, a1);
          const [x3, y3] = polar(46, a0);
          const fill = i === 0 ? "#15803d" : reds.has(i) ? "#b91c1c" : "#17171b";
          return <path key={i} d={`M${x0} ${y0} A74 74 0 0 1 ${x1} ${y1} L${x2} ${y2} A46 46 0 0 0 ${x3} ${y3} Z`} fill={fill} stroke="#c9ccd3" strokeOpacity="0.35" strokeWidth="1" />;
        })}
      </g>
      <circle cx="160" cy="90" r="78" fill="none" stroke="#ffb066" strokeOpacity="0.7" strokeWidth="3" />
      <circle cx="160" cy="90" r="46" fill="#121215" stroke="#c9ccd3" strokeOpacity="0.4" />
      <circle cx="160" cy="90" r="9" fill="#ff7a1a" />
      <circle cx="160" cy="90" r="3" fill="#fff" />
    </Frame>
  );
}
