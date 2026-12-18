import type {
  ApiErrorBody,
  GeocodeResponse,
  HealthResponse,
  HeatmapResponse,
  PlanRequest,
  PlanResponse,
} from '../types/api'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

export class ApiClientError extends Error {
  fields: Record<string, string[] | string>

  constructor(message: string, fields: Record<string, string[] | string> = {}) {
    super(message)
    this.fields = fields
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  const data = (await res.json().catch(() => ({}))) as T & ApiErrorBody
  if (!res.ok) {
    throw new ApiClientError(
      data.message || `Request failed (${res.status})`,
      data.fields || {},
    )
  }
  return data
}

export const fetchHealth = (): Promise<HealthResponse> =>
  requestJson<HealthResponse>('/api/health')

export const fetchGeocode = (query: string, limit = 5): Promise<GeocodeResponse> =>
  requestJson<GeocodeResponse>(`/api/geocode?q=${encodeURIComponent(query)}&limit=${limit}`)

export const postPlan = (payload: PlanRequest): Promise<PlanResponse> =>
  requestJson<PlanResponse>('/api/plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const fetchHeatmap = (assessmentId: string): Promise<HeatmapResponse> =>
  requestJson<HeatmapResponse>(
    `/api/heatmap?assessment_id=${encodeURIComponent(assessmentId)}`,
  )
