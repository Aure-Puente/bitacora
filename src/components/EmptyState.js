import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';

// Estado vacío: un ícono dentro de círculos suaves, título, explicación y una acción clara.
export default function EmptyState({ icon, title, subtitle, actionLabel, onAction, compact = false }) {
  const theme = useTheme();
  const size = compact ? 56 : 72;
  return (
    <View style={[styles.wrap, compact ? styles.compact : null]}>
      <View style={[styles.halo, { width: size * 2, height: size * 2, borderRadius: size, backgroundColor: theme.colors.primaryContainer, opacity: 0.45 }]} />
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: radius.lg,
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.outlineVariant,
            marginTop: -size * 1.5,
          },
        ]}
      >
        <Icon source={icon} size={size * 0.5} color={theme.colors.primary} />
      </View>
      <View style={[styles.dot, { backgroundColor: theme.colors.secondary, top: space.xl, right: '30%' }]} />
      <View style={[styles.dotSmall, { backgroundColor: theme.colors.primary, top: size * 1.5, left: '28%' }]} />
      <Text variant="titleMedium" style={[styles.title, { marginTop: size * 0.75 }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodyMedium" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
          {subtitle}
        </Text>
      ) : null}
      {actionLabel ? (
        <Button mode="contained" icon="plus" onPress={onAction} style={styles.button} contentStyle={styles.buttonContent}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: space.xxl, paddingBottom: space.xxl, paddingHorizontal: space.xl },
  compact: { paddingTop: space.lg, paddingBottom: space.lg },
  halo: {},
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: '-6deg' }],
  },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
  dotSmall: { position: 'absolute', width: 6, height: 6, borderRadius: 3, opacity: 0.5 },
  title: { textAlign: 'center' },
  subtitle: { marginTop: space.sm, textAlign: 'center', maxWidth: 320 },
  button: { marginTop: space.xl },
  buttonContent: { paddingHorizontal: space.sm },
});
