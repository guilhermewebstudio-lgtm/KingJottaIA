import { useId } from "react";

/** Símbolo: coroa moderna + nós/circuitos (IA). */
export function LogoSymbol({ size = 40, glow = false }: { size?: number; glow?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="KingJA"
      className={glow ? "animate-pulse-glow" : undefined}
    >
      <defs>
        <linearGradient id={`${id}g`} x1="12" y1="8" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffc58a" />
          <stop offset="0.5" stopColor="#ff7a1a" />
          <stop offset="1" stopColor="#c9ccd3" />
        </linearGradient>
      </defs>
      <path
        d="M8 47 L11 19 L23.5 31 L32 13 L40.5 31 L53 19 L56 47 Z"
        fill={`url(#${id}g)`}
        fillOpacity="0.16"
        stroke={`url(#${id}g)`}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="9" y="51" width="46" height="5.5" rx="2.75" fill={`url(#${id}g)`} />
      <g stroke={`url(#${id}g)`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M22 47 V41 L27 36" />
        <path d="M42 47 V41 L37 36" />
        <path d="M32 47 V38" />
      </g>
      <g fill={`url(#${id}g)`}>
        <circle cx="11" cy="19" r="3.6" />
        <circle cx="32" cy="13" r="3.6" />
        <circle cx="53" cy="19" r="3.6" />
        <circle cx="27" cy="35" r="2" />
        <circle cx="37" cy="35" r="2" />
        <circle cx="32" cy="36.5" r="2" />
      </g>
    </svg>
  );
}

export function Logo({ size = 36, glow = false }: { size?: number; glow?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoSymbol size={size} glow={glow} />
      <span className="font-extrabold tracking-tight text-[#f2f2f5]" style={{ fontSize: size * 0.62 }}>
        King<span className="text-orange">JA</span>
      </span>
    </span>
  );
}
