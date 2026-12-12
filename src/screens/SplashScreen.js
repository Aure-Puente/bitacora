import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as ExpoSplash from 'expo-splash-screen';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { RoseStar, RoseTicks, roseColors } from '../components/BrandRose';
import { useThemeMode } from '../context/ThemeContext';
import { palettes } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { C, INNER, RING, VIEW } from '../utils/rose';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Mismo tamaño que el aro del splash nativo (assets/splash-icon*.png), así el paso de uno a otro no salta.
export const SPLASH_ROSE_SIZE = 168;
const SIZE = SPLASH_ROSE_SIZE;
const RING_LEN = 2 * Math.PI * RING.r;
const INNER_LEN = 2 * Math.PI * INNER.r;
const out = Easing.out(Easing.cubic);

// Splash animado (unos 2 segundos, ver App.js), con la rosa de los vientos del ícono.
// El splash nativo muestra solo el aro gris de fondo; acá arranca igual y la rosa se arma encima:
// se dibuja el aro, las marcas giran a su lugar, la estrella entra girando y se acomoda
// al norte como una aguja, sale una onda y aparece el nombre.
// fontsReady: el nombre se muestra recién con Manrope cargada (si no, Android lo mide con la
// fuente del sistema y al cambiar de fuente queda cortado: "Bitácor").
export default function SplashScreen({ fontsReady = true }) {
  const { isDark } = useThemeMode();
  const p = isDark ? palettes.dark : palettes.light;
  const colors = roseColors(p);
  const reduced = useReducedMotion();

  const ring = useSharedValue(0);
  const inner = useSharedValue(0);
  const ticks = useSharedValue(0);
  const star = useSharedValue(0);
  const spin = useSharedValue(-270);
  const wave = useSharedValue(0);
  const title = useSharedValue(0);
  const subtitle = useSharedValue(0);
  const mountedAt = useRef(Date.now());

  useEffect(() => {
    ExpoSplash.hideAsync().catch(() => {});
    if (reduced) {
      // Sin animaciones: la rosa aparece quieta.
      [ring, inner, ticks, star].forEach((v) => {
        v.value = withTiming(1, { duration: 250 });
      });
      spin.value = 0;
      return;
    }
    ring.value = withTiming(1, { duration: 750, easing: out });
    inner.value = withDelay(200, withTiming(1, { duration: 700, easing: out }));
    ticks.value = withDelay(300, withTiming(1, { duration: 650, easing: out }));
    star.value = withDelay(350, withSpring(1, { damping: 11, stiffness: 120 }));
    spin.value = withDelay(
      350,
      withSequence(withTiming(22, { duration: 750, easing: out }), withSpring(0, { damping: 8, stiffness: 140 }))
    );
    wave.value = withDelay(1150, withTiming(1, { duration: 800, easing: Easing.out(Easing.quad) }));
  }, [reduced, ring, inner, ticks, star, spin, wave]);

  // El nombre entra a su tiempo (a los ~950 ms) o, si la fuente tarda, apenas carga.
  useEffect(() => {
    if (!fontsReady) return;
    if (reduced) {
      title.value = withTiming(1, { duration: 250 });
      subtitle.value = withTiming(1, { duration: 250 });
      return;
    }
    const wait = Math.max(0, 950 - (Date.now() - mountedAt.current));
    title.value = withDelay(wait, withTiming(1, { duration: 550, easing: out }));
    subtitle.value = withDelay(wait + 200, withTiming(1, { duration: 550, easing: out }));
  }, [fontsReady, reduced, title, subtitle]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING_LEN * (1 - ring.value) }));
  const innerProps = useAnimatedProps(() => ({ strokeDashoffset: INNER_LEN * (1 - inner.value) }));
  const ticksStyle = useAnimatedStyle(() => ({
    opacity: ticks.value,
    transform: [{ rotate: `${(1 - ticks.value) * -50}deg` }],
  }));
  const starStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, star.value * 2),
    transform: [{ scale: 0.25 + star.value * 0.75 }, { rotate: `${spin.value}deg` }],
  }));
  const waveStyle = useAnimatedStyle(() => ({
    opacity: wave.value === 0 ? 0 : 0.4 * (1 - wave.value),
    transform: [{ scale: 0.9 + wave.value * 0.5 }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: title.value,
    transform: [{ translateY: (1 - title.value) * 14 }],
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitle.value,
    transform: [{ translateY: (1 - subtitle.value) * 10 }],
  }));

  const box = `0 0 ${VIEW} ${VIEW}`;

  return (
    <View style={[styles.container, { backgroundColor: p.background }]}>
      <View style={{ width: SIZE, height: SIZE }}>
        {/* Onda que sale cuando la rosa se acomoda */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, waveStyle]}>
          <Svg width={SIZE} height={SIZE} viewBox={box}>
            <Circle cx={C} cy={C} r={RING.r + RING.width / 2} stroke={p.primary} strokeWidth={1.5} fill="none" />
          </Svg>
        </Animated.View>
        <Svg width={SIZE} height={SIZE} viewBox={box}>
          {/* Aro gris de fondo: es lo que muestra el splash nativo */}
          <Circle cx={C} cy={C} r={RING.r} stroke={p.outlineVariant} strokeWidth={RING.width} fill="none" />
          <AnimatedCircle
            cx={C}
            cy={C}
            r={RING.r}
            stroke={colors.ink}
            strokeWidth={RING.width}
            fill="none"
            strokeDasharray={`${RING_LEN} ${RING_LEN}`}
            animatedProps={ringProps}
            transform={`rotate(-90 ${C} ${C})`}
          />
          <AnimatedCircle
            cx={C}
            cy={C}
            r={INNER.r}
            stroke={colors.ink}
            strokeWidth={INNER.width}
            opacity={0.7}
            fill="none"
            strokeDasharray={`${INNER_LEN} ${INNER_LEN}`}
            animatedProps={innerProps}
            transform={`rotate(90 ${C} ${C})`}
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, ticksStyle]}>
          <Svg width={SIZE} height={SIZE} viewBox={box}>
            <RoseTicks colors={colors} />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, starStyle]}>
          <Svg width={SIZE} height={SIZE} viewBox={box}>
            <RoseStar colors={colors} />
          </Svg>
        </Animated.View>
      </View>
      {fontsReady ? (
        <View style={styles.words} pointerEvents="none">
          <Animated.Text style={[styles.title, { color: p.onSurface }, titleStyle]}>Bitácora</Animated.Text>
          <Animated.View style={[styles.subRow, subtitleStyle]}>
            <View style={[styles.dash, { backgroundColor: p.secondary }]} />
            <Text style={[styles.subtitle, { color: p.onSurfaceVariant }]}>Viajes en grupo</Text>
            <View style={[styles.dash, { backgroundColor: p.secondary }]} />
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // El nombre va debajo sin mover la rosa: así queda en el mismo lugar que en el splash nativo.
  words: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: SIZE / 2 + 28, alignItems: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 36, letterSpacing: -0.5 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  dash: { width: 18, height: 2, borderRadius: 1 },
  subtitle: { fontFamily: fonts.medium, fontSize: 14 },
});
