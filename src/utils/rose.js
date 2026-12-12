// Geometría de la rosa de los vientos de Bitácora (la del ícono de la app), en un lienzo de 200×200.
// Solo números y caminos SVG: la dibujan el splash, el login y el script que genera el splash nativo.

export const VIEW = 200;
export const C = VIEW / 2;

// Aro grueso de afuera, aro fino de adentro.
export const RING = { r: 86, width: 6 };
export const INNER = { r: 71.5, width: 1.5 };

// Punto a una distancia del centro; 0° es el norte y crece en sentido horario.
export function polar(deg, r) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

const fmt = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;

// 32 marcas entre los dos aros: largas en los puntos cardinales, medianas en los intermedios.
export const TICKS = Array.from({ length: 32 }, (_, i) => {
  const deg = i * 11.25;
  const major = deg % 90 === 0;
  const mid = !major && deg % 45 === 0;
  const [x1, y1] = polar(deg, major ? 72.5 : mid ? 75.5 : 78.5);
  const [x2, y2] = polar(deg, 83);
  return { deg, x1, y1, x2, y2, width: major ? 3.2 : mid ? 2.4 : 1.5 };
});

const WAIST = 16; // ancho de cada punta cerca del centro

// Las dos mitades de una punta: [izquierda, derecha]. Una va más clara, como en el ícono.
function halves(deg, length) {
  const tip = fmt(polar(deg, length));
  const center = `${C} ${C}`;
  return [
    `M${tip} L${fmt(polar(deg - 45, WAIST))} L${center} Z`,
    `M${tip} L${center} L${fmt(polar(deg + 45, WAIST))} Z`,
  ];
}

// Cuatro puntas largas (la primera es el norte) y cuatro cortas.
export const MAIN_POINTS = [0, 90, 180, 270].map((d) => halves(d, 64));
export const SHORT_POINTS = [45, 135, 225, 315].map((d) => halves(d, 40));

// Agujero del centro.
export const HUB = { r: 6.5, ring: 3 };

// Colores sólidos de la rosa a partir de una paleta de la app (clara u oscura). Son sólidos y no
// transparentes porque las puntas se pisan cerca del centro. Recibe mix para no depender de imports.
export function roseColors(p, mix) {
  return {
    ink: p.primary,
    inkSoft: mix(p.primary, p.background, 0.35), // mitad clara de las puntas largas
    short: mix(p.primary, p.background, 0.5), // puntas cortas
    shortSoft: mix(p.primary, p.background, 0.68),
    north: p.secondary,
    northShade: mix(p.secondary, p.heroEnd, 0.25),
    hole: p.background,
  };
}
