import { useEffect, useRef, useState } from 'react'
import { fetchGeocode } from '../../lib/api'
import { defaultDepartureInput, wallTimeToIso } from '../../lib/format'
import type { GeocodeCandidate, LocationPoint, PlanRequest } from '../../types/api'

const EXAMPLE_ORIGIN: LocationPoint = {
  label: 'Chicago, Illinois, United States',
  lat: 41.8781,
  lon: -87.6298,
}
const EXAMPLE_DESTINATION: LocationPoint = {
  label: 'St. Louis, Missouri, United States',
  lat: 38.627,
  lon: -90.1994,
}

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
      <div className={`input-wrap ${error ? 'has-error' : ''}`}>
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
  const [timezoneName, setTimezoneName] = useState('America/Chicago')
  const [departureLocal, setDepartureLocal] = useState(() =>
    defaultDepartureInput('America/Chicago'),
  )
  const [originText, setOriginText] = useState(EXAMPLE_ORIGIN.label)
  const [destText, setDestText] = useState(EXAMPLE_DESTINATION.label)
  const [origin, setOrigin] = useState<LocationPoint | null>(EXAMPLE_ORIGIN)
  const [destination, setDestination] = useState<LocationPoint | null>(EXAMPLE_DESTINATION)
  const [loadWeight, setLoadWeight] = useState('35000')
  const [interval, setInterval] = useState<10 | 25 | 50>(25)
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

  const runExampleTrip = () => {
    const tz = 'America/Chicago'
    const dep = defaultDepartureInput(tz)
    setOrigin(EXAMPLE_ORIGIN)
    setOriginText(EXAMPLE_ORIGIN.label)
    setDestination(EXAMPLE_DESTINATION)
    setDestText(EXAMPLE_DESTINATION.label)
    setTimezoneName(tz)
    setDepartureLocal(dep)
    setLoadWeight('35000')
    setInterval(25)
    submitWith(EXAMPLE_ORIGIN, EXAMPLE_DESTINATION, dep, tz, '35000', 25)
  }

  return (
    <aside className="trip-form-card">
      <div className="form-header">
        <h2>Plan Route</h2>
        <button
          type="button"
          className="example-btn"
          onClick={runExampleTrip}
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

        <div className="field-group">
          <label className="field-label" htmlFor="departure-input">
            Departure date &amp; time
          </label>
          <input
            id="departure-input"
            type="datetime-local"
            value={departureLocal}
            onChange={(e) => setDepartureLocal(e.target.value)}
          />
          <select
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
          {errFor('departure_at') && (
            <span className="field-error">{errFor('departure_at')}</span>
          )}
        </div>

        <div className="form-split">
          <div className="field-group">
            <label className="field-label" htmlFor="weight-input">
              Load weight (lb)
            </label>
            <input
              id="weight-input"
              type="number"
              min={1}
              max={80000}
              value={loadWeight}
              onChange={(e) => setLoadWeight(e.target.value)}
            />
            {errFor('load_weight_lb') && (
              <span className="field-error">{errFor('load_weight_lb')}</span>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="interval-select">
              Checkpoint interval
            </label>
            <select
              id="interval-select"
              value={interval}
              onChange={(e) => setInterval(Number(e.target.value) as 10 | 25 | 50)}
            >
              <option value={10}>10 miles</option>
              <option value={25}>25 miles</option>
              <option value={50}>50 miles</option>
            </select>
          </div>
        </div>

        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? 'Evaluating routes...' : 'Analyze Routes'}
        </button>

        {serverError && (
          <div className="alert-error" role="alert">
            {serverError}
          </div>
        )}
      </form>
    </aside>
  )
}
