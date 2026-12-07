import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';

// Fila de una lista de opciones (Ajustes, Más): ícono en burbuja, título, detalle y algo a la
// derecha (switch, botón o flecha). chevron: agrega la flecha. danger: en rojo. last: sin línea abajo.
export default function SettingsRow({ icon, leading, title, description, right, chevron, onPress, danger, last }) {
  const theme = useTheme();
  const tone = danger ? theme.colors.error : theme.colors.primary;
  const bubble = danger ? theme.colors.errorContainer : theme.colors.primaryContainer;
  const body = (
    <View
      style={[
        styles.row,
        !last ? { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.outlineVariant } : null,
      ]}
    >
      {leading || (
        <View style={[styles.bubble, { backgroundColor: bubble }]}>
          <Icon source={icon} size={20} color={tone} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text variant="titleSmall" style={danger ? { color: theme.colors.error } : null}>
          {title}
        </Text>
        {description ? (
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>
      {right}
      {chevron ? <Icon source="chevron-right" size={22} color={theme.colors.onSurfaceVariant} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => (pressed ? { backgroundColor: theme.colors.surfaceVariant } : null)}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  bubble: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
