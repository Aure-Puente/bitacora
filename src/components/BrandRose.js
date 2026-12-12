import React from 'react';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { palettes } from '../theme/colors';
import { mix } from '../utils/color';
import { C, HUB, INNER, MAIN_POINTS, RING, SHORT_POINTS, TICKS, VIEW, roseColors as colorsFor } from '../utils/rose';

// Colores de la rosa a partir de una paleta de la app (clara u oscura).
export const roseColors = (p) => colorsFor(p, mix);

// Piezas sueltas (para que el splash anime cada una por separado).
export function RoseRings({ colors }) {
  return (
    <G>
      <Circle cx={C} cy={C} r={RING.r} stroke={colors.ink} strokeWidth={RING.width} fill="none" />
      <Circle cx={C} cy={C} r={INNER.r} stroke={colors.ink} strokeWidth={INNER.width} fill="none" opacity={0.7} />
    </G>
  );
}

export function RoseTicks({ colors }) {
  return (
    <G>
      {TICKS.map((t) => (
        <Line
          key={t.deg}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={colors.ink}
          strokeWidth={t.width}
          strokeLinecap="round"
          opacity={t.width > 2 ? 1 : 0.6}
        />
      ))}
    </G>
  );
}

export function RoseStar({ colors }) {
  return (
    <G>
      {SHORT_POINTS.map(([a, b], i) => (
        <G key={`s${i}`}>
          <Path d={a} fill={colors.shortSoft} />
          <Path d={b} fill={colors.short} />
        </G>
      ))}
      {MAIN_POINTS.map(([a, b], i) =>
        i === 0 ? (
          <G key="n">
            <Path d={a} fill={colors.north} />
            <Path d={b} fill={colors.northShade} />
          </G>
        ) : (
          <G key={`m${i}`}>
            <Path d={a} fill={colors.inkSoft} />
            <Path d={b} fill={colors.ink} />
          </G>
        )
      )}
      <Circle cx={C} cy={C} r={HUB.r} fill={colors.hole} stroke={colors.ink} strokeWidth={HUB.ring} />
    </G>
  );
}

// La rosa entera y quieta (login, y la misma que queda al final del splash).
export default function BrandRose({ size = 96, dark = false, accessibilityLabel = 'Bitácora' }) {
  const colors = roseColors(dark ? palettes.dark : palettes.light);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${VIEW} ${VIEW}`} accessibilityLabel={accessibilityLabel}>
      <RoseRings colors={colors} />
      <RoseTicks colors={colors} />
      <RoseStar colors={colors} />
    </Svg>
  );
}
