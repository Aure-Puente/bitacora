import React from 'react';
import { View } from 'react-native';
import { Icon } from 'react-native-paper';

import { tripColorOf, tripIconOf } from '../theme/tripThemes';
import { readableOn } from '../utils/color';

// El ícono del viaje sobre su color: el detalle que marca en qué viaje estás.
// También acepta icon y color sueltos (vista previa al crear un viaje).
export default function TripIcon({ trip, icon, color, size = 44 }) {
  const fill = color || tripColorOf(trip);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: fill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon source={icon || tripIconOf(trip)} size={size * 0.55} color={readableOn(fill)} />
    </View>
  );
}
