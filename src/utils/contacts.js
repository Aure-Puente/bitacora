// Lógica pura de los contactos útiles.

// Ícono según el nombre: [palabras enteras (sin tildes), ícono]. El primero que coincide gana.
const KINDS = [
  [['hospital', 'clinica', 'sanatorio', 'guardia', 'medico', 'medica', 'doctor', 'doctora', 'farmacia'], 'hospital-box-outline'],
  [['emergencia', 'ambulancia', 'same', '107', 'bomberos'], 'ambulance'],
  [['policia', 'comisaria', '911'], 'police-badge-outline'],
  [['hotel', 'hostel', 'cabana', 'cabanas', 'alojamiento', 'depto', 'departamento', 'airbnb', 'posada', 'apart'], 'bed-outline'],
  [['taxi', 'remis', 'uber', 'transfer', 'chofer', 'auto', 'alquiler'], 'car-outline'],
  [['aerolinea', 'aeropuerto', 'vuelo', 'aerolineas', 'flybondi', 'jetsmart', 'latam'], 'airplane'],
  [['restaurant', 'restaurante', 'resto', 'bodega', 'bar', 'parrilla', 'cafe'], 'silverware-fork-knife'],
  [['excursion', 'guia', 'tour', 'agencia'], 'map-marker-path'],
  [['seguro', 'asistencia', 'assist'], 'shield-plus-outline'],
];

const plain = (text) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function contactIcon(name) {
  const words = plain(name).split(/[^a-z0-9]+/).filter(Boolean);
  const found = KINDS.find(([keys]) => keys.some((k) => words.includes(k)));
  return found ? found[1] : 'account-outline';
}

// Teléfono más legible para mostrar (no cambia lo guardado): solo junta espacios de más.
export const prettyPhone = (phone) => String(phone || '').trim().replace(/\s+/g, ' ');
