import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

// Barra que crece desde la izquierda; si cambia el valor, va del ancho anterior al nuevo.
function Bar({ percent, index, color }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withDelay(index * 70, withTiming(percent, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [percent, index, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, style]} />;
}

// Barras horizontales de una sola serie, con el valor escrito en cada una.
// items: [{ id, label, value, valueText, left? }]  (left: ícono o foto)
export default function BarList({ items }) {
  const theme = useTheme();
  const max = items.reduce((m, i) => Math.max(m, i.value), 0);

  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <View key={item.id} accessible accessibilityLabel={`${item.label}: ${item.valueText}`} style={styles.row}>
          {item.left ? <View style={styles.left}>{item.left}</View> : null}
          <View style={{ flex: 1 }}>
            <View style={styles.labels}>
              <Text variant="bodyMedium" numberOfLines={1} style={{ flex: 1 }}>
                {item.label}
              </Text>
              <Text variant="titleSmall">{item.valueText}</Text>
            </View>
            <View style={[styles.track, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Bar
                index={index}
                color={theme.colors.primary}
                percent={item.value > 0 && max > 0 ? Math.max(1, (item.value / max) * 100) : 0}
              />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  left: { width: 32, alignItems: 'center' },
  labels: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 6 },
  track: { height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4, overflow: 'hidden' },
  bar: { height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
