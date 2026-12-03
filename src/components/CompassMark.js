import React from 'react';
import { useTheme } from 'react-native-paper';
import Svg, { Circle, Line, Path } from 'react-native-svg';

// La brújula de Bitácora, quieta (la del splash, ya acomodada al norte).
export default function CompassMark({ size = 72 }) {
  const theme = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 132 132" accessibilityLabel="Bitácora">
      <Circle cx={66} cy={66} r={54} stroke={theme.colors.primary} strokeWidth={4} fill="none" />
      {[0, 90, 180, 270].map((deg) => (
        <Line
          key={deg}
          x1={66}
          y1={18}
          x2={66}
          y2={26}
          stroke={theme.colors.primary}
          strokeWidth={3}
          strokeLinecap="round"
          transform={`rotate(${deg} 66 66)`}
        />
      ))}
      <Path d="M66 30 L75 66 L57 66 Z" fill={theme.colors.secondary} />
      <Path d="M66 102 L75 66 L57 66 Z" fill={theme.colors.primary} />
      <Circle cx={66} cy={66} r={5} fill={theme.colors.background} stroke={theme.colors.primary} strokeWidth={2} />
    </Svg>
  );
}
