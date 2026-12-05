import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space } from '../theme/tokens';

// [ícono activo, ícono inactivo, texto]
const TABS = {
  Inicio: ['home-variant', 'home-variant-outline', 'Inicio'],
  Plan: ['map', 'map-outline', 'Plan'],
  Bitacora: ['book-open-page-variant', 'book-open-page-variant-outline', 'Bitácora'],
  Dinero: ['wallet', 'wallet-outline', 'Dinero'],
  Mas: ['dots-horizontal-circle', 'dots-horizontal-circle-outline', 'Más'],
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

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={styles.button}
    >
      <View style={styles.iconWrap}>
        <Animated.View style={[styles.pill, { backgroundColor: theme.colors.primaryContainer }, pill]} />
        <Icon
          source={focused ? active : inactive}
          size={24}
          color={focused ? theme.colors.primary : theme.colors.onSurfaceVariant}
        />
      </View>
      <Text
        variant="labelSmall"
        style={{ color: focused ? theme.colors.onSurface : theme.colors.onSurfaceVariant, marginTop: 4 }}
      >
        {label}
      </Text>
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
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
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
  iconWrap: { width: 60, height: 32, alignItems: 'center', justifyContent: 'center' },
  pill: { ...StyleSheet.absoluteFillObject, borderRadius: radius.pill },
});
