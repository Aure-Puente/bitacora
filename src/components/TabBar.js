import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tick } from '../services/haptics';
import { radius, space } from '../theme/tokens';
import CompassRose from './CompassRose';

// [ícono activo, ícono inactivo, texto]
const TABS = {
  Inicio: ['home-variant', 'home-variant-outline', 'Inicio'],
  Plan: ['map', 'map-outline', 'Plan'],
  Bitacora: [null, null, 'Bitácora'], // la rosa de los vientos del logo (CompassRose)
  Dinero: ['wallet', 'wallet-outline', 'Dinero'],
  Mas: ['menu', 'menu', 'Más'],
};

function TabButton({ route, focused, onPress, onLongPress }) {
  const theme = useTheme();
  const [active, inactive, label] = TABS[route.name];
  const grow = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    grow.value = withSpring(focused ? 1 : 0, { damping: 18, stiffness: 220 });
  }, [focused, grow]);
  const pill = useAnimatedStyle(() => ({
    opacity: grow.value,
    transform: [{ scaleX: 0.6 + grow.value * 0.4 }],
  }));

  // Al apretar se achica apenas y al soltar vuelve a su tamaño (sin rebote).
  const press = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  // La rosa de Bitácora gira y se acomoda al elegirla, como una brújula.
  const spin = useSharedValue(0);
  const compass = route.name === 'Bitacora';
  useEffect(() => {
    if (!focused || !compass) return;
    spin.value = -110;
    spin.value = withSpring(0, { damping: 6, stiffness: 70 });
  }, [focused, compass, spin]);
  // La elegida crece apenas, para que se note cuál es.
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + grow.value * 0.06 }, { rotate: `${spin.value}deg` }],
  }));

  const color = focused ? theme.colors.primary : theme.colors.onSurfaceVariant;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        press.value = withTiming(0.92, { duration: 90 });
      }}
      onPressOut={() => {
        press.value = withTiming(1, { duration: 140 });
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={styles.button}
    >
      <Animated.View style={[styles.content, pressStyle]}>
        <View style={styles.iconWrap}>
          <Animated.View style={[styles.pill, { backgroundColor: theme.colors.primaryContainer }, pill]} />
          <Animated.View style={iconStyle}>
            {compass ? (
              <CompassRose
                size={30}
                color={color}
                north={focused ? theme.colors.secondary : null}
                hole={focused ? theme.colors.primaryContainer : theme.colors.surface}
              />
            ) : (
              <Icon source={focused ? active : inactive} size={26} color={color} />
            )}
          </Animated.View>
        </View>
        <Text variant={focused ? 'labelMedium' : 'labelSmall'} style={[styles.label, { color: focused ? theme.colors.primary : theme.colors.onSurfaceVariant }]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// Barra inferior: flotante, con la pestaña elegida marcada por una píldora animada.
export default function TabBar({ state, navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: theme.colors.background, paddingBottom: Math.max(insets.bottom, space.sm) }}>
      <View
        style={[
          styles.bar,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              tick();
              navigation.navigate(route.name, route.params);
            }
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
          return (
            <TabButton key={route.key} route={route} focused={focused} onPress={onPress} onLongPress={onLongPress} />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    marginHorizontal: space.md,
    marginTop: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  content: { alignItems: 'center' },
  label: { marginTop: 4, fontSize: 11, lineHeight: 14 },
  iconWrap: { width: 64, height: 36, alignItems: 'center', justifyContent: 'center' },
  pill: { ...StyleSheet.absoluteFillObject, borderRadius: radius.pill },
});
