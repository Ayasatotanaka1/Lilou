// Le logo Lilou : le « o » est la tête de Lilou, le chat de Gary
export default function Logo({ height = 40 }) {
  return (
    <svg viewBox="0 0 450 220" height={height} role="img" aria-label="Lilou" style={{ display: 'block' }}>
      <text x="0" y="190" textLength="200" lengthAdjust="spacingAndGlyphs" fontFamily="Rubik, Arial, sans-serif" fontSize="180" fontWeight="700" fill="currentColor">Lil</text>
      <g transform="translate(195 59) scale(0.71)">
        <polygon points="42,88 50,30 90,60" fill="#E8846A" stroke="#E8846A" strokeWidth="16" strokeLinejoin="round" />
        <polygon points="158,88 150,30 110,60" fill="#E8846A" stroke="#E8846A" strokeWidth="16" strokeLinejoin="round" />
        <polygon points="54,72 56,46 74,62" fill="#F6C1B0" stroke="#F6C1B0" strokeWidth="6" strokeLinejoin="round" />
        <polygon points="146,72 144,46 126,62" fill="#F6C1B0" stroke="#F6C1B0" strokeWidth="6" strokeLinejoin="round" />
        <ellipse cx="100" cy="118" rx="76" ry="66" fill="#E8846A" />
        <circle cx="72" cy="110" r="15" fill="#1E2B2F" />
        <circle cx="77" cy="104" r="5.5" fill="#FAF6F0" />
        <circle cx="68" cy="115" r="2.5" fill="#FAF6F0" />
        <circle cx="128" cy="112" r="9.5" fill="#1E2B2F" />
        <circle cx="131" cy="108" r="3.5" fill="#FAF6F0" />
        <ellipse cx="56" cy="136" rx="12" ry="7" fill="#F6A88F" />
        <ellipse cx="144" cy="136" rx="12" ry="7" fill="#F6A88F" />
        <path d="M95 127 Q100 124 105 127 Q100 133 95 127 Z" fill="#1E2B2F" />
        <path d="M88 136 Q94 145 100 136 Q106 145 112 136" fill="none" stroke="#1E2B2F" strokeWidth="4" strokeLinecap="round" />
      </g>
      <text x="332" y="190" textLength="104" lengthAdjust="spacingAndGlyphs" fontFamily="Rubik, Arial, sans-serif" fontSize="180" fontWeight="700" fill="currentColor">u</text>
    </svg>
  );
}
