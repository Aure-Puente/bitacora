import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Divider, Icon, ProgressBar, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import ActivityCard from '../components/ActivityCard';
import Countdown from '../components/Countdown';
import ExpenseRow from '../components/ExpenseRow';
import MemberAvatar from '../components/MemberAvatar';
import Skeleton, { Bone } from '../components/Skeleton';
import WeatherCard from '../components/WeatherCard';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useTasks from '../hooks/useTasks';
import { fonts } from '../theme/fonts';
import { gutter, radius, space } from '../theme/tokens';
import { tripIconOf } from '../theme/tripThemes';
import { daysBetween, formatDateTimeLong, formatShortDate, formatTime, toDate } from '../utils/dates';
import { formatDayRelative, nextActivity } from '../utils/itinerary';
import { formatCents } from '../utils/money';
import { taskSummary } from '../utils/tasks';
import { tripTransport } from '../utils/transport';

function Section({ title, action, onAction, children }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="titleMedium" style={{ flex: 1 }}>
          {title}
        </Text>
        {action ? (
          <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.sectionAction}>
            <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
              {action}
            </Text>
            <Icon source="chevron-right" size={18} color={theme.colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Panel({ children, onPress, style, accessibilityLabel }) {
  const theme = useTheme();
  const base = [styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }];
  if (!onPress) return <View style={[...base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [...base, style, pressed ? { opacity: 0.85 } : null]}
    >
      {children}
    </Pressable>
  );
}

// Estado vacío de una sección: tarjeta punteada con ícono, título, una línea y flecha.
function EmptyHint({ icon, title, text, onPress }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      style={({ pressed }) => [
        styles.empty,
        { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
      ]}
    >
      <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
        <Icon source={icon} size={22} color={theme.colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="titleSmall">{title}</Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {text}
        </Text>
      </View>
      <Icon source="chevron-right" size={22} color={theme.colors.onSurfaceVariant} />
    </Pressable>
  );
}

// Hasta 4 caras encimadas; si hay más, un "+N".
function Faces({ members }) {
  const theme = useTheme();
  const shown = members.slice(0, 4);
  const extra = members.length - shown.length;
  return (
    <View style={styles.faces}>
      {shown.map((m, i) => (
        <View
          key={m.uid || m.id}
          style={[styles.face, { marginLeft: i === 0 ? 0 : -5, borderColor: theme.colors.surface }]}
        >
          <MemberAvatar member={m} size={28} />
        </View>
      ))}
      {extra > 0 ? (
        <View style={[styles.face, styles.more, { marginLeft: -5, borderColor: theme.colors.surface, backgroundColor: theme.colors.surfaceVariant }]}>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            +{extra}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

// Portada mientras dura el viaje: más chica que la cuenta regresiva. El día en curso, cuánto falta
// para volver y una barra con un tramo por día (si el viaje es largo, una barra continua).
function DuringTrip({ dayNumber, totalDays, departure, returnDate, icon, glass }) {
  const theme = useTheme();
  const onHero = theme.colors.onHero;
  const day = Math.min(Math.max(dayNumber, 1), totalDays);
  const left = totalDays - day;
  const leftText = left === 0 ? 'Último día' : left === 1 ? 'Vuelven mañana' : `Quedan ${left} días`;
  const segmented = totalDays <= 21;
  return (
    <View
      style={styles.during}
      accessible
      accessibilityLabel={`Estamos de viaje. Día ${day} de ${totalDays}. ${leftText}. Regreso: ${formatDateTimeLong(returnDate)}`}
    >
      <View style={styles.duringTop}>
        <View style={{ flex: 1 }}>
          <Text variant="labelMedium" style={{ color: onHero, opacity: 0.75 }}>
            Estamos de viaje
          </Text>
          <Text style={[styles.duringDay, { color: onHero }]}>
            Día {day}
            <Text style={[styles.duringOf, { color: onHero }]}> de {totalDays}</Text>
          </Text>
        </View>
        <View style={[styles.leftChip, glass]}>
          <Icon source={icon} size={15} color={onHero} />
          <Text variant="labelMedium" style={{ color: onHero }}>
            {leftText}
          </Text>
        </View>
      </View>
      <DayBar day={day} totalDays={totalDays} departure={departure} returnDate={returnDate} />
    </View>
  );
}

// Un tramo por día (o una barra continua si el viaje es largo) y las fechas en los extremos.
// day: el día en curso; si es mayor que totalDays (viaje terminado) quedan todos completos y parejos.
function DayBar({ day, totalDays, departure, returnDate }) {
  const theme = useTheme();
  const onHero = theme.colors.onHero;
  const done = day > totalDays;
  return (
    <>
      {totalDays <= 21 ? (
        <View style={styles.segments}>
          {Array.from({ length: totalDays }, (_, i) => {
            const n = i + 1;
            const bg = n <= day ? theme.colors.secondary : theme.colors.heroGlass;
            return (
              <View
                key={n}
                style={[
                  styles.segment,
                  { backgroundColor: bg, opacity: !done && n < day ? 0.55 : 1 },
                  !done && n === day ? styles.segmentNow : null,
                ]}
              />
            );
          })}
        </View>
      ) : (
        <View style={[styles.track, { backgroundColor: theme.colors.heroGlass }]}>
          <View
            style={[styles.trackFill, { backgroundColor: theme.colors.secondary, width: `${Math.min(100, (day / totalDays) * 100)}%` }]}
          />
        </View>
      )}
      <View style={styles.duringDates}>
        <Text variant="labelSmall" style={{ color: onHero, opacity: 0.7 }}>
          {formatShortDate(departure)}
        </Text>
        <Text variant="labelSmall" style={{ color: onHero, opacity: 0.7 }}>
          {formatShortDate(returnDate)} · {formatTime(returnDate)} hs
        </Text>
      </View>
    </>
  );
}

// Pastilla de la portada: llena (ámbar) para la acción principal, de vidrio para la otra.
function HeroPill({ icon, label, onPress, filled, glass }) {
  const theme = useTheme();
  const color = filled ? theme.colors.onSecondary : theme.colors.onHero;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.heroPill,
        filled ? { backgroundColor: theme.colors.secondary, borderColor: theme.colors.secondary } : glass,
        pressed ? { opacity: 0.8 } : null,
      ]}
    >
      <Icon source={icon} size={16} color={color} />
      <Text variant="labelLarge" style={{ color }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

// Portada cuando el viaje terminó: cuántos días fue, hace cuánto terminó, la barra completa,
// cómo quedaron las cuentas y accesos a Saldos y a "El viaje en números".
function AfterTrip({ totalDays, departure, returnDate, now, pending, loading, glass, navigation }) {
  const theme = useTheme();
  const onHero = theme.colors.onHero;
  const ago = Math.max(0, daysBetween(returnDate, new Date(now)));
  const agoText = ago === 0 ? 'terminó hoy' : ago === 1 ? 'terminó ayer' : `terminó hace ${ago} días`;
  const settled = !loading && pending === 0;
  return (
    <View style={styles.during}>
      <Text variant="labelMedium" style={{ color: onHero, opacity: 0.75 }}>
        {totalDays} {totalDays === 1 ? 'día' : 'días'} de viaje · {agoText}
      </Text>
      <View style={styles.afterStatus}>
        {loading ? null : (
          <>
            <Icon source={settled ? 'check-circle' : 'scale-balance'} size={22} color={settled ? theme.colors.secondary : onHero} />
            <Text style={[styles.afterText, { color: onHero }]}>
              {settled
                ? 'Están todos a mano'
                : pending === 1
                  ? 'Queda 1 pago pendiente'
                  : `Quedan ${pending} pagos pendientes`}
            </Text>
          </>
        )}
      </View>
      <DayBar day={totalDays + 1} totalDays={totalDays} departure={departure} returnDate={returnDate} />
      <View style={styles.heroPills}>
        {!settled && !loading ? (
          <HeroPill icon="scale-balance" label="Ver saldos" filled onPress={() => navigation.navigate('Saldos')} />
        ) : null}
        <HeroPill
          icon="party-popper"
          label="El viaje en números"
          filled={settled}
          glass={glass}
          onPress={() => navigation.navigate('ResumenViaje')}
        />
      </View>
    </View>
  );
}

export default function InicioScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim({ hero: true });
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, expenses, totalCents, balances, transfers, currency, members, expensesLoading } = useTrip();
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
  const onHero = theme.colors.onHero;
  // Avión, auto, colectivo… o íconos de calendario si no eligieron cómo viajan.
  const transport = tripTransport(currentTrip);
  const glass = { backgroundColor: theme.colors.heroGlass, borderColor: theme.colors.heroGlassBorder };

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
      <ScrollView
        onScroll={scrim.onScroll}
        scrollEventThrottle={16}
        style={{ flex: 1, backgroundColor: theme.colors.background }}
        contentContainerStyle={{ paddingBottom: space.xxl + space.xl }}
      >
        {/* Portada: siempre con los colores de Bitácora (en Inicio no se usa el color del viaje). Del viaje solo va su ícono, en blanco sobre vidrio. */}
        <LinearGradient
          onLayout={scrim.onHeroLayout}
          colors={[theme.colors.heroStart, theme.colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + space.lg }]}
        >
          <View style={styles.heroTop}>
            <View style={[styles.tripIcon, glass]}>
              <Icon source={tripIconOf(currentTrip)} size={26} color={onHero} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="headlineSmall" style={{ color: onHero }} numberOfLines={1}>
                {currentTrip.name}
              </Text>
              {currentTrip.destination ? (
                <View style={styles.place}>
                  <Icon source="map-marker-outline" size={15} color={onHero} />
                  <Text variant="bodyMedium" style={{ color: onHero, opacity: 0.8, flexShrink: 1 }} numberOfLines={1}>
                    {currentTrip.destination}
                  </Text>
                </View>
              ) : null}
            </View>
            <Pressable
              onPress={() => navigation.navigate('Viajes')}
              accessibilityRole="button"
              accessibilityLabel="Cambiar de viaje"
              hitSlop={6}
              style={({ pressed }) => [styles.switch, glass, pressed ? { opacity: 0.7 } : null]}
            >
              <Icon source="swap-horizontal" size={22} color={onHero} />
            </Pressable>
          </View>

          {phase === 'before' ? (
            <View style={styles.heroBody}>
              <Text variant="labelLarge" style={[styles.heroLabel, { color: onHero }]}>
                {transport.countdown}
              </Text>
              <Countdown target={departure} color={onHero} />
              <View style={styles.heroDate}>
                <Icon source={transport.departIcon} size={16} color={onHero} />
                <Text variant="bodyMedium" style={{ color: onHero, opacity: 0.85 }}>
                  {formatDateTimeLong(departure)}
                </Text>
              </View>
            </View>
          ) : null}
          {phase === 'during' ? (
            <DuringTrip
              dayNumber={dayNumber}
              totalDays={totalDays}
              departure={departure}
              returnDate={returnDate}
              icon={transport.arriveIcon}
              glass={glass}
            />
          ) : null}
          {phase === 'after' ? (
            <AfterTrip
              totalDays={totalDays}
              departure={departure}
              returnDate={returnDate}
              now={now}
              pending={transfers.length}
              loading={expensesLoading}
              glass={glass}
              navigation={navigation}
            />
          ) : null}
        </LinearGradient>

        <View style={styles.body}>
          {/* Resumen */}
          <Panel style={styles.overview}>
            <View style={styles.overviewInner}>
              <View style={styles.stats}>
                <Pressable
                  style={styles.stat}
                  onPress={() => navigation.navigate('Gastos')}
                  accessibilityRole="button"
                  accessibilityLabel="Ver gastos"
                >
                  <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    Gastado
                  </Text>
                  {expensesLoading ? (
                    <Bone width="80%" height={26} style={{ marginTop: 4 }} />
                  ) : (
                    <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCents(totalCents, currency)}
                    </Text>
                  )}
                </Pressable>
                <View style={[styles.statDivider, { backgroundColor: theme.colors.outlineVariant }]} />
                <Pressable
                  style={styles.stat}
                  onPress={() => navigation.navigate('Saldos')}
                  accessibilityRole="button"
                  accessibilityLabel="Ver saldos"
                >
                  <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    {myBalance > 0 ? 'Te deben' : myBalance < 0 ? 'Debés' : 'Tu saldo'}
                  </Text>
                  {expensesLoading ? (
                    <Bone width="70%" height={26} style={{ marginTop: 4 }} />
                  ) : (
                    <Text style={[styles.statValue, { color: balanceColor }]} numberOfLines={1} adjustsFontSizeToFit>
                      {myBalance === 0 ? 'Al día' : formatCents(Math.abs(myBalance), currency)}
                    </Text>
                  )}
                </Pressable>
              </View>
              <Divider style={{ backgroundColor: theme.colors.outlineVariant }} />
              <View style={styles.people}>
                <Faces members={members} />
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, flex: 1 }}>
                  {members.length} {members.length === 1 ? 'viajero' : 'viajeros'}
                </Text>
              </View>
            </View>
          </Panel>

          {/* Accesos rápidos */}
          <View style={styles.actions}>
            {quickActions.map((a) => (
              <Pressable
                key={a.label}
                onPress={a.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.action, pressed ? { opacity: 0.7 } : null]}
              >
                <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                  <Icon source={a.icon} size={24} color={theme.colors.primary} />
                </View>
                <Text variant="labelMedium" style={{ marginTop: space.sm }}>
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>


          {phase !== 'after' ? (
            <WeatherCard trip={currentTrip} frame={(card) => <Section title="El clima">{card}</Section>} />
          ) : null}

          {phase !== 'after' ? (
            <Section
              title={next ? `Lo próximo · ${formatDayRelative(next.day, new Date(now))}` : 'Lo próximo'}
              action="Itinerario"
              onAction={() => navigation.navigate('Itinerario')}
            >
              {next ? (
                <ActivityCard
                  featured
                  activity={next}
                  destination={currentTrip.destination}
                  onPress={() => navigation.navigate('AgregarActividad', { activityId: next.id })}
                />
              ) : (
                <EmptyHint
                  icon="map-marker-plus-outline"
                  title="Nada planeado por ahora"
                  text="Sumá actividades al itinerario y acá ves lo que sigue."
                  onPress={() => navigation.navigate('Itinerario')}
                />
              )}
            </Section>
          ) : null}

          {todo.total > 0 && phase !== 'after' ? (
            <Section title="Tareas" action="Ver" onAction={() => navigation.navigate('Tareas')}>
              <Panel onPress={() => navigation.navigate('Tareas')} accessibilityLabel="Ver tareas">
                <View style={styles.taskHead}>
                  <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
                    <Icon
                      source={todo.pending === 0 ? 'check-all' : 'checkbox-marked-circle-outline'}
                      size={22}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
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
                  </View>
                </View>
                <ProgressBar progress={todo.done / todo.total} style={[styles.progress, { backgroundColor: theme.colors.surfaceVariant }]} />
              </Panel>
            </Section>
          ) : null}

          <Section
            title="Últimos gastos"
            action={expenses.length ? 'Ver todos' : undefined}
            onAction={() => navigation.navigate('Gastos')}
          >
            {expensesLoading ? (
              <Skeleton variant="list" count={3} padded={false} />
            ) : expenses.length === 0 ? (
              <EmptyHint
                icon="receipt-text-plus-outline"
                title="Todavía no hay gastos"
                text="Cargá el primero y acá aparecen los últimos."
                onPress={() => navigation.navigate('AgregarGasto')}
              />
            ) : (
              <Panel style={styles.list}>
                {expenses.slice(0, 3).map((e, i) => (
                  <View key={e.id}>
                    {i > 0 ? <Divider style={{ backgroundColor: theme.colors.outlineVariant }} /> : null}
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
  tripIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  switch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBody: { marginTop: space.xl },
  heroLabel: { opacity: 0.8, marginBottom: space.xs },
  heroDate: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  during: { marginTop: space.lg },
  duringTop: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  duringDay: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36 },
  duringOf: { fontFamily: fonts.semibold, fontSize: 16, opacity: 0.7 },
  leftChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    marginBottom: 4,
  },
  afterStatus: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs, minHeight: 30 },
  afterText: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, flexShrink: 1 },
  heroPills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm + 2,
  },
  segments: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.md },
  segment: { flex: 1, height: 5, borderRadius: 3 },
  segmentNow: { height: 8, borderRadius: 4 },
  duringDates: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: space.md },
  trackFill: { height: 6, borderRadius: 3 },
  body: { paddingHorizontal: gutter, paddingTop: space.lg },
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
  overview: { padding: 0, flexDirection: 'row', overflow: 'hidden' },
  overviewInner: { flex: 1 },
  stats: { flexDirection: 'row', paddingVertical: space.lg },
  stat: { flex: 1, gap: 2, paddingHorizontal: space.lg },
  statDivider: { width: StyleSheet.hairlineWidth },
  statValue: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32 },
  people: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  faces: { flexDirection: 'row', alignItems: 'center' },
  face: { borderWidth: 2, borderRadius: 16 },
  more: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xl },
  action: { alignItems: 'center', flex: 1 },
  actionIcon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: space.xl },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  sectionAction: { flexDirection: 'row', alignItems: 'center' },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  bubble: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  taskHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  list: { paddingVertical: space.xs, paddingHorizontal: 0 },
  progress: { height: 8, borderRadius: 4, marginTop: space.md },
});
