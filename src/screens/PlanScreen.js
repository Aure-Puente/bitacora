import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ProgressBar, useTheme } from 'react-native-paper';

import HubCard from '../components/HubCard';
import ScreenHeader from '../components/ScreenHeader';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useChecklist from '../hooks/useChecklist';
import useJournal from '../hooks/useJournal';
import usePolls from '../hooks/usePolls';
import useTasks from '../hooks/useTasks';
import { gutter, space } from '../theme/tokens';
import { itemsOfList, progressOf } from '../utils/checklist';
import { formatDayRelative, nextActivity } from '../utils/itinerary';
import { taskSummary } from '../utils/tasks';

// Pestaña Plan: un tablero con el estado de cada sección; al tocar una tarjeta se abre.
export default function PlanScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const tripId = currentTrip.id;
  const activities = useActivities(tripId);
  const polls = usePolls(tripId);
  const checklist = useChecklist(tripId);
  const tasks = useTasks(tripId);
  const journal = useJournal(tripId);

  const now = new Date();
  const next = nextActivity(activities.activities, now);
  const planned = activities.activities.filter((a) => a.day).length;
  const ideas = activities.activities.length - planned;
  const open = polls.polls.filter((p) => p.status !== 'closed');
  const toVote = open.filter((p) => !(p.votes || {})[user.uid]).length;
  const mine = progressOf(itemsOfList(checklist.items, user.uid));
  const shared = progressOf(itemsOfList(checklist.items, 'shared'));
  const todo = taskSummary(tasks.tasks, user.uid);
  const lastEntry = useMemo(() => journal.entries[journal.entries.length - 1], [journal.entries]);

  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Plan" subtitle="Qué hacer, qué llevar y qué falta" onTripPress={() => navigation.navigate('Viajes')} />
      <View style={styles.grid}>
        <HubCard
          wide
          icon="map-marker-path"
          title="Itinerario"
          loading={activities.loading}
          value={next ? next.title : planned ? 'Nada pendiente' : 'Armá el itinerario'}
          detail={
            next
              ? `${formatDayRelative(next.day, now)}${next.time ? ` · ${next.time} hs` : ''}${next.place ? ` · ${next.place}` : ''}`
              : `${planned} ${planned === 1 ? 'actividad' : 'actividades'} · ${ideas} ${ideas === 1 ? 'idea' : 'ideas'}`
          }
          onPress={() => navigation.navigate('Itinerario')}
        />
        <HubCard
          icon="vote-outline"
          title="Votaciones"
          loading={polls.loading}
          value={open.length ? `${open.length} ${open.length === 1 ? 'abierta' : 'abiertas'}` : 'Ninguna'}
          detail={toVote ? `Te ${toVote === 1 ? 'falta votar 1' : `faltan votar ${toVote}`}` : `${polls.polls.length} en total`}
          onPress={() => navigation.navigate('Votaciones')}
        />
        <HubCard
          icon="bag-suitcase-outline"
          title="Equipaje"
          loading={checklist.loading}
          value={mine.total ? `${mine.done}/${mine.total}` : 'Sin armar'}
          detail={shared.total ? `Compartido: ${shared.done}/${shared.total}` : 'Tu lista'}
          onPress={() => navigation.navigate('Equipaje')}
        >
          {mine.total ? <ProgressBar progress={mine.ratio} style={styles.bar} /> : null}
        </HubCard>
        <HubCard
          icon="format-list-checks"
          title="Tareas"
          loading={tasks.loading}
          value={todo.total ? (todo.pending ? `${todo.pending} ${todo.pending === 1 ? 'pendiente' : 'pendientes'}` : '¡Todo listo!') : 'Sin tareas'}
          detail={todo.mine ? `${todo.mine} ${todo.mine === 1 ? 'es tuya' : 'son tuyas'}` : `${todo.done} hechas`}
          onPress={() => navigation.navigate('Tareas')}
        />
        <HubCard
          icon="notebook-outline"
          title="Diario"
          loading={journal.loading}
          value={journal.entries.length ? `${journal.entries.length} ${journal.entries.length === 1 ? 'entrada' : 'entradas'}` : 'Vacío'}
          detail={lastEntry && lastEntry.text ? `“${lastEntry.text}”` : 'Notas y fotos de cada día'}
          onPress={() => navigation.navigate('Diario')}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: gutter },
  bar: { height: 6, borderRadius: 3, marginTop: space.sm },
});
