import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ActivityCard from '../components/ActivityCard';
import CollectionState from '../components/CollectionState';
import DraggableList from '../components/DraggableList';
import EmptyState from '../components/EmptyState';
import OptionsDialog from '../components/OptionsDialog';
import DayStrip from '../components/DayStrip';
import { ACTIVITY_STATUS } from '../constants/activityStatus';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import { saveActivityOrder, setActivityDay, setActivityStatus } from '../services/activityService';
import { gutter, radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import {
  dayDistance,
  dayKey,
  formatDayLong,
  formatDayRelative,
  groupActivities,
  insertOrder,
  orderUpdates,
  tripDays,
} from '../utils/itinerary';

const IDEAS = 'ideas';
const OUTSIDE = 'fuera';

const showError = (e) => Alert.alert('Ups', friendlyError(e));

export default function ItinerarioScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { currentTrip } = useTrip();
  const tripId = currentTrip.id;
  const { activities, loading, error } = useActivities(tripId);

  const days = useMemo(
    () => tripDays(currentTrip.departureAt, currentTrip.returnAt),
    [currentTrip.departureAt, currentTrip.returnAt]
  );
  const { ideas, byDay, outOfRange } = useMemo(() => groupActivities(activities, days), [activities, days]);

  // Arranca en el día de hoy si ya estamos de viaje; si no, en el primero.
  const [selected, setSelected] = useState(() => {
    const today = dayKey(new Date());
    return days.includes(today) ? today : days[0] || IDEAS;
  });
  const [dragging, setDragging] = useState(false);
  const [dialog, setDialog] = useState(null); // { type: 'status' | 'day', activity }

  // Si cambian las fechas del viaje, el día elegido puede dejar de existir.
  const view =
    selected === IDEAS || byDay[selected] || (selected === OUTSIDE && outOfRange.length)
      ? selected
      : days[0] || IDEAS;


  const isDay = view !== IDEAS && view !== OUTSIDE;
  const list = view === IDEAS ? ideas : view === OUTSIDE ? outOfRange : byDay[view];

  // "Hoy", "Mañana", "en 5 días"…
  const relative = isDay
    ? (() => {
        const now = new Date();
        const r = formatDayRelative(view, now);
        if (r === 'Hoy' || r === 'Mañana') return r;
        const d = dayDistance(view, now);
        return d ? d.charAt(0).toUpperCase() + d.slice(1) : '';
      })()
    : '';

  const onAdd = () => navigation.navigate('AgregarActividad', { day: isDay ? view : null });

  const onReorder = useCallback(
    (next) => {
      const updates = orderUpdates(next);
      if (updates.length) saveActivityOrder(tripId, updates).catch(showError);
    },
    [tripId]
  );

  const onSelectOption = (value) => {
    const { type, activity } = dialog;
    setDialog(null);
    if (type === 'status') {
      setActivityStatus(tripId, activity.id, value).catch(showError);
    } else {
      setActivityDay(tripId, activity.id, value, insertOrder(byDay[value] || [], activity.time)).catch(showError);
    }
  };

  const renderCard = (activity, handle) => (
    <ActivityCard
      activity={activity}
      destination={currentTrip.destination}
      handle={handle}
      showDay={view === OUTSIDE}
      onPress={() => navigation.navigate('AgregarActividad', { activityId: activity.id })}
      onStatus={() => setDialog({ type: 'status', activity })}
      onAssign={isDay ? undefined : () => setDialog({ type: 'day', activity })}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <DayStrip
        days={days}
        value={view}
        onChange={setSelected}
        counts={Object.fromEntries(days.map((d) => [d, byDay[d].length]))}
        extra={[
          { value: IDEAS, label: 'Ideas', icon: 'lightbulb-outline', count: ideas.length },
          ...(outOfRange.length ? [{ value: OUTSIDE, label: 'Afuera', icon: 'calendar-alert', count: outOfRange.length }] : []),
        ]}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]} scrollEnabled={!dragging}>
        {/* Encabezado del día (o de las ideas) */}
        <View style={styles.header}>
          <View style={[styles.headIcon, { backgroundColor: isDay ? theme.colors.primaryContainer : theme.colors.secondaryContainer }]}>
            <Icon
              source={view === IDEAS ? 'lightbulb-outline' : view === OUTSIDE ? 'calendar-alert' : 'calendar-blank-outline'}
              size={20}
              color={isDay ? theme.colors.primary : theme.colors.secondary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium">
              {view === IDEAS ? 'Ideas' : view === OUTSIDE ? 'Fuera de las fechas' : formatDayLong(view)}
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {view === IDEAS
                ? 'Lugares que quieren conocer, todavía sin día'
                : view === OUTSIDE
                  ? 'Quedaron afuera al cambiar las fechas del viaje'
                  : list.length
                    ? `${list.length} ${list.length === 1 ? 'actividad' : 'actividades'}`
                    : 'Sin actividades'}
            </Text>
          </View>
          {isDay && relative ? (
            <View style={[styles.when, { backgroundColor: relative === 'Hoy' ? theme.colors.primary : theme.colors.surfaceVariant }]}>
              <Text variant="labelMedium" style={{ color: relative === 'Hoy' ? theme.colors.onPrimary : theme.colors.onSurfaceVariant }}>
                {relative}
              </Text>
            </View>
          ) : null}
        </View>
        <CollectionState loading={loading} error={error} skeleton="cards" count={3}>
          {list.length === 0 ? (
            <View>
              <EmptyState
                icon={isDay ? 'map-marker-plus-outline' : 'lightbulb-outline'}
                title={isDay ? 'Nada planeado para este día' : 'Todavía no hay ideas'}
                subtitle={
                  isDay
                    ? 'Agregá una actividad o asignale este día a una idea.'
                    : 'Anotá lugares que quieran conocer. Después les asignan un día.'
                }
              />
              {view !== OUTSIDE ? (
                <Button mode="contained" icon="plus" onPress={onAdd} style={styles.emptyButton} contentStyle={{ height: 52 }}>
                  {isDay ? 'Agregar actividad' : 'Agregar idea'}
                </Button>
              ) : null}
            </View>
          ) : view === OUTSIDE ? (
            <View style={{ gap: space.sm }}>
              {list.map((a) => (
                <View key={a.id}>{renderCard(a)}</View>
              ))}
            </View>
          ) : (
            <DraggableList
              key={view}
              items={list}
              renderItem={renderCard}
              onReorder={onReorder}
              onDragChange={setDragging}
            />
          )}
        </CollectionState>
      </ScrollView>

      {list.length > 0 && view !== OUTSIDE ? (
        <FAB
          icon="plus"
          label={isDay ? 'Actividad' : 'Idea'}
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={onAdd}
        />
      ) : null}

      <OptionsDialog
        visible={!!dialog}
        title={dialog && dialog.type === 'day' ? '¿Para qué día?' : '¿Cómo va?'}
        icon={dialog && dialog.type === 'day' ? 'calendar-plus' : 'flag-outline'}
        options={
          dialog && dialog.type === 'day'
            ? days.map((d) => ({
                value: d,
                label: formatDayLong(d),
                icon: 'calendar-blank-outline',
                description: byDay[d].length ? `${byDay[d].length} ${byDay[d].length === 1 ? 'actividad' : 'actividades'}` : 'Libre',
              }))
            : ACTIVITY_STATUS.map((s) => ({ value: s.id, label: s.label, icon: s.icon, description: s.description }))
        }
        selected={dialog && dialog.type === 'status' ? dialog.activity.status : undefined}
        onSelect={onSelectOption}
        onDismiss={() => setDialog(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs, marginBottom: space.md },
  headIcon: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  when: { paddingHorizontal: space.md, height: 26, borderRadius: radius.pill, justifyContent: 'center' },
  emptyButton: { marginTop: space.sm },
  fab: { position: 'absolute', right: gutter },
});
