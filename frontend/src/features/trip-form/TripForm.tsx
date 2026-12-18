import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icons'
import { fetchGeocode } from '../../lib/api'
import { defaultDepartureInput, wallTimeToIso } from '../../lib/format'
import type { GeocodeCandidate, LocationPoint, PlanRequest } from '../../types/api'

interface PresetTrip {
  id: string
  label: string
  origin: LocationPoint
  destination: LocationPoint
  timezone: string
  weight: string
  interval: 10 | 25 | 50
}

const PRESET_TRIPS: PresetTrip[] = [
  {
    id: 'chi-stl',
    label: 'Chicago -> St. Louis · 35k lb',
    origin: { label: 'Chicago, Illinois, United States', lat: 41.8781, lon: -87.6298 },
    destination: { label: 'St. Louis, Missouri, United States', lat: 38.627, lon: -90.1994 },
    timezone: 'America/Chicago',
    weight: '35000',
    interval: 25,
  },
  {
    id: 'dal-den',
    label: 'Dallas -> Denver · 42k lb',
    origin: { label: 'Dallas, Texas, United States', lat: 32.7767, lon: -96.797 },
    destination: { label: 'Denver, Colorado, United States', lat: 39.7392, lon: -104.9903 },
    timezone: 'America/Denver',
    weight: '42000',
    interval: 50,
  },
  {
    id: 'sea-pdx',
    label: 'Seattle -> Portland · 28k lb',
    origin: { label: 'Seattle, Washington, United States', lat: 47.6062, lon: -122.3321 },
    destination: { label: 'Portland, Oregon, United States', lat: 45.5152, lon: -122.6784 },
    timezone: 'America/Los_Angeles',
    weight: '28000',
    interval: 10,
  },
]

interface LocationFieldProps {
  label: string
  value: string
  selected: LocationPoint | null
  error?: string
  placeholder: string
  onTextChange: (text: string) => void
  onSelect: (point: LocationPoint) => void
}

function LocationField({
  label,
  value,
  selected,
  error,
  placeholder,
  onTextChange,
  onSelect,
}: LocationFieldProps) {
  const [candidates, setCandidates] = useState<GeocodeCandidate[]>([])
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    window.clearTimeout(timer.current)
    if (!value || value.trim().length < 2 || selected?.label === value) {
      setCandidates([])
      return
    }
    timer.current = window.setTimeout(async () => {
      try {
        const res = await fetchGeocode(value.trim(), 5)
        setCandidates(res.candidates)
        setOpen(true)
      } catch {
        setCandidates([])
      }
    }, 300)
    return () => window.clearTimeout(timer.current)
  }, [value, selected])

  return (
    <div className="field-group">
      <label className="field-label">{label}</label>
      <div className={`input-wrap has-icon ${error ? 'has-error' : ''}`}>
        <Icon name="pin" size={15} className="input-icon" />
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          aria-label={label}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onTextChange(e.target.value)
            setOpen(true)
          }}
        />
        {selected && <span className="check-badge" aria-label="Selected">✓</span>}
        {open && candidates.length > 0 && (
          <div className="suggestions-list" role="listbox" aria-label={`${label} suggestions`}>
            {candidates.map((c) => (
              <button
                key={c.id || c.label}
                type="button"
                role="option"
                className="suggestion-item"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect({ label: c.label, lat: c.lat, lon: c.lon })
                  setOpen(false)
                  setCandidates([])
                }}
              >
                <strong>{c.label}</strong>
                <small>{c.context.slice(-2).join(' · ')}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <span className="field-error">{error}</span>}
    </div>
  )
}

interface TripFormProps {
  loading: boolean
  serverError: string | null
  fieldErrors: Record<string, string[] | string>
  onSubmit: (payload: PlanRequest) => void
}

export function TripForm({ loading, serverError, fieldErrors, onSubmit }: TripFormProps) {
  const defaultPreset = PRESET_TRIPS[0]
  const [timezoneName, setTimezoneName] = useState(defaultPreset.timezone)
  const [departureLocal, setDepartureLocal] = useState(() =>
    defaultDepartureInput(defaultPreset.timezone),
  )
  const [originText, setOriginText] = useState(defaultPreset.origin.label)
  const [destText, setDestText] = useState(defaultPreset.destination.label)
  const [origin, setOrigin] = useState<LocationPoint | null>(defaultPreset.origin)
  const [destination, setDestination] = useState<LocationPoint | null>(defaultPreset.destination)
  const [loadWeight, setLoadWeight] = useState(defaultPreset.weight)
  const [interval, setInterval] = useState<10 | 25 | 50>(defaultPreset.interval)
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({})

  const errFor = (key: string): string | undefined => {
    if (localErrors[key]) return localErrors[key]
    const srv = fieldErrors[key]
    if (!srv) return undefined
    return Array.isArray(srv) ? srv[0] : srv
  }

  const submitWith = (
    orig: LocationPoint | null,
    dest: LocationPoint | null,
    dep: string,
    tz: string,
    weightStr: string,
    intv: 10 | 25 | 50,
  ) => {
    const errs: Record<string, string> = {}
    if (!orig) errs.origin = 'Select an origin from suggestions.'
    if (!dest) errs.destination = 'Select a destination from suggestions.'
    const lb = Number(weightStr)
    if (!Number.isFinite(lb) || lb < 1 || lb > 80000) {
      errs.load_weight_lb = 'Enter a load weight between 1 and 80,000 lb.'
    }
    if (!dep) errs.departure_at = 'Select a departure date and time.'
    setLocalErrors(errs)
    if (Object.keys(errs).length > 0 || !orig || !dest) return

    let iso: string
    try {
      iso = wallTimeToIso(dep, tz)
    } catch (e) {
      setLocalErrors({ departure_at: (e as Error).message })
      return
    }
    onSubmit({
      origin: orig,
      destination: dest,
      departure_at: iso,
      display_timezone: tz,
      load_weight_lb: lb,
      checkpoint_interval_miles: intv,
    })
  }

  const runPreset = (preset: PresetTrip) => {
    const dep = defaultDepartureInput(preset.timezone)
    setOrigin(preset.origin)
    setOriginText(preset.origin.label)
    setDestination(preset.destination)
    setDestText(preset.destination.label)
    setTimezoneName(preset.timezone)
    setDepartureLocal(dep)
    setLoadWeight(preset.weight)
    setInterval(preset.interval)
    submitWith(preset.origin, preset.destination, dep, preset.timezone, preset.weight, preset.interval)
  }

  return (
    <div className="composer-stack">
      <aside className="trip-form-card">
        <div className="form-header">
          <div className="form-title-row">
            <Icon name="route" size={18} className="accent-icon" />
            <h2>Plan Corridor</h2>
          </div>
          <button
            type="button"
            className="example-btn"
            onClick={() => runPreset(PRESET_TRIPS[0])}
            disabled={loading}
          >
            Try an example trip
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            submitWith(origin, destination, departureLocal, timezoneName, loadWeight, interval)
          }}
        >
          <div className="form-split-locations">
            <LocationField
              label="Origin"
              value={originText}
              selected={origin}
              placeholder="City or address"
              error={errFor('origin')}
              onTextChange={(t) => {
                setOriginText(t)
                setOrigin(null)
              }}
              onSelect={(pt) => {
                setOrigin(pt)
                setOriginText(pt.label)
              }}
            />

            <LocationField
              label="Destination"
              value={destText}
              selected={destination}
              placeholder="City or address"
              error={errFor('destination')}
              onTextChange={(t) => {
                setDestText(t)
                setDestination(null)
              }}
              onSelect={(pt) => {
                setDestination(pt)
                setDestText(pt.label)
              }}
            />
          </div>

          <div className="form-triple">
            <div className="field-group">
              <label className="field-label" htmlFor="departure-input">
                Departure
              </label>
              <div className={`input-wrap has-icon ${errFor('departure_at') ? 'has-error' : ''}`}>
                <Icon name="clock" size={15} className="input-icon" />
                <input
                  id="departure-input"
                  type="datetime-local"
                  value={departureLocal}
                  onChange={(e) => setDepartureLocal(e.target.value)}
                />
              </div>
              {errFor('departure_at') && (
                <span className="field-error">{errFor('departure_at')}</span>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="tz-select">
                Timezone
              </label>
              <div className="input-wrap has-icon">
                <Icon name="globe" size={15} className="input-icon" />
                <select
                  id="tz-select"
                  aria-label="Display timezone"
                  value={timezoneName}
                  onChange={(e) => setTimezoneName(e.target.value)}
                >
                  <option value="America/Chicago">America/Chicago (CT)</option>
                  <option value="America/New_York">America/New_York (ET)</option>
                  <option value="America/Denver">America/Denver (MT)</option>
                  <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="weight-input">
                Load (lb)
              </label>
              <div className={`input-wrap has-icon ${errFor('load_weight_lb') ? 'has-error' : ''}`}>
                <Icon name="truck" size={15} className="input-icon" />
                <input
                  id="weight-input"
                  type="number"
                  min={1}
                  max={80000}
                  value={loadWeight}
                  onChange={(e) => setLoadWeight(e.target.value)}
                />
              </div>
              <span className="field-hint">&gt;30k / &gt;40k lb tightens wind limits</span>
              {errFor('load_weight_lb') && (
                <span className="field-error">{errFor('load_weight_lb')}</span>
              )}
            </div>
          </div>

          <div className="composer-footer">
            <div className="interval-group">
              <span className="interval-caption">Sample every</span>
              <div className="interval-pills" role="group" aria-label="Checkpoint interval">
                {([10, 25, 50] as const).map((miles) => (
                  <button
                    key={miles}
                    type="button"
                    className={`interval-pill ${interval === miles ? 'is-active' : ''}`}
                    onClick={() => setInterval(miles)}
                  >
                    {miles} mi
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              <span>{loading ? 'Analyzing routes...' : 'Analyze Routes'}</span>
              <Icon name="arrow" size={16} />
            </button>
          </div>

          {serverError && (
            <div className="alert-error" role="alert">
              {serverError}
            </div>
          )}
        </form>
      </aside>

      <div className="preset-chips" aria-label="Sample truck corridors">
        {PRESET_TRIPS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="preset-chip"
            disabled={loading}
            onClick={() => runPreset(preset)}
          >
            <Icon name="wind" size={14} className="chip-icon" />
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
