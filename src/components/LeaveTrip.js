import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Icon, Modal, Portal, Text, useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { checkLeave, leaveTrip } from '../services/leaveService';
import { loadTripAudience, sendPush } from '../services/notificationService';
import { memberLeftMessages } from '../utils/notifications';
import { fonts } from '../theme/fonts';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { formatCents } from '../utils/money';
import TripIcon from './TripIcon';

// Salir de un viaje, paso a paso: revisa saldos y cuotas, pide confirmación y sale
// (o borra todo si era el último). Uso: const [askLeave, leaveDialog] = useLeaveTrip(); askLeave(trip)
export function useLeaveTrip({ onLeft } = {}) {
  const { user } = useAuth();
  const { currentTripId, clearTrip } = useTrip();
  const [trip, setTrip] = useState(null);
  const [step, setStep] = useState(null); // checking | blocked | confirm | leaving | error
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  const close = () => {
    setStep(null);
    setTrip(null);
  };

  const ask = useCallback(
    async (t) => {
      setTrip(t);
      setStep('checking');
      setError('');
      try {
        const result = await checkLeave(t, user.uid);
        setInfo(result);
        setStep(result.blocked ? 'blocked' : 'confirm');
      } catch (e) {
        setError(friendlyError(e));
        setStep('error');
      }
    },
    [user.uid]
  );

  const confirm = async () => {
    setStep('leaving');
    try {
      const wasCurrent = trip.id === currentTripId;
      // Se lee el grupo antes de salir: después ya no se puede.
      const audience = await loadTripAudience(trip.id).catch(() => null);
      await leaveTrip(trip, user.uid);
      if (audience) sendPush(memberLeftMessages({ trip: audience.trip, uid: user.uid, membersById: audience.membersById }));
      close();
      // Primero se sale de la pantalla (puede depender del viaje) y después se olvida el viaje abierto.
      if (onLeft) onLeft(trip, wasCurrent);
      if (wasCurrent) clearTrip();
    } catch (e) {
      setError(friendlyError(e));
      setStep('error');
    }
  };

  const dialog = (
    <LeaveDialog step={step} trip={trip} info={info} error={error} onCancel={close} onConfirm={confirm} />
  );
  return [ask, dialog];
}

function LeaveDialog({ step, trip, info, error, onCancel, onConfirm }) {
  const theme = useTheme();
  if (!trip) return null;
  const currency = trip.currency || 'ARS';
  const last = info && info.isLast;
  const busy = step === 'checking' || step === 'leaving';

  let tone = theme.colors.error;
  let toneBg = theme.colors.errorContainer;
  let icon = last ? 'delete-outline' : 'exit-run';
  let title = '';
  let body = null;
  let actions = null;

  if (busy) {
    title = step === 'checking' ? 'Revisando cuentas…' : last ? 'Borrando el viaje…' : 'Saliendo del viaje…';
    body = (
      <View style={styles.busy}>
        <ActivityIndicator />
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {step === 'checking' ? 'Vemos si te quedan saldos o cuotas pendientes.' : 'Un momento, no cierres la app.'}
        </Text>
      </View>
    );
  } else if (step === 'blocked') {
    tone = theme.colors.onSecondaryContainer;
    toneBg = theme.colors.secondaryContainer;
    icon = 'scale-balance';
    title = 'Todavía no podés salir';
    const owes = info.balanceCents < 0;
    body = (
      <>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Primero hay que dejar las cuentas en cero, así nadie queda debiendo plata.
        </Text>
        <View style={{ gap: space.sm, marginTop: space.md }}>
          {info.balanceCents !== 0 ? (
            <Reason
              icon={owes ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
              text={owes ? `Debés ${formatCents(-info.balanceCents, currency)}` : `Te deben ${formatCents(info.balanceCents, currency)}`}
              detail="Saldalo en Dinero → Saldos."
            />
          ) : null}
          {info.pendingPlans.map((p) => (
            <Reason
              key={p.title}
              icon="calendar-clock"
              text={`Cuotas de "${p.title}"`}
              detail={p.role === 'debtor' ? 'Te quedan cuotas por pagar.' : 'Todavía te deben cuotas.'}
            />
          ))}
        </View>
      </>
    );
    actions = (
      <Button mode="contained" onPress={onCancel} style={styles.full} contentStyle={styles.buttonContent}>
        Entendido
      </Button>
    );
  } else if (step === 'confirm') {
    title = last ? `¿Borrar ${trip.name}?` : `¿Salir de ${trip.name}?`;
    body = last ? (
      <View style={{ gap: space.sm }}>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginBottom: space.xs }}>
          Sos la única persona que queda, así que se borra el viaje con todo lo que tiene:
        </Text>
        <Point icon="cash-multiple" text="Gastos, saldos y cuotas" />
        <Point icon="map-marker-path" text="Itinerario, reservas y tareas" />
        <Point icon="image-multiple-outline" text="Diario, fotos y documentos" />
        <View style={[styles.warning, { backgroundColor: theme.colors.errorContainer }]}>
          <Icon source="alert-outline" size={20} color={theme.colors.onErrorContainer} />
          <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
            <Text variant="bodyMedium" style={{ fontFamily: fonts.bold, color: theme.colors.onErrorContainer }}>
              No se puede deshacer.
            </Text>{' '}
            El código de invitación deja de funcionar.
          </Text>
        </View>
      </View>
    ) : (
      <View style={{ gap: space.sm }}>
        <Point icon="eye-off-outline" text="Dejás de verlo en Mis viajes y no te llegan más avisos." />
        <Point icon="account-group-outline" text="Lo que cargaste (gastos, diario, fotos) queda para el grupo, con tu nombre." />
        <Point icon="file-lock-outline" text={'Tus documentos "solo yo" se borran.'} />
        {info.newOwnerName ? <Point icon="crown-outline" text={`La organización pasa a ${info.newOwnerName}.`} /> : null}
        <Point icon="ticket-confirmation-outline" text="Podés volver cuando quieras con el código de invitación." />
      </View>
    );
    actions = (
      <View style={{ gap: space.sm, alignSelf: 'stretch' }}>
        <Button
          mode="contained"
          buttonColor={theme.colors.error}
          textColor={theme.colors.onError}
          onPress={onConfirm}
          contentStyle={styles.buttonContent}
        >
          {last ? 'Borrar viaje' : 'Salir del viaje'}
        </Button>
        <Button mode="text" onPress={onCancel}>
          Cancelar
        </Button>
      </View>
    );
  } else if (step === 'error') {
    icon = 'wifi-alert';
    title = 'No pudimos completar';
    body = (
      <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
        {error}
      </Text>
    );
    actions = (
      <Button mode="contained" onPress={onCancel} style={styles.full} contentStyle={styles.buttonContent}>
        Cerrar
      </Button>
    );
  }

  return (
    <Portal>
      <Modal
        visible={!!step}
        onDismiss={busy ? undefined : onCancel}
        dismissable={!busy}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        {/* Encabezado: el ícono del viaje (con el sello de la acción) al lado de la pregunta */}
        <View style={styles.head}>
          <View>
            <TripIcon trip={trip} size={48} />
            <View style={[styles.badge, { backgroundColor: toneBg, borderColor: theme.colors.surface }]}>
              <Icon source={icon} size={14} color={tone} />
            </View>
          </View>
          <Text variant="titleLarge" style={styles.title}>
            {title}
          </Text>
        </View>
        <View style={styles.body}>{body}</View>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </Modal>
    </Portal>
  );

  function Reason({ icon: i, text, detail }) {
    return (
      <View style={[styles.reason, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Icon source={i} size={20} color={theme.colors.primary} />
        <View style={{ flex: 1 }}>
          <Text variant="titleSmall">{text}</Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {detail}
          </Text>
        </View>
      </View>
    );
  }

  function Point({ icon: i, text }) {
    return (
      <View style={styles.point}>
        <Icon source={i} size={18} color={theme.colors.onSurfaceVariant} />
        <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
          {text}
        </Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  card: { marginHorizontal: space.xl, borderRadius: radius.xl, padding: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
  body: { marginTop: space.lg },
  busy: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  actions: { marginTop: space.xl, alignItems: 'center' },
  full: { alignSelf: 'stretch' },
  buttonContent: { height: 48 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  point: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  warning: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, marginTop: space.sm },
});
