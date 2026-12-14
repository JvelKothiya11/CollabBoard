export function BrandLogo({ size = 28, showWordmark = true, className = "" }) {
  const showDot = size >= 24;

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="48" height="48" rx="12" fill="var(--acc)" />
        <rect
          x="9.5"
          y="11"
          width="8"
          height="17"
          rx="2.6"
          fill="var(--on-acc)"
          opacity="0.55"
        />
        <rect
          x="20"
          y="15"
          width="8"
          height="21"
          rx="2.6"
          fill="var(--on-acc)"
        />
        <rect
          x="30.5"
          y="11"
          width="8"
          height="11"
          rx="2.6"
          fill="var(--on-acc)"
          opacity="0.55"
        />
        {showDot && (
          <>
            <circle
              cx="34.5"
              cy="33.5"
              r="5.6"
              fill="var(--on-acc)"
              opacity="0.28"
            />
            <circle cx="34.5" cy="33.5" r="2.9" fill="var(--on-acc)" />
          </>
        )}
      </svg>
      {showWordmark && (
        <span className="font-display text-[20px] font-medium tracking-[-0.015em] text-ink leading-none">
          CollabBoard
        </span>
      )}
    </span>
  );
}