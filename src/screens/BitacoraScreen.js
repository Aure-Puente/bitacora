import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import HubCard from '../components/HubCard';
import MemberAvatar from '../components/MemberAvatar';
import ScreenHeader from '../components/ScreenHeader';
import StorageImage from '../components/StorageImage';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import useJournalComments from '../hooks/useJournalComments';
import { gutter, radius, space } from '../theme/tokens';
import { albumOf } from '../utils/files';
import { formatDayRelative } from '../utils/itinerary';
import { entryTime, sortEntries } from '../utils/journal';

// Pestaña Bitácora: el diario de viaje (lo principal) y el álbum de fotos del grupo.
export default function BitacoraScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const journal = useJournal(currentTrip.id);
  const comments = useJournalComments(currentTrip.id);
  const files = useFiles(currentTrip.id, user.uid);

  const now = new Date();
  const entries = journal.entries;
  const last = useMemo(() => (entries.length ? sortEntries(entries)[entries.length - 1] : null), [entries]);
  const lastPhoto = last && last.photoFileId && files.files.find((f) => f.id === last.photoFileId);
  const author = last && membersById[last.authorId];
  const commentCount = Object.values(comments.byEntry).reduce((n, list) => n + list.length, 0);
  const photos = albumOf(files.files);

  return (
    <View style={{ flex: 1 }}>
    <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Bitácora" subtitle="Lo que vamos viviendo, día por día" onTripPress={() => navigation.navigate('Viajes')} />
      <View style={styles.grid}>
        <HubCard
          wide
          icon="map-marker-path"
          title="Diario de viaje"
          loading={journal.loading}
          value={last ? null : 'Contá el viaje mientras pasa'}
          detail={
            entries.length
              ? `${entries.length} ${entries.length === 1 ? 'momento' : 'momentos'} · ${commentCount} ${
                  commentCount === 1 ? 'comentario' : 'comentarios'
                }`
              : 'Una foto, dónde están y qué hacen. El grupo reacciona y comenta.'
          }
          onPress={() => navigation.navigate('Diario')}
        >
          {last ? (
            <View style={[styles.last, { borderColor: theme.colors.outlineVariant }]}>
              {lastPhoto ? <StorageImage path={lastPhoto.thumbPath} style={styles.lastPhoto} /> : null}
              <View style={styles.lastBody}>
                <View style={styles.lastHead}>
                  <MemberAvatar member={author} size={22} />
                  <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant, flex: 1 }} numberOfLines={1}>
                    {formatDayRelative(last.day, now)} · {entryTime(last)}
                    {last.place ? ` · ${last.place}` : ''}
                  </Text>
                </View>
                {last.text ? (
                  <Text variant="bodyMedium" numberOfLines={2}>
                    {last.text}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}
          <Button
            mode="contained-tonal"
            icon="pencil"
            onPress={() => navigation.navigate('EntradaDiario')}
            style={styles.write}
          >
            Escribir
          </Button>
        </HubCard>

        <HubCard
          wide
          icon="image-multiple-outline"
          title="Álbum"
          loading={files.loading}
          value={photos.length ? `${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}` : 'Todavía sin fotos'}
          detail={currentTrip.albumUrl ? 'Con link a Drive o Google Photos' : 'Las fotos del diario también quedan acá'}
          onPress={() => navigation.navigate('Album')}
        >
          {photos.length ? (
            <View style={styles.thumbs}>
              {photos.slice(0, 4).map((p) => (
                <StorageImage key={p.id} path={p.thumbPath} style={styles.thumb} />
              ))}
            </View>
          ) : null}
        </HubCard>
      </View>
    </ScrollView>
      <StatusBarScrim covered={scrim.covered} hero={scrim.hero} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  grid: { gap: space.md, paddingHorizontal: gutter },
  last: { flexDirection: 'row', gap: space.md, marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  lastPhoto: { width: 72, height: 72, borderRadius: radius.sm },
  lastBody: { flex: 1, gap: 4 },
  lastHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  write: { alignSelf: 'flex-start', marginTop: space.md },
  thumbs: { flexDirection: 'row', gap: 6, marginTop: space.md },
  thumb: { flex: 1, aspectRatio: 1, borderRadius: radius.sm },
});
