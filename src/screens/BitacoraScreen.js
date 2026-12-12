import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import DiaryHeroCard from '../components/DiaryHeroCard';
import HubCard from '../components/HubCard';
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
import { diaryPhotoIds, entryTime, formatClip, sortEntries } from '../utils/journal';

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
  const photos = albumOf(files.files, diaryPhotoIds(entries));
  const dayCount = new Set(entries.map((e) => e.day)).size;

  return (
    <View style={{ flex: 1 }}>
    <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Bitácora" subtitle="Lo que vamos viviendo, día por día" onTripPress={() => navigation.navigate('Viajes')} />
      <View style={styles.grid}>
        <DiaryHeroCard
          loading={journal.loading}
          stats={
            entries.length
              ? [
                  { value: dayCount, label: dayCount === 1 ? 'día contado' : 'días contados' },
                  { value: entries.length, label: entries.length === 1 ? 'momento' : 'momentos' },
                  { value: commentCount, label: commentCount === 1 ? 'comentario' : 'comentarios' },
                ]
              : null
          }
          last={
            last
              ? {
                  photoPath: lastPhoto ? lastPhoto.thumbPath : last.videoThumbPath || null,
                  author,
                  meta: `${formatDayRelative(last.day, now)} · ${entryTime(last)}${last.place ? ` · ${last.place}` : ''}`,
                  text:
                    last.text ||
                    (last.videoPath
                      ? `Un video de ${formatClip(last.videoDuration)}`
                      : last.audioPath
                        ? `Un audio de ${formatClip(last.audioDuration)}`
                        : ''),
                }
              : null
          }
          onPress={() => navigation.navigate('Diario')}
          onWrite={() => navigation.navigate('EntradaDiario')}
        />

        <HubCard
          wide
          icon="image-multiple-outline"
          title="Álbum"
          loading={files.loading}
          value={photos.length ? `${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}` : 'Todavía sin fotos'}
          detail={currentTrip.albumUrl ? 'Con link a Drive o Google Photos' : 'Las mejores fotos del viaje, todas juntas'}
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
  thumbs: { flexDirection: 'row', gap: 6, marginTop: space.md },
  thumb: { flex: 1, aspectRatio: 1, borderRadius: radius.sm },
});
