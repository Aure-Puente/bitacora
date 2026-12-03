// Colores sugeridos para un viaje (también se puede escribir cualquier HEX).
// El color del viaje solo marca detalles: la app mantiene siempre la paleta de Bitácora.
export const TRIP_COLORS = [
  '#6B1E3A', // vino
  '#C8553D', // terracota
  '#E07A3F', // naranja
  '#E8A33D', // ámbar
  '#2E9E6B', // verde
  '#1E8E8A', // turquesa
  '#14586B', // petróleo
  '#2F5D8A', // azul
  '#5B4B8A', // violeta
  '#B23A7A', // fucsia
  '#8A6D1F', // oliva
  '#3D4852', // grafito
];

export const DEFAULT_TRIP_COLOR = TRIP_COLORS[6];

// Íconos de línea para cada viaje (Material Community Icons).
export const TRIP_ICONS = [
  'glass-wine',
  'palm-tree',
  'image-filter-hdr',
  'waves',
  'beach',
  'airplane',
  'car-side',
  'bus',
  'train',
  'sail-boat',
  'bike',
  'hiking',
  'tent',
  'pine-tree',
  'snowflake',
  'weather-sunny',
  'city-variant-outline',
  'bank-outline',
  'castle',
  'ferris-wheel',
  'music-note',
  'silverware-fork-knife',
  'coffee-outline',
  'camera-outline',
  'map-outline',
  'compass-outline',
  'earth',
  'island',
  'fish',
  'heart-outline',
  'star-four-points-outline',
  'party-popper',
];

export const DEFAULT_TRIP_ICON = 'compass-outline';

// Viajes creados antes, con emoji: se muestran con el ícono más parecido.
const FROM_EMOJI = {
  '🍇': 'glass-wine',
  '🌴': 'palm-tree',
  '🏔️': 'image-filter-hdr',
  '🏖️': 'beach',
  '🗺️': 'map-outline',
  '✈️': 'airplane',
  '🚗': 'car-side',
  '⛺': 'tent',
  '🧭': 'compass-outline',
};

export function tripIconOf(trip) {
  if (!trip) return DEFAULT_TRIP_ICON;
  if (trip.icon && TRIP_ICONS.includes(trip.icon)) return trip.icon;
  return FROM_EMOJI[trip.emoji] || DEFAULT_TRIP_ICON;
}

export function tripColorOf(trip) {
  return (trip && trip.theme && trip.theme.primary) || DEFAULT_TRIP_COLOR;
}
