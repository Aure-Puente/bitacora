import React, { useMemo } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { Button, FAB, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CompassRose from '../components/CompassRose';
import EmptyState from '../components/EmptyState';
import JournalEntryCard from '../components/JournalEntryCard';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import useJournalComments from '../hooks/useJournalComments';
import { fonts } from '../theme/fonts';
import { gutter, radius, space } from '../theme/tokens';
import { formatDayLong, tripDays } from '../utils/itinerary';
import { entryTime, groupByDay } from '../utils/journal';

const RAIL = 36; // ancho de la columna del camino

// Diario de viaje: un camino que une cada momento del viaje, día por día.
export default function DiarioScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const { entries, loading } = useJournal(currentTrip.id);
  const { files } = useFiles(currentTrip.id, user.uid);
  const { byEntry } = useJournalComments(currentTrip.id);

  const days = useMemo(() => tripDays(currentTrip.departureAt, currentTrip.returnAt), [currentTrip.departureAt, currentTrip.returnAt]);
  const sections = useMemo(
    () => groupByDay(entries, days).map((g) => ({ ...g, data: g.entries })),
    [entries, days]
  );
  const line = theme.colors.outlineVariant;

  const write = () => navigation.navigate('EntradaDiario');
  const open = (entry) => navigation.navigate('DiarioEntrada', { entryId: entry.id });

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SectionList
        sections={loading ? [] : sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 110 + insets.bottom, paddingTop: space.sm }}
        renderSectionHeader={({ section }) => (
          <View style={styles.dayRow}>
            <View style={styles.rail}>
              <View style={[styles.line, { backgroundColor: section.day === sections[0].day ? 'transparent' : line, height: '50%', top: 0 }]} />
              <View style={[styles.line, { backgroundColor: line, height: '50%', bottom: 0 }]} />
              <View style={[styles.flag, { backgroundColor: theme.colors.primary }]}>
                <Text style={[styles.flagText, { color: theme.colors.onPrimary }]}>{section.number || '·'}</Text>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="titleMedium">{section.number ? `Día ${section.number}` : 'Fuera del viaje'}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {formatDayLong(section.day)}
              </Text>
            </View>
            <View style={[styles.count, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {section.data.length} {section.data.length === 1 ? 'momento' : 'momentos'}
              </Text>
            </View>
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const photo = item.photoFileId && files.find((f) => f.id === item.photoFileId);
          return (
            <View style={styles.stop}>
              <View style={styles.rail}>
                <View style={[styles.line, { backgroundColor: line, top: 0, bottom: 0 }]} />
                <View style={[styles.dot, { borderColor: theme.colors.primary, backgroundColor: theme.colors.background }]} />
              </View>
              <View style={{ flex: 1 }}>
                <JournalEntryCard
                  entry={item}
                  photo={photo}
                  time={entryTime(item)}
                  commentCount={(byEntry[item.id] || []).length}
                  onPress={() => open(item)}
                  onComments={() => open(item)}
                  onOpenPhoto={() => navigation.navigate('VerArchivo', { fileId: photo.id })}
                />
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          !loading && sections.length ? (
            <Pressable onPress={write} accessibilityRole="button" accessibilityLabel="Sumar un momento" style={styles.end}>
              <View style={styles.rail}>
                <View style={[styles.line, { backgroundColor: line, top: 0, height: 10 }]} />
                <View style={[styles.endRose, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                  <CompassRose size={26} color={theme.colors.primary} north={theme.colors.secondary} hole={theme.colors.surface} />
                </View>
              </View>
              <View style={{ flex: 1, paddingTop: 14 }}>
                <Text variant="titleSmall">El viaje sigue</Text>
                <Text variant="bodySmall" style={{ color: theme.colors.primary }}>
                  Sumá el próximo momento
                </Text>
              </View>
            </Pressable>
          ) : null
        }
        ListEmptyComponent={
          loading ? (
            <Skeleton variant="cards" count={2} />
          ) : (
            <View style={{ paddingHorizontal: gutter }}>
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
            </View>
          )
        }
      />
      {sections.length ? (
        <FAB
          icon="pencil"
          label="Escribir"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={write}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, gap: space.md, minHeight: 64 },
  stop: { flexDirection: 'row', paddingHorizontal: gutter, gap: space.md, paddingBottom: space.lg },
  rail: { width: RAIL, alignItems: 'center', alignSelf: 'stretch' },
  line: { position: 'absolute', width: 2, left: RAIL / 2 - 1 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, marginTop: 22 },
  count: { paddingHorizontal: space.sm, height: 22, borderRadius: radius.pill, justifyContent: 'center' },
  end: { flexDirection: 'row', paddingHorizontal: gutter, gap: space.md },
  endRose: { width: RAIL, height: RAIL, borderRadius: RAIL / 2, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  flag: { width: RAIL, height: RAIL, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginVertical: 'auto', top: 14 },
  flagText: { fontFamily: fonts.extrabold, fontSize: 15 },
  fab: { position: 'absolute', right: gutter },
});
