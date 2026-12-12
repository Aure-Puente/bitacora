import React from 'react';
import { Pressable, StyleSheet, TextInput as NativeInput, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';
import { currencySymbol, formatCents, parseAmount } from '../utils/money';
import { toCents } from '../utils/settle';
import { unitsToText } from '../utils/split';
import MemberAvatar from './MemberAvatar';
import { shortName } from './MemberTile';

// Texto de cada campo -> enteros (centésimos de punto o centavos). Vacío o inválido cuenta como cero.
export function parseInputs(texts) {
  const out = {};
  Object.keys(texts).forEach((id) => {
    const value = parseAmount(texts[id]);
    if (Number.isFinite(value) && value > 0) out[id] = toCents(value);
  });
  return out;
}

// Porcentaje o monto de cada persona, con lo que falta para llegar al total.
// texts: { uid: texto } | missing: lo que falta en enteros (negativo si sobra)
export default function SplitEditor({ mode, members, myUid, texts, missing, currency, onChange }) {
  const theme = useTheme();
  const isPercent = mode === 'percent';
  const format = (units) => (isPercent ? `${unitsToText(units)} %` : formatCents(units, currency));
  const ok = missing === 0;

  const fillRest = (id) => {
    const current = parseInputs({ [id]: texts[id] })[id] || 0;
    onChange(id, unitsToText(Math.max(0, current + missing)));
  };

  return (
    <View style={{ gap: space.sm }}>
      {members.map((m) => {
        const id = m.uid || m.id;
        const name = shortName(m, id === myUid);
        return (
          <View key={id} style={styles.row}>
            <MemberAvatar member={m} size={36} />
            <Text variant="titleSmall" numberOfLines={1} style={{ flex: 1 }}>
              {name}
            </Text>
            {!ok ? (
              <Pressable
                onPress={() => fillRest(id)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Completar con ${name}`}
                style={[styles.fill, { backgroundColor: theme.colors.primaryContainer }]}
              >
                <Icon source="equal" size={16} color={theme.colors.primary} />
              </Pressable>
            ) : null}
            <View style={[styles.field, { borderColor: theme.colors.outline }]}>
              {!isPercent ? (
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  {currencySymbol(currency)}
                </Text>
              ) : null}
              <NativeInput
                value={texts[id] || ''}
                onChangeText={(t) => onChange(id, t)}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.colors.outline}
                selectionColor={theme.colors.primary}
                accessibilityLabel={`${isPercent ? 'Porcentaje' : 'Monto'} de ${name}`}
                style={[styles.input, theme.fonts.bodyLarge, { color: theme.colors.onSurface }]}
              />
              {isPercent ? (
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  %
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
      <View style={[styles.summary, { backgroundColor: ok ? theme.colors.surfaceVariant : theme.colors.errorContainer }]}>
        <Icon
          source={ok ? 'check-circle-outline' : 'alert-circle-outline'}
          size={18}
          color={ok ? theme.colors.onSurfaceVariant : theme.colors.onErrorContainer}
        />
        <Text variant="bodySmall" style={{ flex: 1, color: ok ? theme.colors.onSurfaceVariant : theme.colors.onErrorContainer }}>
          {ok
            ? 'Suma justo el total.'
            : `${missing > 0 ? 'Faltan' : 'Sobran'} ${format(Math.abs(missing))}. Tocá = para completarlo con alguien.`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  field: {
    width: 128,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  input: { flex: 1, minWidth: 0, padding: 0, textAlign: 'right' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
});
