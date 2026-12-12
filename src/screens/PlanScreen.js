import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import HubCard from '../components/HubCard';
import ScreenHeader from '../components/ScreenHeader';
import { bookingTypeById } from '../constants/bookingTypes';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useBookings from '../hooks/useBookings';
import usePolls from '../hooks/usePolls';
import useTasks from '../hooks/useTasks';
import { gutter, space } from '../theme/tokens';
import { splitBookings } from '../utils/bookings';
import { dayKey, formatDayRelative, nextActivity } from '../utils/itinerary';
import { taskSummary } from '../utils/tasks';

// Pestaña Plan: un tablero con el estado de cada sección; al tocar una tarjeta se abre.
export default function PlanScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const tripId = currentTrip.id;
  const activities = useActivities(tripId);
  const polls = usePolls(tripId);
  const tasks = useTasks(tripId);
  const bookings = useBookings(tripId);

  const now = new Date();
  const next = nextActivity(activities.activities, now);
  const planned = activities.activities.filter((a) => a.day).length;
  const ideas = activities.activities.length - planned;
  const open = polls.polls.filter((p) => p.status !== 'closed');
  const toVote = open.filter((p) => !(p.votes || {})[user.uid]).length;
  const todo = taskSummary(tasks.tasks, user.uid);
  const { upcoming } = useMemo(() => splitBookings(bookings.bookings, dayKey(now)), [bookings.bookings]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextBooking = upcoming.length ? upcoming[0].items[0] : null;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        onScroll={scrim.onScroll}
        scrollEventThrottle={16}
        style={{ backgroundColor: theme.colors.background }}
        contentContainerStyle={styles.content}
      >
        <ScreenHeader title="Plan" subtitle="Qué hacer, qué votar y qué falta" onTripPress={() => navigation.navigate('Viajes')} />
        <View style={styles.grid}>
          <HubCard
            wide
            icon="map-marker-path"
            title="Itinerario"
            loading={activities.loading}
            value={next ? next.title : planned ? 'Nada pendiente' : 'Sin actividades'}
            detail={
              next
                ? `${formatDayRelative(next.day, now)}${next.time ? ` · ${next.time} hs` : ''}${next.place ? ` · ${next.place}` : ''}`
                : ideas
                  ? `${ideas} ${ideas === 1 ? 'idea guardada' : 'ideas guardadas'}`
                  : planned
                    ? 'Ya pasó todo lo planeado'
                    : 'Armá el día a día y guardá ideas'
            }
            onPress={() => navigation.navigate('Itinerario')}
          />
          <HubCard
            icon="vote-outline"
            title="Votaciones"
            loading={polls.loading}
            value={
              open.length
                ? `${open.length} ${open.length === 1 ? 'abierta' : 'abiertas'}`
                : polls.polls.length
                  ? 'Ninguna abierta'
                  : 'Sin votaciones'
            }
            detail={
              toVote
                ? `Te ${toVote === 1 ? 'falta votar 1' : `faltan votar ${toVote}`}`
                : open.length
                  ? 'Ya votaste en todas'
                  : polls.polls.length
                    ? `${polls.polls.length} ${polls.polls.length === 1 ? 'cerrada' : 'cerradas'}`
                    : 'Decidan entre todos'
            }
            onPress={() => navigation.navigate('Votaciones')}
          />
          <HubCard
            icon="format-list-checks"
            title="Tareas"
            loading={tasks.loading}
            value={todo.total ? (todo.pending ? `${todo.pending} ${todo.pending === 1 ? 'pendiente' : 'pendientes'}` : '¡Todo listo!') : 'Sin tareas'}
            detail={
              todo.mine
                ? `${todo.mine} ${todo.mine === 1 ? 'es tuya' : 'son tuyas'}`
                : todo.pending
                  ? 'Ninguna es tuya'
                  : todo.total
                    ? `${todo.done} ${todo.done === 1 ? 'hecha' : 'hechas'}`
                    : 'Repartan lo que hay que hacer'
            }
            onPress={() => navigation.navigate('Tareas')}
          />
          <HubCard
            wide
            icon={nextBooking ? bookingTypeById(nextBooking.type).icon : 'ticket-confirmation-outline'}
            title={nextBooking ? 'Próxima reserva' : 'Reservas'}
            loading={bookings.loading}
            value={nextBooking ? nextBooking.title : bookings.bookings.length ? 'Ya pasaron todas' : 'Sin reservas'}
            detail={
              nextBooking
                ? `${formatDayRelative(nextBooking.day, now)}${nextBooking.time ? ` · ${nextBooking.time} hs` : ''}${
                    bookings.bookings.length > 1 ? ` · ${bookings.bookings.length} en total` : ''
                  }`
                : bookings.bookings.length
                  ? `${bookings.bookings.length} ${bookings.bookings.length === 1 ? 'guardada' : 'guardadas'}`
                  : 'Vuelos, alojamiento y entradas'
            }
            onPress={() => navigation.navigate('ListaReservas')}
          />
        </View>
      </ScrollView>
      <StatusBarScrim covered={scrim.covered} hero={scrim.hero} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: gutter },
});
