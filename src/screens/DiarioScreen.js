import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { FAB, Text, useTheme } from 'react-native-paper';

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
  const lastDay = sections.length ? sections[sections.length - 1].day : null;
  const line = theme.colors.outlineVariant;

  const open = (entry) => navigation.navigate('DiarioEntrada', { entryId: entry.id });

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SectionList
        sections={loading ? [] : sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 110, paddingTop: space.sm }}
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
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const photo = item.photoFileId && files.find((f) => f.id === item.photoFileId);
          const isLast = section.day === lastDay && index === section.data.length - 1;
          return (
            <View style={styles.stop}>
              <View style={styles.rail}>
                <View style={[styles.line, { backgroundColor: line, top: 0, bottom: isLast ? undefined : 0, height: isLast ? 22 : undefined }]} />
                <View style={[styles.dot, { borderColor: theme.colors.primary, backgroundColor: theme.colors.background }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="labelLarge" style={[styles.time, { color: theme.colors.primary }]}>
                  {entryTime(item)}
                </Text>
                <JournalEntryCard
                  entry={item}
                  photo={photo}
                  commentCount={(byEntry[item.id] || []).length}
                  onPress={() => open(item)}
                  onComments={() => open(item)}
                  onOpenPhoto={() => navigation.navigate('VerArchivo', { fileId: photo.id })}
                />
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <Skeleton variant="cards" count={2} />
          ) : (
            <EmptyState
              icon="map-marker-path"
              title="El diario está vacío"
              subtitle="Contá el viaje a medida que pasa: una foto, dónde están y qué están haciendo. Todo el grupo lo ve y puede comentar."
              actionLabel="Escribir la primera"
              onAction={() => navigation.navigate('EntradaDiario')}
            />
          )
        }
      />
      {sections.length ? (
        <FAB
          icon="pencil"
          label="Escribir"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          color={theme.colors.onPrimary}
          onPress={() => navigation.navigate('EntradaDiario')}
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
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, marginTop: 4 },
  flag: { width: RAIL, height: RAIL, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginVertical: 'auto', top: 14 },
  flagText: { fontFamily: fonts.extrabold, fontSize: 15 },
  time: { marginBottom: space.sm, marginTop: 1 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
