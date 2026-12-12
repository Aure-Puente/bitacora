import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const GAP = 2; // separación entre porciones, del color de la tarjeta

// Una porción: se va dibujando a medida que avanza progress (0 → 1 en toda la vuelta).
function Segment({ size, stroke, color, start, length, circumference, progress, dim }) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const animatedProps = useAnimatedProps(() => {
    const drawn = Math.max(0, Math.min(length, progress.value * circumference - start));
    return { strokeDashoffset: length - drawn };
  });
  return (
    <AnimatedCircle
      cx={c}
      cy={c}
      r={r}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeDasharray={`${length} ${circumference}`}
      animatedProps={animatedProps}
      opacity={dim ? 0.25 : 1}
      transform={`rotate(${-90 + (start / circumference) * 360} ${c} ${c})`}
    />
  );
}

// Dona de partes de un total, que se dibuja girando al aparecer.
// items: [{ id, value, color }] en un orden fijo (no por tamaño: así los colores vecinos no cambian).
// selected: id resaltado (el resto se apaga). center: lo que va en el medio.
export default function Donut({ items, size = 184, stroke = 22, selected, center, accessibilityLabel }) {
  const theme = useTheme();
  const progress = useSharedValue(0);
  const total = items.reduce((s, i) => s + i.value, 0);
  const key = items.map((i) => `${i.id}:${i.value}`).join('|');

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [key, progress]);

  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const parts = items.filter((i) => i.value > 0);
  const gap = parts.length > 1 ? GAP : 0;

  let start = 0;
  const segments = parts.map((item) => {
    const full = total ? (item.value / total) * circumference : 0;
    const seg = { ...item, start, length: Math.max(0.5, full - gap) };
    start += full;
    return seg;
  });

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={theme.colors.surfaceVariant} strokeWidth={stroke} />
        {segments.map((s) => (
          <Segment
            key={s.id}
            size={size}
            stroke={stroke}
            color={s.color}
            start={s.start}
            length={s.length}
            circumference={circumference}
            progress={progress}
            dim={!!selected && selected !== s.id}
          />
        ))}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center, { padding: stroke + 8 }]} pointerEvents="none">
        {center}
      </View>
    </View>
  );
}

// Texto del centro: una etiqueta chica y el número grande.
export function DonutCenter({ label, value, detail }) {
  const theme = useTheme();
  return (
    <>
      <Text variant="labelMedium" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <Text variant="titleLarge" numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
        {value}
      </Text>
      {detail ? (
        <Text variant="labelMedium" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
          {detail}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  value: { textAlign: 'center' },
});
