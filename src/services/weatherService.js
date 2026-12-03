import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseForecast, pickPlace, placeQuery } from '../utils/weather';

// Clima del destino con Open-Meteo (sin clave, uso no comercial, hay que citarlo).
// Se guarda la última respuesta para mostrarla sin señal.
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const key = (place) => `@bitacora/weather/${place}`;

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`El servicio del clima respondió ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function readCachedWeather(place) {
  try {
    const raw = await AsyncStorage.getItem(key(place));
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Devuelve { place, current, days, fetchedAt }, o null si no se encontró el lugar.
export async function fetchWeather(place, cachedPlace) {
  let location = cachedPlace;
  if (!location) {
    const { name, hint } = placeQuery(place);
    if (!name) return null;
    const geo = await getJson(`${GEO_URL}?name=${encodeURIComponent(name)}&count=10&language=es&format=json`);
    location = pickPlace(geo.results, hint);
    if (!location) return null;
  }
  const params = [
    `latitude=${location.latitude}`,
    `longitude=${location.longitude}`,
    'current=temperature_2m,weather_code,is_day',
    'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    'timezone=auto',
    'forecast_days=16',
  ].join('&');
  const forecast = parseForecast(await getJson(`${FORECAST_URL}?${params}`));
  const result = { place: location, ...forecast, fetchedAt: Date.now() };
  AsyncStorage.setItem(key(place), JSON.stringify(result)).catch(() => {});
  return result;
}
