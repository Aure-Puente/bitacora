import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTrip } from '../context/TripContext';
import { gutter, space } from '../theme/tokens';
import TripIcon from './TripIcon';

// Título grande de cada pestaña, con el viaje abierto (su ícono y color) como recordatorio.
export default function ScreenHeader({ title, subtitle, onTripPress, right }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { currentTrip } = useTrip();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + space.md }]}>
      {currentTrip ? (
        <Pressable
          onPress={onTripPress}
          disabled={!onTripPress}
          accessibilityRole="button"
          accessibilityLabel={`Viaje ${currentTrip.name}. Cambiar de viaje`}
          style={styles.trip}
        >
          <TripIcon trip={currentTrip} size={22} />
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
            {currentTrip.name}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text variant="headlineLarge" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: gutter, paddingBottom: space.lg },
  trip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', marginBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
});
