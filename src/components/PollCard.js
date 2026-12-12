import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Text, useTheme } from 'react-native-paper';

import { sendPush } from '../services/notificationService';
import { closePoll, deletePoll, votePoll } from '../services/pollService';
import { tick } from '../services/haptics';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { pollClosedMessages } from '../utils/notifications';
import { tallyPoll } from '../utils/polls';
import ConfirmDialog from './ConfirmDialog';
import MemberAvatar from './MemberAvatar';
import RoundButton from './RoundButton';

const showError = (e) => Alert.alert('Ups', friendlyError(e));

// Burbuja de la votación: urna si está abierta, candado si ya cerró.
function PollBubble({ closed, size = 44 }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bubble,
        { width: size, height: size, backgroundColor: closed ? theme.colors.surfaceVariant : theme.colors.primaryContainer },
      ]}
    >
      <Icon
        source={closed ? 'lock-outline' : 'vote-outline'}
        size={size * 0.5}
        color={closed ? theme.colors.onSurfaceVariant : theme.colors.primary}
      />
    </View>
  );
}

// Círculo de elección: vacío, o con el punto adentro si es mi voto.
function Radio({ on, color }) {
  const theme = useTheme();
  return (
    <View style={[styles.radio, { borderColor: on ? color : theme.colors.outline }]}>
      {on ? <View style={[styles.radioDot, { backgroundColor: color }]} /> : null}
    </View>
  );
}

// Una votación: cada integrante vota una opción (puede cambiarla) y quien la creó la cierra.
export default function PollCard({ poll, trip, myUid, members, membersById, inItinerary, onConvert }) {
  const theme = useTheme();
  const [choice, setChoice] = useState(null); // id elegido en el desempate (null = cerrado)
  const [confirm, setConfirm] = useState(null); // 'close' | 'delete'
  const [busy, setBusy] = useState(false);

  const { options, total, winners } = tallyPoll(poll);
  const closed = poll.status === 'closed';
  const mine = poll.createdBy === myUid;
  const myVote = (poll.votes || {})[myUid];
  const firstName = (uid) => ((membersById[uid] && membersById[uid].displayName) || 'Alguien').split(' ')[0];
  const nameOf = (uid) => (uid === myUid ? 'Vos' : firstName(uid));
  const missing = members.map((m) => m.uid || m.id).filter((uid) => !(poll.votes || {})[uid]);

  const onVote = (optionId) => {
    if (closed || optionId === myVote) return;
    tick();
    votePoll(trip.id, poll.id, myUid, optionId).catch(showError);
  };

  const onConfirm = async () => {
    setBusy(true);
    try {
      if (confirm === 'close') {
        await closePoll(trip.id, poll.id);
        sendPush(pollClosedMessages({ trip, poll, closerId: myUid, membersById }));
      } else {
        await deletePoll(trip.id, poll.id);
      }
      setConfirm(null);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const convert = () => {
    if (winners.length === 1) onConvert(winners[0]);
    else setChoice(winners[0].id);
  };

  let footer = null;
  if (!closed) footer = myVote ? 'Podés cambiar tu voto hasta que se cierre.' : 'Tocá una opción para votar.';
  else if (!total) footer = 'Se cerró sin votos.';
  else if (winners.length > 1) footer = 'Hubo empate.';

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      {/* Encabezado: pregunta, estado y quién la creó */}
      <View style={styles.head}>
        <PollBubble closed={closed} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="titleMedium">{poll.question}</Text>
          <View style={styles.metaRow}>
            <View
              style={[
                styles.status,
                { backgroundColor: closed ? theme.colors.surfaceVariant : theme.colors.primaryContainer },
              ]}
            >
              {closed ? (
                <Icon source="lock-outline" size={12} color={theme.colors.onSurfaceVariant} />
              ) : (
                <View style={[styles.liveDot, { backgroundColor: theme.colors.primary }]} />
              )}
              <Text
                variant="labelSmall"
                style={{ color: closed ? theme.colors.onSurfaceVariant : theme.colors.onPrimaryContainer }}
              >
                {closed ? 'Cerrada' : 'Abierta'}
              </Text>
            </View>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
              {mine ? 'La creaste vos' : `La creó ${firstName(poll.createdBy)}`}
            </Text>
          </View>
        </View>
        {mine ? (
          <RoundButton icon="trash-can-outline" label="Eliminar votación" onPress={() => setConfirm('delete')} danger />
        ) : null}
      </View>

      {/* Quiénes votaron */}
      <View style={[styles.turnout, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Icon source="account-multiple-check-outline" size={16} color={theme.colors.onSurfaceVariant} />
        <Text variant="labelMedium" style={{ color: theme.colors.onSurface }}>
          {total} de {members.length} votaron
        </Text>
        {!closed && missing.length && missing.length < members.length ? (
          <Text variant="bodySmall" style={{ flex: 1, textAlign: 'right', color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
            {missing.length <= 2 ? `Falta ${missing.map(nameOf).join(' y ')}` : `Faltan ${missing.length}`}
          </Text>
        ) : null}
      </View>

      {/* Opciones con su barra de resultado */}
      <View style={{ gap: space.sm }}>
        {options.map((o) => {
          const chosen = o.id === myVote;
          const won = closed && winners.some((w) => w.id === o.id);
          const pct = total ? Math.round((o.voters.length / total) * 100) : 0;
          const tone = won ? theme.colors.secondary : theme.colors.primary;
          return (
            <Pressable
              key={o.id}
              onPress={() => onVote(o.id)}
              disabled={closed}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen, disabled: closed }}
              accessibilityLabel={`${o.text}, ${o.voters.length} ${o.voters.length === 1 ? 'voto' : 'votos'}`}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: chosen || won ? tone : theme.colors.outlineVariant,
                  borderWidth: chosen || won ? 1.5 : 1,
                },
                pressed ? { opacity: 0.85 } : null,
              ]}
            >
              <View
                style={[
                  styles.fill,
                  {
                    width: `${pct}%`,
                    backgroundColor: won
                      ? theme.colors.secondaryContainer
                      : chosen
                        ? theme.colors.primaryContainer
                        : theme.colors.surfaceVariant,
                  },
                ]}
              />
              <View style={styles.optionRow}>
                {won ? <Icon source="trophy" size={20} color={tone} /> : <Radio on={chosen} color={tone} />}
                <Text variant="bodyLarge" style={{ flex: 1 }} numberOfLines={2}>
                  {o.text}
                </Text>
                {total ? (
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {pct}%
                  </Text>
                ) : null}
                <Text variant="titleSmall" style={styles.count}>
                  {o.voters.length}
                </Text>
              </View>
              {o.voters.length ? (
                <View style={styles.voters}>
                  {o.voters.slice(0, 5).map((uid, i) => (
                    <View
                      key={uid}
                      style={{ marginLeft: i ? -6 : 0, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.surface }}
                    >
                      <MemberAvatar member={membersById[uid]} size={20} />
                    </View>
                  ))}
                  <Text variant="bodySmall" style={{ flex: 1, marginLeft: 6, color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                    {o.voters.map(nameOf).join(', ')}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {footer ? (
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {footer}
        </Text>
      ) : null}

      {(!closed && mine) || (closed && (inItinerary || winners.length)) ? (
        <View style={styles.actions}>
          {!closed && mine ? (
            <Button mode="contained-tonal" icon="lock-outline" onPress={() => setConfirm('close')}>
              Cerrar votación
            </Button>
          ) : null}
          {closed && inItinerary ? (
            <View style={[styles.inPlan, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source="check" size={16} color={theme.colors.primary} />
              <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                Ya está en el itinerario
              </Text>
            </View>
          ) : null}
          {closed && !inItinerary && winners.length ? (
            <Button mode="contained" icon="calendar-plus" onPress={convert}>
              Llevar al itinerario
            </Button>
          ) : null}
        </View>
      ) : null}

      {/* Desempate: se elige cuál de las empatadas va al itinerario */}
      <ConfirmDialog
        visible={!!choice}
        leading={
          <View style={[styles.bubble, { width: 48, height: 48, backgroundColor: theme.colors.secondaryContainer }]}>
            <Icon source="trophy-outline" size={24} color={theme.colors.secondary} />
          </View>
        }
        badge="calendar-plus"
        danger={false}
        title="Hubo empate"
        message="Elegí cuál de las opciones empatadas va al itinerario."
        confirmLabel="Llevar al itinerario"
        onConfirm={() => {
          const w = winners.find((x) => x.id === choice);
          setChoice(null);
          if (w) onConvert(w);
        }}
        onDismiss={() => setChoice(null)}
      >
        <View style={styles.tieList}>
          {winners.map((w) => {
            const on = w.id === choice;
            return (
              <Pressable
                key={w.id}
                onPress={() => setChoice(w.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={w.text}
                style={[
                  styles.tieOption,
                  on
                    ? { borderColor: theme.colors.secondary, borderWidth: 1.5, backgroundColor: theme.colors.secondaryContainer }
                    : { borderColor: theme.colors.outlineVariant, borderWidth: 1 },
                ]}
              >
                <Radio on={on} color={theme.colors.secondary} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyLarge" numberOfLines={2}>
                    {w.text}
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                    {w.voters.length} {w.voters.length === 1 ? 'voto' : 'votos'} · {w.voters.map(nameOf).join(', ')}
                  </Text>
                </View>
                <View style={styles.tieVoters}>
                  {w.voters.slice(0, 3).map((uid, i) => (
                    <View
                      key={uid}
                      style={{ marginLeft: i ? -6 : 0, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.surface }}
                    >
                      <MemberAvatar member={membersById[uid]} size={20} />
                    </View>
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ConfirmDialog>
      <ConfirmDialog
        visible={!!confirm}
        leading={<PollBubble closed={confirm === 'close'} size={48} />}
        badge={confirm === 'close' ? 'lock' : 'delete-outline'}
        danger={confirm === 'delete'}
        title={confirm === 'close' ? '¿Cerrar la votación?' : '¿Eliminar la votación?'}
        message={
          confirm === 'close'
            ? 'Nadie más va a poder votar ni cambiar su voto, y no se puede reabrir. Le avisamos el resultado al grupo.'
            : `"${poll.question}" se borra con todos sus votos.`
        }
        confirmLabel={confirm === 'close' ? 'Cerrar votación' : 'Eliminar'}
        busy={busy}
        onConfirm={onConfirm}
        onDismiss={() => setConfirm(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  bubble: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, height: 22, borderRadius: radius.pill },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  turnout: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  option: { borderRadius: radius.md, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.md },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  count: { minWidth: 16, textAlign: 'right' },
  voters: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingBottom: space.md, marginTop: -4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tieList: { gap: space.sm, marginTop: space.lg },
  tieOption: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  tieVoters: { flexDirection: 'row', alignItems: 'center' },
  inPlan: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, height: 36, borderRadius: radius.pill },
});
