import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import { radius, space } from '../theme/tokens';
import { formatDateTimeLong, formatLongDate } from '../utils/dates';

// Campo de fecha (mode="date") o fecha y hora (mode="datetime"). Funciona en Android e iOS.
export default function DateTimeField({ label, value, onChange, mode = 'datetime' }) {
  const theme = useTheme();
  const [showIOS, setShowIOS] = useState(false);
  const full = mode === 'date' ? formatLongDate(value) : formatDateTimeLong(value);
  // Si es de este año, sin el año (así entra en una línea).
  const year = value && value.getFullYear ? value.getFullYear() : null;
  const text = year === new Date().getFullYear() ? full.split(` de ${year}`).join('') : full;

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      is24Hour: true,
      onChange: (event, picked) => {
        if (event.type !== 'set' || !picked) return;
        if (mode === 'date') {
          onChange(picked);
          return;
        }
        DateTimePickerAndroid.open({
          value: picked,
          mode: 'time',
          is24Hour: true,
          onChange: (timeEvent, time) => {
            if (timeEvent.type !== 'set' || !time) return;
            const merged = new Date(picked);
            merged.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(merged);
          },
        });
      },
    });
  };

  const onPress = () => {
    if (Platform.OS === 'android') openAndroid();
    else setShowIOS((s) => !s);
  };

  return (
    <View style={label ? { marginBottom: 12 } : null}>
      {label ? (
        <Text variant="labelLarge" style={{ marginBottom: 6, color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
      ) : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label || 'Fecha'}: ${text}. Cambiar`}
        style={({ pressed }) => [
          styles.field,
          { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
        ]}
      >
        <Icon source={mode === 'date' ? 'calendar-month-outline' : 'calendar-clock'} size={20} color={theme.colors.primary} />
        <Text variant="bodyLarge" style={{ flex: 1 }} numberOfLines={1}>
          {text}
        </Text>
        <Icon source="chevron-down" size={20} color={theme.colors.onSurfaceVariant} />
      </Pressable>
      {Platform.OS === 'ios' && showIOS ? (
        <DateTimePicker
          value={value}
          mode={mode === 'date' ? 'date' : 'datetime'}
          display="spinner"
          themeVariant={theme.dark ? 'dark' : 'light'}
          onChange={(event, picked) => {
            if (picked) onChange(picked);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    height: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
