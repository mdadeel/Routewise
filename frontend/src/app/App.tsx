import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { Icon } from '../components/Icons'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { ThemeToggle } from '../components/ThemeToggle'
import {
  fetchHealth,
  fetchHeatmap,
  postPlan,
  ApiClientError,
  shouldRetryQuery,
} from '../lib/api'
import { useTheme } from '../lib/theme'
import { useI18n } from '../i18n'
import type { PlanRequest, PlanResponse } from '../types/api'
import { AnimatedCorridorBg } from '../features/trip-form/AnimatedCorridorBg'
import { TripForm } from '../features/trip-form/TripForm'
import { RouteComparison } from '../features/routes/RouteComparison'
import { HeatmapControls } from '../features/heatmap/HeatmapControls'
import type { TripMapHandle } from '../features/map/TripMap'

const TripMap = lazy(() =>
  import('../features/map/TripMap').then((mod) => ({ default: mod.TripMap })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetryQuery, staleTime: 5 * 60 * 1000 },
  },
})

function PlannerWorkspace() {
  const { t } = useI18n()
  const [theme, toggleTheme] = useTheme()
  const mapRef = useRef<TripMapHandle | null>(null)
  const dispatchRailRef = useRef<HTMLDivElement | null>(null)
  const [sheetHeight, setSheetHeight] = useState(84)
  const [plan, setPlan] = useState<PlanResponse | null>(null)
  const [lastRequest, setLastRequest] = useState<PlanRequest | null>(null)
  const [editingTrip, setEditingTrip] = useState(true)
  const [selectedRouteId, setSelectedRouteId] = useState<string>('')
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [toastOpen, setToastOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
  })

  const planMutation = useMutation({
    mutationFn: postPlan,
    onSuccess: (data) => {
      setPlan(data)
      setEditingTrip(false)
      setFieldErrors({})
      setServerError(null)
      setToastOpen(data.warnings.length > 0)
      setNotifOpen(false)
      const preferred =
        data.recommendation.recommended_route_id ??
        data.recommendation.least_bad_route_id ??
        data.routes[0]?.route_id ??
        ''
      setSelectedRouteId(preferred)
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setServerError(err.message)
        setFieldErrors(err.fields)
      } else {
        setServerError('Unable to reach route planning service.')
      }
    },
  })

  const heatmapQuery = useQuery({
    queryKey: ['heatmap', plan?.assessment_id],
    queryFn: () => fetchHeatmap(plan!.assessment_id),
    enabled: Boolean(plan?.assessment_id),
  })

  const handlePlanSubmit = (payload: PlanRequest) => {
    setServerError(null)
    setFieldErrors({})
    setLastRequest(payload)
    planMutation.mutate(payload)
  }

  const showPlannerStage = editingTrip || !plan
  const hasRoutes = Boolean(plan && plan.routes.length > 0)

  useEffect(() => {
    const el = dispatchRailRef.current
    if (!el || showPlannerStage || !hasRoutes) return
    const update = () => setSheetHeight(Math.ceil(el.getBoundingClientRect().height))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [showPlannerStage, plan, hasRoutes, mobileSheetOpen])

  return (
    <div className={`app-shell ${showPlannerStage ? 'is-hero' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <img src="/logo.svg" width={24} height={24} alt="" className="brand-icon" />
          <strong>Routewise</strong>
          <span>{t('brand.tagline')}</span>
        </div>

        <div className="topbar-actions">
          {plan && !editingTrip && (
            <button
              type="button"
              className="edit-trip-btn icon-only"
              aria-label={t('editTrip.aria')}
              title={t('editTrip')}
              onClick={() => setEditingTrip(true)}
            >
              <Icon name="edit" size={15} />
            </button>
          )}
          {plan && editingTrip && (
            <button
              type="button"
              className="edit-trip-btn"
              onClick={() => setEditingTrip(false)}
            >
              <Icon name="arrow" size={14} />
              <span>{t('backToMap')}</span>
            </button>
          )}
          {plan && plan.warnings.length > 0 && (
            <div className="notif-wrap">
              <button
                type="button"
                className="notif-btn"
                aria-label={t('notif.aria')}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
              >
                <Icon name="bell" size={15} />
                <span className="notif-count">{plan.warnings.length}</span>
              </button>
              {notifOpen && (
                <div className="notif-popover" role="dialog" aria-label={t('notif.title')}>
                  <div className="notif-popover-head">
                    <strong>{t('notif.title')}</strong>
                    <button
                      type="button"
                      className="icon-close-btn"
                      aria-label={t('notif.close')}
                      onClick={() => setNotifOpen(false)}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                  <div className="notif-list">
                    {plan.warnings.map((w) => (
                      <div key={w} className="notif-item">
                        <Icon name="alert" size={14} className="warning-icon" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {healthQuery.isError && (
            <div className="status-chip">
              <Icon name="shield" size={13} />
              <span>{t('apiOffline')}</span>
            </div>
          )}
          <LanguageSwitcher />
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      {showPlannerStage ? (
        <main className="hero-stage">
          <AnimatedCorridorBg />
          <div className="hero-content">
            <div className="hero-copy">
              <h1>
                {t('hero.title')}
              </h1>
              <p>{t('hero.subtitle')}</p>
            </div>
            <TripForm
              loading={planMutation.isPending}
              serverError={serverError}
              fieldErrors={fieldErrors}
              onSubmit={handlePlanSubmit}
            />
          </div>
        </main>
      ) : (
        <main className="dispatch-layout">
          <div className="dispatch-rail" ref={dispatchRailRef}>
            {hasRoutes ? (
              <RouteComparison
                routes={plan.routes}
                recommendation={plan.recommendation}
                selectedRouteId={selectedRouteId}
                onSelectRoute={setSelectedRouteId}
                mobileSheetOpen={mobileSheetOpen}
                onMobileSheetToggle={() => setMobileSheetOpen((open) => !open)}
                trip={{
                  originLabel: lastRequest?.origin.label ?? t('origin'),
                  destinationLabel: lastRequest?.destination.label ?? t('destination'),
                  departureUtc: plan.departure_utc,
                  displayTimezone: plan.display_timezone,
                  loadWeightLb: plan.load_weight_lb,
                  intervalMiles: plan.checkpoint_interval_miles,
                }}
              />
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Icon name="route" size={28} />
                </div>
                <h2>{t('empty.title')}</h2>
                <p>{t('empty.subtitle')}</p>
                <button
                  type="button"
                  className="submit-btn"
                  onClick={() => setEditingTrip(true)}
                >
                  <span>{t('form.title')}</span>
                </button>
              </div>
            )}
          </div>

          {toastOpen && plan.warnings.length > 0 && (
            <div className="toast-stack" role="status" aria-live="polite">
              <div className="toast-card">
                <Icon name="alert" size={15} className="warning-icon" />
                <div className="toast-body">
                  {plan.warnings.map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
                <button
                  type="button"
                  className="icon-close-btn"
                  aria-label={t('notif.close')}
                  onClick={() => setToastOpen(false)}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            </div>
          )}

          <section className="map-stage" aria-label={t('map.aria')}>
            <div className="map-card">
              {hasRoutes ? (
                <Suspense
                  fallback={
                    <div className="skeleton-card map-skeleton">
                      <span className="skeleton-shimmer" />
                      <span>{t('mapLoading')}</span>
                    </div>
                  }
                >
                  <TripMap
                    ref={mapRef}
                    routes={plan.routes}
                    selectedRouteId={selectedRouteId}
                    onSelectRoute={setSelectedRouteId}
                  />
                </Suspense>
              ) : (
                <div className="map-card map-placeholder">
                  <div className="empty-state">
                    <div className="empty-state-icon">
                      <Icon name="route" size={28} />
                    </div>
                    <h2>{t('empty.title')}</h2>
                    <p>{t('empty.subtitle')}</p>
                  </div>
                </div>
              )}
              {hasRoutes && (
                <div
                  className={`heatmap-dock ${mobileSheetOpen ? 'is-hidden-mobile' : ''}`}
                  style={{ '--sheet-height': `${sheetHeight}px` } as React.CSSProperties}
                >
                  <HeatmapControls
                    heatmap={heatmapQuery.data}
                    isLoading={heatmapQuery.isLoading}
                    isError={heatmapQuery.isError}
                    mapRef={mapRef}
                  />
                </div>
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PlannerWorkspace />
    </QueryClientProvider>
  )
}
