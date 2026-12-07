import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

// Rosa de los vientos del logo, para usar como ícono (24×24).
// Un aro con cuatro puntas largas y cuatro cortas; cada una con una mitad más clara, como en el ícono de la app.
const C = 12;
const WAIST = 2.3; // qué tan ancha es cada punta cerca del centro

const point = (deg, r) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
};

// Las dos mitades de una punta: [la de la izquierda, la de la derecha].
function halves(deg, length) {
  const tip = point(deg, length);
  return [
    `M${tip} L${point(deg - 45, WAIST)} L${C} ${C} Z`,
    `M${tip} L${C} ${C} L${point(deg + 45, WAIST)} Z`,
  ];
}

const MAIN = [0, 90, 180, 270].map((d) => halves(d, 8.6));
const SHORT = [45, 135, 225, 315].map((d) => halves(d, 5.4));

// color: el de la rosa; north: el de la punta norte; hole: el fondo (para el agujero del centro).
export default function CompassRose({ size = 24, color, north, hole }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {/* El aro, como en el logo */}
      <Circle cx={C} cy={C} r={10.6} stroke={color} strokeWidth={1.7} fill="none" />
      {SHORT.map(([a, b], i) => (
        <React.Fragment key={`s${i}`}>
          <Path d={a} fill={color} opacity={0.35} />
          <Path d={b} fill={color} opacity={0.6} />
        </React.Fragment>
      ))}
      {MAIN.map(([a, b], i) => {
        const fill = i === 0 && north ? north : color;
        return (
          <React.Fragment key={`m${i}`}>
            <Path d={a} fill={fill} opacity={i === 0 && north ? 1 : 0.55} />
            <Path d={b} fill={fill} opacity={i === 0 && north ? 0.8 : 1} />
          </React.Fragment>
        );
      })}
      <Circle cx={C} cy={C} r={1.5} fill={hole} />
    </Svg>
  );
}
