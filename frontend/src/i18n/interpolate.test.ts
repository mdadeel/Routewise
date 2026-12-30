import { describe, expect, it } from 'vitest'
import { interpolate } from './interpolate'

describe('interpolate', () => {
  it('replaces known placeholders', () => {
    expect(interpolate('{count} routes to {city}', { count: 3, city: 'Dallas' })).toBe(
      '3 routes to Dallas',
    )
  })

  it('returns the message unchanged without variables', () => {
    expect(interpolate('Hello {name}')).toBe('Hello {name}')
  })

  it('keeps unknown and inherited placeholder names', () => {
    expect(interpolate('{missing} {toString}', { other: 1 })).toBe('{missing} {toString}')
  })
})
