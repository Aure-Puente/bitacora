// Lógica pura del clima (Open-Meteo). Códigos WMO -> texto e ícono.

const CODES = [
  [[0], 'Despejado', 'weather-sunny', 'weather-night'],
  [[1], 'Mayormente despejado', 'weather-partly-cloudy', 'weather-night-partly-cloudy'],
  [[2], 'Parcialmente nublado', 'weather-partly-cloudy', 'weather-night-partly-cloudy'],
  [[3], 'Nublado', 'weather-cloudy', 'weather-cloudy'],
  [[45, 48], 'Niebla', 'weather-fog', 'weather-fog'],
  [[51, 53, 55, 56, 57], 'Llovizna', 'weather-rainy', 'weather-rainy'],
  [[61, 63, 66, 80, 81], 'Lluvia', 'weather-pouring', 'weather-pouring'],
  [[65, 67, 82], 'Lluvia fuerte', 'weather-pouring', 'weather-pouring'],
  [[71, 73, 75, 77, 85, 86], 'Nieve', 'weather-snowy', 'weather-snowy'],
  [[95, 96, 99], 'Tormenta', 'weather-lightning-rainy', 'weather-lightning-rainy'],
];

export function describeWeather(code, isDay = true) {
  const found = CODES.find(([codes]) => codes.includes(code));
  if (!found) return { label: 'Sin datos', icon: 'weather-cloudy-alert' };
  return { label: found[1], icon: isDay ? found[2] : found[3] };
}

// "Mendoza, Argentina" -> { name: 'Mendoza', hint: 'argentina' }
export function placeQuery(text) {
  const [name, ...rest] = String(text || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return { name: name || '', hint: rest.join(' ').toLowerCase() };
}

const fold = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Elige el resultado de la búsqueda: el que coincide con lo que viene después de la coma
// (país o provincia); si no, el más poblado; si no, el primero.
export function pickPlace(results, hint) {
  if (!results || !results.length) return null;
  const words = fold(hint).split(/\s+/).filter(Boolean);
  const matches = words.length
    ? results.filter((r) => words.every((w) => fold(`${r.country} ${r.admin1} ${r.country_code}`).includes(w)))
    : [];
  const pool = matches.length ? matches : results;
  const best = pool.reduce((a, b) => ((b.population || 0) > (a.population || 0) ? b : a), pool[0]);
  return {
    name: best.name,
    region: [best.admin1, best.country].filter(Boolean).join(', '),
    latitude: best.latitude,
    longitude: best.longitude,
    timezone: best.timezone,
  };
}

// Respuesta de la API -> { current, days: [{ day, code, max, min, rain }] } (descarta días sin datos).
export function parseForecast(json) {
  const daily = json.daily || {};
  const days = (daily.time || [])
    .map((day, i) => ({
      day,
      code: daily.weather_code[i],
      max: daily.temperature_2m_max[i],
      min: daily.temperature_2m_min[i],
      rain: daily.precipitation_probability_max ? daily.precipitation_probability_max[i] : null,
    }))
    .filter((d) => d.code != null && d.max != null && d.min != null);
  const current = json.current
    ? { temp: json.current.temperature_2m, code: json.current.weather_code, isDay: json.current.is_day === 1 }
    : null;
  return { current, days };
}

// Qué días mostrar: los del viaje si ya hay pronóstico para alguno; si no, los próximos.
export function daysToShow(forecastDays, tripDays, count = 5) {
  const trip = forecastDays.filter((d) => tripDays.includes(d.day));
  return trip.length ? { onTrip: true, days: trip.slice(0, 7) } : { onTrip: false, days: forecastDays.slice(0, count) };
}

export const FRESH_MS = 3 * 60 * 60 * 1000; // el pronóstico se vuelve a pedir cada 3 horas
