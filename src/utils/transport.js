// Cómo viaja el grupo hasta el destino: cambia el ícono y el texto de la cuenta regresiva de Inicio.

export const TRANSPORTS = [
  { id: 'avion', label: 'Avión', icon: 'airplane', departIcon: 'airplane-takeoff', arriveIcon: 'airplane-landing', countdown: 'Faltan para el vuelo' },
  { id: 'auto', label: 'Auto', icon: 'car-side', departIcon: 'car-side', arriveIcon: 'car-side', countdown: 'Faltan para salir a la ruta' },
  { id: 'colectivo', label: 'Colectivo', icon: 'bus', departIcon: 'bus', arriveIcon: 'bus', countdown: 'Faltan para el colectivo' },
  { id: 'tren', label: 'Tren', icon: 'train', departIcon: 'train', arriveIcon: 'train', countdown: 'Faltan para el tren' },
  { id: 'barco', label: 'Barco', icon: 'ferry', departIcon: 'ferry', arriveIcon: 'ferry', countdown: 'Faltan para zarpar' },
];

// Sin elegir: íconos de calendario y un texto que sirve para cualquier viaje.
const NEUTRAL = { id: null, label: '', icon: 'calendar-blank-outline', departIcon: 'calendar-arrow-right', arriveIcon: 'calendar-arrow-left', countdown: 'Faltan para salir' };

export function isTransport(id) {
  return TRANSPORTS.some((t) => t.id === id);
}

// El elegido en el viaje; si no eligieron pero la salida sigue a un vuelo de Reservas, es avión.
export function tripTransport(trip) {
  if (!trip) return NEUTRAL;
  const chosen = TRANSPORTS.find((t) => t.id === trip.transport);
  if (chosen) return chosen;
  if (trip.departureBookingId) return TRANSPORTS[0];
  return NEUTRAL;
}
