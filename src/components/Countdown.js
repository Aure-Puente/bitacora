import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import useCountdown from '../hooks/useCountdown';
import { fonts } from '../theme/fonts';
import { radius } from '../theme/tokens';

// Cuenta regresiva: días · horas · min · seg.
export default function Countdown({ target, color }) {
  const theme = useTheme();
  const { days, hours, minutes, seconds } = useCountdown(target);
  const items = [
    ['días', days],
    ['horas', hours],
    ['min', minutes],
    ['seg', seconds],
  ];

  return (
    <View style={styles.row} accessible accessibilityLabel={`Faltan ${days} días, ${hours} horas y ${minutes} minutos`}>
      {items.map(([label, value]) => (
        <View key={label} style={[styles.box, { backgroundColor: theme.colors.heroGlass, borderColor: theme.colors.heroGlassBorder }]}>
          <Text style={[styles.number, { color }]}>{String(value).padStart(2, '0')}</Text>
          <Text style={[styles.label, { color }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  box: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  number: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40, fontVariant: ['tabular-nums'] },
  label: { fontFamily: fonts.medium, fontSize: 12, opacity: 0.75 },
});
