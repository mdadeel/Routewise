import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiClientError, fetchHeatmap, postPlan, shouldRetryQuery } from './api'
import type { PlanRequest } from '../types/api'

function stubFetch(status: number, body: string): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () => new Response(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('requestJson error mapping', () => {
  it('maps a JSON error body to ApiClientError with status, code and fields', async () => {
    stubFetch(
      400,
      JSON.stringify({
        code: 'VALIDATION_ERROR',
        message: 'Please fix the highlighted fields.',
        fields: { load_weight_lb: ['Too heavy.'] },
      }),
    )
    const error = await postPlan({} as PlanRequest).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiClientError)
    const apiError = error as ApiClientError
    expect(apiError.status).toBe(400)
    expect(apiError.code).toBe('VALIDATION_ERROR')
    expect(apiError.message).toBe('Please fix the highlighted fields.')
    expect(apiError.fields).toEqual({ load_weight_lb: ['Too heavy.'] })
  })

  it('falls back to a generic message when the body is not JSON', async () => {
    stubFetch(502, '<html>Bad gateway</html>')
    const error = (await fetchHeatmap('abc').catch((e: unknown) => e)) as ApiClientError
    expect(error).toBeInstanceOf(ApiClientError)
    expect(error.status).toBe(502)
    expect(error.code).toBeUndefined()
    expect(error.message).toBe('Request failed (502)')
    expect(error.fields).toEqual({})
  })

  it('URL-encodes the assessment id', async () => {
    const fetchMock = stubFetch(200, JSON.stringify({ ok: true }))
    await fetchHeatmap('a b&c')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/heatmap?assessment_id=a%20b%26c',
      expect.objectContaining({ headers: { 'Content-Type': 'application/json' } }),
    )
  })
})

describe('shouldRetryQuery', () => {
  it('does not retry client errors such as an expired assessment', () => {
    const notFound = new ApiClientError('expired', {}, 404, 'ASSESSMENT_NOT_FOUND')
    expect(shouldRetryQuery(0, notFound)).toBe(false)
    expect(shouldRetryQuery(0, new ApiClientError('slow down', {}, 429))).toBe(false)
  })

  it('retries server and network errors once', () => {
    const serverError = new ApiClientError('boom', {}, 503)
    expect(shouldRetryQuery(0, serverError)).toBe(true)
    expect(shouldRetryQuery(1, serverError)).toBe(false)
    expect(shouldRetryQuery(0, new TypeError('Failed to fetch'))).toBe(true)
  })
})
