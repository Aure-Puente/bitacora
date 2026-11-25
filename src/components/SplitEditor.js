import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput, useTheme } from 'react-native-paper';

import { formatCents, parseAmount } from '../utils/money';
import { toCents } from '../utils/settle';
import { unitsToText } from '../utils/split';
import MemberAvatar from './MemberAvatar';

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
export default function SplitEditor({ mode, members, texts, missing, currency, onChange }) {
  const theme = useTheme();
  const isPercent = mode === 'percent';
  const format = (units) => (isPercent ? `${unitsToText(units)} %` : formatCents(units, currency));

  const fillRest = (id) => {
    const current = parseInputs({ [id]: texts[id] })[id] || 0;
    onChange(id, unitsToText(Math.max(0, current + missing)));
  };

  return (
    <View>
      {members.map((m) => {
        const id = m.uid || m.id;
        return (
          <View key={id} style={styles.row}>
            <MemberAvatar member={m} size={32} />
            <Text variant="bodyLarge" numberOfLines={1} style={{ flex: 1 }}>
              {m.displayName}
            </Text>
            <TextInput
              mode="outlined"
              dense
              value={texts[id] || ''}
              onChangeText={(t) => onChange(id, t)}
              keyboardType="decimal-pad"
              placeholder="0"
              accessibilityLabel={`${isPercent ? 'Porcentaje' : 'Monto'} de ${m.displayName}`}
              right={
                missing !== 0 ? (
                  <TextInput.Icon
                    icon="equal"
                    onPress={() => fillRest(id)}
                    accessibilityLabel={`Ajustar con ${m.displayName}`}
                  />
                ) : (
                  <TextInput.Affix text={isPercent ? '%' : ''} />
                )
              }
              style={styles.input}
            />
          </View>
        );
      })}
      <HelperText
        type={missing === 0 ? 'info' : 'error'}
        visible
        style={missing === 0 ? { color: theme.colors.onSurfaceVariant } : null}
      >
        {missing === 0
          ? 'Suma justo el total.'
          : `${missing > 0 ? 'Faltan' : 'Sobran'} ${format(Math.abs(missing))}. Tocá = para ajustarlo con alguien.`}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  input: { width: 150 },
});
