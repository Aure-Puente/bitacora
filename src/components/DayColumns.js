import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { formatDayLong, formatDayShort } from '../utils/itinerary';
import { formatCents } from '../utils/money';

const HEIGHT = 140;

// Columna que crece desde abajo al aparecer, una detrás de otra.
function Column({ height, index, color, selected }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withDelay(index * 50, withTiming(height, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [height, index, h]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return <Animated.View style={[styles.column, { backgroundColor: color, opacity: selected ? 1 : 0.45 }, style]} />;
}

// Columnas por día. Al tocar una se ve su valor (arranca en el día de más gasto).
// days: [{ day, cents }]
export default function DayColumns({ days, currency }) {
  const theme = useTheme();
  const max = days.reduce((m, d) => Math.max(m, d.cents), 0);
  const top = days.find((d) => d.cents === max) || days[0];
  const [picked, setPicked] = useState(null);
  const current = days.find((d) => d.day === picked) || top;

  return (
    <View>
      <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
        {formatDayLong(current.day)}
      </Text>
      <Text variant="titleMedium" style={styles.value}>
        {formatCents(current.cents, currency)}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.columns, { borderBottomColor: theme.colors.outlineVariant }]}>
          {days.map((d, index) => {
            const selected = d.day === current.day;
            return (
              <Pressable
                key={d.day}
                onPress={() => setPicked(d.day)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${formatDayLong(d.day)}: ${formatCents(d.cents, currency)}`}
                style={styles.hit}
              >
                <Column
                  index={index}
                  selected={selected}
                  color={theme.colors.primary}
                  height={max > 0 && d.cents > 0 ? Math.max(3, (d.cents / max) * HEIGHT) : 0}
                />
              </Pressable>
            );
          })}
        </View>
        <View style={styles.axis}>
          {days.map((d) => {
            const [weekday, date] = formatDayShort(d.day).split(' ');
            const color = d.day === current.day ? theme.colors.onSurface : theme.colors.onSurfaceVariant;
            return (
              <View key={d.day} style={styles.tick}>
                <Text variant="labelSmall" style={{ color }}>
                  {weekday}
                </Text>
                <Text variant="labelSmall" style={{ color }}>
                  {date}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  value: { marginBottom: 12 },
  content: { flexDirection: 'column', minWidth: '100%' },
  columns: { flexDirection: 'row', height: HEIGHT, borderBottomWidth: 1 },
  hit: { width: 44, alignItems: 'center', justifyContent: 'flex-end' },
  column: { width: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { flexDirection: 'row', marginTop: 6 },
  tick: { width: 44, alignItems: 'center' },
});
