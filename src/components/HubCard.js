import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';
import { Bone } from './Skeleton';

// Tarjeta del tablero de cada pestaña: ícono, título, un dato clave y, opcional, algo extra abajo.
// wide: ocupa todo el ancho. loading: muestra el dato como skeleton.
export default function HubCard({ icon, title, value, detail, onPress, wide = false, loading = false, children, accent }) {
  const theme = useTheme();
  const tint = accent || theme.colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, value, detail].filter(Boolean).join('. ')}
      style={({ pressed }) => [
        styles.card,
        wide ? styles.wide : styles.half,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: theme.colors.primaryContainer }]}>
          <Icon source={icon} size={20} color={tint} />
        </View>
        <Text variant="titleSmall" style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </Text>
        {wide ? <Icon source="chevron-right" size={20} color={theme.colors.onSurfaceVariant} /> : null}
      </View>
      {loading ? (
        <View style={{ gap: 6, marginTop: space.md }}>
          <Bone width="60%" height={18} />
          <Bone width="40%" height={10} />
        </View>
      ) : (
        <>
          {value ? (
            <Text variant={wide ? 'titleLarge' : 'titleMedium'} style={styles.value} numberOfLines={2}>
              {value}
            </Text>
          ) : null}
          {detail ? (
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={2}>
              {detail}
            </Text>
          ) : null}
          {children}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    minHeight: 120,
  },
  half: { flexBasis: '47%', flexGrow: 1 },
  wide: { width: '100%' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: { width: 34, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  value: { marginTop: space.md },
});
