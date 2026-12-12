import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';
import MemberAvatar from './MemberAvatar';

// Primer nombre de alguien (o "Vos").
export const shortName = (member, me) => (me ? 'Vos' : ((member && member.displayName) || 'Alguien').split(' ')[0]);

// Tarjeta de un integrante para elegirlo. single: se elige uno solo (radio); si no, varios (checkbox).
// detail: texto chico debajo del nombre (ej: lo que le toca pagar).
export default function MemberTile({ member, me, selected, onPress, single = false, detail }) {
  const theme = useTheme();
  const name = shortName(member, me);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityState={single ? { selected } : { checked: selected }}
      accessibilityLabel={detail ? `${name}, ${detail}` : name}
      style={({ pressed }) => [
        styles.tile,
        selected
          ? { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.primary }
          : { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { opacity: 0.8 } : null,
      ]}
    >
      <View>
        <MemberAvatar member={member} size={36} />
        {selected ? (
          <View style={[styles.tick, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primaryContainer }]}>
            <Icon source="check" size={11} color={theme.colors.onPrimary} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text
          variant="titleSmall"
          numberOfLines={1}
          style={{ color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurface }}
        >
          {name}
        </Text>
        {detail ? (
          <Text
            variant="labelMedium"
            numberOfLines={1}
            style={{ color: selected ? theme.colors.primary : theme.colors.onSurfaceVariant }}
          >
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

// Grilla de dos columnas para las tarjetas.
export function MemberGrid({ children }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  tick: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
