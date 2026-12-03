import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Button, Chip, Divider, IconButton, Text, useTheme } from 'react-native-paper';

import usePlanPayments from '../hooks/usePlanPayments';
import { useTrip } from '../context/TripContext';
import { sendPush } from '../services/notificationService';
import { addPayment, confirmPayment, deletePlan, removePayment, setReminderDay } from '../services/planService';
import { heading } from '../theme/fonts';
import { friendlyError } from '../utils/firebaseErrors';
import { installmentAmounts, remainingCents } from '../utils/installments';
import { formatCents, formatMoney } from '../utils/money';
import { DEFAULT_REMINDER_DAY, paymentConfirmedMessages, paymentReportedMessages } from '../utils/notifications';
import { toCents } from '../utils/settle';
import InstallmentBar from './InstallmentBar';
import MemberAvatar from './MemberAvatar';
import OptionsDialog from './OptionsDialog';
import Panel from './Panel';

const DAYS = Array.from({ length: 28 }, (_, i) => ({ value: i + 1, label: `Día ${i + 1}` }));

// Un plan de cuotas: alguien pagó por todos y los demás le devuelven de a poco.
// Flujo: el deudor toca "Pagué una cuota" (queda pendiente) y quien cobró la confirma.
export default function PlanCard({ plan, tripId, currency, membersById, myUid }) {
  const theme = useTheme();
  const payments = usePlanPayments(tripId, plan.id);
  const [busy, setBusy] = useState(false);
  const [choosingDay, setChoosingDay] = useState(false);
  const { currentTrip } = useTrip();
  const reminderDay = plan.reminderDay || DEFAULT_REMINDER_DAY;

  const creditor = membersById[plan.creditorId];
  const creditorName = (creditor && creditor.displayName) || 'quien pagó';
  const iAmCreditor = plan.creditorId === myUid;
  const canDelete = iAmCreditor || plan.createdBy === myUid;
  const debtors = plan.debtors || [];
  const nameOf = (id) => (membersById[id] && membersById[id].displayName) || 'Alguien';

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const stats = debtors.map((d) => {
    const mine = payments.filter((p) => p.debtorId === d.uid);
    const confirmed = mine.filter((p) => p.status === 'confirmed').length;
    const pending = mine.filter((p) => p.status === 'pending');
    const amounts = installmentAmounts(toCents(d.owed), plan.installments);
    return {
      debtor: d,
      confirmed,
      pending,
      amounts,
      next: amounts[Math.min(confirmed + pending.length, plan.installments - 1)],
      remaining: remainingCents(amounts, confirmed),
    };
  });
  const allDone =
    stats.length > 0 && stats.every((s) => s.confirmed >= plan.installments);
  const pendingToConfirm = iAmCreditor
    ? payments.filter((p) => p.status === 'pending')
    : [];

  const onDelete = () => {
    Alert.alert(
      'Eliminar plan',
      `¿Eliminar "${plan.title}" y todas sus cuotas registradas? No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => run(() => deletePlan(tripId, plan.id)) },
      ]
    );
  };

  return (
    <Panel style={styles.card}>
      <Panel.Content>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.colors.primary }]}>{plan.title}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Pagó {creditorName} · total {formatMoney(plan.totalAmount, currency)} · {plan.installments} cuotas
            </Text>
          </View>
          {canDelete ? (
            <IconButton icon="delete-outline" onPress={onDelete} disabled={busy} accessibilityLabel="Eliminar plan" />
          ) : null}
        </View>

        <View style={styles.reminder}>
          <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
            Recordatorio a quienes deben: día {reminderDay} de cada mes
          </Text>
          {iAmCreditor ? (
            <Button compact mode="text" onPress={() => setChoosingDay(true)} disabled={busy}>
              Cambiar
            </Button>
          ) : null}
        </View>

        {allDone ? (
          <Chip icon="party-popper" style={styles.doneChip}>
            ¡Todo devuelto!
          </Chip>
        ) : null}

        {stats.map(({ debtor, confirmed, pending, next, remaining }) => {
          const isMe = debtor.uid === myUid;
          const completed = confirmed >= plan.installments;
          const canPay = isMe && confirmed + pending.length < plan.installments;
          return (
            <View key={debtor.uid} style={styles.debtor}>
              <Divider style={{ marginBottom: 12 }} />
              <View style={styles.debtorHeader}>
                <MemberAvatar member={membersById[debtor.uid]} size={32} />
                <View style={{ flex: 1 }}>
                  <Text variant="titleSmall">
                    {nameOf(debtor.uid)}
                    {isMe ? ' (vos)' : ''}
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Debe {formatMoney(debtor.owed, currency)} · {formatCents(next, currency)} por cuota
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 10 }}>
                <InstallmentBar total={plan.installments} confirmed={confirmed} pending={pending.length} />
              </View>
              <Text variant="bodySmall" style={{ marginTop: 6, color: theme.colors.onSurfaceVariant }}>
                {confirmed}/{plan.installments} confirmadas
                {pending.length ? ` · ${pending.length} esperando confirmación` : ''}
                {completed ? ' · ¡completo!' : ` · restan ${formatCents(remaining, currency)}`}
              </Text>

              {isMe ? (
                <View style={styles.actions}>
                  {canPay ? (
                    <Button
                      mode="contained-tonal"
                      icon="plus"
                      disabled={busy}
                      onPress={() =>
                        run(async () => {
                          const amountCents = stats.find((s) => s.debtor.uid === debtor.uid).next;
                          await addPayment(tripId, plan.id, debtor.uid);
                          sendPush(
                            paymentReportedMessages({
                              trip: currentTrip,
                              plan,
                              debtorId: debtor.uid,
                              amountCents,
                              membersById,
                              currency,
                            })
                          );
                        })
                      }
                    >
                      Pagué una cuota
                    </Button>
                  ) : null}
                  {pending.length > 0 ? (
                    <Button
                      mode="text"
                      disabled={busy}
                      onPress={() => run(() => removePayment(tripId, plan.id, pending[pending.length - 1].id))}
                    >
                      Deshacer
                    </Button>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}

        {pendingToConfirm.length > 0 ? (
          <View style={styles.debtor}>
            <Divider style={{ marginBottom: 12 }} />
            <Text variant="titleSmall" style={{ marginBottom: 8 }}>
              Para confirmar
            </Text>
            {pendingToConfirm.map((p) => {
              // Qué número de cuota es: las confirmadas más las pendientes anteriores.
              const debtorStats = stats.find((s) => s.debtor.uid === p.debtorId);
              const index = debtorStats
                ? debtorStats.confirmed + debtorStats.pending.findIndex((x) => x.id === p.id)
                : -1;
              const amount = debtorStats ? debtorStats.amounts[index] || 0 : 0;
              return (
                <View key={p.id} style={styles.pendingRow}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyMedium">{nameOf(p.debtorId)} avisó que pagó una cuota</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {formatCents(amount, currency)}
                    </Text>
                  </View>
                  <Button
                    mode="contained"
                    compact
                    disabled={busy}
                    onPress={() =>
                      run(async () => {
                        await confirmPayment(tripId, plan.id, p.id);
                        sendPush(
                          paymentConfirmedMessages({
                            trip: currentTrip,
                            plan,
                            debtorId: p.debtorId,
                            number: (debtorStats ? debtorStats.confirmed : 0) + 1,
                            membersById,
                          })
                        );
                      })
                    }
                  >
                    OK
                  </Button>
                  <Button
                    mode="text"
                    compact
                    textColor={theme.colors.error}
                    disabled={busy}
                    onPress={() => run(() => removePayment(tripId, plan.id, p.id))}
                  >
                    Rechazar
                  </Button>
                </View>
              );
            })}
          </View>
        ) : null}
      </Panel.Content>
      <OptionsDialog
        visible={choosingDay}
        title="Día del recordatorio"
        options={DAYS}
        selected={reminderDay}
        onSelect={(day) => {
          setChoosingDay(false);
          run(() => setReminderDay(tripId, plan.id, day));
        }}
        onDismiss={() => setChoosingDay(false)}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { fontFamily: heading, fontSize: 24 },
  reminder: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  doneChip: { alignSelf: 'flex-start', marginTop: 8 },
  debtor: { marginTop: 14 },
  debtorHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  pendingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
});
