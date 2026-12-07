import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Divider, Icon, IconButton, Menu, Snackbar, Text, useTheme } from 'react-native-paper';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import { useLeaveTrip } from '../components/LeaveTrip';
import { useLogout } from '../components/LogoutDialog';
import MemberAvatar from '../components/MemberAvatar';
import RouteArt from '../components/RouteArt';
import TripIcon from '../components/TripIcon';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { gutter, radius, space } from '../theme/tokens';
import { tripColorOf } from '../theme/tripThemes';
import { daysBetween, formatDate, toDate } from '../utils/dates';

// Estado de un viaje: texto y tipo ('now' | 'soon' | 'past').
function tripStatus(trip, now) {
  const start = toDate(trip.departureAt);
  const end = toDate(trip.returnAt) || start;
  if (!start) return { label: '', kind: 'soon' };
  if (now < start) {
    const days = daysBetween(now, start);
    return { label: days === 0 ? 'Sale hoy' : days === 1 ? 'Sale mañana' : `En ${days} días`, kind: 'soon' };
  }
  return now <= end ? { label: 'En curso', kind: 'now' } : { label: 'Terminó', kind: 'past' };
}

// Fechas cortas: "04/12 → 08/12" (con el año solo si no es el actual).
function dateRange(trip, now) {
  const start = toDate(trip.departureAt);
  if (!start) return '';
  const end = toDate(trip.returnAt) || start;
  const year = start.getFullYear() !== now.getFullYear() ? ` ${start.getFullYear()}` : '';
  return `${formatDate(start).slice(0, 5)} → ${formatDate(end).slice(0, 5)}${year}`;
}

const startMs =(t) => (toDate(t.departureAt) || new Date(0)).getTime();

const STEPS = [
  ['map-marker-plus-outline', 'Creás el viaje'],
  ['share-variant-outline', 'Compartís el código'],
  ['account-group-outline', 'Lo organizan juntos'],
];

// Tarjeta de acción grande: ícono, título y para qué sirve.
function ActionCard({ icon, title, subtitle, onPress, primary, compact }) {
  const theme = useTheme();
  const fg = primary ? theme.colors.onPrimary : theme.colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.action,
        compact ? styles.actionCompact : null,
        primary
          ? { backgroundColor: theme.colors.primary }
          : { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant, borderWidth: StyleSheet.hairlineWidth },
        { transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <View
        style={[
          styles.actionIcon,
          { backgroundColor: primary ? theme.colors.primaryContainer : theme.colors.secondaryContainer },
        ]}
      >
        <Icon
          source={icon}
          size={22}
          color={primary ? theme.colors.onPrimaryContainer : theme.colors.onSecondaryContainer}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="titleMedium" style={{ color: fg }}>
          {title}
        </Text>
        {subtitle && !compact ? (
          <Text variant="bodySmall" style={{ color: fg, opacity: 0.8, marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {!compact ? <Icon source="arrow-right" size={20} color={fg} /> : null}
    </Pressable>
  );
}

function TripCard({ trip, selected, status, onPress, onLeave, onCopy }) {
  const theme = useTheme();
  const [menu, setMenu] = useState(false);
  const people = (trip.memberIds || []).length;
  const color = tripColorOf(trip);
  const badge = {
    now: [theme.colors.primaryContainer, theme.colors.onPrimaryContainer],
    soon: [theme.colors.secondaryContainer, theme.colors.onSecondaryContainer],
    past: [theme.colors.surfaceVariant, theme.colors.onSurfaceVariant],
  }[status.kind];
  const past = status.kind === 'past';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${trip.name}, ${status.label}`}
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
      <View style={{ opacity: past ? 0.7 : 1 }}>
        <TripIcon trip={trip} size={52} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="titleMedium" numberOfLines={1}>
          {trip.name}
        </Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
          {dateRange(trip, new Date())}
          {trip.destination ? ` · ${trip.destination}` : ''}
        </Text>
        <View style={styles.meta}>
          <View style={[styles.badge, { backgroundColor: badge[0] }]}>
            {status.kind === 'now' ? <View style={[styles.live, { backgroundColor: theme.colors.success }]} /> : null}
            <Text variant="labelSmall" style={{ color: badge[1] }}>
              {status.label}
            </Text>
          </View>
          <Icon source="account-multiple-outline" size={14} color={theme.colors.onSurfaceVariant} />
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {people === 1 ? '1 viajero' : `${people} viajeros`}
          </Text>
          {selected ? (
            <Text variant="labelSmall" style={{ color: theme.colors.primary }}>
              · Abierto ahora
            </Text>
          ) : null}
        </View>
      </View>
      <Menu
        visible={menu}
        onDismiss={() => setMenu(false)}
        anchor={
          <IconButton
            icon="dots-vertical"
            size={20}
            onPress={() => setMenu(true)}
            accessibilityLabel={`Opciones de ${trip.name}`}
            style={styles.more}
          />
        }
        anchorPosition="bottom"
        contentStyle={[styles.menu, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
      >
        {trip.code ? (
          <>
            <Menu.Item
              leadingIcon="content-copy"
              title="Copiar código"
              titleStyle={styles.menuTitle}
              onPress={() => {
                setMenu(false);
                onCopy(trip);
              }}
            />
            <Divider style={{ marginVertical: space.xs }} />
          </>
        ) : null}
        {/* Solo: salir es borrar el viaje, y se dice así */}
        <Menu.Item
          leadingIcon={(p) => <Icon {...p} source={people === 1 ? 'delete-outline' : 'exit-run'} color={theme.colors.error} />}
          title={people === 1 ? 'Borrar viaje' : 'Salir del viaje'}
          titleStyle={[styles.menuTitle, { color: theme.colors.error }]}
          onPress={() => {
            setMenu(false);
            onLeave(trip);
          }}
        />
      </Menu>
    </Pressable>
  );
}

export default function ViajesScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim({ hero: true });
  const insets = useSafeAreaInsets();
  const { user, displayName } = useAuth();
  const { trips, selectTrip, currentTripId } = useTrip();
  const [askLeave, leaveDialog] = useLeaveTrip();
  const [askLogout, logoutDialog] = useLogout();
  const [snack, setSnack] = useState('');

  const copyCode = async (trip) => {
    await Clipboard.setStringAsync(trip.code);
    setSnack(`Código de ${trip.name} copiado: ${trip.code}`);
  };

  const firstName = (displayName || '').split(' ')[0];
  const onHero = theme.colors.onHero;
  const now = new Date();
  const withStatus = trips.map((t) => ({ trip: t, status: tripStatus(t, now) }));
  const active = withStatus.filter((x) => x.status.kind !== 'past').sort((a, b) => startMs(a.trip) - startMs(b.trip));
  const past = withStatus.filter((x) => x.status.kind === 'past').sort((a, b) => startMs(b.trip) - startMs(a.trip));
  const empty = trips.length === 0;

  const openTrip = (trip) => {
    selectTrip(trip.id);
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  const create = () => navigation.navigate('CrearViaje');
  const join = () => navigation.navigate('UnirseViaje');

  const section = (title, list) =>
    list.length ? (
      <View style={styles.section}>
        <Text variant="titleSmall" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
          {title}
        </Text>
        {list.map(({ trip, status }) => (
          <TripCard
            key={trip.id}
            trip={trip}
            status={status}
            selected={trip.id === currentTripId}
            onPress={() => openTrip(trip)}
            onLeave={askLeave}
            onCopy={copyCode}
          />
        ))}
      </View>
    ) : null;

  return (
    <View style={{ flex: 1 }}>
    <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} style={{ backgroundColor: theme.colors.background }} contentContainerStyle={{ paddingBottom: space.xxl + insets.bottom }}>
      <LinearGradient
        onLayout={scrim.onHeroLayout}
        colors={[theme.colors.heroStart, theme.colors.heroEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + space.lg }]}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text variant="bodyLarge" style={{ color: onHero, opacity: 0.8 }}>
              {firstName ? `Hola, ${firstName}` : 'Hola'}
            </Text>
            <Text variant="headlineLarge" style={{ color: onHero }} accessibilityRole="header">
              Mis viajes
            </Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('Perfil')}
            accessibilityRole="button"
            accessibilityLabel="Editar mi perfil"
            style={[styles.avatarRing, { borderColor: theme.colors.secondary }]}
          >
            <MemberAvatar member={{ displayName, photoURL: user && user.photoURL }} size={46} />
          </Pressable>
        </View>

        {empty ? (
          <>
            <View style={styles.art}>
              <RouteArt height={92} />
            </View>
            <Text variant="headlineSmall" style={{ color: onHero }}>
              Tu próximo viaje empieza acá
            </Text>
            <Text variant="bodyMedium" style={{ color: onHero, opacity: 0.8, marginTop: space.xs }}>
              Armá el viaje con tu grupo: itinerario, gastos, reservas y un diario para recordarlo.
            </Text>
          </>
        ) : (
          <Text variant="bodyMedium" style={{ color: onHero, opacity: 0.8, marginTop: space.xs }}>
            {active.length
              ? `${active.length} ${active.length === 1 ? 'viaje por delante' : 'viajes por delante'}`
              : 'Ningún viaje por delante. ¿Armamos el próximo?'}
          </Text>
        )}
      </LinearGradient>

      <View style={styles.body}>
        {empty ? (
          <>
            <View style={styles.actions}>
              <ActionCard
                primary
                icon="plus"
                title="Crear viaje nuevo"
                subtitle="Elegí destino, fechas y colores. Después invitás al grupo."
                onPress={create}
              />
              <ActionCard
                icon="ticket-confirmation-outline"
                title="Unirme con un código"
                subtitle="Si alguien del grupo ya lo creó, pedile el código."
                onPress={join}
              />
            </View>

            <Text variant="titleSmall" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant, marginTop: space.xl }]}>
              Cómo funciona
            </Text>
            <View style={[styles.steps, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
              {STEPS.map(([icon, label], i) => (
                <View key={label} style={styles.step}>
                  <View style={[styles.stepIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                    <Icon source={icon} size={20} color={theme.colors.primary} />
                  </View>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Paso {i + 1}
                  </Text>
                  <Text variant="labelLarge" style={styles.stepText}>
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            {section('Próximos y en curso', active)}
            {section('Terminados', past)}
            <View style={[styles.actions, styles.actionsRow]}>
              <ActionCard compact primary icon="plus" title="Nuevo viaje" onPress={create} />
              <ActionCard compact icon="ticket-confirmation-outline" title="Unirme" onPress={join} />
            </View>
          </>
        )}

        <Button
          mode="text"
          icon="logout"
          onPress={askLogout}
          textColor={theme.colors.onSurfaceVariant}
          style={styles.logout}
        >
          Cerrar sesión
        </Button>
      </View>
    </ScrollView>
      <StatusBarScrim covered={scrim.covered} hero={scrim.hero} />
      {leaveDialog}
      {logoutDialog}
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2200} style={{ marginBottom: insets.bottom }}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: gutter,
    paddingBottom: space.xl,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatarRing: { borderWidth: 2, borderRadius: 999, padding: 2 },
  art: { marginTop: space.sm, marginBottom: space.sm, marginHorizontal: -space.sm },
  body: { paddingHorizontal: gutter, paddingTop: space.lg },
  actions: { gap: space.md },
  actionsRow: { flexDirection: 'row', marginTop: space.lg },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
  },
  actionCompact: { flex: 1, padding: space.md },
  actionIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: space.sm },
  sectionTitle: { marginBottom: space.md, marginTop: space.sm },
  steps: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
  },
  step: { flex: 1, alignItems: 'center', gap: 4 },
  stepIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  stepText: { textAlign: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.lg,
    marginBottom: space.md,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, marginRight: 4 },
  live: { width: 6, height: 6, borderRadius: 3 },
  logout: { alignSelf: 'center', marginTop: space.md },
  more: { margin: 0, marginRight: -space.sm },
  menu: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingVertical: space.xs, marginTop: space.xs },
  menuTitle: { fontSize: 15 },
});
