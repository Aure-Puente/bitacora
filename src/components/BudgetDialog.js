import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, TextInput, useTheme } from 'react-native-paper';

import { setTripBudget } from '../services/tripService';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { parseAmount } from '../utils/money';
import ConfirmDialog from './ConfirmDialog';

// Definir, cambiar o quitar el presupuesto total del viaje.
export default function BudgetDialog({ visible, trip, onDismiss }) {
  if (!visible) return null;
  return <BudgetForm trip={trip} onDismiss={onDismiss} />;
}

function BudgetForm({ trip, onDismiss }) {
  const theme = useTheme();
  const [text, setText] = useState(trip.budget ? String(trip.budget).replace('.', ',') : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (budget) => {
    setSaving(true);
    try {
      await setTripBudget(trip.id, budget);
      onDismiss();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  const onSave = () => {
    const amount = parseAmount(text);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Poné un monto mayor a cero.');
      return;
    }
    save(amount);
  };

  return (
    <ConfirmDialog
      visible
      title={trip.budget ? 'Presupuesto del viaje' : 'Definir presupuesto'}
      message="Se compara con todo lo que gasta el grupo. Avisa al llegar al 80 % y al pasarse."
      badge="target"
      danger={false}
      confirmLabel="Guardar"
      busy={saving}
      onConfirm={onSave}
      onDismiss={onDismiss}
    >
      <View style={styles.field}>
        <TextInput
          label={`Total para el grupo (${trip.currency || 'ARS'})`}
          mode="outlined"
          value={text}
          onChangeText={(t) => {
            setText(t);
            if (error) setError('');
          }}
          keyboardType="decimal-pad"
          autoFocus
          error={!!error}
          outlineStyle={{ borderRadius: radius.md }}
        />
        {error ? (
          <HelperText type="error" visible>
            {error}
          </HelperText>
        ) : null}
        {trip.budget ? (
          <Button
            mode="text"
            icon="close"
            textColor={theme.colors.error}
            onPress={() => save(null)}
            disabled={saving}
            style={styles.remove}
          >
            Quitar presupuesto
          </Button>
        ) : null}
      </View>
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: space.lg },
  remove: { alignSelf: 'flex-start', marginTop: space.xs },
});
