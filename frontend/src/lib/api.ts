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
  /** HTTP status of the failed response. */
  status: number
  /** Backend error code such as `ASSESSMENT_NOT_FOUND`, when the body has one. */
  code: string | undefined

  constructor(
    message: string,
    fields: Record<string, string[] | string> = {},
    status = 0,
    code?: string,
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.fields = fields
    this.status = status
    this.code = code
  }
}

/**
 * TanStack Query retry policy: retry once, but never on a 4xx. Those (an expired
 * assessment, validation, rate limiting) fail the same way when repeated at once.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiClientError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < 1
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
      res.status,
      data.code,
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
