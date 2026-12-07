import React from 'react';
import { View } from 'react-native';
import { Icon, useTheme } from 'react-native-paper';

import { bookingTypeById } from '../constants/bookingTypes';
import { radius } from '../theme/tokens';

// Ícono del tipo de reserva (vuelo, alojamiento…) en su burbuja.
export default function BookingBubble({ type, size = 48 }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.md,
        backgroundColor: theme.colors.primaryContainer,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon source={bookingTypeById(type).icon} size={size * 0.5} color={theme.colors.primary} />
    </View>
  );
}
