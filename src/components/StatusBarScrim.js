import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Para pantallas que dibujan de borde a borde (sin encabezado): cuánto scroll hace falta
// para que el contenido empiece a pasar por debajo de la hora y la batería.
// Uso: const scrim = useScrim(); <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16}> … <StatusBarScrim {...scrim} />
// threshold: con portada oscura, el alto de la portada (se puede medir con onHeroLayout).
export function useScrim({ hero = false } = {}) {
  const insets = useSafeAreaInsets();
  const [covered, setCovered] = useState(false);
  const coveredRef = useRef(false);
  const threshold = useRef(hero ? Number.MAX_SAFE_INTEGER : 2);

  const onScroll = useCallback((e) => {
    const next = e.nativeEvent.contentOffset.y > threshold.current;
    if (next !== coveredRef.current) {
      coveredRef.current = next;
      setCovered(next);
    }
  }, []);

  // La portada deja de verse detrás de la barra cuando su borde inferior llega arriba.
  const onHeroLayout = useCallback(
    (e) => {
      threshold.current = Math.max(2, e.nativeEvent.layout.height - insets.top);
    },
    [insets.top]
  );

  return { covered, hero, onScroll, onHeroLayout };
}

// Franja detrás de la barra de estado: aparece con un fundido cuando hay contenido debajo,
// y los íconos de arriba se ponen claros u oscuros según lo que quede atrás.
export default function StatusBarScrim({ covered, hero = false }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const shown = useSharedValue(covered ? 1 : 0);

  useEffect(() => {
    shown.value = withTiming(covered ? 1 : 0, { duration: 180 });
  }, [covered, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));

  const overHero = hero && !covered;
  const iconStyle = overHero || theme.dark ? 'light' : 'dark';

  return (
    <>
      {focused ? <StatusBar style={iconStyle} /> : null}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.scrim,
          { height: insets.top, backgroundColor: theme.colors.background, borderBottomColor: theme.colors.outlineVariant },
          style,
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 10 },
});
