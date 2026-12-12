import React from 'react';
import { StyleSheet } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { radius, space } from '../theme/tokens';

// Aviso de error de un formulario, arriba del botón de guardar.
export default function FormError({ text }) {
  const theme = useTheme();
  if (!text) return null;
  return (
    <Animated.View
      key={text}
      entering={FadeInDown.duration(220)}
      exiting={FadeOut.duration(150)}
      accessibilityLiveRegion="polite"
      style={[styles.card, { backgroundColor: theme.colors.errorContainer }]}
    >
      <Icon source="alert-circle-outline" size={20} color={theme.colors.onErrorContainer} />
      <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
        {text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
});
