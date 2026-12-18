// English messages. The type of this object defines the Translation contract
// that every other locale must satisfy — add a key here and the compiler
// forces the other locales to provide it too.
export const en = {
  // Brand / navigation
  'brand.tagline': 'Weather-Aware Truck Routing',
  'editTrip': 'Edit trip',
  'editTrip.aria': 'Edit trip',
  'backToMap': 'Back to Map',
  'notif.title': 'Route Notices',
  'notif.aria': 'Trip notices',
  'notif.close': 'Close notices',
  'apiOffline': 'API Offline',
  'mapLoading': 'Loading interactive map…',
  'map.aria': 'Route map and forecast heatmap',
  'route.compare.aria': 'Route comparison',
  'route.selectAria': 'Select route',
  'sheet.expand': 'Expand route details',
  'sheet.collapse': 'Collapse route details',

  // Hero
  'hero.title': 'Route around the storm, before you roll.',
  'hero.subtitle':
    'Compare up to three highway routes using arrival-time weather forecasts, load-weight wind rules, and a 48-hour corridor heatmap.',

  // Form
  'form.title': 'Plan Corridor',
  'form.example': 'Try an example trip',
  'form.progress': 'Analyzing routes',
  'origin': 'Origin',
  'destination': 'Destination',
  'location.placeholder': 'City or address',
  'location.selected': 'Selected',
  'location.suggestions': '{field} suggestions',
  'location.searching': 'Searching…',
  'location.unavailable': 'Locations unavailable. Try again.',
  'departure': 'Departure',
  'timezone': 'Timezone',
  'timezone.aria': 'Display timezone',
  'load': 'Load (lb)',
  'load.hint': '>30k / >40k lb tightens wind limits',
  'interval.caption': 'Sample every',
  'interval.aria': 'Checkpoint interval',
  'submit': 'Analyze Routes',
  'submit.loading': 'Analyzing routes…',
  'preset.aria': 'Sample truck corridors',

  // Form errors
  'err.origin': 'Select an origin from suggestions.',
  'err.destination': 'Select a destination from suggestions.',
  'err.weight': 'Enter a load weight between 1 and 80,000 lb.',
  'err.departure': 'Select a departure date and time.',

  // Journey summary
  'journey.aria': 'Trip summary',
  'journey.dep': 'Dep',
  'journey.eta': 'ETA',
  'journey.lb': 'lb',
  'journey.interval': '{miles} mi spacing',
  'journey.distance': '{miles} mi · {duration}',

  // Recommendation
  'rec.recommended': 'RECOMMENDED',
  'rec.noSafe': 'NO SAFE ROUTE',
  'rec.alternative': 'ALTERNATIVE',
  'rec.slower': '{minutes} min slower than {route} (Best)',
  'rec.alt': 'Alternative to {route} (Best)',

  // Tags & route status
  'tag.best': 'Best',
  'tag.least': 'Least Exposed',
  'route.complete': 'Complete',
  'route.incomplete': 'Incomplete',

  // Route detail panel
  'details.peak': 'Peak hazard:',
  'details.allClear': 'All {count} checkpoints clear:',
  'details.lowRisk': 'Low weather risk along entire route.',
  'details.destEta': 'Dest. ETA',
  'details.avgRisk': 'Avg Risk',
  'details.noTravel': 'No Travel',
  'risk.severe': 'Severe',
  'risk.high': 'High',
  'risk.moderate': 'Mod',
  'risk.low': 'Low',
  'milepost.aria': 'Checkpoint risk timeline',
  'milepost.checkpoints': '{count} checkpoints',
  'milepost.start': '0 mi',

  // Heatmap
  'heatmap.unavailable':
    'Corridor heatmap unavailable right now; route risk assessment remains valid.',
  'heatmap.loading': 'Loading 48-hour corridor forecast…',
  'heatmap.play': 'Play',
  'heatmap.pause': 'Pause',
  'heatmap.playAria': 'Play forecast playback',
  'heatmap.pauseAria': 'Pause forecast playback',
  'heatmap.sliderAria': 'Corridor forecast hour slider',
  'heatmap.toggle': 'Heatmap (0–47h)',
  'heatmap.wind': 'Wind',
  'heatmap.rain': 'Rain',
  'heatmap.snow': 'Snow',
  'heatmap.severe': 'Severe/X',
  'heatmap.high': 'High',

  // Risk labels (legend + map popup)
  'riskLabel.LOW': 'Low',
  'riskLabel.MODERATE': 'Moderate',
  'riskLabel.HIGH': 'High',
  'riskLabel.SEVERE': 'Severe',
  'riskLabel.NO_TRAVEL': 'No Travel',
  'riskLabel.UNASSESSED': 'Unassessed',
  'legend.aria': 'Weather risk legend',
  'map.interactive.aria': 'Interactive route and weather map',

  // Map popup
  'popup.wind': 'Wind',
  'popup.rain': 'Rain',
  'popup.snow': 'Snow',
  'popup.cp': 'Checkpoint',

  // Empty state
  'empty.title': 'No routes found',
  'empty.subtitle': 'Try planning the trip again with different locations.',

  // Controls
  'lang.label': 'Language',
  'theme.toggle': 'Toggle theme',
}

export type Translation = typeof en
export type TranslationKey = keyof Translation
