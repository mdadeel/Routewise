import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/Icons'
import type { GeoJsonFC, TripMapHandle } from '../map/TripMap'
import type { HeatmapResponse } from '../../types/api'

interface HeatmapControlsProps {
  heatmap: HeatmapResponse | undefined
  isLoading: boolean
  isError: boolean
  mapRef: React.RefObject<TripMapHandle | null>
}

export function HeatmapControls({
  heatmap,
  isLoading,
  isError,
  mapRef,
}: HeatmapControlsProps) {
  const [hourIndex, setHourIndex] = useState(0)
  const [enabled, setEnabled] = useState(true)
  const [playing, setPlaying] = useState(false)
  const rafRef = useRef<number | null>(null)

  // Precompute all 48 hourly GeoJSON FeatureCollections once per heatmap payload.
  const hourlyFrames = useMemo<GeoJsonFC[]>(() => {
    if (!heatmap) return []
    return Array.from({ length: heatmap.hour_count }, (_, h) => ({
      type: 'FeatureCollection',
      features: heatmap.cells
        .filter((cell) => (cell.risks[h] ?? -1) >= 0)
        .map((cell) => ({
          type: 'Feature',
          properties: { weight: cell.risks[h] ?? 0 },
          geometry: { type: 'Point', coordinates: [cell.lon, cell.lat] },
        })),
    }))
  }, [heatmap])

  useEffect(() => {
    setHourIndex(0)
    setPlaying(false)
  }, [heatmap?.assessment_id])

  useEffect(() => {
    if (!playing || !heatmap) return undefined
    const id = window.setInterval(() => {
      setHourIndex((prev) => (prev + 1) % heatmap.hour_count)
    }, 350)
    return () => window.clearInterval(id)
  }, [playing, heatmap])

  useEffect(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      const frame = hourlyFrames[hourIndex] ?? { type: 'FeatureCollection', features: [] }
      mapRef.current?.setHeatmapFrame(frame, enabled && hourlyFrames.length > 0)
    })
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [hourIndex, enabled, hourlyFrames, mapRef])

  if (isError) {
    return (
      <div className="heatmap-bar heatmap-warn">
        Corridor heatmap unavailable right now; route risk assessment remains valid.
      </div>
    )
  }

  if (isLoading || !heatmap) {
    return (
      <div className="heatmap-bar">
        <span>Loading 48-hour corridor forecast...</span>
      </div>
    )
  }

  const currentMeta = heatmap.hours[hourIndex]
  const currentSummary = heatmap.hour_summaries?.[hourIndex]

  return (
    <div className="heatmap-bar">
      <div className="heatmap-scrubber-row">
        <button
          type="button"
          className="play-btn"
          onClick={() => setPlaying((p) => !p)}
          disabled={!enabled}
          aria-label={playing ? 'Pause forecast playback' : 'Play forecast playback'}
        >
          <Icon name={playing ? 'pause' : 'play'} size={12} />
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>

        <input
          type="range"
          min={0}
          max={Math.max(0, heatmap.hour_count - 1)}
          step={1}
          value={hourIndex}
          disabled={!enabled}
          aria-label="Corridor forecast hour offset"
          onChange={(e) => {
            setPlaying(false)
            setHourIndex(Number(e.target.value))
          }}
          className="heatmap-slider"
        />

        <strong className="mono-val heatmap-time-label">
          {currentMeta?.label ?? `+${hourIndex}h`}
        </strong>
      </div>

      <div className="heatmap-meta-row">
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>Heatmap (0–47h)</span>
        </label>

        {currentSummary && (
          <div className="heatmap-stats">
            <span>
              Wind <b>{currentSummary.peak_wind_mph} mph</b>
            </span>
            {currentSummary.peak_rain_in_hr > 0 && (
              <span>
                Rain <b>{currentSummary.peak_rain_in_hr} in/hr</b>
              </span>
            )}
            {currentSummary.peak_snow_in_hr > 0 && (
              <span>
                Snow <b>{currentSummary.peak_snow_in_hr} in/hr</b>
              </span>
            )}
            {currentSummary.severe_or_worse_cells > 0 && (
              <span className="stat-danger">
                {currentSummary.severe_or_worse_cells} Severe/X
              </span>
            )}
            {currentSummary.high_cells > 0 && (
              <span className="stat-warn">{currentSummary.high_cells} High</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
