import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { gutter, radius, space } from '../theme/tokens';

// Bloques grises que laten mientras carga algo, con la forma de lo que va a aparecer.
export function SkeletonGroup({ children, style }) {
  const pulse = useSharedValue(0.55);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [pulse]);
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      style={[animated, style]}
      accessible
      accessibilityLabel="Cargando"
      accessibilityRole="progressbar"
    >
      {children}
    </Animated.View>
  );
}

export function Bone({ width = '100%', height = 14, round = radius.sm, style }) {
  const theme = useTheme();
  return <View style={[{ width, height, borderRadius: round, backgroundColor: theme.colors.skeleton }, style]} />;
}

// Fila de lista: círculo + dos líneas.
function RowBone({ last }) {
  return (
    <View style={styles.row}>
      <Bone width={40} height={40} round={20} />
      <View style={{ flex: 1, gap: 8 }}>
        <Bone width={last ? '45%' : '65%'} />
        <Bone width="35%" height={10} />
      </View>
      <Bone width={56} height={14} />
    </View>
  );
}

function CardBone({ lines = 2 }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <Bone width="40%" height={12} />
      <Bone width="75%" height={18} />
      {lines > 1 ? <Bone width="55%" height={12} /> : null}
    </View>
  );
}

// variant: 'list' | 'cards' | 'grid' | 'form' | 'detail'
export default function Skeleton({ variant = 'list', count = 5, padded = true }) {
  const theme = useTheme();
  let body;
  if (variant === 'cards') {
    body = Array.from({ length: count }, (_, i) => <CardBone key={i} lines={i % 2 ? 1 : 2} />);
  } else if (variant === 'grid') {
    body = (
      <View style={styles.grid}>
        {Array.from({ length: count * 3 }, (_, i) => (
          <Bone key={i} width="31.5%" height={undefined} round={radius.md} style={styles.square} />
        ))}
      </View>
    );
  } else if (variant === 'form') {
    body = Array.from({ length: count }, (_, i) => (
      <View key={i} style={{ gap: 8 }}>
        <Bone width="30%" height={12} />
        <Bone height={52} round={radius.md} />
      </View>
    ));
  } else if (variant === 'detail') {
    body = (
      <>
        <Bone height={220} round={radius.lg} />
        <Bone width="60%" height={20} />
        <Bone width="40%" height={14} />
      </>
    );
  } else {
    body = (
      <View style={[styles.listCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
        {Array.from({ length: count }, (_, i) => (
          <RowBone key={i} last={i === count - 1} />
        ))}
      </View>
    );
  }
  return <SkeletonGroup style={[styles.wrap, padded ? { padding: gutter } : null]}>{body}</SkeletonGroup>;
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  listCard: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  square: { aspectRatio: 1 },
});
