import { memberColors } from '../theme/colors';

// Sin caracteres confusos (0/O, 1/I).
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateTripCode(length = 6) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return out;
}

export const TRIP_CODE_LENGTH = 6;

// Deja solo letras y números, en mayúscula (lo que se escribe en los casilleros).
export function cleanTripCode(text, max = TRIP_CODE_LENGTH) {
  return String(text || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, max);
}

// Saca el código de un texto pegado: el mensaje de invitación entero ("…con el código: ABC234")
// o solo el código. Devuelve '' si no encuentra uno válido.
export function extractTripCode(text) {
  const upper = String(text || '').toUpperCase();
  const valid = new RegExp(`^[${CODE_CHARS}]{${TRIP_CODE_LENGTH}}$`);
  const after = upper.match(/C[OÓ]DIGO:?\s*([A-Z0-9]+)/);
  if (after && valid.test(after[1])) return after[1];
  const words = upper.split(/[^A-Z0-9]+/).filter((w) => valid.test(w));
  return words.length ? words[words.length - 1] : '';
}

export function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function pickMemberColor(uid) {
  return memberColors[hashString(uid) % memberColors.length];
}

export function initials(name) {
  const parts = String(name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0].charAt(0);
  const second = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (first + second).toUpperCase();
}
