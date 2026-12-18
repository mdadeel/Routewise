import { lazy, Suspense, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { fetchHealth, fetchHeatmap, postPlan, ApiClientError } from '../lib/api'
import type { PlanRequest, PlanResponse } from '../types/api'
import { TripForm } from '../features/trip-form/TripForm'
import { RouteComparison } from '../features/routes/RouteComparison'
import { HeatmapControls } from '../features/heatmap/HeatmapControls'
import type { TripMapHandle } from '../features/map/TripMap'

const TripMap = lazy(() =>
  import('../features/map/TripMap').then((mod) => ({ default: mod.TripMap })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5 * 60 * 1000 },
  },
})

function PlannerWorkspace() {
  const mapRef = useRef<TripMapHandle | null>(null)
  const [plan, setPlan] = useState<PlanResponse | null>(null)
  const [selectedRouteId, setSelectedRouteId] = useState<string>('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | string>>({})
  const [serverError, setServerError] = useState<string | null>(null)

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
  })

  const planMutation = useMutation({
    mutationFn: postPlan,
    onSuccess: (data) => {
      setPlan(data)
      setFieldErrors({})
      setServerError(null)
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
    planMutation.mutate(payload)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <strong>Routewise</strong>
          <span>Weather-Aware Truck Routing</span>
        </div>
        <div className="status-chip">
          {healthQuery.isError
            ? 'API Offline'
            : healthQuery.data?.mode === 'demo'
              ? 'Demo Mode (Simulated)'
              : 'Live Forecast Mode'}
        </div>
      </header>

      <main className="layout-grid">
        <TripForm
          loading={planMutation.isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          onSubmit={handlePlanSubmit}
        />

        <section className="results-column">
          {planMutation.isPending && (
            <div className="skeleton-card">
              Evaluating 3 route options and checkpoint arrival weather...
            </div>
          )}

          {!plan && !planMutation.isPending && (
            <div className="empty-state">
              <h1>Compare truck routes by arrival-time weather risk</h1>
              <p>
                Enter an origin, destination, departure time, and load weight—or click{' '}
                <strong>Try an example trip</strong> to inspect all 3 route options, checkpoint
                forecasts, and the 0–47h corridor heatmap.
              </p>
            </div>
          )}

          {plan && (
            <>
              {plan.warnings.length > 0 && (
                <div className="warnings-strip">
                  {plan.warnings.map((w) => (
                    <span key={w} className="warning-chip">
                      {w}
                    </span>
                  ))}
                </div>
              )}

              <RouteComparison
                routes={plan.routes}
                recommendation={plan.recommendation}
                selectedRouteId={selectedRouteId}
                onSelectRoute={setSelectedRouteId}
              />

              <div className="map-card">
                <Suspense fallback={<div className="skeleton-card">Loading interactive map...</div>}>
                  <TripMap
                    ref={mapRef}
                    routes={plan.routes}
                    selectedRouteId={selectedRouteId}
                    onSelectRoute={setSelectedRouteId}
                  />
                </Suspense>
                <HeatmapControls
                  heatmap={heatmapQuery.data}
                  isLoading={heatmapQuery.isLoading}
                  isError={heatmapQuery.isError}
                  mapRef={mapRef}
                />
              </div>
            </>
          )}
        </section>
      </main>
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
