// Lógica pura del recorrido del diario: en qué parte del día pasó cada momento y dónde va cada
// cosa sobre el camino (posiciones, la curva del camino y las franjas de color del fondo).

export const DAYPARTS = {
  madrugada: { label: 'Madrugada', icon: 'weather-night-partly-cloudy' },
  manana: { label: 'Mañana', icon: 'weather-sunset-up' },
  tarde: { label: 'Tarde', icon: 'white-balance-sunny' },
  noche: { label: 'Noche', icon: 'weather-night' },
};

// 'HH:MM' -> parte del día. Sin hora: null.
export function dayPart(clock) {
  if (!clock) return null;
  const h = Number(String(clock).split(':')[0]);
  if (!Number.isFinite(h)) return null;
  if (h < 6) return 'madrugada';
  if (h < 12) return 'manana';
  if (h < 19) return 'tarde';
  return 'noche';
}

// Alto de cada tipo de fila del recorrido (empty: un día sin momentos, más chico).
export const ROUTE = { start: 104, day: 92, empty: 64, stop: 164, end: 136 };

// "mar del plata" -> "Mar del Plata" (las palabras cortas del medio quedan en minúscula).
const SMALL = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en', 'a']);
export function titleCase(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .map((w, i) => {
      if (!w) return w;
      const low = w.toLocaleLowerCase('es');
      if (i > 0 && SMALL.has(low)) return low;
      // Si ya viene con mayúsculas a propósito (ej. "CABA", "McDonald"), se respeta.
      if (w !== low) return w;
      return low.charAt(0).toLocaleUpperCase('es') + low.slice(1);
    })
    .join(' ');
}

// Los días del viaje hasta hoy (con o sin momentos) más cualquier otro día que tenga alguno.
// Los que todavía no llegaron y están vacíos no se muestran: el camino crece con lo que pasa.
// groups: de groupByDay. today: 'AAAA-MM-DD'. Cada día: { day, number, entries, status: 'past' | 'today' | 'future' }.
export function routeDays(groups, tripDays, today) {
  const byDay = Object.fromEntries(groups.map((g) => [g.day, g]));
  const all = [...new Set([...tripDays, ...groups.map((g) => g.day)])].sort();
  return all
    .map((day) => {
      const g = byDay[day];
      const index = tripDays.indexOf(day);
      return {
        day,
        number: index >= 0 ? index + 1 : null,
        entries: g ? g.entries : [],
        status: day < today ? 'past' : day === today ? 'today' : 'future',
      };
    })
    .filter((d) => d.status !== 'future' || d.entries.length);
}

// El viaje ya terminó: hoy es después del último día.
export const tripFinished = (tripDays, today) => tripDays.length > 0 && today > tripDays[tripDays.length - 1];

// Arma el recorrido. groups: [{ day, number, entries }] (de groupByDay). clockOf(entry) -> 'HH:MM' | null.
// Devuelve { items, path, bands, height }:
//  items: { type: 'start' | 'day' | 'stop' | 'end', y (centro), x, side ('left' | 'right'), part, group, entry }
//  path: el camino recorrido como 'd' de SVG, con curvas suaves que pasan por cada parada.
//  future: lo que falta recorrer (días que todavía no llegaron y sin momentos), o null.
//  bands: franjas del fondo { top, bottom, from, mid, to } con las partes del día (null = fondo normal)
//         para hacer un degradado continuo entre una y otra.
export function routeLayout(groups, width, clockOf, sizes = ROUTE) {
  const left = Math.round(width * 0.27);
  const right = Math.round(width * 0.73);
  const center = Math.round(width / 2);
  const items = [];
  let y = 0;
  const push = (item, h) => {
    items.push({ ...item, y: y + h / 2, h });
    y += h;
  };

  push({ type: 'start', x: center, part: null }, sizes.start);
  let n = 0;
  groups.forEach((group) => {
    push({ type: 'day', x: center, part: null, group }, group.entries.length ? sizes.day : sizes.empty);
    group.entries.forEach((entry) => {
      const side = n % 2 === 0 ? 'left' : 'right';
      n += 1;
      push({ type: 'stop', x: side === 'left' ? left : right, side, part: dayPart(clockOf(entry)), entry }, sizes.stop);
    });
  });
  push({ type: 'end', x: center, part: null }, sizes.end);

  // Hasta dónde llega lo recorrido: la última parada o el último día que ya llegó.
  let reached = 0;
  items.forEach((item, i) => {
    if (item.type === 'stop' || (item.type === 'day' && item.group.status !== 'future')) reached = i;
  });
  const finished = items.length > 1 && items.slice(reached + 1, -1).length === 0;
  const last = finished ? items.length - 1 : reached;

  // Curvas en S: sale y llega vertical a cada punto, así el camino nunca pisa los textos de al lado.
  const curves = (from, to) => {
    let d = '';
    for (let i = from + 1; i <= to; i += 1) {
      const a = items[i - 1];
      const b = items[i];
      const mid = (b.y - a.y) / 2;
      d += ` C${a.x} ${a.y + mid} ${b.x} ${b.y - mid} ${b.x} ${b.y}`;
    }
    return d;
  };
  const path = `M${items[0].x} ${items[0].y}${curves(0, last)}`;
  const future = last < items.length - 1 ? `M${items[last].x} ${items[last].y}${curves(last, items.length - 1)}` : null;

  const bands = items.map((item, i) => ({
    top: i === 0 ? 0 : (items[i - 1].y + item.y) / 2,
    bottom: i === items.length - 1 ? y : (item.y + items[i + 1].y) / 2,
    from: i === 0 ? item.part : [items[i - 1].part, item.part],
    mid: item.part,
    to: i === items.length - 1 ? item.part : [item.part, items[i + 1].part],
  }));

  return { items, path, future, reached: last, bands, height: y };
}

// Si una parada empieza otra parte del día (o es la primera del día), para mostrar el cartelito.
export function partChanges(items) {
  const out = new Set();
  let prev = null;
  items.forEach((item, i) => {
    if (item.type === 'day') prev = null;
    if (item.type !== 'stop') return;
    if (item.part && item.part !== prev) out.add(i);
    prev = item.part;
  });
  return out;
}
