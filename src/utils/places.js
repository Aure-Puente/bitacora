// Lugares cercanos con datos de OpenStreetMap a través de Photon (komoot): armado del pedido, lectura
// de la respuesta, distancias y el nombre de cada tipo de lugar en castellano. Todo puro, se prueba con node.

// Qué tipos de lugar interesan (los que tienen nombre): comer y tomar algo, pasear, dormir, comprar.
const KINDS = {
  amenity: {
    bar: { label: 'Bar', icon: 'glass-cocktail' },
    pub: { label: 'Cervecería', icon: 'glass-mug-variant' },
    biergarten: { label: 'Cervecería', icon: 'glass-mug-variant' },
    restaurant: { label: 'Restaurante', icon: 'silverware-fork-knife' },
    fast_food: { label: 'Comida rápida', icon: 'hamburger' },
    cafe: { label: 'Café', icon: 'coffee' },
    ice_cream: { label: 'Heladería', icon: 'ice-cream' },
    nightclub: { label: 'Boliche', icon: 'music' },
    theatre: { label: 'Teatro', icon: 'drama-masks' },
    cinema: { label: 'Cine', icon: 'filmstrip' },
    arts_centre: { label: 'Centro cultural', icon: 'palette' },
    marketplace: { label: 'Mercado', icon: 'storefront-outline' },
    place_of_worship: { label: 'Templo', icon: 'church' },
  },
  tourism: {
    museum: { label: 'Museo', icon: 'bank' },
    attraction: { label: 'Atracción', icon: 'star-outline' },
    viewpoint: { label: 'Mirador', icon: 'binoculars' },
    hotel: { label: 'Hotel', icon: 'bed' },
    hostel: { label: 'Hostel', icon: 'bed' },
    guest_house: { label: 'Hospedaje', icon: 'bed' },
    gallery: { label: 'Galería', icon: 'palette' },
    zoo: { label: 'Zoológico', icon: 'paw' },
    theme_park: { label: 'Parque temático', icon: 'ferris-wheel' },
    winery: { label: 'Bodega', icon: 'glass-wine' },
  },
  leisure: {
    park: { label: 'Parque', icon: 'tree-outline' },
    garden: { label: 'Jardín', icon: 'flower-outline' },
    beach_resort: { label: 'Balneario', icon: 'beach' },
    stadium: { label: 'Estadio', icon: 'stadium-variant' },
  },
  natural: {
    beach: { label: 'Playa', icon: 'beach' },
    peak: { label: 'Cerro', icon: 'image-filter-hdr' },
  },
  historic: {
    monument: { label: 'Monumento', icon: 'pillar' },
    memorial: { label: 'Monumento', icon: 'pillar' },
    castle: { label: 'Castillo', icon: 'castle' },
  },
  place: {
    square: { label: 'Plaza', icon: 'tree-outline' },
  },
  shop: {
    mall: { label: 'Shopping', icon: 'shopping-outline' },
    wine: { label: 'Vinoteca', icon: 'glass-wine' },
    bakery: { label: 'Panadería', icon: 'baguette' },
    supermarket: { label: 'Supermercado', icon: 'cart-outline' },
  },
};

const TAGS = Object.keys(KINDS);

const PHOTON = 'https://photon.komoot.io/reverse';

// Pedido a Photon: lo más cercano a un punto, solo de los tipos de arriba, en un radio (km).
export function photonUrl(lat, lon, radiusKm = 0.6, limit = 25) {
  const tags = TAGS.flatMap((tag) => Object.keys(KINDS[tag]).map((value) => `osm_tag=${encodeURIComponent(`${tag}:${value}`)}`));
  return `${PHOTON}?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&limit=${limit}&radius=${radiusKm}&lang=default&${tags.join('&')}`;
}

// Distancia en metros entre dos puntos (fórmula del haversine).
export function distanceMeters(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// 18 -> "20 m", 1234 -> "1,2 km"
export function formatDistance(meters) {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

function kindOf(key, value) {
  return (KINDS[key] && KINDS[key][value]) || { label: 'Lugar', icon: 'map-marker-outline' };
}

// Respuesta de Photon (GeoJSON) -> [{ id, name, label, icon, lat, lon, distance }], del más cerca al
// más lejos, sin nombres repetidos (una cadena puede tener dos sucursales pegadas).
export function parsePlaces(json, origin, max = 8) {
  const seen = new Set();
  return ((json && json.features) || [])
    .map((f) => {
      const p = f.properties || {};
      const [lon, lat] = (f.geometry && f.geometry.coordinates) || [];
      const name = String(p.name || '').trim();
      if (!name || lat == null || lon == null) return null;
      const kind = kindOf(p.osm_key, p.osm_value);
      return { id: `${p.osm_type || 'x'}/${p.osm_id || name}`, name, label: kind.label, icon: kind.icon, kind: p.osm_key && p.osm_value ? `${p.osm_key}:${p.osm_value}` : null, lat, lon, distance: distanceMeters(origin, { lat, lon }) };
    })
    .filter(Boolean)
    .sort((a, b) => a.distance - b.distance)
    .filter((p) => {
      const key = p.name.toLocaleLowerCase('es');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, max);
}

// Dirección corta a partir de expo-location (reverseGeocodeAsync): "Av. Colón 1200, Mar del Plata".
export function shortAddress(address) {
  if (!address) return '';
  const street = [address.street, address.streetNumber].filter(Boolean).join(' ');
  const city = address.city || address.subregion || address.district || '';
  return [street || address.name, city].filter(Boolean).join(', ');
}

// Link de Google Maps que apunta justo al lugar elegido (por coordenadas: no se confunde con otro igual).
export function placeMapsUrl(place) {
  return `https://www.google.com/maps/search/?api=1&query=${place.lat.toFixed(6)},${place.lon.toFixed(6)}`;
}
