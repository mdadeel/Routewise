import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { RISK_KEYS, RISK_META } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { useI18n, type TranslationKey } from '../../i18n'
import type { CheckpointData, RouteData } from '../../types/api'

export type GeoJsonFC = GeoJSON.FeatureCollection<GeoJSON.Geometry>

export interface TripMapHandle {
  setHeatmapFrame: (fc: GeoJsonFC, visible: boolean) => void
}

interface TripMapProps {
  routes: RouteData[]
  selectedRouteId: string
  onSelectRoute: (routeId: string) => void
}

const EMPTY_FC: GeoJsonFC = { type: 'FeatureCollection', features: [] }

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function buildRoutesGeoJson(routes: RouteData[], selectedRouteId: string): GeoJsonFC {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = []

  for (const route of routes) {
    const isSelected = route.route_id === selectedRouteId
    if (!isSelected || route.checkpoints.length < 2 || route.geometry.length < 2) {
      features.push({
        type: 'Feature',
        properties: {
          route_id: route.route_id,
          color: '#71717a',
          selected: isSelected ? 1 : 0,
        },
        geometry: {
          type: 'LineString',
          coordinates: route.geometry,
        },
      })
      continue
    }

    // Split selected route into checkpoint-to-checkpoint segments colored by segment risk.
    const geom = route.geometry
    const indices: number[] = [0]
    let cursor = 0
    for (let c = 1; c < route.checkpoints.length - 1; c += 1) {
      const cp = route.checkpoints[c]
      let bestIdx = cursor
      let bestDist = Infinity
      for (let g = cursor; g < geom.length; g += 1) {
        const dx = geom[g][0] - cp.lon
        const dy = geom[g][1] - cp.lat
        const d = dx * dx + dy * dy
        if (d < bestDist) {
          bestDist = d
          bestIdx = g
        }
      }
      cursor = bestIdx
      indices.push(bestIdx)
    }
    indices.push(geom.length - 1)

    for (let i = 1; i < route.checkpoints.length; i += 1) {
      const cp = route.checkpoints[i]
      const prevCp = route.checkpoints[i - 1]
      const startIdx = indices[i - 1]
      const endIdx = Math.max(startIdx, indices[i])
      const slice = geom.slice(startIdx, endIdx + 1)
      const coords: [number, number][] = [
        [prevCp.lon, prevCp.lat],
        ...slice,
        [cp.lon, cp.lat],
      ]
      const meta = RISK_META[cp.risk] || RISK_META.UNASSESSED
      features.push({
        type: 'Feature',
        properties: {
          route_id: route.route_id,
          color: meta.color,
          selected: 1,
        },
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      })
    }
  }

  return { type: 'FeatureCollection', features }
}

function buildCheckpointsGeoJson(route: RouteData | undefined): GeoJsonFC {
  if (!route) return EMPTY_FC
  return {
    type: 'FeatureCollection',
    features: route.checkpoints.map((cp, idx) => {
      const meta = RISK_META[cp.risk] || RISK_META.UNASSESSED
      return {
        type: 'Feature',
        properties: {
          checkpoint_id: cp.checkpoint_id,
          sequence: cp.sequence,
          badge: `${meta.short}${cp.sequence}`,
          color: meta.color,
          risk: cp.risk,
          eta_local: cp.eta_local,
          distance_miles: cp.distance_miles,
          is_endpoint: idx === 0 || idx === route.checkpoints.length - 1 ? 1 : 0,
          wind: cp.weather.wind_mph,
          gusts: cp.weather.wind_gusts_mph,
          rain: cp.weather.rain_in_hr,
          snow: cp.weather.snow_in_hr,
          reason: cp.reason,
        },
        geometry: {
          type: 'Point',
          coordinates: [cp.lon, cp.lat],
        },
      }
    }),
  }
}

export const TripMap = forwardRef<TripMapHandle, TripMapProps>(function TripMap(
  { routes, selectedRouteId, onSelectRoute },
  ref,
) {
  const { t } = useI18n()
  const tRef = useRef(t)
  tRef.current = t
  const [theme] = useTheme()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const readyRef = useRef(false)
  const pendingHeatmapRef = useRef<{ fc: GeoJsonFC; visible: boolean } | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const onSelectRouteRef = useRef(onSelectRoute)
  onSelectRouteRef.current = onSelectRoute

  useImperativeHandle(ref, () => ({
    setHeatmapFrame(fc: GeoJsonFC, visible: boolean) {
      const map = mapRef.current
      if (!map || !readyRef.current) {
        pendingHeatmapRef.current = { fc, visible }
        return
      }
      const src = map.getSource('heatmap-source') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(fc)
      if (map.getLayer('heatmap-layer')) {
        map.setLayoutProperty('heatmap-layer', 'visibility', visible ? 'visible' : 'none')
      }
    },
  }))

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    let pulseTimer: number | undefined
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
            paint: {
              'raster-brightness-max': 0.48,
              'raster-contrast': 0.28,
              'raster-saturation': -0.45,
            },
          },
        ],
      },
      center: [-95.5, 39.5],
      zoom: 4,
      attributionControl: false,
    })

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right')
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('load', () => {
      map.addSource('heatmap-source', { type: 'geojson', data: EMPTY_FC })
      map.addLayer({
        id: 'heatmap-layer',
        type: 'heatmap',
        source: 'heatmap-source',
        layout: { visibility: 'none' },
        paint: {
          'heatmap-weight': [
            'interpolate',
            ['linear'],
            ['get', 'weight'],
            0,
            0.45,
            1,
            0.65,
            2,
            0.8,
            3,
            0.95,
            4,
            1.0,
          ],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 1.4, 8, 2.2],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 3, 28, 6, 42, 8, 56],
          'heatmap-opacity': 0.85,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(34, 197, 94, 0)',
            0.12,
            'rgba(34, 197, 94, 0.45)',
            0.35,
            'rgba(234, 179, 8, 0.68)',
            0.6,
            'rgba(249, 115, 22, 0.82)',
            0.82,
            'rgba(239, 68, 68, 0.92)',
            1.0,
            'rgba(153, 27, 27, 0.96)',
          ],
        },
      })

      map.addSource('routes-source', { type: 'geojson', data: EMPTY_FC })
      map.addLayer({
        id: 'routes-glow',
        type: 'line',
        source: 'routes-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'selected'], 1], 16, 0],
          'line-blur': 8,
          'line-opacity': ['case', ['==', ['get', 'selected'], 1], 0.42, 0],
        },
      })
      map.addLayer({
        id: 'routes-casing',
        type: 'line',
        source: 'routes-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#020617',
          'line-width': ['case', ['==', ['get', 'selected'], 1], 9, 4],
          'line-opacity': ['case', ['==', ['get', 'selected'], 1], 0.85, 0.35],
        },
      })
      map.addLayer({
        id: 'routes-line',
        type: 'line',
        source: 'routes-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'selected'], 1], 5, 2.5],
          'line-opacity': ['case', ['==', ['get', 'selected'], 1], 1, 0.55],
          'line-dasharray': ['case', ['==', ['get', 'selected'], 1], ['literal', [1, 0]], ['literal', [2, 2]]],
        },
      })

      map.addSource('checkpoints-source', { type: 'geojson', data: EMPTY_FC })
      map.addLayer({
        id: 'checkpoints-pulse',
        type: 'circle',
        source: 'checkpoints-source',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 16, 7, 22],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.22,
          'circle-blur': 1,
        },
      })
      map.addLayer({
        id: 'checkpoints-circle',
        type: 'circle',
        source: 'checkpoints-source',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['case', ['==', ['get', 'is_endpoint'], 1], 11, 7],
            7,
            ['case', ['==', ['get', 'is_endpoint'], 1], 15, 10],
          ],
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      })
      map.addLayer({
        id: 'checkpoints-label',
        type: 'symbol',
        source: 'checkpoints-source',
        layout: {
          'text-field': ['get', 'badge'],
          'text-size': 8.5,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#ffffff' },
      })

      map.on('click', 'routes-line', (e) => {
        const rid = e.features?.[0]?.properties?.route_id as string | undefined
        if (rid) onSelectRouteRef.current(rid)
      })

      map.on('click', 'checkpoints-circle', (e) => {
        const feature = e.features?.[0]
        if (!feature || feature.geometry.type !== 'Point') return
        const p = (feature.properties || {}) as Record<string, unknown>
        const coords = feature.geometry.coordinates as [number, number]
        const tt = tRef.current
        const riskText = tt(`riskLabel.${String(p.risk ?? 'UNASSESSED')}` as TranslationKey)
        const windText = p.wind != null ? `${p.wind} mph` : 'N/A'
        const gustText = p.gusts != null ? ` (${tt('popup.wind')} ${p.gusts} mph)` : ''
        const rainText = p.rain != null ? `${p.rain} in/hr` : 'N/A'
        const snowText = p.snow != null ? `${p.snow} in/hr` : 'N/A'
        const html = `
          <div class="cp-popup">
            <strong>${tt('popup.cp')} #${escapeHtml(String(p.sequence))} · ${escapeHtml(riskText)}</strong>
            <div>${escapeHtml(String(p.distance_miles))} mi · ETA ${escapeHtml(String(p.eta_local))}</div>
            <div>${escapeHtml(tt('popup.wind'))}: ${escapeHtml(windText + gustText)}</div>
            <div>${escapeHtml(tt('popup.rain'))}: ${escapeHtml(rainText)} · ${escapeHtml(
              tt('popup.snow'),
            )}: ${escapeHtml(snowText)}</div>
            <div class="cp-reason">${escapeHtml(String(p.reason || ''))}</div>
          </div>
        `
        popupRef.current?.remove()
        popupRef.current = new maplibregl.Popup({ offset: 12 })
          .setLngLat(coords)
          .setHTML(html)
          .addTo(map)
      })

      map.on('mouseenter', 'checkpoints-circle', () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', 'checkpoints-circle', () => {
        map.getCanvas().style.cursor = ''
      })
      // Gentle breathing pulse on the checkpoint halos.
      let pulseOpacity = 0.16
      let pulseDir = 1
      pulseTimer = window.setInterval(() => {
        pulseOpacity += pulseDir * 0.035
        if (pulseOpacity > 0.34) {
          pulseOpacity = 0.34
          pulseDir = -1
        } else if (pulseOpacity < 0.14) {
          pulseOpacity = 0.14
          pulseDir = 1
        }
        map.setPaintProperty('checkpoints-pulse', 'circle-opacity', pulseOpacity)
      }, 90)
      readyRef.current = true
      if (pendingHeatmapRef.current) {
        const { fc, visible } = pendingHeatmapRef.current
        pendingHeatmapRef.current = null
        const src = map.getSource('heatmap-source') as maplibregl.GeoJSONSource | undefined
        if (src) src.setData(fc)
        if (map.getLayer('heatmap-layer')) {
          map.setLayoutProperty('heatmap-layer', 'visibility', visible ? 'visible' : 'none')
        }
      }
    })

    mapRef.current = map
    return () => {
      if (pulseTimer) window.clearInterval(pulseTimer)
      map.remove()
      mapRef.current = null
      readyRef.current = false
    }
  }, [])

  // Restyle the basemap raster when the theme changes: dark mode desaturate/
  // darkens the tiles; light mode keeps them natural.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const dark = theme === 'dark'
    map.setPaintProperty('osm-tiles', 'raster-brightness-max', dark ? 0.48 : 1.0)
    map.setPaintProperty('osm-tiles', 'raster-contrast', dark ? 0.28 : 0.0)
    map.setPaintProperty('osm-tiles', 'raster-saturation', dark ? -0.45 : 0.0)
  }, [theme])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const syncData = () => {
      if (!readyRef.current) return
      const routesSrc = map.getSource('routes-source') as maplibregl.GeoJSONSource | undefined
      const cpSrc = map.getSource('checkpoints-source') as maplibregl.GeoJSONSource | undefined
      const selected = routes.find((r) => r.route_id === selectedRouteId) ?? routes[0]
      if (routesSrc) routesSrc.setData(buildRoutesGeoJson(routes, selectedRouteId))
      if (cpSrc) cpSrc.setData(buildCheckpointsGeoJson(selected))

      const allCoords = routes.flatMap((r) => r.geometry)
      if (allCoords.length > 1) {
        const bounds = new maplibregl.LngLatBounds(allCoords[0], allCoords[0])
        for (const pt of allCoords) bounds.extend(pt)
        map.fitBounds(bounds, {
          padding: { top: 64, bottom: 116, left: 48, right: 48 },
          maxZoom: 8,
          duration: 400,
        })
      }
    }
    if (readyRef.current) syncData()
    else map.once('load', syncData)
  }, [routes, selectedRouteId])

  return (
    <div className="map-wrapper">
      <div className="map-legend-bar" aria-label={t('legend.aria')}>
        {RISK_KEYS.map((k) => (
          <span key={k} className="legend-item">
            <i style={{ backgroundColor: RISK_META[k].color }} />
            <span className="legend-code">{RISK_META[k].short}</span>
            <span className="legend-text">{t(`riskLabel.${k}` as TranslationKey)}</span>
          </span>
        ))}
      </div>
      <div ref={containerRef} className="map-canvas" aria-label={t('map.interactive.aria')} />
    </div>
  )
})

export type { CheckpointData }
