/** Geospatial hero backdrop: satellite terrain imagery, an animated weather
    aurora field, a cartographic graticule, and flowing corridor traces that
    suggest a truck moving through the weather corridor. */
export function AnimatedCorridorBg() {
  return (
    <div className="hero-bg-layer" aria-hidden="true">
      <div className="hero-bg-image" />
      <div className="hero-bg-aurora" />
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
              stroke="rgba(148, 163, 184, 0.07)"
              strokeWidth="1"
            />
          </pattern>
          <radialGradient id="corridor-vignette" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="rgba(59, 130, 246, 0.08)" />
            <stop offset="100%" stopColor="rgba(3, 8, 22, 0)" />
          </radialGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#carto-grid)" />
        <rect width="1440" height="900" fill="url(#corridor-vignette)" />

        {/* Subtle regional highway corridor traces */}
        <path
          className="corridor-flow"
          d="M -60 660 C 240 610, 420 500, 720 490 C 1020 480, 1210 350, 1500 280"
          stroke="rgba(96, 165, 250, 0.16)"
          strokeWidth="1.5"
        />
        <path
          className="corridor-flow-alt"
          d="M -40 420 C 280 440, 520 560, 840 545 C 1100 532, 1290 610, 1500 580"
          stroke="rgba(148, 163, 184, 0.1)"
          strokeWidth="1"
        />
      </svg>
      <div className="hero-bg-scrim" />
    </div>
  )
}
