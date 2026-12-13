import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Franja con el fondo del tema detrás de los botones de navegación de Android,
// para que el contenido no se vea pasar por debajo (la app se dibuja de borde a borde).
export default function NavBarBackdrop() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  if (!insets.bottom) return null;
  return (
    <View
      pointerEvents="none"
      style={[styles.bar, { height: insets.bottom, backgroundColor: theme.colors.background }]}
    />
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
