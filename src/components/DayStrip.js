import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { gutter, radius, space } from '../theme/tokens';
import { dayKey, dayKeyToDate } from '../utils/itinerary';

const WEEKDAYS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

// Tira de días del viaje, estilo calendario. extra: botones antes de los días (ej. Ideas).
// counts: { día: cantidad } para marcar con un punto los días que tienen algo.
export default function DayStrip({ days, value, onChange, counts = {}, extra = [] }) {
  const theme = useTheme();
  const scroll = useRef(null);
  const xs = useRef({});
  const today = dayKey(new Date());

  useEffect(() => {
    const x = xs.current[value];
    if (x !== undefined && scroll.current) scroll.current.scrollTo({ x: Math.max(0, x - 60), animated: true });
  }, [value]);

  const item = (key, top, main, selected, onPress, label, dot) => (
    <Pressable
      key={key}
      onPress={onPress}
      onLayout={(e) => {
        xs.current[key] = e.nativeEvent.layout.x;
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        styles.day,
        {
          backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
          borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
        },
      ]}
    >
      {top}
      {typeof main === 'string' ? (
        <Text variant="titleMedium" style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurface }}>
          {main}
        </Text>
      ) : (
        main
      )}
      <View style={[styles.dot, { backgroundColor: dot ? (selected ? theme.colors.onPrimary : theme.colors.secondary) : 'transparent' }]} />
    </Pressable>
  );

  return (
    <ScrollView
      ref={scroll}
      horizontal
      style={{ flexGrow: 0 }}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {extra.map((e) => {
        const selected = value === e.value;
        const color = selected ? theme.colors.onPrimary : theme.colors.onSurfaceVariant;
        return item(
          e.value,
          <Icon source={e.icon} size={16} color={color} />,
          <Text variant="labelMedium" style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurface }}>
            {e.label}
          </Text>,
          selected,
          () => onChange(e.value),
          e.label,
          e.count > 0
        );
      })}
      {days.map((d) => {
        const date = dayKeyToDate(d);
        const selected = value === d;
        const color = selected ? theme.colors.onPrimary : d === today ? theme.colors.primary : theme.colors.onSurfaceVariant;
        return item(
          d,
          <Text variant="labelSmall" style={{ color }}>
            {d === today ? 'HOY' : WEEKDAYS[date.getDay()]}
          </Text>,
          String(date.getDate()),
          selected,
          () => onChange(d),
          `${WEEKDAYS[date.getDay()]} ${date.getDate()}`,
          counts[d] > 0
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingVertical: space.sm, gap: space.sm },
  day: {
    minWidth: 54,
    paddingHorizontal: space.sm,
    paddingTop: space.sm,
    paddingBottom: 6,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
});
