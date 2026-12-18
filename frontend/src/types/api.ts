export type RiskName = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'NO_TRAVEL' | 'UNASSESSED'

export interface LocationPoint {
  label: string
  lat: number
  lon: number
}

export interface GeocodeCandidate {
  id: string
  label: string
  context: string[]
  lat: number
  lon: number
}

export interface GeocodeResponse {
  mode: 'demo' | 'live'
  provider: string
  candidates: GeocodeCandidate[]
}

export interface HealthResponse {
  status: string
  mode: 'demo' | 'live'
}

export interface ConditionDetail {
  risk: RiskName
  value: number | null
  unit: string
  load_adjusted: boolean
  reason: string
}

export interface CheckpointData {
  checkpoint_id: string
  sequence: number
  distance_miles: number
  lat: number
  lon: number
  eta_utc: string
  eta_local: string
  eta_method: string
  forecast_available: boolean
  forecast_valid_utc: string | null
  risk: RiskName
  risk_level: number
  reason: string
  weather: {
    wind_mph: number | null
    wind_gusts_mph: number | null
    rain_in_hr: number | null
    snow_in_hr: number | null
  }
  conditions: Record<string, ConditionDetail>
}

export interface RouteData {
  route_id: string
  label: string
  distance_miles: number
  duration_seconds: number
  duration_display: string
  eta_method: string
  destination_eta_local: string
  complete: boolean
  eligible: boolean
  ineligible_reason: string | null
  avg_risk: number | null
  risk_miles: Record<RiskName, number>
  geometry: [number, number][]
  checkpoints: CheckpointData[]
}

export interface RecommendationData {
  recommended_route_id: string | null
  least_bad_route_id: string | null
  all_disqualified: boolean
  eligible_route_ids: string[]
  rationale: string
}

export interface PlanRequest {
  origin: LocationPoint
  destination: LocationPoint
  departure_at: string
  display_timezone: string
  load_weight_lb: number
  checkpoint_interval_miles: 10 | 25 | 50
}

export interface PlanResponse {
  assessment_id: string
  mode: 'demo' | 'live'
  departure_utc: string
  display_timezone: string
  load_weight_lb: number
  checkpoint_interval_miles: 10 | 25 | 50
  warnings: string[]
  recommendation: RecommendationData
  routes: RouteData[]
}

export interface HeatmapHourMeta {
  offset: number
  timestamp_utc: string
  label: string
}

export interface HeatmapCell {
  lat: number
  lon: number
  risks: number[]
}

export interface HeatmapHourSummary {
  offset: number
  severe_or_worse_cells: number
  high_cells: number
  peak_wind_mph: number
  peak_rain_in_hr: number
  peak_snow_in_hr: number
}

export interface HeatmapResponse {
  assessment_id: string
  mode: 'demo' | 'live'
  hour_count: number
  hours: HeatmapHourMeta[]
  hour_summaries?: HeatmapHourSummary[]
  cells: HeatmapCell[]
}

export interface ApiErrorBody {
  code?: string
  message?: string
  fields?: Record<string, string[] | string>
}
