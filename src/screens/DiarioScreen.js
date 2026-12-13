import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Button, FAB, useTheme } from 'react-native-paper';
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
      <ScrollView contentContainerStyle={{ paddingBottom: 96 + insets.bottom }}>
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
