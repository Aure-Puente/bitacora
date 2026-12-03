import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import EmptyState from '../components/EmptyState';
import MemberAvatar from '../components/MemberAvatar';
import TripIcon from '../components/TripIcon';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { gutter, radius, space } from '../theme/tokens';
import { tripColorOf } from '../theme/tripThemes';
import { daysBetween, formatDate, toDate } from '../utils/dates';

// "en 12 días" | "en curso" | "terminó"
function tripStatus(trip) {
  const now = new Date();
  const start = toDate(trip.departureAt);
  const end = toDate(trip.returnAt) || start;
  if (!start) return '';
  if (now < start) {
    const days = daysBetween(now, start);
    return days === 0 ? 'sale hoy' : days === 1 ? 'sale mañana' : `en ${days} días`;
  }
  return now <= end ? 'en curso' : 'terminó';
}

export default function ViajesScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user, displayName, logout } = useAuth();
  const { trips, selectTrip, currentTripId } = useTrip();

  const firstName = (displayName || '').split(' ')[0];

  const openTrip = (trip) => {
    selectTrip(trip.id);
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  const onLogout = () => {
    Alert.alert('Cerrar sesión', '¿Querés cerrar tu sesión?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            {firstName ? `Hola, ${firstName}` : 'Hola'}
          </Text>
          <Text variant="headlineLarge" accessibilityRole="header">
            Mis viajes
          </Text>
        </View>
        <Pressable onPress={() => navigation.navigate('Perfil')} accessibilityRole="button" accessibilityLabel="Editar mi perfil">
          <MemberAvatar member={{ displayName, photoURL: user && user.photoURL }} size={48} />
        </Pressable>
      </View>

      {trips.length === 0 ? (
        <EmptyState
          icon="map-marker-path"
          title="Todavía no tenés viajes"
          subtitle="Creá el primero o unite con el código que te pasó alguien del grupo."
        />
      ) : (
        trips.map((trip) => {
          const selected = trip.id === currentTripId;
          const color = tripColorOf(trip);
          const status = tripStatus(trip);
          return (
            <Pressable
              key={trip.id}
              onPress={() => openTrip(trip)}
              accessibilityRole="button"
              accessibilityLabel={`${trip.name}, ${status}`}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: selected ? color : theme.colors.outlineVariant,
                  borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <TripIcon trip={trip} size={52} />
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium" numberOfLines={1}>
                  {trip.name}
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                  {trip.destination ? `${trip.destination} · ` : ''}
                  {formatDate(trip.departureAt)} → {formatDate(trip.returnAt)}
                </Text>
                <View style={styles.meta}>
                  <View style={[styles.badge, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Text variant="labelSmall">{status}</Text>
                  </View>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {(trip.memberIds || []).length} viajeros{selected ? ' · abierto' : ''}
                  </Text>
                </View>
              </View>
              <Icon source="chevron-right" size={22} color={theme.colors.onSurfaceVariant} />
            </Pressable>
          );
        })
      )}

      <View style={styles.buttons}>
        <Button mode="contained" icon="plus" onPress={() => navigation.navigate('CrearViaje')} contentStyle={{ height: 52 }}>
          Crear viaje nuevo
        </Button>
        <Button
          mode="outlined"
          icon="ticket-confirmation-outline"
          onPress={() => navigation.navigate('UnirseViaje')}
          contentStyle={{ height: 52 }}
        >
          Unirme con un código
        </Button>
        <Button mode="text" icon="logout" onPress={onLogout} textColor={theme.colors.onSurfaceVariant}>
          Cerrar sesión
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.lg,
    marginBottom: space.md,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 6 },
  badge: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  buttons: { gap: space.md, marginTop: space.lg },
});
