import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanTripCode, extractTripCode, generateTripCode } from '../src/utils/code.js';

test('el código generado se puede volver a leer', () => {
  for (let i = 0; i < 50; i += 1) {
    const code = generateTripCode();
    assert.equal(extractTripCode(code), code);
  }
});

test('casilleros: solo letras y números, en mayúscula, hasta 6', () => {
  assert.equal(cleanTripCode('ab-c 2x9q7'), 'ABC2X9');
  assert.equal(cleanTripCode(''), '');
  assert.equal(cleanTripCode(null), '');
});

test('pegar el mensaje de invitación entero', () => {
  const msg = 'Sumate a nuestro viaje "Mendoza" en Bitácora con el código: K7MP2X';
  assert.equal(extractTripCode(msg), 'K7MP2X');
  assert.equal(extractTripCode('codigo k7mp2x'), 'K7MP2X');
});

test('pegar solo el código (con espacios o en minúscula)', () => {
  assert.equal(extractTripCode('  k7mp2x \n'), 'K7MP2X');
});

test('nada parecido a un código', () => {
  assert.equal(extractTripCode('hola, ¿cómo andás?'), '');
  assert.equal(extractTripCode(''), '');
  // 0 y O, 1 e I no se usan en los códigos
  assert.equal(extractTripCode('A0B1CD'), '');
});

import { formatMonthYear, formatShortDate, tripLengthText } from '../src/utils/dates.js';

test('fecha corta y duración del viaje', () => {
  const now = new Date(2027, 0, 10);
  assert.equal(formatShortDate(new Date(2027, 1, 3, 8), now), '3 feb');
  assert.equal(formatShortDate(new Date(2028, 0, 3), now), '3 ene 2028');
  assert.equal(tripLengthText(new Date(2027, 1, 3, 8), new Date(2027, 1, 10, 20)), '8 días · 7 noches');
  assert.equal(tripLengthText(new Date(2027, 1, 3, 8), new Date(2027, 1, 4, 1)), '2 días · 1 noche');
  assert.equal(tripLengthText(new Date(2027, 1, 3, 8), new Date(2027, 1, 3, 20)), '1 día');
  assert.equal(tripLengthText(new Date(2027, 1, 10), new Date(2027, 1, 3)), '');
});

test('formatMonthYear', () => {
  assert.equal(formatMonthYear(new Date(2026, 11, 5)), 'diciembre de 2026');
  assert.equal(formatMonthYear(null), '');
});
