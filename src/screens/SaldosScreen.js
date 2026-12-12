import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Divider, Icon, Text, useTheme } from 'react-native-paper';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import FormSection from '../components/FormSection';
import MemberAvatar from '../components/MemberAvatar';
import { shortName } from '../components/MemberTile';
import Panel from '../components/Panel';
import RoundButton from '../components/RoundButton';
import ScreenContainer from '../components/ScreenContainer';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { addSettlement, deleteSettlement } from '../services/expenseService';
import { sendPush } from '../services/notificationService';
import { settlementMessages } from '../utils/notifications';
import { radius, space } from '../theme/tokens';
import { formatDate } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import { formatCents } from '../utils/money';

// Barra del saldo, desde el centro: a la derecha si le deben, a la izquierda si debe.
function BalanceBar({ ratio, index, color, track, mid }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withDelay(index * 70, withTiming(Math.abs(ratio) * 50, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [ratio, index, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View style={[styles.balanceTrack, { backgroundColor: track }]}>
      <Animated.View
        style={[
          styles.balanceFill,
          ratio >= 0 ? styles.fillRight : styles.fillLeft,
          { backgroundColor: color },
          style,
        ]}
      />
      <View style={[styles.midline, { backgroundColor: mid }]} />
    </View>
  );
}

export default function SaldosScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, members, membersById, balances, transfers, settlements, expenses, currency, expensesLoading } =
    useTrip();
  const [settling, setSettling] = useState(null); // transferencia a confirmar
  const [undoing, setUndoing] = useState(null); // pago registrado a quitar
  const [busy, setBusy] = useState(false);

  const money = (cents) => formatCents(cents, currency);
  const nameOf = (id) => shortName(membersById[id], id === user.uid);
  const sorted = [...members].sort((a, b) => (balances[b.uid || b.id] || 0) - (balances[a.uid || a.id] || 0));
  const maxAbs = members.reduce((m, x) => Math.max(m, Math.abs(balances[x.uid || x.id] || 0)), 0);

  const onSettle = async () => {
    setBusy(true);
    try {
      await addSettlement(currentTrip.id, user, { from: settling.from, to: settling.to, amount: settling.amount / 100 });
      sendPush(
        settlementMessages({
          trip: currentTrip,
          from: settling.from,
          to: settling.to,
          amountCents: settling.amount,
          authorId: user.uid,
          membersById,
          currency,
        })
      );
      setSettling(null);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const onUndo = async () => {
    setBusy(true);
    try {
      await deleteSettlement(currentTrip.id, undoing.id);
      setUndoing(null);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (expensesLoading) {
    return (
      <ScreenContainer>
        <Skeleton variant="list" count={4} padded={false} />
      </ScreenContainer>
    );
  }

  if (expenses.length === 0 && settlements.length === 0) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="scale-balance"
          title="Todavía no hay nada para saldar"
          subtitle="Cuando se carguen gastos, acá vas a ver quién le debe a quién."
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {/* Cómo está cada uno */}
      <FormSection icon="scale-balance" title="Cómo está cada uno" style={styles.first}>
        <View style={{ gap: space.md }}>
          {sorted.map((m, i) => {
            const id = m.uid || m.id;
            const b = balances[id] || 0;
            const color = b > 0 ? theme.colors.success : b < 0 ? theme.colors.error : theme.colors.onSurfaceVariant;
            return (
              <View
                key={id}
                accessible
                accessibilityLabel={`${nameOf(id)}: ${b > 0 ? `le deben ${money(b)}` : b < 0 ? `debe ${money(-b)}` : 'está al día'}`}
                style={styles.person}
              >
                <MemberAvatar member={m} size={40} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.personHead}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleSmall" numberOfLines={1}>
                        {nameOf(id)}
                      </Text>
                      <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                        {b > 0 ? 'Le deben' : b < 0 ? 'Debe' : 'Está al día'}
                      </Text>
                    </View>
                    <Text variant="titleMedium" style={{ color }}>
                      {b === 0 ? '—' : `${b > 0 ? '+' : '−'}${money(Math.abs(b))}`}
                    </Text>
                  </View>
                  <BalanceBar
                    index={i}
                    ratio={maxAbs ? b / maxAbs : 0}
                    color={b === 0 ? theme.colors.surfaceVariant : color}
                    track={theme.colors.surfaceVariant}
                    mid={theme.colors.outline}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </FormSection>

      {/* Para dejar todo en cero */}
      <FormSection
        icon="swap-horizontal"
        title="Para dejar todo en cero"
        right={
          transfers.length ? (
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {transfers.length === 1 ? '1 pago' : `${transfers.length} pagos`}
            </Text>
          ) : null
        }
      >
        {transfers.length === 0 ? (
          <View style={[styles.even, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon source="check-decagram-outline" size={28} color={theme.colors.primary} />
            <View style={{ flex: 1 }}>
              <Text variant="titleSmall" style={{ color: theme.colors.onPrimaryContainer }}>
                Están todos a mano
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onPrimaryContainer }}>
                Nadie le debe nada a nadie.
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            {transfers.map((t) => {
              const mine = t.from === user.uid || t.to === user.uid;
              return (
                <View
                  key={`${t.from}-${t.to}`}
                  style={[
                    styles.transfer,
                    { borderColor: mine ? theme.colors.primary : theme.colors.outlineVariant, borderWidth: mine ? 1.5 : 1 },
                  ]}
                >
                  {mine ? (
                    <View style={[styles.minePill, { backgroundColor: theme.colors.primaryContainer }]}>
                      <Text variant="labelSmall" style={{ color: theme.colors.onPrimaryContainer }}>
                        {t.from === user.uid ? 'Te toca pagar' : 'Te tienen que pagar'}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.flow}>
                    <View style={styles.end}>
                      <MemberAvatar member={membersById[t.from]} size={44} />
                      <Text variant="labelLarge" numberOfLines={1}>
                        {nameOf(t.from)}
                      </Text>
                    </View>
                    <View style={styles.arrow}>
                      <Text variant="titleLarge" style={{ color: theme.colors.primary }} numberOfLines={1} adjustsFontSizeToFit>
                        {money(t.amount)}
                      </Text>
                      <View style={styles.arrowLine}>
                        <View style={[styles.line, { backgroundColor: theme.colors.outline }]} />
                        <Icon source="chevron-right" size={20} color={theme.colors.outline} />
                      </View>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        le paga a
                      </Text>
                    </View>
                    <View style={styles.end}>
                      <MemberAvatar member={membersById[t.to]} size={44} />
                      <Text variant="labelLarge" numberOfLines={1}>
                        {nameOf(t.to)}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => setSettling(t)}
                    accessibilityRole="button"
                    accessibilityLabel={`Marcar como pagado: ${nameOf(t.from)} le paga ${money(t.amount)} a ${nameOf(t.to)}`}
                    style={({ pressed }) => [
                      styles.settle,
                      { backgroundColor: theme.colors.primaryContainer },
                      pressed ? { opacity: 0.8 } : null,
                    ]}
                  >
                    <Icon source="check" size={18} color={theme.colors.primary} />
                    <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                      Marcar como pagado
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </FormSection>

      {/* Pagos registrados */}
      {settlements.length > 0 ? (
        <FormSection icon="cash-check" title="Pagos registrados">
          <Panel style={styles.inner}>
            {settlements.map((s, i) => (
              <View key={s.id}>
                {i > 0 ? <Divider /> : null}
                <View style={styles.paid}>
                  <MemberAvatar member={membersById[s.from]} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text variant="titleSmall" numberOfLines={1}>
                      {nameOf(s.from)} → {nameOf(s.to)}
                    </Text>
                    <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                      {formatDate(s.date)}
                    </Text>
                  </View>
                  <Text variant="titleSmall">{money(Math.round(s.amount * 100))}</Text>
                  <RoundButton icon="close" danger label="Quitar pago" onPress={() => setUndoing(s)} />
                </View>
              </View>
            ))}
          </Panel>
        </FormSection>
      ) : null}

      <ConfirmDialog
        visible={!!settling}
        title="¿Ya se pagó?"
        message={
          settling
            ? `${nameOf(settling.from)} le pagó ${money(settling.amount)} a ${nameOf(settling.to)}. Los saldos se actualizan para todos.`
            : ''
        }
        leading={settling ? <MemberAvatar member={membersById[settling.from]} size={48} /> : null}
        badge="check"
        danger={false}
        confirmLabel="Sí, registrar el pago"
        busy={busy}
        onConfirm={onSettle}
        onDismiss={() => setSettling(null)}
      />
      <ConfirmDialog
        visible={!!undoing}
        title="¿Quitar el pago?"
        message={
          undoing
            ? `${nameOf(undoing.from)} → ${nameOf(undoing.to)} · ${money(Math.round(undoing.amount * 100))}. Los saldos se recalculan.`
            : ''
        }
        confirmLabel="Quitar"
        busy={busy}
        onConfirm={onUndo}
        onDismiss={() => setUndoing(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  personHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  balanceTrack: { height: 6, borderRadius: 3, overflow: 'hidden', flexDirection: 'row' },
  balanceFill: { position: 'absolute', top: 0, bottom: 0 },
  fillRight: { left: '50%', borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  fillLeft: { right: '50%', borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  midline: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, marginLeft: -1 },
  even: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  transfer: { borderRadius: radius.md, padding: space.md, gap: space.md },
  minePill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  flow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  end: { width: 72, alignItems: 'center', gap: 4 },
  arrow: { flex: 1, alignItems: 'center' },
  arrowLine: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  line: { flex: 1, height: 1.5, marginRight: -8 },
  settle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 44,
    borderRadius: radius.pill,
  },
  inner: { marginHorizontal: -space.lg, marginBottom: -space.lg, borderWidth: 0, borderRadius: 0 },
  paid: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
});
