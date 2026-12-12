import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { radius } from '../theme/tokens';

// Selector de pocas opciones (ej: Iguales / Porcentaje / Montos) sobre un riel.
// options: [{ value, label }]
export default function Segmented({ options, value, onChange, style }) {
  const theme = useTheme();
  return (
    <View style={[styles.rail, { backgroundColor: theme.colors.surfaceVariant }, style]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={[styles.segment, selected ? { backgroundColor: theme.colors.surface } : null]}
          >
            <Text
              variant="labelLarge"
              numberOfLines={1}
              style={{ color: selected ? theme.colors.primary : theme.colors.onSurfaceVariant }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  segment: { flex: 1, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
