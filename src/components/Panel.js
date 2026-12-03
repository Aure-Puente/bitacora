import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';

// Tarjeta de la app: fondo de superficie, borde fino y esquinas redondeadas (como los tableros).
// Se usa igual que la Card de Paper: <Panel onPress style><Panel.Content>…</Panel.Content></Panel>
export default function Panel({ children, onPress, onLongPress, style, ...rest }) {
  const theme = useTheme();
  const base = [styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }];
  if (!onPress && !onLongPress) {
    return (
      <View style={[...base, style]} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      style={({ pressed }) => [...base, style, pressed ? { opacity: 0.85 } : null]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

function Content({ children, style }) {
  return <View style={[styles.content, style]}>{children}</View>;
}
Panel.Content = Content;

const styles = StyleSheet.create({
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  content: { padding: space.lg },
});
