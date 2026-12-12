import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { radius, space } from '../theme/tokens';
import CompassRose from './CompassRose';
import MemberAvatar from './MemberAvatar';
import { Bone } from './Skeleton';
import StorageImage from './StorageImage';

// Tarjeta principal de Bitácora: el diario como el recorrido del viaje, con la rosa de los vientos.
// La rosa gira y se acomoda al norte cada vez que se vuelve a la pestaña.
// stats: [{ value, label }]. last: { photoPath, author, meta, text } o null.
export default function DiaryHeroCard({ loading, stats, last, onPress, onWrite }) {
  const theme = useTheme();
  const spin = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      spin.value = -140;
      spin.value = withSpring(0, { damping: 7, stiffness: 60 });
    }, [spin])
  );
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const ghostStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-spin.value * 0.4}deg` }] }));
  const onHero = theme.colors.onHero;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Diario de viaje"
      style={({ pressed }) => [styles.wrap, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}
    >
      <LinearGradient colors={[theme.colors.heroStart, theme.colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        {/* Rosa grande de fondo, apenas marcada */}
        <Animated.View style={[styles.ghost, ghostStyle]} pointerEvents="none">
          <CompassRose size={220} color={onHero} hole="transparent" />
        </Animated.View>

        <View style={styles.top}>
          <Animated.View style={[styles.rose, { backgroundColor: theme.colors.heroEnd, borderColor: onHero }, spinStyle]}>
            <CompassRose size={40} color={onHero} north={theme.colors.secondary} hole={theme.colors.heroEnd} />
          </Animated.View>
          <View style={{ flex: 1 }}>
            <Text variant="headlineSmall" style={{ color: onHero }}>
              Diario de viaje
            </Text>
            <Text variant="bodySmall" style={{ color: onHero, opacity: 0.75 }}>
              El recorrido, momento a momento
            </Text>
          </View>
          <Icon source="chevron-right" size={22} color={onHero} />
        </View>

        {loading ? (
          <View style={{ gap: 6, marginTop: space.lg }}>
            <Bone width="70%" height={16} />
            <Bone width="45%" height={10} />
          </View>
        ) : stats ? (
          <View style={styles.stats}>
            {stats.map((s, i) => (
              <View key={s.label} style={[styles.stat, i ? { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: onHero } : { paddingLeft: 0 }]}>
                <Text variant="titleLarge" style={{ color: onHero }}>
                  {s.value}
                </Text>
                <Text variant="labelSmall" style={{ color: onHero, opacity: 0.75 }}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text variant="bodyMedium" style={[styles.pitch, { color: onHero }]}>
            Contá el viaje mientras pasa: una foto, dónde están y qué hacen. El grupo reacciona y comenta.
          </Text>
        )}

        {last ? (
          <View style={[styles.last, { backgroundColor: theme.colors.surface }]}>
            {last.photoPath ? <StorageImage path={last.photoPath} style={styles.lastPhoto} /> : null}
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.lastHead}>
                <MemberAvatar member={last.author} size={20} />
                <Text variant="labelMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                  {last.meta}
                </Text>
              </View>
              {last.text ? (
                <Text variant="bodyMedium" numberOfLines={2}>
                  {last.text}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={onWrite}
          accessibilityRole="button"
          accessibilityLabel="Escribir en el diario"
          style={({ pressed }) => [styles.write, { backgroundColor: theme.colors.secondary }, pressed ? { opacity: 0.85 } : null]}
        >
          <Icon source="pencil" size={18} color={theme.colors.onSecondary} />
          <Text variant="labelLarge" style={{ color: theme.colors.onSecondary }}>
            {last ? 'Sumar un momento' : 'Escribir el primero'}
          </Text>
        </Pressable>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  card: { padding: space.lg, borderRadius: radius.lg, overflow: 'hidden' },
  ghost: { position: 'absolute', right: -70, top: -60, opacity: 0.08 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rose: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  pitch: { marginTop: space.lg, opacity: 0.9 },
  stats: { flexDirection: 'row', marginTop: space.lg },
  stat: { flex: 1, paddingHorizontal: space.md, gap: 2 },
  last: { flexDirection: 'row', gap: space.md, marginTop: space.lg, borderRadius: radius.md, padding: space.sm },
  lastPhoto: { width: 60, height: 60, borderRadius: radius.sm },
  lastHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  write: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 44,
    borderRadius: radius.pill,
    marginTop: space.lg,
  },
});
