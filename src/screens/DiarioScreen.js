import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Button, FAB, useTheme } from 'react-native-paper';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CompassRose from '../components/CompassRose';
import EmptyState from '../components/EmptyState';
import JournalRoute from '../components/JournalRoute';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import useJournalComments from '../hooks/useJournalComments';
import { tripIconOf } from '../theme/tripThemes';
import { gutter, space } from '../theme/tokens';
import { dayKey, tripDays } from '../utils/itinerary';
import { groupByDay } from '../utils/journal';
import { routeDays, titleCase, tripFinished } from '../utils/route';
import { tripTransport } from '../utils/transport';

// Diario de viaje: el recorrido del viaje como un camino, con cada momento en miniatura.
// Al tocar uno se abre completo (con me gusta y comentarios).
export default function DiarioScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { entries, loading } = useJournal(currentTrip.id);
  const { files } = useFiles(currentTrip.id, user.uid);
  const { byEntry } = useJournalComments(currentTrip.id);

  const days = useMemo(() => tripDays(currentTrip.departureAt, currentTrip.returnAt), [currentTrip.departureAt, currentTrip.returnAt]);
  const groups = useMemo(() => groupByDay(entries, days), [entries, days]);
  const today = dayKey(new Date());
  const route = useMemo(() => routeDays(groups, days, today), [groups, days, today]);
  const transport = tripTransport(currentTrip);
  const trip = {
    destination: titleCase(currentTrip.destination),
    transportIcon: transport.id ? transport.icon : null,
    tripIcon: tripIconOf(currentTrip),
    finished: tripFinished(days, today),
  };
  const filesById = useMemo(() => Object.fromEntries(files.map((f) => [f.id, f])), [files]);

  // Al entrar durante el viaje, se acomoda en lo último que pasó (con algo de contexto arriba).
  // Una sola vez: al volver de una entrada queda donde estaba. Si el viaje terminó, arranca desde la salida.
  const scrollRef = useRef(null);
  const scrolled = useRef(false);
  const reduced = useReducedMotion();
  const [viewport, setViewport] = useState(0);
  const onFocusY = useCallback(
    (y) => {
      if (scrolled.current || !viewport || trip.finished) return;
      const target = Math.max(0, y - viewport * 0.4);
      if (target < 40) return;
      scrolled.current = true;
      setTimeout(() => scrollRef.current && scrollRef.current.scrollTo({ y: target, animated: !reduced }), 350);
    },
    [viewport, trip.finished, reduced]
  );

  const write = () => navigation.navigate('EntradaDiario');
  const open = (entry) => navigation.navigate('DiarioEntrada', { entryId: entry.id });

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: space.lg }}>
        <Skeleton variant="cards" count={2} />
      </View>
    );
  }

  if (!groups.length) {
    return (
      <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.empty}>
        <EmptyState
          icon={({ size }) => (
            <CompassRose size={size * 1.2} color={theme.colors.primary} north={theme.colors.secondary} hole={theme.colors.surface} />
          )}
          title="El recorrido empieza acá"
          subtitle="Contá el viaje a medida que pasa: una foto, dónde están y qué están haciendo. Todo el grupo lo ve y puede comentar."
        />
        <Button mode="contained" icon="pencil" onPress={write} contentStyle={{ height: 52 }} style={{ marginTop: space.sm }}>
          Escribir el primer momento
        </Button>
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        ref={scrollRef}
        onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
        contentContainerStyle={{ paddingBottom: 96 + insets.bottom }}
      >
        <JournalRoute
          days={route}
          width={width}
          trip={trip}
          filesById={filesById}
          commentsOf={(id) => (byEntry[id] || []).length}
          uid={user.uid}
          membersById={membersById}
          onOpen={open}
          onWrite={write}
          onFocusY={onFocusY}
        />
      </ScrollView>
      <FAB
        icon="pencil"
        label="Escribir"
        style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
        color={theme.colors.onPrimary}
        onPress={write}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { paddingHorizontal: gutter, paddingTop: space.lg, paddingBottom: space.xxl },
  fab: { position: 'absolute', right: gutter },
});
