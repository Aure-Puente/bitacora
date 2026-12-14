import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon, ProgressBar, Text, useTheme } from 'react-native-paper';

import usePlanPayments from '../hooks/usePlanPayments';
import { useTrip } from '../context/TripContext';
import { sendPush } from '../services/notificationService';
import { addPayment, confirmPayment, deletePlan, removePayment, setReminderDay } from '../services/planService';
import { radius, space } from '../theme/tokens';
import { toDate } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import { isGuest } from '../utils/guests';
import { installmentAmounts, remainingCents } from '../utils/installments';
import { formatCents, formatMoney } from '../utils/money';
import { DEFAULT_REMINDER_DAY, paymentConfirmedMessages, paymentReportedMessages } from '../utils/notifications';
import { toCents } from '../utils/settle';
import ConfirmDialog from './ConfirmDialog';
import InstallmentBar from './InstallmentBar';
import MemberAvatar from './MemberAvatar';
import { shortName } from './MemberTile';
import OptionsDialog from './OptionsDialog';
import Panel from './Panel';
import RoundButton from './RoundButton';

const DAYS = Array.from({ length: 28 }, (_, i) => ({ value: i + 1, label: `Día ${i + 1} de cada mes` }));

// Píldora de dato del plan (cuotas, recordatorio). Si tiene onPress, se puede tocar.
function InfoPill({ icon, label, onPress }) {
  const theme = useTheme();
  const content = (
    <>
      <Icon source={icon} size={14} color={theme.colors.onSurfaceVariant} />
      <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      {onPress ? <Icon source="pencil-outline" size={12} color={theme.colors.primary} /> : null}
    </>
  );
  if (!onPress) return <View style={[styles.pill, { backgroundColor: theme.colors.surfaceVariant }]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. Cambiar`}
      style={({ pressed }) => [styles.pill, { backgroundColor: theme.colors.surfaceVariant }, pressed ? { opacity: 0.7 } : null]}
    >
      {content}
    </Pressable>
  );
}

// Un plan de cuotas: alguien pagó por todos y los demás le devuelven de a poco.
// Flujo: el deudor toca "Pagué una cuota" (queda pendiente) y quien cobró la confirma.
export default function PlanCard({ plan, tripId, currency, membersById, myUid }) {
  const theme = useTheme();
  const payments = usePlanPayments(tripId, plan.id);
  const [busy, setBusy] = useState(false);
  const [choosingDay, setChoosingDay] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { currentTrip } = useTrip();
  const reminderDay = plan.reminderDay || DEFAULT_REMINDER_DAY;

  const iAmCreditor = plan.creditorId === myUid;
  // Si quien cobra no tiene la app, el plan lo maneja quien lo creó (confirma y registra cuotas).
  const iManage = iAmCreditor || (isGuest(membersById[plan.creditorId]) && plan.createdBy === myUid);
  const canDelete = iManage || plan.createdBy === myUid;
  const debtors = plan.debtors || [];
  const nameOf = (id) => shortName(membersById[id], id === myUid);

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
  const allDone = stats.length > 0 && stats.every((s) => s.confirmed >= plan.installments);
  const pendingToConfirm = iManage ? payments.filter((p) => p.status === 'pending') : [];
  const owedTotal = debtors.reduce((s, d) => s + toCents(d.owed), 0);
  const returned = stats.reduce((s, x) => s + (toCents(x.debtor.owed) - x.remaining), 0);

  // Cuota de alguien sin app: la registra quien maneja el plan, ya confirmada.
  const onGuestPaid = (debtorId) => run(() => addPayment(tripId, plan.id, debtorId, true));
  const undoGuestPaid = (debtorId) => {
    const last = payments
      .filter((p) => p.debtorId === debtorId && p.status === 'confirmed')
      .sort((a, b) => sentAt(b) - sentAt(a))[0];
    if (last) run(() => removePayment(tripId, plan.id, last.id));
  };

  const onPaid = (debtorId) =>
    run(async () => {
      const amountCents = stats.find((s) => s.debtor.uid === debtorId).next;
      await addPayment(tripId, plan.id, debtorId);
      sendPush(paymentReportedMessages({ trip: currentTrip, plan, debtorId, amountCents, membersById, currency }));
    });

  const onConfirm = (p, debtorStats) =>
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
    });

  const onDelete = async () => {
    await run(() => deletePlan(tripId, plan.id));
    setConfirmDelete(false);
  };

  return (
    <Panel style={styles.card}>
      <Panel.Content style={{ gap: space.md }}>
        {/* Encabezado */}
        <View style={styles.header}>
          <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon source="airplane" size={22} color={theme.colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleLarge" numberOfLines={1}>
              {plan.title}
            </Text>
            <View style={styles.payer}>
              <MemberAvatar member={membersById[plan.creditorId]} size={18} />
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                {iAmCreditor ? 'Pagaste vos' : `Pagó ${nameOf(plan.creditorId)}`} · {formatMoney(plan.totalAmount, currency)}
              </Text>
            </View>
          </View>
          {canDelete ? (
            <RoundButton icon="delete-outline" danger label="Eliminar plan" onPress={() => setConfirmDelete(true)} />
          ) : null}
        </View>

        <View style={styles.pills}>
          <InfoPill icon="calendar-sync-outline" label={plan.installments === 1 ? '1 cuota' : `${plan.installments} cuotas`} />
          <InfoPill
            icon="bell-ring-outline"
            label={`Aviso el día ${reminderDay}`}
            onPress={iManage && !busy ? () => setChoosingDay(true) : undefined}
          />
        </View>

        {/* Cuánto se devolvió en total */}
        {allDone ? (
          <View style={[styles.done, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon source="check-decagram-outline" size={24} color={theme.colors.primary} />
            <Text variant="titleSmall" style={{ flex: 1, color: theme.colors.onPrimaryContainer }}>
              ¡Todo devuelto!
            </Text>
          </View>
        ) : owedTotal ? (
          <View style={{ gap: 6 }}>
            <View style={styles.row}>
              <Text variant="labelMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                Devuelto
              </Text>
              <Text variant="labelLarge">
                {formatCents(returned, currency)}{' '}
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  de {formatCents(owedTotal, currency)}
                </Text>
              </Text>
            </View>
            <ProgressBar progress={owedTotal ? returned / owedTotal : 0} style={styles.progress} />
          </View>
        ) : null}

        {/* Cada uno */}
        <View style={{ gap: space.sm }}>
          {stats.map(({ debtor, confirmed, pending, next, remaining }) => {
            const isMe = debtor.uid === myUid;
            const forGuest = !isMe && iManage && isGuest(membersById[debtor.uid]);
            const completed = confirmed >= plan.installments;
            const canPay = (isMe || forGuest) && confirmed + pending.length < plan.installments;
            return (
              <View
                key={debtor.uid}
                style={[
                  styles.debtor,
                  isMe
                    ? { backgroundColor: theme.colors.surfaceVariant }
                    : { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.outlineVariant },
                ]}
              >
                <View style={styles.row}>
                  <MemberAvatar member={membersById[debtor.uid]} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text variant="titleSmall" numberOfLines={1}>
                      {nameOf(debtor.uid)}
                    </Text>
                    <Text variant="labelMedium" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                      Cuota de {formatCents(next, currency)}
                    </Text>
                  </View>
                  {completed ? (
                    <View style={styles.row}>
                      <Icon source="check-circle" size={18} color={theme.colors.primary} />
                      <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                        Completo
                      </Text>
                    </View>
                  ) : (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Resta
                      </Text>
                      <Text variant="titleSmall">{formatCents(remaining, currency)}</Text>
                    </View>
                  )}
                </View>
                <InstallmentBar total={plan.installments} confirmed={confirmed} pending={pending.length} />
                <View style={styles.row}>
                  <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    {confirmed} de {plan.installments} confirmadas
                  </Text>
                  {pending.length ? (
                    <>
                      <Icon source="clock-outline" size={14} color={theme.colors.secondary} />
                      <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                        {pending.length === 1 ? '1 esperando' : `${pending.length} esperando`}
                      </Text>
                    </>
                  ) : null}
                </View>

                {forGuest && (canPay || confirmed) ? (
                  <View style={styles.actions}>
                    {canPay ? (
                      <Pressable
                        onPress={() => onGuestPaid(debtor.uid)}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={`Registrar una cuota de ${nameOf(debtor.uid)}`}
                        style={({ pressed }) => [
                          styles.payButton,
                          { backgroundColor: theme.colors.primary },
                          pressed || busy ? { opacity: 0.8 } : null,
                        ]}
                      >
                        <Icon source="check" size={18} color={theme.colors.onPrimary} />
                        <Text variant="labelLarge" style={{ color: theme.colors.onPrimary }}>
                          Registrar una cuota
                        </Text>
                      </Pressable>
                    ) : null}
                    {confirmed ? (
                      <Pressable
                        onPress={() => undoGuestPaid(debtor.uid)}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Deshacer la última cuota"
                        style={({ pressed }) => [
                          styles.undo,
                          { borderColor: theme.colors.outlineVariant },
                          pressed ? { opacity: 0.7 } : null,
                        ]}
                      >
                        <Icon source="undo" size={16} color={theme.colors.onSurfaceVariant} />
                        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                          Deshacer
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {isMe && (canPay || pending.length) ? (
                  <View style={styles.actions}>
                    {canPay ? (
                      <Pressable
                        onPress={() => onPaid(debtor.uid)}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Pagué una cuota"
                        style={({ pressed }) => [
                          styles.payButton,
                          { backgroundColor: theme.colors.primary },
                          pressed || busy ? { opacity: 0.8 } : null,
                        ]}
                      >
                        <Icon source="check" size={18} color={theme.colors.onPrimary} />
                        <Text variant="labelLarge" style={{ color: theme.colors.onPrimary }}>
                          Pagué una cuota
                        </Text>
                      </Pressable>
                    ) : null}
                    {pending.length > 0 ? (
                      <Pressable
                        onPress={() => run(() => removePayment(tripId, plan.id, pending[pending.length - 1].id))}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Deshacer el último aviso"
                        style={({ pressed }) => [
                          styles.undo,
                          { borderColor: theme.colors.outlineVariant },
                          pressed ? { opacity: 0.7 } : null,
                        ]}
                      >
                        <Icon source="undo" size={16} color={theme.colors.onSurfaceVariant} />
                        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                          Deshacer
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {/* Avisos de pago para confirmar (solo quien cobró) */}
        {pendingToConfirm.length > 0 ? (
          <View style={[styles.toConfirm, { borderColor: theme.colors.secondary }]}>
            <View style={styles.row}>
              <Icon source="bell-badge-outline" size={18} color={theme.colors.secondary} />
              <Text variant="titleSmall">Para confirmar</Text>
            </View>
            {pendingToConfirm.map((p) => {
              // Qué número de cuota es: las confirmadas más las pendientes anteriores.
              const debtorStats = stats.find((s) => s.debtor.uid === p.debtorId);
              const index = debtorStats ? debtorStats.confirmed + debtorStats.pending.findIndex((x) => x.id === p.id) : -1;
              const amount = debtorStats ? debtorStats.amounts[index] || 0 : 0;
              return (
                <View key={p.id} style={styles.row}>
                  <MemberAvatar member={membersById[p.debtorId]} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text variant="titleSmall" numberOfLines={1}>
                      {nameOf(p.debtorId)}
                    </Text>
                    <Text variant="labelMedium" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                      Cuota {index + 1} · {formatCents(amount, currency)}
                    </Text>
                  </View>
                  <RoundButton icon="close" danger label="Rechazar" onPress={busy ? undefined : () => run(() => removePayment(tripId, plan.id, p.id))} />
                  <Pressable
                    onPress={() => onConfirm(p, debtorStats)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Confirmar la cuota de ${nameOf(p.debtorId)}`}
                    style={({ pressed }) => [
                      styles.confirm,
                      { backgroundColor: theme.colors.primary },
                      pressed || busy ? { opacity: 0.8 } : null,
                    ]}
                  >
                    <Icon source="check" size={20} color={theme.colors.onPrimary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}
      </Panel.Content>

      <OptionsDialog
        visible={choosingDay}
        title="Día del recordatorio"
        icon="bell-ring-outline"
        options={DAYS}
        selected={reminderDay}
        onSelect={(day) => {
          setChoosingDay(false);
          run(() => setReminderDay(tripId, plan.id, day));
        }}
        onDismiss={() => setChoosingDay(false)}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title="¿Eliminar el plan?"
        message={`"${plan.title}" y todas sus cuotas registradas se borran para todos. No se puede deshacer.`}
        confirmLabel="Eliminar"
        busy={busy}
        onConfirm={onDelete}
        onDismiss={() => setConfirmDelete(false)}
      />
    </Panel>
  );
}

// Cuándo se cargó un pago (recién cargado, sin hora del servidor todavía: es el último).
function sentAt(payment) {
  const d = toDate(payment.createdAt);
  return d ? d.getTime() : Number.MAX_SAFE_INTEGER;
}

const styles = StyleSheet.create({
  card: { marginBottom: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bubble: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  payer: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: space.md, borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  progress: { height: 8, borderRadius: 4 },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  debtor: { borderRadius: radius.md, padding: space.md, gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  payButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: radius.pill,
  },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  toConfirm: { borderWidth: 1.5, borderRadius: radius.md, padding: space.md, gap: space.md },
  confirm: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
