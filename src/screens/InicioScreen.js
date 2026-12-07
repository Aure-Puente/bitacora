import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Divider, Icon, IconButton, ProgressBar, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import ActivityCard from '../components/ActivityCard';
import Countdown from '../components/Countdown';
import ExpenseRow from '../components/ExpenseRow';
import Skeleton, { Bone } from '../components/Skeleton';
import TripIcon from '../components/TripIcon';
import WeatherCard from '../components/WeatherCard';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useTasks from '../hooks/useTasks';
import { fonts } from '../theme/fonts';
import { gutter, radius, space } from '../theme/tokens';
import { tripColorOf } from '../theme/tripThemes';
import { daysBetween, formatDateTimeLong, toDate } from '../utils/dates';
import { formatDayRelative, nextActivity } from '../utils/itinerary';
import { formatCents } from '../utils/money';
import { taskSummary } from '../utils/tasks';

function Section({ title, action, onAction, children }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="titleMedium" style={{ flex: 1 }}>
          {title}
        </Text>
        {action ? (
          <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
            <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
              {action}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Panel({ children, onPress, style }) {
  const theme = useTheme();
  const Wrap = onPress ? Pressable : View;
  return (
    <Wrap
      onPress={onPress}
      style={[styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }, style]}
    >
      {children}
    </Wrap>
  );
}

export default function InicioScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim({ hero: true });
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, expenses, totalCents, balances, currency, members, expensesLoading } = useTrip();
  const { activities } = useActivities(currentTrip.id);
  const { tasks } = useTasks(currentTrip.id);

  // Para detectar cuándo pasamos de "antes" a "durante" a "después" del viaje
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const departure = toDate(currentTrip.departureAt) || new Date();
  const returnDate = toDate(currentTrip.returnAt) || departure;
  const phase = now < departure.getTime() ? 'before' : now <= returnDate.getTime() ? 'during' : 'after';
  const dayNumber = daysBetween(departure, new Date(now)) + 1;
  const totalDays = daysBetween(departure, returnDate) + 1;

  const next = nextActivity(activities, new Date(now));
  const todo = taskSummary(tasks, user.uid);
  const accent = tripColorOf(currentTrip);
  const onHero = theme.colors.onHero;

  const myBalance = balances[user.uid] || 0;
  const balanceColor =
    myBalance > 0 ? theme.colors.success : myBalance < 0 ? theme.colors.error : theme.colors.onSurfaceVariant;

  const quickActions = [
    { icon: 'plus', label: 'Gasto', onPress: () => navigation.navigate('AgregarGasto') },
    { icon: 'scale-balance', label: 'Saldos', onPress: () => navigation.navigate('Saldos') },
    { icon: 'map-marker-path', label: 'Itinerario', onPress: () => navigation.navigate('Itinerario') },
    { icon: 'notebook-edit-outline', label: 'Diario', onPress: () => navigation.navigate('Diario') },
  ];

  return (
    <View style={{ flex: 1 }}>
    <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} style={{ flex: 1, backgroundColor: theme.colors.background }} contentContainerStyle={{ paddingBottom: space.xxl }}>
      {/* Portada: siempre con los colores de Bitácora; el viaje se marca con su ícono y una línea de su color. */}
      <LinearGradient
        onLayout={scrim.onHeroLayout}
        colors={[theme.colors.heroStart, theme.colors.heroEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + space.lg }]}
      >
        <View style={styles.heroTop}>
          <TripIcon trip={currentTrip} size={48} />
          <View style={{ flex: 1 }}>
            <Text variant="headlineSmall" style={{ color: onHero }} numberOfLines={1}>
              {currentTrip.name}
            </Text>
            {currentTrip.destination ? (
              <Text variant="bodyMedium" style={{ color: onHero, opacity: 0.75 }} numberOfLines={1}>
                {currentTrip.destination}
              </Text>
            ) : null}
          </View>
          <IconButton
            icon="swap-horizontal"
            iconColor={onHero}
            style={styles.switch}
            accessibilityLabel="Cambiar de viaje"
            onPress={() => navigation.navigate('Viajes')}
          />
        </View>
        <View style={[styles.accent, { backgroundColor: accent }]} />

        {phase === 'before' ? (
          <View>
            <Text variant="labelLarge" style={[styles.heroLabel, { color: onHero }]}>
              Faltan para el vuelo
            </Text>
            <Countdown target={departure} color={onHero} />
            <Text variant="bodyMedium" style={[styles.heroDate, { color: onHero }]}>
              {formatDateTimeLong(departure)}
            </Text>
          </View>
        ) : null}
        {phase === 'during' ? (
          <View>
            <Text variant="labelLarge" style={[styles.heroLabel, { color: onHero }]}>
              ¡Estamos de viaje!
            </Text>
            <Text style={[styles.dayText, { color: onHero }]}>
              Día {dayNumber} <Text style={[styles.dayOf, { color: onHero }]}>de {totalDays}</Text>
            </Text>
            <Text variant="bodyMedium" style={[styles.heroDate, { color: onHero }]}>
              Regreso: {formatDateTimeLong(returnDate)}
            </Text>
          </View>
        ) : null}
        {phase === 'after' ? (
          <View>
            <Text variant="labelLarge" style={[styles.heroLabel, { color: onHero }]}>
              El viaje terminó
            </Text>
            <Text variant="bodyLarge" style={{ color: onHero, opacity: 0.85 }}>
              Revisá los saldos para dejar las cuentas en cero.
            </Text>
          </View>
        ) : null}
      </LinearGradient>

      <View style={styles.body}>
        {/* Resumen */}
        <View style={styles.row}>
          <Panel style={styles.stat} onPress={() => navigation.navigate('Gastos')}>
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              Gastado
            </Text>
            {expensesLoading ? (
              <Bone width="70%" height={24} style={{ marginTop: 4 }} />
            ) : (
              <Text variant="titleLarge" numberOfLines={1} adjustsFontSizeToFit>
                {formatCents(totalCents, currency)}
              </Text>
            )}
          </Panel>
          <Panel style={styles.stat} onPress={() => navigation.navigate('Saldos')}>
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {myBalance > 0 ? 'Te deben' : myBalance < 0 ? 'Debés' : 'Tu saldo'}
            </Text>
            {expensesLoading ? (
              <Bone width="60%" height={24} style={{ marginTop: 4 }} />
            ) : (
              <Text variant="titleLarge" style={{ color: balanceColor }} numberOfLines={1} adjustsFontSizeToFit>
                {myBalance === 0 ? 'Al día' : formatCents(Math.abs(myBalance), currency)}
              </Text>
            )}
          </Panel>
        </View>
        <Text variant="bodySmall" style={[styles.people, { color: theme.colors.onSurfaceVariant }]}>
          {members.length} {members.length === 1 ? 'viajero' : 'viajeros'}
        </Text>

        {/* Accesos rápidos */}
        <View style={styles.actions}>
          {quickActions.map((a) => (
            <Pressable key={a.label} onPress={a.onPress} accessibilityRole="button" style={styles.action}>
              <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon source={a.icon} size={24} color={theme.colors.primary} />
              </View>
              <Text variant="labelMedium" style={{ marginTop: 6 }}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {phase === 'after' ? (
          <Panel onPress={() => navigation.navigate('ResumenViaje')} style={[styles.summary, { backgroundColor: theme.colors.secondaryContainer, borderColor: 'transparent' }]}>
            <Icon source="party-popper" size={28} color={theme.colors.onSecondaryContainer} />
            <View style={{ flex: 1 }}>
              <Text variant="titleMedium" style={{ color: theme.colors.onSecondaryContainer }}>
                El viaje en números
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSecondaryContainer }}>
                Quién pagó más, el día más caro, las fotos y más.
              </Text>
            </View>
            <Icon source="chevron-right" size={22} color={theme.colors.onSecondaryContainer} />
          </Panel>
        ) : null}

        {phase !== 'after' ? (
          <Section title="El clima">
            <WeatherCard trip={currentTrip} />
          </Section>
        ) : null}

        {phase !== 'after' ? (
          <Section
            title={next ? `Lo próximo · ${formatDayRelative(next.day, new Date(now))}` : 'Lo próximo'}
            action="Itinerario"
            onAction={() => navigation.navigate('Itinerario')}
          >
            {next ? (
              <ActivityCard
                activity={next}
                destination={currentTrip.destination}
                onPress={() => navigation.navigate('AgregarActividad', { activityId: next.id })}
              />
            ) : (
              <Panel onPress={() => navigation.navigate('Itinerario')} style={styles.hint}>
                <Icon source="map-marker-plus-outline" size={22} color={theme.colors.primary} />
                <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                  No hay actividades por venir. Tocá para armar el itinerario.
                </Text>
              </Panel>
            )}
          </Section>
        ) : null}

        {todo.total > 0 && phase !== 'after' ? (
          <Section title="Tareas" action="Ver" onAction={() => navigation.navigate('Tareas')}>
            <Panel onPress={() => navigation.navigate('Tareas')}>
              <Text variant="titleMedium">
                {todo.pending === 0
                  ? '¡Todo listo!'
                  : `${todo.pending} ${todo.pending === 1 ? 'pendiente' : 'pendientes'} de ${todo.total}`}
              </Text>
              {todo.mine > 0 ? (
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {todo.mine === 1 ? 'Una te toca a vos' : `${todo.mine} te tocan a vos`}
                </Text>
              ) : null}
              <ProgressBar progress={todo.done / todo.total} style={styles.progress} />
            </Panel>
          </Section>
        ) : null}

        <Section title="Últimos gastos" action={expenses.length ? 'Ver todos' : undefined} onAction={() => navigation.navigate('Gastos')}>
          {expensesLoading ? (
            <Skeleton variant="list" count={3} padded={false} />
          ) : expenses.length === 0 ? (
            <Panel onPress={() => navigation.navigate('AgregarGasto')} style={styles.hint}>
              <Icon source="receipt-text-plus-outline" size={22} color={theme.colors.primary} />
              <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                Todavía no hay gastos. Tocá para cargar el primero.
              </Text>
            </Panel>
          ) : (
            <Panel style={styles.list}>
              {expenses.slice(0, 3).map((e, i) => (
                <View key={e.id}>
                  {i > 0 ? <Divider /> : null}
                  <ExpenseRow expense={e} onPress={() => navigation.navigate('AgregarGasto', { expenseId: e.id })} />
                </View>
              ))}
            </Panel>
          )}
        </Section>
      </View>
    </ScrollView>
      <StatusBarScrim covered={scrim.covered} hero={scrim.hero} />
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
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  switch: { backgroundColor: 'rgba(255,255,255,0.12)', margin: 0 },
  accent: { width: 36, height: 4, borderRadius: 2, marginTop: space.lg, marginBottom: space.lg },
  heroLabel: { opacity: 0.8, marginBottom: space.xs },
  heroDate: { marginTop: space.md, opacity: 0.8 },
  dayText: { fontFamily: fonts.extrabold, fontSize: 52, lineHeight: 60 },
  dayOf: { fontFamily: fonts.semibold, fontSize: 22, opacity: 0.75 },
  body: { paddingHorizontal: gutter, paddingTop: space.lg },
  row: { flexDirection: 'row', gap: space.md },
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
  stat: { flex: 1, gap: 2 },
  people: { marginTop: space.sm, marginLeft: space.xs },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg },
  action: { alignItems: 'center', flex: 1 },
  actionIcon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xl },
  section: { marginTop: space.xl },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  list: { paddingVertical: space.xs, paddingHorizontal: 0 },
  progress: { height: 8, borderRadius: 4, marginTop: space.md },
});
