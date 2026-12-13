import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { CATEGORIES, categoryColor } from '../constants/categories';
import { tick } from '../services/haptics';
import { radius, space } from '../theme/tokens';

// Categorías en grilla de 3 columnas parejas: ícono arriba (con el color de la categoría, el mismo
// de los gráficos) y el nombre abajo. La elegida va llena con el color de la marca.
export default function CategoryGrid({ value, onChange }) {
  const theme = useTheme();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {CATEGORIES.map((c) => {
        const selected = value === c.id;
        const color = categoryColor(c.id, theme);
        return (
          <Pressable
            key={c.id}
            onPress={() => {
              if (!selected) tick();
              onChange(c.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={c.label}
            style={({ pressed }) => [
              styles.tile,
              selected
                ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
                : { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
              pressed ? { opacity: 0.8 } : null,
            ]}
          >
            <Icon source={c.icon} size={22} color={selected ? theme.colors.onPrimary : color} />
            <Text
              variant="labelLarge"
              numberOfLines={1}
              style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurface }}
            >
              {c.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Tres por fila: (100% - 2 espacios) / 3.
  tile: {
    flexBasis: '31%',
    flexGrow: 1,
    height: 68,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
