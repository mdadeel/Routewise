/** Realistic geospatial hero backdrop: satellite terrain imagery + subtle cartographic graticule. */
export function AnimatedCorridorBg() {
  return (
    <div className="hero-bg-layer" aria-hidden="true">
      <div className="hero-bg-image" />
      <svg
        className="hero-carto-overlay"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <pattern id="carto-grid" width="120" height="120" patternUnits="userSpaceOnUse">
            <path
              d="M 120 0 L 0 0 0 120"
              stroke="rgba(148, 163, 184, 0.06)"
              strokeWidth="1"
            />
          </pattern>
          <radialGradient id="corridor-vignette" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="rgba(59, 130, 246, 0.06)" />
            <stop offset="100%" stopColor="rgba(3, 8, 22, 0)" />
          </radialGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#carto-grid)" />
        <rect width="1440" height="900" fill="url(#corridor-vignette)" />

        {/* Subtle regional highway corridor traces */}
        <path
          d="M -60 660 C 240 610, 420 500, 720 490 C 1020 480, 1210 350, 1500 280"
          stroke="rgba(96, 165, 250, 0.14)"
          strokeWidth="1.5"
        />
        <path
          d="M -40 420 C 280 440, 520 560, 840 545 C 1100 532, 1290 610, 1500 580"
          stroke="rgba(148, 163, 184, 0.09)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
      </svg>
      <div className="hero-bg-scrim" />
    </div>
  )
}
