type LogoMarkProps = { size?: number; className?: string };

/** "T" monogram: the crossbar is a flight arc, a dashed coral route leaves the stem and ends in a plane. */
export function LogoMark({ size = 40, className }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true">
      <defs>
        <linearGradient id="tf-bg" x1="6" y1="4" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2B8FF0" />
          <stop offset="1" stopColor="#0B2F5A" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#tf-bg)" />
      {/* crossbar = flight arc */}
      <path d="M12 17.5 Q24 11.5 36 17.5" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      {/* stem */}
      <path d="M24 15 V34" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      {/* route */}
      <path
        d="M24 36.5 C31 37 35.5 32 36.5 25.5"
        stroke="#FF7A5C"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="0.1 4"
      />
      <circle cx="24" cy="36.5" r="2.2" fill="#FF7A5C" />
      {/* plane */}
      <path
        d="M0 -4.2 L3.4 3.6 L0 2 L-3.4 3.6 Z"
        transform="translate(37 21.5) rotate(12)"
        fill="#FF7A5C"
        stroke="#FF7A5C"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={38} />
      <span className="text-lg font-semibold tracking-tight text-ocean-950">
        Travel<span className="text-coral-500">Friend</span>
      </span>
    </span>
  );
}
