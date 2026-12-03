import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, Icon, Portal, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';

import { useTrip } from '../context/TripContext';
import { setTripBudget } from '../services/tripService';
import { budgetStatus } from '../utils/budget';
import { friendlyError } from '../utils/firebaseErrors';
import { formatCents, parseAmount } from '../utils/money';
import Panel from './Panel';

// Presupuesto total del viaje: cuánto queda y aviso al acercarse o pasarse.
export default function BudgetCard() {
  const theme = useTheme();
  const { currentTrip, totalCents, currency } = useTrip();
  const [editing, setEditing] = useState(false);

  const status = budgetStatus(totalCents, currentTrip.budget);
  const dialog = editing ? <BudgetDialog trip={currentTrip} onDismiss={() => setEditing(false)} /> : null;

  if (!status) {
    return (
      <>
        <Button mode="text" icon="target" onPress={() => setEditing(true)} style={styles.add}>
          Definir presupuesto
        </Button>
        {dialog}
      </>
    );
  }

  const over = status.level === 'over';
  const near = status.level === 'near';
  const color = over ? theme.colors.error : near ? theme.colors.secondary : theme.colors.primary;

  return (
    <>
      <Panel style={styles.card} onPress={() => setEditing(true)} accessibilityLabel="Editar presupuesto">
        <Panel.Content>
          <View style={styles.row}>
            <Text variant="labelMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
              Presupuesto: {formatCents(status.limit, currency)}
            </Text>
            <Text variant="labelLarge">{Math.round(status.ratio * 100)} %</Text>
          </View>
          <View style={styles.track}>
            <ProgressBar progress={Math.min(1, status.ratio)} color={color} style={styles.bar} />
          </View>
          <View style={styles.row}>
            {over || near ? (
              <Icon source={over ? 'alert-circle-outline' : 'alert-outline'} size={18} color={color} />
            ) : null}
            <Text variant="bodySmall" style={{ flex: 1 }}>
              {over
                ? `Se pasaron por ${formatCents(-status.remaining, currency)}.`
                : `${near ? 'Queda poco: ' : 'Quedan '}${formatCents(status.remaining, currency)}.`}
            </Text>
          </View>
        </Panel.Content>
      </Panel>
      {dialog}
    </>
  );
}

function BudgetDialog({ trip, onDismiss }) {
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
      setError('Ingresá un monto mayor a cero.');
      return;
    }
    save(amount);
  };

  return (
    <Portal>
      <Dialog visible onDismiss={onDismiss}>
        <Dialog.Title>Presupuesto del viaje</Dialog.Title>
        <Dialog.Content>
          <TextInput
            label={`Total para el grupo (${trip.currency || 'ARS'})`}
            mode="outlined"
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
          />
          <HelperText type={error ? 'error' : 'info'} visible>
            {error || 'Se compara con todos los gastos del viaje. Avisa al llegar al 80 % y al pasarse.'}
          </HelperText>
        </Dialog.Content>
        <Dialog.Actions>
          {trip.budget ? (
            <Button onPress={() => save(null)} disabled={saving}>
              Quitar
            </Button>
          ) : null}
          <Button onPress={onDismiss}>Cancelar</Button>
          <Button onPress={onSave} loading={saving} disabled={saving}>
            Guardar
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  add: { alignSelf: 'flex-start', marginHorizontal: 8, marginBottom: 8 },
  card: { marginHorizontal: 16, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  track: { height: 10, marginVertical: 8 },
  bar: { height: 10, borderRadius: 5 },
});
