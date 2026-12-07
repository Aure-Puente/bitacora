import React from 'react';
import { useTheme } from 'react-native-paper';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

// Ilustración de la portada: un camino punteado con paradas que termina en un pin.
// Pensada para ir sobre el degradé de la marca (usa onHero y el ámbar).
export default function RouteArt({ height = 120 }) {
  const theme = useTheme();
  const ink = theme.colors.onHero;
  return (
    <Svg width="100%" height={height} viewBox="0 6 320 106" preserveAspectRatio="xMidYMid meet">
      {/* Camino */}
      <Path
        d="M18 96 C 70 100, 78 44, 128 52 S 196 104, 238 70 S 276 34, 292 40"
        stroke={ink}
        strokeOpacity={0.55}
        strokeWidth={3}
        strokeDasharray="1 9"
        strokeLinecap="round"
        fill="none"
      />
      {/* Salida */}
      <Circle cx={18} cy={96} r={9} fill={ink} fillOpacity={0.18} />
      <Circle cx={18} cy={96} r={4.5} fill={ink} />
      {/* Paradas */}
      <Circle cx={128} cy={52} r={4} fill={ink} fillOpacity={0.85} />
      <Circle cx={238} cy={70} r={4} fill={ink} fillOpacity={0.85} />
      {/* Destino */}
      <Ellipse cx={292} cy={45} rx={8} ry={2.5} fill={ink} fillOpacity={0.35} />
      <G transform="translate(292 44)">
        <Path
          d="M0 0 C -4 -6 -11 -12 -11 -21 A 11 11 0 1 1 11 -21 C 11 -12 4 -6 0 0 Z"
          fill={theme.colors.secondary}
        />
        <Circle cx={0} cy={-21} r={4.2} fill={theme.colors.heroEnd} />
      </G>
      {/* Brillos */}
      <Circle cx={74} cy={24} r={2} fill={ink} fillOpacity={0.5} />
      <Circle cx={196} cy={22} r={1.6} fill={ink} fillOpacity={0.4} />
      <Circle cx={262} cy={104} r={2} fill={ink} fillOpacity={0.35} />
    </Svg>
  );
}
