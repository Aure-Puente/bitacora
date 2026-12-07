import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { gutter, radius, space } from '../theme/tokens';

// Chip para elegir: borde fino; elegido, lleno con el color de la marca (sin tilde).
export default function Pick({ label, icon, selected, onPress }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.pick,
        selected
          ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
          : { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { opacity: 0.8 } : null,
      ]}
    >
      {icon ? <Icon source={icon} size={16} color={selected ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} /> : null}
      <Text variant="labelLarge" style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurface }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

// Fila que se desliza de costado, de borde a borde (edge: cuánto margen sacar a los lados).
export function PickRow({ children, edge = gutter, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ marginHorizontal: -edge, flexGrow: 0 }, style]}
      contentContainerStyle={{ paddingHorizontal: edge, gap: space.sm }}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
