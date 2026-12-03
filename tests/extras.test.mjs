import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tripStats } from '../src/utils/tripStats.js';
import { daysToShow, describeWeather, parseForecast, pickPlace, placeQuery } from '../src/utils/weather.js';

const results = [
  { name: 'Mendoza', admin1: 'Provincia de Mendoza', country: 'Argentina', country_code: 'AR', latitude: -32.9, longitude: -68.8, timezone: 'America/Argentina/Mendoza', population: 114893 },
  { name: 'Mendoza', admin1: 'Panamá Oeste', country: 'Panamá', country_code: 'PA', latitude: 9, longitude: -79.8, population: 729 },
  { name: 'Mendoza', admin1: 'País Vasco', country: 'España', country_code: 'ES', latitude: 42.8, longitude: -2.7 },
];

test('clima: elegir el lugar correcto', () => {
  assert.deepEqual(placeQuery(' Mendoza, Argentina '), { name: 'Mendoza', hint: 'argentina' });
  assert.deepEqual(placeQuery('Río de Janeiro'), { name: 'Río de Janeiro', hint: '' });
  assert.deepEqual(placeQuery(''), { name: '', hint: '' });
  assert.equal(pickPlace(results, 'argentina').latitude, -32.9);
  assert.equal(pickPlace(results, 'España').latitude, 42.8); // sin tilde ni mayúscula también
  assert.equal(pickPlace(results, 'panama').latitude, 9);
  assert.equal(pickPlace(results, '').latitude, -32.9); // el más poblado
  assert.equal(pickPlace(results, 'chile').latitude, -32.9); // si no coincide, el más poblado
  assert.equal(pickPlace([], 'x'), null);
  assert.equal(pickPlace(undefined, 'x'), null);
  assert.equal(pickPlace(results, 'argentina').region, 'Provincia de Mendoza, Argentina');
});

test('clima: pronóstico, días sin datos y qué mostrar', () => {
  const json = {
    current: { temperature_2m: 13.2, weather_code: 2, is_day: 0 },
    daily: {
      time: ['2027-02-24', '2027-02-25', '2027-02-26', '2027-02-27'],
      weather_code: [3, 61, 0, null],
      temperature_2m_max: [18.9, 22.7, 30, null],
      temperature_2m_min: [10, 12, 15, null],
      precipitation_probability_max: [0, 80, 5, null],
    },
  };
  const { current, days } = parseForecast(json);
  assert.deepEqual(current, { temp: 13.2, code: 2, isDay: false });
  assert.equal(days.length, 3); // descarta el día sin datos
  assert.deepEqual(days[1], { day: '2027-02-25', code: 61, max: 22.7, min: 12, rain: 80 });
  assert.deepEqual(parseForecast({}), { current: null, days: [] });

  const withTrip = daysToShow(days, ['2027-02-26', '2027-02-27', '2027-02-28']);
  assert.equal(withTrip.onTrip, true);
  assert.deepEqual(withTrip.days.map((d) => d.day), ['2027-02-26']);
  const before = daysToShow(days, ['2027-03-10'], 2);
  assert.equal(before.onTrip, false);
  assert.deepEqual(before.days.map((d) => d.day), ['2027-02-24', '2027-02-25']);

  assert.deepEqual(describeWeather(0), { label: 'Despejado', icon: 'weather-sunny' });
  assert.deepEqual(describeWeather(0, false), { label: 'Despejado', icon: 'weather-night' });
  assert.equal(describeWeather(95).label, 'Tormenta');
  assert.equal(describeWeather(1234).label, 'Sin datos');
});

test('el viaje en números', () => {
  const members = [
    { uid: 'ana', displayName: 'Ana' },
    { uid: 'beto', displayName: 'Beto' },
  ];
  const d = (day) => new Date(2027, 1, day, 20);
  const expenses = [
    { description: 'Cena', amount: 100, paidBy: 'ana', splitBetween: [], category: 'comida', date: d(26) },
    { description: 'Almuerzo', amount: 50, paidBy: 'ana', splitBetween: [], category: 'comida', date: d(27) },
    { description: 'Excursión', amount: 300, paidBy: 'beto', splitBetween: [], category: 'salidas', date: d(27), currency: 'USD' },
  ];
  const cards = tripStats({
    trip: { name: 'Mendoza' },
    days: ['2027-02-26', '2027-02-27'],
    members,
    expenses,
    activities: [{ status: 'hecho', day: '2027-02-26' }, { status: 'idea', day: '2027-02-27' }, { status: 'idea', day: null }],
    polls: [{ votes: { ana: 'o1', beto: 'o2' } }],
    files: [{ kind: 'album', ownerId: 'beto' }, { kind: 'album', ownerId: 'beto' }, { kind: 'documento', ownerId: 'ana' }],
    journal: [{}, {}],
    checklist: [{ done: true }, { done: false }, { done: true }, { done: true }],
    currency: 'ARS',
  });
  const by = Object.fromEntries(cards.map((c) => [c.id, c]));
  assert.equal(by.total.value, '$ 450');
  assert.equal(by.promedio.value, '$ 225');
  assert.equal(by.promedio.detail, '$ 112,50 por día');
  assert.equal(by.caro.value, 'Excursión');
  assert.equal(by.caro.detail, '$ 300 · pagó Beto');
  assert.equal(by.categoria.value, 'Salidas');
  assert.equal(by.pagador.value, 'Beto');
  assert.equal(by.cajero.value, 'Ana');
  assert.equal(by.cajero.detail, '2 veces');
  assert.equal(by.comidas.detail, 'Ana invitó 2');
  assert.equal(by.dia.detail, '$ 350');
  assert.equal(by.monedas.detail, 'USD');
  assert.equal(by.actividades.detail, 'de 2 planeadas');
  assert.equal(by.votos.detail, '2 votos');
  assert.equal(by.fotos.detail, 'Beto subió 2');
  assert.equal(by.equipaje.value, '75 %');
  assert.equal(by.dias.value, '2');

  // Sin datos no inventa tarjetas
  const empty = tripStats({ trip: { name: 'X' }, days: [], members, expenses: [], currency: 'ARS' });
  assert.deepEqual(empty, []);
});
