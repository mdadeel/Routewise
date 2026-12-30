import { describe, expect, it } from 'vitest'
import { defaultDepartureInput, formatLocalDateTime, wallTimeToIso } from './format'

describe('wallTimeToIso', () => {
  it('converts a winter wall time in Chicago (UTC-6)', () => {
    expect(wallTimeToIso('2027-01-15T08:30', 'America/Chicago')).toBe('2027-01-15T14:30:00.000Z')
  })

  it('converts a summer wall time in Chicago (UTC-5, daylight time)', () => {
    expect(wallTimeToIso('2027-07-15T08:30', 'America/Chicago')).toBe('2027-07-15T13:30:00.000Z')
  })

  it('handles zones east of UTC', () => {
    expect(wallTimeToIso('2027-03-01T00:15', 'Asia/Dhaka')).toBe('2027-02-28T18:15:00.000Z')
  })

  it('rejects input without a time part', () => {
    expect(() => wallTimeToIso('2027-01-15', 'UTC')).toThrow('Select a departure date and time.')
  })
})

describe('defaultDepartureInput', () => {
  it('returns a datetime-local value', () => {
    expect(defaultDepartureInput('America/Chicago')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })
})

describe('formatLocalDateTime', () => {
  it('formats in the requested zone', () => {
    // Newer ICU data puts a narrow no-break space before AM/PM; compare loosely.
    const text = formatLocalDateTime('2027-01-15T14:30:00Z', 'America/Chicago')
    expect(text.replace(/\s/g, ' ')).toBe('Jan 15, 8:30 AM')
  })

  it('falls back to the raw value for an invalid zone', () => {
    expect(formatLocalDateTime('2027-01-15T14:30:00Z', 'Not/AZone')).toBe('2027-01-15T14:30:00Z')
  })
})
