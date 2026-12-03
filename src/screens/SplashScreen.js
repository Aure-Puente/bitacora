import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as ExpoSplash from 'expo-splash-screen';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { useThemeMode } from '../context/ThemeContext';
import { palettes } from '../theme/colors';
import { fonts } from '../theme/fonts';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 132;
const R = 54;
const LENGTH = 2 * Math.PI * R;
const TICKS = [0, 90, 180, 270];

// Splash animado (unos 2 segundos, ver App.js): se dibuja el aro de la brújula, la aguja gira
// y se acomoda al norte, y aparece el nombre. Arranca sobre el mismo fondo que el splash nativo.
export default function SplashScreen() {
  const { isDark } = useThemeMode();
  const p = isDark ? palettes.dark : palettes.light;

  const ring = useSharedValue(0);
  const ticks = useSharedValue(0);
  const needle = useSharedValue(-220);
  const word = useSharedValue(0);

  useEffect(() => {
    ExpoSplash.hideAsync().catch(() => {});
    ring.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
    ticks.value = withDelay(450, withTiming(1, { duration: 350 }));
    needle.value = withDelay(
      350,
      withSequence(
        withTiming(25, { duration: 650, easing: Easing.out(Easing.cubic) }),
        withSpring(0, { damping: 6, stiffness: 120 })
      )
    );
    word.value = withDelay(800, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, [ring, ticks, needle, word]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - ring.value) }));
  const ticksStyle = useAnimatedStyle(() => ({ opacity: ticks.value }));
  const needleStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${needle.value}deg` }] }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: word.value, transform: [{ translateY: (1 - word.value) * 12 }] }));

  return (
    <View style={[styles.container, { backgroundColor: p.background }]}>
      <View style={{ width: SIZE, height: SIZE }}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 132 132">
          <Circle cx={66} cy={66} r={R} stroke={p.outlineVariant} strokeWidth={2} fill="none" />
          <AnimatedCircle
            cx={66}
            cy={66}
            r={R}
            stroke={p.primary}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${LENGTH} ${LENGTH}`}
            animatedProps={ringProps}
            transform="rotate(-90 66 66)"
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, ticksStyle]}>
          <Svg width={SIZE} height={SIZE} viewBox="0 0 132 132">
            <G>
              {TICKS.map((deg) => (
                <Line
                  key={deg}
                  x1={66}
                  y1={18}
                  x2={66}
                  y2={26}
                  stroke={p.primary}
                  strokeWidth={3}
                  strokeLinecap="round"
                  transform={`rotate(${deg} 66 66)`}
                />
              ))}
            </G>
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, needleStyle]}>
          <Svg width={SIZE} height={SIZE} viewBox="0 0 132 132">
            <Path d="M66 30 L75 66 L57 66 Z" fill={p.secondary} />
            <Path d="M66 102 L75 66 L57 66 Z" fill={p.primary} />
            <Circle cx={66} cy={66} r={5} fill={p.background} stroke={p.primary} strokeWidth={2} />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={[styles.words, wordStyle]}>
        <Text style={[styles.title, { color: p.onSurface }]}>Bitácora</Text>
        <Text style={[styles.subtitle, { color: p.onSurfaceVariant }]}>Viajes en grupo</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // El nombre va debajo sin mover la brújula: así queda en el mismo lugar que en el splash nativo.
  words: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: SIZE / 2 + 24, alignItems: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 34, letterSpacing: -0.5 },
  subtitle: { fontFamily: fonts.medium, fontSize: 14, marginTop: 4 },
});
