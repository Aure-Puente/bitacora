import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Modal, Portal, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

import { radius, space } from '../theme/tokens';
import { tripColorOf } from '../theme/tripThemes';
import { formatDate } from '../utils/dates';
import MemberAvatar from './MemberAvatar';
import RouteArt from './RouteArt';
import { Bone } from './Skeleton';
import TripIcon from './TripIcon';

const MAX_AVATARS = 5;

// Bienvenida después de unirse con un código: el viaje, quiénes están y un botón para entrar.
// trip/members pueden llegar un instante después (se muestran como skeleton mientras tanto).
export default function JoinWelcome({ visible, trip, members = [], already = false, onEnter }) {
  const theme = useTheme();
  const shown = members.slice(0, MAX_AVATARS);
  const extra = members.length - shown.length;

  return (
    <Portal>
      <Modal
        visible={visible}
        dismissable={false}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        <LinearGradient
          colors={[theme.colors.heroStart, theme.colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.top}
        >
          <RouteArt height={76} />
        </LinearGradient>

        <View style={styles.iconWrap}>
          <View style={[styles.iconRing, { backgroundColor: theme.colors.surface }]}>
            {trip ? <TripIcon trip={trip} size={64} /> : <Bone width={64} height={64} round={radius.lg} />}
          </View>
        </View>

        <View style={styles.body}>
          <Text variant="labelLarge" style={[styles.center, { color: theme.colors.primary }]}>
            {already ? 'Ya estabas en este viaje' : '¡Ya sos parte del viaje!'}
          </Text>
          {trip ? (
            <>
              <Text variant="headlineSmall" style={[styles.center, styles.name]} numberOfLines={2}>
                {trip.name}
              </Text>
              <Text variant="bodyMedium" style={[styles.center, { color: theme.colors.onSurfaceVariant }]} numberOfLines={2}>
                {trip.destination ? `${trip.destination}\n` : ''}
                {formatDate(trip.departureAt)} → {formatDate(trip.returnAt)}
              </Text>
              <View style={[styles.accent, { backgroundColor: tripColorOf(trip) }]} />
            </>
          ) : (
            <View style={styles.loading}>
              <Bone width="60%" height={22} />
              <Bone width="45%" height={14} />
            </View>
          )}

          {shown.length ? (
            <View style={styles.people}>
              <View style={styles.avatars}>
                {shown.map((m, i) => (
                  <View
                    key={m.uid || m.id}
                    style={[styles.avatar, { marginLeft: i ? -10 : 0, borderColor: theme.colors.surface }]}
                  >
                    <MemberAvatar member={m} size={34} />
                  </View>
                ))}
                {extra > 0 ? (
                  <View style={[styles.more, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.surface }]}>
                    <Text variant="labelMedium">+{extra}</Text>
                  </View>
                ) : null}
              </View>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {members.length <= 1
                  ? 'Todavía no se sumó nadie más'
                  : members.length === 2
                    ? 'Viajás con 1 persona más'
                    : `Viajás con ${members.length - 1} personas más`}
              </Text>
            </View>
          ) : null}

          <Button mode="contained" icon="arrow-right" contentStyle={styles.buttonContent} onPress={onEnter} style={styles.button}>
            Entrar al viaje
          </Button>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: space.xl, borderRadius: radius.xl, overflow: 'hidden' },
  top: { paddingTop: space.lg, paddingBottom: space.xl + space.lg, paddingHorizontal: space.md },
  iconWrap: { alignItems: 'center', marginTop: -44 },
  iconRing: { padding: 6, borderRadius: radius.lg + 6 },
  body: { paddingHorizontal: space.xl, paddingBottom: space.xl, paddingTop: space.md, alignItems: 'center' },
  center: { textAlign: 'center' },
  name: { marginTop: space.xs, marginBottom: space.xs },
  accent: { width: 32, height: 4, borderRadius: 2, marginTop: space.md },
  loading: { alignItems: 'center', gap: space.sm, alignSelf: 'stretch', marginTop: space.sm },
  people: { alignItems: 'center', gap: space.sm, marginTop: space.lg },
  avatars: { flexDirection: 'row', alignItems: 'center' },
  avatar: { borderWidth: 2, borderRadius: 999 },
  more: { marginLeft: -10, width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  button: { alignSelf: 'stretch', marginTop: space.xl },
  buttonContent: { height: 52, flexDirection: 'row-reverse' },
});
