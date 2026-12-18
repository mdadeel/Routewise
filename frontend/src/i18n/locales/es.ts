import type { Translation } from './en'

export const es: Translation = {
  // Brand / navigation
  'brand.tagline': 'Ruteo de camiones con conciencia meteorológica',
  'editTrip': 'Editar viaje',
  'editTrip.aria': 'Editar viaje',
  'backToMap': 'Volver al mapa',
  'notif.title': 'Avisos de ruta',
  'notif.aria': 'Avisos del viaje',
  'notif.close': 'Cerrar avisos',
  'apiOffline': 'API fuera de línea',
  'mapLoading': 'Cargando mapa interactivo…',
  'map.aria': 'Mapa de rutas y mapa de calor de predicción',
  'route.compare.aria': 'Comparación de rutas',
  'route.selectAria': 'Seleccionar ruta',
  'sheet.expand': 'Expandir detalles de la ruta',
  'sheet.collapse': 'Reducir detalles de la ruta',

  // Hero
  'hero.title': 'Planifica la ruta para evitar la tormenta, antes de salir.',
  'hero.subtitle':
    'Compara hasta tres rutas de autopista usando predicciones meteorológicas a la hora de llegada, normas de viento según la carga y un mapa de calor del corredor de 48 horas.',

  // Form
  'form.title': 'Planificar corredor',
  'form.example': 'Probar un viaje de ejemplo',
  'form.progress': 'Analizando rutas',
  'origin': 'Origen',
  'destination': 'Destino',
  'location.placeholder': 'Ciudad o dirección',
  'location.selected': 'Seleccionado',
  'location.suggestions': 'Sugerencias de {field}',
  'location.searching': 'Buscando…',
  'location.unavailable': 'Ubicaciones no disponibles. Inténtalo de nuevo.',
  'departure': 'Salida',
  'timezone': 'Zona horaria',
  'timezone.aria': 'Zona horaria de visualización',
  'load': 'Carga (lb)',
  'load.hint': '>30k / >40k lb endurece los límites de viento',
  'interval.caption': 'Muestrear cada',
  'interval.aria': 'Intervalo de puntos de control',
  'submit': 'Analizar rutas',
  'submit.loading': 'Analizando rutas…',
  'preset.aria': 'Corredores de camión de ejemplo',

  // Form errors
  'err.origin': 'Selecciona un origen de las sugerencias.',
  'err.destination': 'Selecciona un destino de las sugerencias.',
  'err.weight': 'Introduce un peso de carga entre 1 y 80,000 lb.',
  'err.departure': 'Selecciona una fecha y hora de salida.',

  // Journey summary
  'journey.aria': 'Resumen del viaje',
  'journey.dep': 'Sal',
  'journey.eta': 'Lleg',
  'journey.lb': 'lb',
  'journey.interval': 'Espaciado {miles} mi',
  'journey.distance': '{miles} mi · {duration}',

  // Recommendation
  'rec.recommended': 'RECOMENDADA',
  'rec.noSafe': 'NO HAY RUTA SEGURA',
  'rec.alternative': 'ALTERNATIVA',
  'rec.slower': '{minutes} min más lenta que {route} (Mejor)',
  'rec.alt': 'Alternativa a {route} (Mejor)',

  // Tags & route status
  'tag.best': 'Mejor',
  'tag.least': 'Menos expuesta',
  'route.complete': 'Completo',
  'route.incomplete': 'Incompleto',

  // Route detail panel
  'details.peak': 'Pico de riesgo:',
  'details.allClear': 'Todos los {count} puntos de control en claro:',
  'details.lowRisk': 'Bajo riesgo meteorológico en toda la ruta.',
  'details.destEta': 'ETA destino',
  'details.avgRisk': 'Riesgo medio',
  'details.noTravel': 'No transitar',
  'risk.severe': 'Grave',
  'risk.high': 'Alto',
  'risk.moderate': 'Mod',
  'risk.low': 'Bajo',
  'milepost.aria': 'Línea de tiempo de riesgo por punto de control',
  'milepost.checkpoints': '{count} puntos de control',
  'milepost.start': '0 mi',

  // Heatmap
  'heatmap.unavailable':
    'El mapa de calor del corredor no está disponible ahora; la evaluación de riesgo de la ruta sigue siendo válida.',
  'heatmap.loading': 'Cargando pronóstico del corredor de 48 horas…',
  'heatmap.play': 'Reproducir',
  'heatmap.pause': 'Pausar',
  'heatmap.playAria': 'Reproducir pronóstico',
  'heatmap.pauseAria': 'Pausar pronóstico',
  'heatmap.sliderAria': 'Deslizante de horas de pronóstico del corredor',
  'heatmap.toggle': 'Mapa de calor (0–47 h)',
  'heatmap.wind': 'Viento',
  'heatmap.rain': 'Lluvia',
  'heatmap.snow': 'Nieve',
  'heatmap.severe': 'Grave/X',
  'heatmap.high': 'Alto',

  // Risk labels (legend + map popup)
  'riskLabel.LOW': 'Bajo',
  'riskLabel.MODERATE': 'Moderado',
  'riskLabel.HIGH': 'Alto',
  'riskLabel.SEVERE': 'Grave',
  'riskLabel.NO_TRAVEL': 'No transitar',
  'riskLabel.UNASSESSED': 'No evaluado',
  'legend.aria': 'Leyenda de riesgo meteorológico',
  'map.interactive.aria': 'Mapa interactivo de rutas y meteorología',

  // Map popup
  'popup.wind': 'Viento',
  'popup.rain': 'Lluvia',
  'popup.snow': 'Nieve',
  'popup.cp': 'Punto de control',

  // Empty state
  'empty.title': 'No se encontraron rutas',
  'empty.subtitle': 'Intenta planificar el viaje de nuevo con ubicaciones distintas.',

  // Controls
  'lang.label': 'Idioma',
  'theme.toggle': 'Cambiar tema',
}
