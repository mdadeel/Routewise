import type { RiskName } from '../types/api'

export interface RiskMeta {
  label: string
  short: string
  color: string
  soft: string
}

export const RISK_META: Record<RiskName, RiskMeta> = {
  LOW: { label: 'Low', short: 'L', color: '#05944f', soft: '#e8f6ef' },
  MODERATE: { label: 'Moderate', short: 'M', color: '#ffc043', soft: '#fff6e0' },
  HIGH: { label: 'High', short: 'H', color: '#ff6937', soft: '#fff0e6' },
  SEVERE: { label: 'Severe', short: 'S', color: '#e11900', soft: '#fdecec' },
  NO_TRAVEL: { label: 'No Travel', short: 'X', color: '#9f1239', soft: '#f9e3e8' },
  UNASSESSED: { label: 'Unassessed', short: '?', color: '#71717a', soft: '#f1f5f9' },
}

export const ROUTE_COLORS = ['#276ef1', '#05944f', '#a855f7']

export function defaultDepartureInput(zone: string): string {
  const target = new Date(Date.now() + 2 * 60 * 60 * 1000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(target)
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`
}

export function wallTimeToIso(localValue: string, zone: string): string {
  const [datePart, timePart] = localValue.split('T')
  if (!datePart || !timePart) throw new Error('Select a departure date and time.')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute)
  let guess = targetUtc
  for (let i = 0; i < 3; i += 1) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess))
    const p = Object.fromEntries(parts.map((item) => [item.type, Number(item.value)]))
    const rendered = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
    guess += targetUtc - rendered
  }
  return new Date(guess).toISOString()
}

export function formatLocalDateTime(utcIso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(utcIso))
  } catch {
    return utcIso
  }
}
