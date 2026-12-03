import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FAB, Text, useTheme } from 'react-native-paper';

import CollectionState from '../components/CollectionState';
import EmptyState from '../components/EmptyState';
import MemberAvatar from '../components/MemberAvatar';
import DayStrip from '../components/DayStrip';
import StorageImage from '../components/StorageImage';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import { formatTime } from '../utils/dates';
import { dayKey, formatDayLong, tripDays } from '../utils/itinerary';
import Panel from '../components/Panel';

// Diario del viaje: notas y fotos de cada día, de todo el grupo.
export default function DiarioScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { entries, loading, error } = useJournal(currentTrip.id);
  const { files } = useFiles(currentTrip.id, user.uid);

  const days = useMemo(
    () => tripDays(currentTrip.departureAt, currentTrip.returnAt),
    [currentTrip.departureAt, currentTrip.returnAt]
  );
  const [selected, setSelected] = useState(() => {
    const today = dayKey(new Date());
    return days.includes(today) ? today : days[0];
  });
  const day = days.includes(selected) ? selected : days[0];
  const list = entries.filter((e) => e.day === day);
  const counts = {};
  entries.forEach((e) => {
    counts[e.day] = (counts[e.day] || 0) + 1;
  });

  const onAdd = () => navigation.navigate('EntradaDiario', { day });

  if (!day) return <EmptyState icon="notebook-outline" title="El viaje no tiene fechas" />;

  return (
    <View style={{ flex: 1 }}>
      <DayStrip days={days} value={day} onChange={setSelected} counts={counts} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.title}>
          {formatDayLong(day)}
        </Text>
        <CollectionState loading={loading} error={error} skeleton="cards" count={2}>
          {list.length === 0 ? (
            <EmptyState
              icon="notebook-edit-outline"
              title="Todavía nadie escribió sobre este día"
              subtitle="Una nota, lo mejor del día o una foto para acordarse."
              actionLabel="Escribir"
              onAction={onAdd}
            />
          ) : (
            list.map((entry) => {
              const photo = entry.photoFileId && files.find((f) => f.id === entry.photoFileId);
              const author = membersById[entry.authorId];
              const mine = entry.authorId === user.uid;
              return (
                <Panel
                  key={entry.id}
                  style={styles.card}
                  onPress={mine ? () => navigation.navigate('EntradaDiario', { entryId: entry.id }) : undefined}
                >
                  <Panel.Content>
                    <View style={styles.author}>
                      <MemberAvatar member={author} size={28} />
                      <Text variant="labelLarge" style={{ flex: 1 }}>
                        {mine ? 'Vos' : (author && author.displayName) || 'Alguien'}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {entry.createdAt ? formatTime(entry.createdAt) : ''}
                      </Text>
                    </View>
                    {entry.text ? (
                      <Text variant="bodyLarge" style={styles.text}>
                        {entry.text}
                      </Text>
                    ) : null}
                    {photo ? (
                      <Pressable
                        onPress={() => navigation.navigate('VerArchivo', { fileId: photo.id })}
                        accessibilityRole="imagebutton"
                        accessibilityLabel="Ver foto"
                      >
                        <StorageImage path={photo.thumbPath} style={styles.photo} />
                      </Pressable>
                    ) : null}
                  </Panel.Content>
                </Panel>
              );
            })
          )}
        </CollectionState>
      </ScrollView>
      {list.length > 0 ? (
        <FAB
          icon="pencil"
          label="Escribir"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          color={theme.colors.onPrimary}
          onPress={onAdd}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 100 },
  title: { marginTop: 4, marginBottom: 10 },
  card: { marginBottom: 12 },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { marginTop: 10 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, marginTop: 10 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
