export function DaymarkLogo({ size = 26, showWordmark = true }) {
  return (
    <span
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
        aria-hidden="true"
      >
        <rect x="6" y="27.5" width="15" height="6" rx="3" fill="currentColor" opacity="0.45" />
        <rect x="12.5" y="17" width="15" height="6" rx="3" fill="currentColor" />
        <rect x="19" y="6.5" width="15" height="6" rx="3" fill="#B85B3F" />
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
          daymark
        </span>
      )}
    </span>
  );
}

export default DaymarkLogo;
