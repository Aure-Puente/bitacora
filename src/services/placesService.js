import * as Location from 'expo-location';

import { distanceMeters, parsePlaces, photonUrl, shortAddress } from '../utils/places';

// Lugares cerca de donde está el celular, con datos de OpenStreetMap vía Photon (gratis y sin clave).
// Solo se manda la posición; nada de la cuenta ni del viaje.
// Se identifica la app (sin datos de nadie), como piden los servicios gratuitos de OpenStreetMap.
const USER_AGENT = 'Bitacora/1.0 (app de viajes en grupo)';

export class LocationDenied extends Error {
  constructor() {
    super('Sin permiso de ubicación');
    this.code = 'permission';
  }
}

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: controller.signal });
    if (!response.ok) throw new Error(`El servicio de lugares respondió ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Posición actual: pide permiso (solo mientras se usa la app) y usa la última conocida si es reciente.
export async function currentPosition() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new LocationDenied();
  const last = await Location.getLastKnownPositionAsync({ maxAge: 60000, requiredAccuracy: 150 });
  const pos = last || (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { lat: pos.coords.latitude, lon: pos.coords.longitude };
}

// Lo último que se buscó: si no te moviste mucho, no se vuelve a preguntar.
let cache = null;
const CACHE_MS = 3 * 60 * 1000;

// Devuelve { places: [...], address: 'Av. Colón 1200, Mar del Plata' | '', failed }.
// Busca a 600 m y, si hay pocos lugares (en la ruta, en el campo), amplía a 3 km.
export async function nearbyPlaces() {
  const here = await currentPosition();
  if (cache && Date.now() - cache.at < CACHE_MS && distanceMeters(cache.here, here) < 80) return cache.result;

  let places = [];
  let failed = false;
  try {
    places = parsePlaces(await getJson(photonUrl(here.lat, here.lon, 0.6)), here);
    if (places.length < 3) places = parsePlaces(await getJson(photonUrl(here.lat, here.lon, 3)), here);
  } catch (e) {
    failed = true;
  }
  let address = '';
  try {
    const [first] = await Location.reverseGeocodeAsync({ latitude: here.lat, longitude: here.lon });
    address = shortAddress(first);
  } catch (e) {
    address = '';
  }
  const result = { places, address, failed };
  if (!failed) cache = { at: Date.now(), here, result };
  return result;
}
