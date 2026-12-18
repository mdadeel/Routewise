import { useState } from 'react'
import { Icon } from '../../components/Icons'
import { RISK_META, ROUTE_COLORS, formatLocalDateTime } from '../../lib/format'
import { useI18n, type TranslationKey } from '../../i18n'
import type { RecommendationData, RouteData } from '../../types/api'

export interface TripSummaryMeta {
  originLabel: string
  destinationLabel: string
  departureUtc: string
  displayTimezone: string
  loadWeightLb: number
  intervalMiles: number
}

interface RouteComparisonProps {
  routes: RouteData[]
  recommendation: RecommendationData
  selectedRouteId: string
  onSelectRoute: (routeId: string) => void
  mobileSheetOpen: boolean
  onMobileSheetToggle: () => void
  trip: TripSummaryMeta
}

function riskLabel(risk: RouteData['checkpoints'][number]['risk']): TranslationKey {
  return `riskLabel.${risk}` as TranslationKey
}

function RouteDetailsBody({ route }: { route: RouteData }) {
  const { t } = useI18n()
  const peakCp = route.checkpoints.reduce<RouteData['checkpoints'][number] | null>(
    (worst, cp) => {
      if (!worst) return cp
      return cp.risk_level > worst.risk_level ? cp : worst
    },
    null,
  )

  return (
    <div className="route-card-details">
      {peakCp && (
        <div className={`peak-hazard-line ${peakCp.risk_level >= 2 ? 'is-elevated' : ''}`}>
          {peakCp.risk_level >= 1 ? (
            <>
              <strong>{t('details.peak')}</strong> CP #{peakCp.sequence} ({peakCp.distance_miles.toFixed(
                0,
              )} mi · {peakCp.eta_local}) — {peakCp.reason}
            </>
          ) : (
            <>
              <strong>{t('details.allClear', { count: route.checkpoints.length })}</strong>{' '}
              {t('details.lowRisk')}
            </>
          )}
        </div>
      )}

      <div className="route-card-meta">
        <div className="meta-stat">
          <span className="meta-label">{t('details.destEta')}</span>
          <strong className="mono-val">{route.destination_eta_local}</strong>
        </div>
        <div className="meta-stat">
          <span className="meta-label">{t('details.avgRisk')}</span>
          <strong className="mono-val">
            {route.avg_risk !== null ? route.avg_risk.toFixed(2) : 'N/A'}
          </strong>
        </div>
        <div className="meta-stat">
          <span className="meta-label">{t('details.noTravel')}</span>
          <strong
            className={`mono-val ${route.risk_miles.NO_TRAVEL > 0 ? 'text-danger' : ''}`}
          >
            {route.risk_miles.NO_TRAVEL.toFixed(0)} mi
          </strong>
        </div>
      </div>

      <div className="route-card-metrics">
        <div className="exposure-cell">
          <span className="exposure-label">{t('risk.severe')}</span>
          <strong className={`mono-val ${route.risk_miles.SEVERE > 0 ? 'text-severe' : ''}`}>
            {route.risk_miles.SEVERE.toFixed(0)} mi
          </strong>
        </div>
        <div className="exposure-cell">
          <span className="exposure-label">{t('risk.high')}</span>
          <strong className={`mono-val ${route.risk_miles.HIGH > 0 ? 'text-high' : ''}`}>
            {route.risk_miles.HIGH.toFixed(0)} mi
          </strong>
        </div>
        <div className="exposure-cell">
          <span className="exposure-label">{t('risk.moderate')}</span>
          <strong className="mono-val">{route.risk_miles.MODERATE.toFixed(0)} mi</strong>
        </div>
        <div className="exposure-cell">
          <span className="exposure-label">{t('risk.low')}</span>
          <strong className="mono-val">{route.risk_miles.LOW.toFixed(0)} mi</strong>
        </div>
      </div>

      {route.checkpoints.length > 1 && (
        <div className="milepost-strip-wrap" aria-label={t('milepost.aria')}>
          <div className="milepost-strip">
            {route.checkpoints.slice(1).map((cp, cpIdx) => {
              const prevDist = route.checkpoints[cpIdx]?.distance_miles ?? 0
              const segMiles = Math.max(0.5, cp.distance_miles - prevDist)
              const meta = RISK_META[cp.risk] || RISK_META.UNASSESSED
              return (
                <span
                  key={cp.checkpoint_id}
                  className="milepost-segment"
                  style={{
                    flexGrow: segMiles,
                    backgroundColor: meta.color,
                  }}
                  title={`#${cp.sequence} (${cp.distance_miles.toFixed(0)} mi) · ${t(
                    riskLabel(cp.risk),
                  )} · ETA ${cp.eta_local}`}
                />
              )
            })}
          </div>
          <div className="milepost-labels">
            <span>{t('milepost.start')}</span>
            <span>{t('milepost.checkpoints', { count: route.checkpoints.length })}</span>
            <span>{route.distance_miles.toFixed(0)} mi</span>
          </div>
        </div>
      )}
    </div>
  )
}

export function RouteComparison({
  routes,
  recommendation,
  selectedRouteId,
  onSelectRoute,
  mobileSheetOpen,
  onMobileSheetToggle,
  trip,
}: RouteComparisonProps) {
  const { t } = useI18n()
  const [expandedId, setExpandedId] = useState<string | null>(selectedRouteId)
  const selectedRoute = routes.find((r) => r.route_id === selectedRouteId) ?? routes[0]

  const departureDisplay =
    selectedRoute?.checkpoints[0]?.eta_local ??
    formatLocalDateTime(trip.departureUtc, trip.displayTimezone)

  const handleCardClick = (routeId: string) => {
    onSelectRoute(routeId)
    setExpandedId((prev) => (prev === routeId ? null : routeId))
  }

  return (
    <section
      className={`comparison-panel ${mobileSheetOpen ? 'sheet-open' : 'sheet-collapsed'}`}
      aria-label={t('route.compare.aria')}
    >
      <div className="sheet-handle" aria-hidden="true" />

      <div className="mobile-sheet-header">
        <div className="mobile-route-pills" role="tablist" aria-label={t('route.selectAria')}>
          {routes.map((route, idx) => {
            const isSelected = route.route_id === selectedRoute?.route_id
            const isRec = route.route_id === recommendation.recommended_route_id
            const isLeastBad = route.route_id === recommendation.least_bad_route_id
            const color = ROUTE_COLORS[idx % ROUTE_COLORS.length]
            return (
              <button
                key={route.route_id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`route-pill-btn ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  onSelectRoute(route.route_id)
                  setExpandedId(route.route_id)
                }}
              >
                <span
                  className="route-swatch route-pill-swatch"
                  style={{ backgroundColor: color }}
                />
                <span className="route-pill-label">
                  {route.label}
                  {isRec ? ` · ${t('tag.best')}` : isLeastBad ? ` · ${t('tag.least')}` : ''}
                </span>
                <span className="route-pill-dur mono-val">{route.duration_display}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className="sheet-expand-btn"
          aria-expanded={mobileSheetOpen}
          aria-label={mobileSheetOpen ? t('sheet.collapse') : t('sheet.expand')}
          onClick={onMobileSheetToggle}
        >
          {mobileSheetOpen ? '▾' : '▴'}
        </button>
      </div>

      <div className="mobile-collapsible-body">
        <div className="journey-card" aria-label={t('journey.aria')}>
          <div className="journey-timeline">
            <div className="journey-rail-col" aria-hidden="true">
              <span className="journey-dot-origin" />
              <span className="journey-connector" />
              <span className="journey-pin-wrap">
                <Icon name="pin" size={14} />
              </span>
            </div>

            <div className="journey-stops">
              <div className="journey-stop">
                <div className="journey-stop-label" title={trip.originLabel}>
                  {trip.originLabel}
                </div>
                <div className="journey-stop-time mono-val">
                  <span>{t('journey.dep')}</span> {departureDisplay}
                </div>
              </div>

              <div className="journey-stop">
                <div className="journey-stop-label" title={trip.destinationLabel}>
                  {trip.destinationLabel}
                </div>
                <div className="journey-stop-time mono-val">
                  <span>{t('journey.eta')}</span> {selectedRoute?.destination_eta_local ?? '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="journey-meta-strip mono-val">
            <span>
              {trip.loadWeightLb.toLocaleString()} {t('journey.lb')}
            </span>
            <span>{t('journey.interval', { miles: trip.intervalMiles })}</span>
            {selectedRoute && (
              <span>
                {t('journey.distance', {
                  miles: selectedRoute.distance_miles.toFixed(1),
                  duration: selectedRoute.duration_display,
                })}
              </span>
            )}
          </div>
        </div>

        {(() => {
          const recRoute = routes.find((r) => r.route_id === recommendation.recommended_route_id)
          const isSelectedRec = selectedRoute?.route_id === recommendation.recommended_route_id
          if (recommendation.all_disqualified || isSelectedRec || !recRoute || !selectedRoute) {
            return (
              <div
                className={`recommendation-banner ${
                  recommendation.all_disqualified ? 'is-disqualified' : ''
                }`}
              >
                <div className="rec-badge">
                  {recommendation.all_disqualified ? t('rec.noSafe') : t('rec.recommended')}
                </div>
                <p className="rec-rationale">{recommendation.rationale}</p>
              </div>
            )
          }
          const diffMin = Math.max(
            0,
            Math.round((selectedRoute.duration_seconds - recRoute.duration_seconds) / 60),
          )
          return (
            <div className="recommendation-banner is-alternative">
              <div className="rec-badge">{t('rec.alternative')}</div>
              <p className="rec-rationale">
                {diffMin > 0
                  ? t('rec.slower', { minutes: diffMin, route: recRoute.label })
                  : t('rec.alt', { route: recRoute.label })}
              </p>
            </div>
          )
        })()}

        <div className="route-card-list">
          {routes.map((route, idx) => {
            const isSelected = route.route_id === selectedRoute?.route_id
            const isExpanded = expandedId === route.route_id
            const isRec = route.route_id === recommendation.recommended_route_id
            const isLeastBad = route.route_id === recommendation.least_bad_route_id
            const color = ROUTE_COLORS[idx % ROUTE_COLORS.length]

            return (
              <button
                key={route.route_id}
                type="button"
                aria-expanded={isExpanded}
                className={`route-card ${isSelected ? 'is-selected' : ''} ${
                  isExpanded ? 'is-expanded' : ''
                }`}
                onClick={() => handleCardClick(route.route_id)}
              >
                <div className="route-card-head">
                  <span className="route-card-title">
                    <span className="route-swatch" style={{ backgroundColor: color }} />
                    <strong>{route.label}</strong>
                    {isRec && <span className="tag-rec">{t('tag.best')}</span>}
                    {isLeastBad && <span className="tag-warn">{t('tag.least')}</span>}
                  </span>
                  <span className="route-head-right">
                    <span
                      className="status-pill"
                      style={{
                        backgroundColor: route.complete
                          ? 'rgba(16, 185, 129, 0.16)'
                          : 'var(--surface-subtle)',
                        color: route.complete ? 'var(--status-low)' : 'var(--text-dim)',
                      }}
                    >
                      {route.complete ? t('route.complete') : t('route.incomplete')}
                    </span>
                    <span className="route-chevron" aria-hidden="true">
                      {isExpanded ? '▴' : '▾'}
                    </span>
                  </span>
                </div>

                <div className="route-compact-line mono-val">
                  <span>{route.distance_miles.toFixed(1)} mi</span>
                  <span>{route.duration_display}</span>
                  <span>
                    {t('risk.severe')} <b>{route.risk_miles.SEVERE.toFixed(0)}</b>
                  </span>
                  <span>
                    {t('risk.high')} <b>{route.risk_miles.HIGH.toFixed(0)}</b>
                  </span>
                  <span>
                    {t('details.avgRisk')} <b>{route.avg_risk !== null ? route.avg_risk.toFixed(2) : 'N/A'}</b>
                  </span>
                </div>

                {isExpanded && <RouteDetailsBody route={route} />}
              </button>
            )
          })}
        </div>

        {selectedRoute && (
          <div className="mobile-selected-route">
            <RouteDetailsBody route={selectedRoute} />
          </div>
        )}
      </div>
    </section>
  )
}
