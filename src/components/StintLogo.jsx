export function StintLogo({
  size = 26,
  showWordmark = true,
  monochrome = false,
  className = '',
}) {
  return (
    <span
      className={className || undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="stint logo"
      >
        <rect
          x="6"
          y="27.5"
          width="15"
          height="6"
          rx="3"
          fill="currentColor"
          opacity={monochrome ? 0.38 : 0.45}
        />
        <rect
          x="12.5"
          y="17"
          width="15"
          height="6"
          rx="3"
          fill="currentColor"
          opacity={monochrome ? 0.72 : 1}
        />
        <rect
          x="19"
          y="6.5"
          width="15"
          height="6"
          rx="3"
          fill={monochrome ? 'currentColor' : '#B85B3F'}
        />
      </svg>
      {showWordmark && (
        <span
          style={{
            fontFamily: "var(--font-sans, 'Plus Jakarta Sans', sans-serif)",
            fontWeight: 700,
            fontSize: `${Math.round(size * 0.77)}px`,
            letterSpacing: '-0.04em',
            lineHeight: 1,
            color: 'currentColor',
          }}
        >
          stint
        </span>
      )}
    </span>
  );
}

export default StintLogo;
