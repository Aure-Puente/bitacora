import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Icon, useTheme } from 'react-native-paper';

// Botón redondito de las tarjetas (editar, borrar).
// Editar: relleno suave del color del viaje. danger: solo el contorno, con el ícono en rojo.
export default function RoundButton({ icon, onPress, label, danger }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: danger ? theme.colors.errorContainer : theme.colors.primaryContainer, borderless: true, radius: 18 }}
      style={({ pressed }) => [
        styles.round,
        danger
          ? { borderWidth: 1, borderColor: theme.colors.outlineVariant }
          : { backgroundColor: theme.colors.primaryContainer },
        pressed ? { opacity: 0.7 } : null,
      ]}
    >
      <Icon source={icon} size={18} color={danger ? theme.colors.error : theme.colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
