import React from 'react';
import { View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gutter, radius, space } from '../theme/tokens';
import { Bone, SkeletonGroup } from './Skeleton';

// Mientras llega el viaje: la forma de Inicio (portada, resumen y tarjetas).
export default function LoadingView() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SkeletonGroup style={{ padding: gutter, paddingTop: insets.top + gutter, gap: space.lg }}>
        <Bone height={220} round={radius.xl} />
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Bone height={72} round={radius.lg} width="48%" />
          <Bone height={72} round={radius.lg} width="48%" />
        </View>
        <Bone height={120} round={radius.lg} />
        <Bone height={88} round={radius.lg} />
      </SkeletonGroup>
    </View>
  );
}
