import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { RISK_META, ROUTE_COLORS } from '../../lib/format'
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
  return {
    type: 'FeatureCollection',
    features: routes.map((route, idx) => ({
      type: 'Feature',
      properties: {
        route_id: route.route_id,
        color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
        selected: route.route_id === selectedRouteId ? 1 : 0,
      },
      geometry: {
        type: 'LineString',
        coordinates: route.geometry,
      },
    })),
  }
}

function buildCheckpointsGeoJson(route: RouteData | undefined): GeoJsonFC {
  if (!route) return EMPTY_FC
  return {
    type: 'FeatureCollection',
    features: route.checkpoints.map((cp) => {
      const meta = RISK_META[cp.risk] || RISK_META.UNASSESSED
      return {
        type: 'Feature',
        properties: {
          checkpoint_id: cp.checkpoint_id,
          sequence: cp.sequence,
          badge: `${meta.short}${cp.sequence}`,
          color: meta.color,
          risk_label: meta.label,
          eta_local: cp.eta_local,
          distance_miles: cp.distance_miles,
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
        layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm' }],
      },
      center: [-95.5, 39.5],
      zoom: 4,
    })

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('load', () => {
      map.addSource('heatmap-source', { type: 'geojson', data: EMPTY_FC })
      map.addLayer({
        id: 'heatmap-layer',
        type: 'heatmap',
        source: 'heatmap-source',
        layout: { visibility: 'none' },
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'weight'], 0, 0.15, 4, 1.0],
          'heatmap-intensity': 1.2,
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 3, 18, 8, 38],
          'heatmap-opacity': 0.72,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(27, 138, 90, 0)',
            0.2,
            'rgba(27, 138, 90, 0.55)',
            0.45,
            'rgba(196, 130, 10, 0.72)',
            0.7,
            'rgba(217, 98, 38, 0.85)',
            0.88,
            'rgba(201, 42, 42, 0.92)',
            1.0,
            'rgba(123, 17, 38, 0.96)',
          ],
        },
      })

      map.addSource('routes-source', { type: 'geojson', data: EMPTY_FC })
      map.addLayer({
        id: 'routes-line',
        type: 'line',
        source: 'routes-source',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'selected'], 1], 6, 3],
          'line-opacity': ['case', ['==', ['get', 'selected'], 1], 0.95, 0.45],
        },
      })

      map.addSource('checkpoints-source', { type: 'geojson', data: EMPTY_FC })
      map.addLayer({
        id: 'checkpoints-circle',
        type: 'circle',
        source: 'checkpoints-source',
        paint: {
          'circle-radius': 10,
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
          'text-size': 10,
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
        const windText = p.wind != null ? `${p.wind} mph` : 'N/A'
        const gustText = p.gusts != null ? ` (gusts ${p.gusts} mph)` : ''
        const rainText = p.rain != null ? `${p.rain} in/hr` : 'N/A'
        const snowText = p.snow != null ? `${p.snow} in/hr` : 'N/A'
        const html = `
          <div class="cp-popup">
            <strong>CP #${escapeHtml(String(p.sequence))} · ${escapeHtml(String(p.risk_label))}</strong>
            <div>${escapeHtml(String(p.distance_miles))} mi · ETA ${escapeHtml(String(p.eta_local))}</div>
            <div>Wind: ${escapeHtml(windText + gustText)}</div>
            <div>Rain: ${escapeHtml(rainText)} · Snow: ${escapeHtml(snowText)}</div>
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
      map.remove()
      mapRef.current = null
      readyRef.current = false
    }
  }, [])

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
        map.fitBounds(bounds, { padding: 48, maxZoom: 8, duration: 400 })
      }
    }
    if (readyRef.current) syncData()
    else map.once('load', syncData)
  }, [routes, selectedRouteId])

  return (
    <div className="map-wrapper">
      <div ref={containerRef} className="map-canvas" aria-label="Interactive route and weather map" />
      <div className="map-legend">
        {(['LOW', 'MODERATE', 'HIGH', 'SEVERE', 'NO_TRAVEL', 'UNASSESSED'] as const).map((k) => (
          <span key={k} className="legend-item">
            <i style={{ backgroundColor: RISK_META[k].color }} />
            {RISK_META[k].short}: {RISK_META[k].label}
          </span>
        ))}
      </div>
    </div>
  )
})

export type { CheckpointData }
