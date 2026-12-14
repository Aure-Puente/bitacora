import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import PlaceField from '../components/PlaceField';
import AudioRecorderField from '../components/AudioRecorderField';
import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import DayStrip from '../components/DayStrip';
import EmptyState from '../components/EmptyState';
import FormSection from '../components/FormSection';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import SettingsRow from '../components/SettingsRow';
import SourceDialog from '../components/SourceDialog';
import StorageImage from '../components/StorageImage';
import TimeField from '../components/TimeField';
import VideoClip from '../components/VideoClip';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import { uploadFile } from '../services/fileService';
import { recordVideo } from '../services/imageService';
import {
  deleteJournalEntry,
  removeJournalAudio,
  removeJournalPhoto,
  removeJournalVideo,
  saveJournalEntry,
  uploadJournalAudio,
  uploadJournalVideo,
} from '../services/journalService';
import { makePoster } from '../services/videoService';
import { sendPush } from '../services/notificationService';
import { radius, space, textArea } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { dayKey, formatDayShort, tripDays } from '../utils/itinerary';
import { hasContent, MAX_VIDEO_SECONDS, nowTime, videoProblem } from '../utils/journal';
import { journalEntryMessages } from '../utils/notifications';

// Crea (params.day opcional) o edita (params.entryId) una entrada del diario.
// Lleva foto o video (las fotos del diario no van al álbum), audio y texto.
export default function EntradaDiarioScreen({ navigation, route }) {
  const { currentTrip } = useTrip();
  const { entries, loading, error } = useJournal(currentTrip && currentTrip.id);
  const params = route.params || {};
  const existing = params.entryId ? entries.find((e) => e.id === params.entryId) : null;

  if (!loading && !error && !(params.entryId && !existing)) {
    return <EntryForm navigation={navigation} existing={existing} initialDay={params.day} />;
  }

  return (
    <ScreenContainer>
      <CollectionState loading={loading} error={error} skeleton="form">
        {params.entryId && !existing ? (
          <EmptyState icon="notebook-remove-outline" title="Esta entrada ya no existe" />
        ) : (
          <EntryForm navigation={navigation} existing={existing} initialDay={params.day} />
        )}
      </CollectionState>
    </ScreenContainer>
  );
}

function EntryForm({ navigation, existing, initialDay }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { files } = useFiles(currentTrip.id, user.uid);

  const days = useMemo(
    () => tripDays(currentTrip.departureAt, currentTrip.returnAt),
    [currentTrip.departureAt, currentTrip.returnAt]
  );
  // Entrada nueva: hoy si estamos de viaje, y la hora de este momento.
  const today = dayKey(new Date());
  const [day, setDay] = useState((existing ? existing.day : initialDay) || (days.includes(today) ? today : days[0]));
  const [time, setTime] = useState(existing ? existing.time || null : nowTime());
  const [place, setPlace] = useState(existing ? existing.place || '' : '');
  const [placeKind, setPlaceKind] = useState(existing ? existing.placeKind || null : null);
  const [text, setText] = useState(existing ? existing.text : '');
  const [photoFileId, setPhotoFileId] = useState(existing ? existing.photoFileId : null);
  const [picked, setPicked] = useState(null);
  // Audio: { path, duration } si ya estaba subido, { uri, duration } si se acaba de grabar.
  const [audio, setAudio] = useState(existing && existing.audioPath ? { path: existing.audioPath, duration: existing.audioDuration } : null);
  // Video: { path, thumbPath, duration, aspect } si ya estaba subido; { uri, posterUri, duration, aspect } si es nuevo.
  const [video, setVideo] = useState(
    existing && existing.videoPath
      ? { path: existing.videoPath, thumbPath: existing.videoThumbPath, duration: existing.videoDuration, aspect: existing.videoAspect }
      : null
  );
  const [preparingVideo, setPreparingVideo] = useState(false);
  const [uploading, setUploading] = useState(null); // 'foto' | 'video' | 'audio'
  const [choosing, setChoosing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const photo = photoFileId && files.find((f) => f.id === photoFileId);

  const onSave = async () => {
    setError('');
    if (!hasContent({ text, photo: picked || photoFileId, audio, video })) {
      setError('Sumá algo: un texto, una foto, un video o un audio.');
      return;
    }
    setSaving(true);
    try {
      let fileId = photoFileId;
      if (picked) {
        setUploading('foto');
        setProgress(0);
        fileId = await uploadFile(
          currentTrip.id,
          user,
          picked,
          { kind: 'diario', visibility: 'group', name: `Diario ${formatDayShort(day)}` },
          setProgress
        );
      }
      let savedAudio = audio && audio.path ? audio : null;
      if (audio && audio.uri) {
        setUploading('audio');
        setProgress(0);
        savedAudio = { path: await uploadJournalAudio(currentTrip.id, user, audio.uri, setProgress), duration: audio.duration };
      }
      let savedVideo = video && video.path ? video : null;
      if (video && video.uri) {
        setUploading('video');
        setProgress(0);
        const uploaded = await uploadJournalVideo(currentTrip.id, user, video, setProgress);
        savedVideo = { ...uploaded, duration: video.duration, aspect: video.aspect };
      }
      const entry = {
        day,
        time,
        place,
        placeKind,
        text,
        photoFileId: fileId,
        audio: savedAudio,
        audioPath: savedAudio ? savedAudio.path : null,
        video: savedVideo,
        videoPath: savedVideo ? savedVideo.path : null,
      };
      const id = await saveJournalEntry(currentTrip.id, user, entry, existing ? existing.id : undefined);
      // Lo que se cambió o se quitó ya no hace falta.
      if (existing && existing.videoPath && (!savedVideo || savedVideo.path !== existing.videoPath)) {
        removeJournalVideo({ path: existing.videoPath, thumbPath: existing.videoThumbPath });
      }
      if (existing && existing.photoFileId && existing.photoFileId !== fileId) {
        removeJournalPhoto(currentTrip.id, files.find((f) => f.id === existing.photoFileId));
      }
      if (existing && existing.audioPath && (!savedAudio || savedAudio.path !== existing.audioPath)) {
        removeJournalAudio(existing.audioPath);
      }
      // Solo las entradas nuevas avisan al grupo (editar no molesta a nadie).
      if (!existing) {
        sendPush(journalEntryMessages({ trip: currentTrip, entry, entryId: id, authorId: user.uid, membersById }));
      }
      navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
      setUploading(null);
      setProgress(0);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteJournalEntry(currentTrip.id, existing.id, {
        audio: existing.audioPath,
        video: existing.videoPath ? { path: existing.videoPath, thumbPath: existing.videoThumbPath } : null,
        photo: photo || null,
      });
      setConfirmDelete(false);
      navigation.goBack();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

  const hasPhoto = !!(picked || photo);
  const empty = !hasContent({ text, photo: hasPhoto, audio, video });

  // Graba el video en el momento, lo revisa y le saca la miniatura.
  const onRecordVideo = async () => {
    clearError();
    try {
      const recorded = await recordVideo(MAX_VIDEO_SECONDS);
      if (!recorded) return;
      const problem = videoProblem(recorded);
      if (problem) {
        setError(problem);
        return;
      }
      setPreparingVideo(true);
      const poster = await makePoster(recorded.uri);
      if (!poster) {
        setError('No pudimos preparar el video. Probá grabarlo de nuevo.');
        return;
      }
      const w = poster.width || recorded.width;
      const h = poster.height || recorded.height;
      setVideo({
        uri: recorded.uri,
        posterUri: poster.uri,
        duration: recorded.duration || MAX_VIDEO_SECONDS * 1000,
        aspect: w && h ? Math.round((w / h) * 1000) / 1000 : 4 / 3,
      });
      setPicked(null);
      setPhotoFileId(null);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setPreparingVideo(false);
    }
  };
  const clearError = () => {
    if (error) setError('');
  };

  return (
    <ScreenContainer
      footer={
        <View style={{ gap: space.md }}>
          {error ? (
            <Animated.View
              key={error}
              entering={FadeInDown.duration(220)}
              exiting={FadeOut.duration(150)}
              accessibilityLiveRegion="polite"
              style={[styles.errorCard, { backgroundColor: theme.colors.errorContainer }]}
            >
              <Icon source="alert-circle-outline" size={20} color={theme.colors.onErrorContainer} />
              <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
                {error}
              </Text>
            </Animated.View>
          ) : null}
          {saving && uploading ? (
            <View style={{ gap: 6 }}>
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {uploading === 'foto' ? 'Subiendo la foto…' : uploading === 'video' ? 'Subiendo el video…' : 'Subiendo el audio…'} {Math.round(progress * 100)}%
              </Text>
              <ProgressBar progress={progress} style={styles.progress} />
            </View>
          ) : null}
          <Button mode="contained" icon={existing ? undefined : 'map-marker-check-outline'} onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            {existing ? 'Guardar cambios' : 'Sumar al diario'}
          </Button>
        </View>
      }
    >
      {/* Qué están haciendo: lo principal */}
      <FormSection icon="pencil-outline" title="¿Qué están haciendo?" style={styles.first}>
        <TextInput
          mode="outlined"
          value={text}
          onChangeText={(t) => {
            setText(t);
            clearError();
          }}
          placeholder="Contalo como se lo contarías al grupo"
          multiline
          numberOfLines={5}
          maxLength={2000}
          contentStyle={textArea}
          error={!!error && empty}
          outlineStyle={{ borderRadius: radius.md }}
        />
      </FormSection>

      {/* Foto o video (uno de los dos) */}
      <FormSection
        icon={video ? 'video-outline' : 'camera-outline'}
        title="Foto o video"
        right={
          hasPhoto || video ? null : (
            <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
              Opcional
            </Text>
          )
        }
      >
        {hasPhoto ? (
          <View>
            {picked ? (
              <Image source={{ uri: picked.uri }} style={styles.photo} resizeMode="cover" />
            ) : (
              <StorageImage path={photo.thumbPath} style={styles.photo} />
            )}
            <View style={styles.photoTools}>
              <Pressable
                onPress={() => setChoosing(true)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Cambiar foto"
                style={[styles.photoPill, { backgroundColor: theme.colors.surface }]}
              >
                <Icon source="image-edit-outline" size={16} color={theme.colors.primary} />
                <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                  Cambiar
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setPicked(null);
                  setPhotoFileId(null);
                }}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Quitar foto"
                style={[styles.photoPill, { backgroundColor: theme.colors.surface }]}
              >
                <Icon source="close" size={16} color={theme.colors.error} />
                <Text variant="labelLarge" style={{ color: theme.colors.error }}>
                  Quitar
                </Text>
              </Pressable>
            </View>
          </View>
        ) : video ? (
          <View style={{ gap: space.sm }}>
            <VideoClip
              uri={video.uri}
              posterUri={video.posterUri}
              path={video.path}
              thumbPath={video.thumbPath}
              duration={video.duration}
              aspect={video.aspect}
              rounded
            />
            <View style={styles.mediaTools}>
              <Pressable
                onPress={onRecordVideo}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Grabar el video de nuevo"
                style={[styles.toolPill, { backgroundColor: theme.colors.primaryContainer }]}
              >
                <Icon source="video-outline" size={16} color={theme.colors.primary} />
                <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                  Grabar de nuevo
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setVideo(null)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Quitar video"
                style={[styles.toolPill, { borderWidth: 1, borderColor: theme.colors.outlineVariant }]}
              >
                <Icon source="close" size={16} color={theme.colors.error} />
                <Text variant="labelLarge" style={{ color: theme.colors.error }}>
                  Quitar
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.mediaChoices}>
            <Pressable
              onPress={() => setChoosing(true)}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Agregar foto"
              style={({ pressed }) => [
                styles.mediaChoice,
                { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
              ]}
            >
              <View style={[styles.addIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon source="camera-plus-outline" size={22} color={theme.colors.primary} />
              </View>
              <Text variant="titleSmall">Foto</Text>
              <Text variant="bodySmall" style={[styles.choiceNote, { color: theme.colors.onSurfaceVariant }]}>
                Sacala o elegila
              </Text>
            </Pressable>
            <Pressable
              onPress={onRecordVideo}
              disabled={saving || preparingVideo || !!audio}
              accessibilityRole="button"
              accessibilityLabel="Grabar video"
              accessibilityState={{ disabled: !!audio }}
              style={({ pressed }) => [
                styles.mediaChoice,
                {
                  borderColor: theme.colors.outline,
                  backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent',
                  opacity: audio ? 0.5 : 1,
                },
              ]}
            >
              <View style={[styles.addIcon, { backgroundColor: theme.colors.secondaryContainer }]}>
                {preparingVideo ? (
                  <ActivityIndicator color={theme.colors.secondary} />
                ) : (
                  <Icon source="video-plus-outline" size={22} color={theme.colors.secondary} />
                )}
              </View>
              <Text variant="titleSmall">Video</Text>
              <Text variant="bodySmall" style={[styles.choiceNote, { color: theme.colors.onSurfaceVariant }]}>
                {audio ? 'Quitá el audio para grabar' : `Hasta ${MAX_VIDEO_SECONDS} s, en el momento`}
              </Text>
            </Pressable>
          </View>
        )}
      </FormSection>

      {/* Audio */}
      <FormSection
        icon="microphone-outline"
        title="Audio"
        right={
          audio || video ? null : (
            <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
              Opcional
            </Text>
          )
        }
      >
        {video ? (
          <View style={[styles.note, { backgroundColor: theme.colors.surfaceVariant }]}>
            <Icon source="volume-high" size={18} color={theme.colors.onSurfaceVariant} />
            <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
              El video ya tiene su sonido.
            </Text>
          </View>
        ) : (
          <AudioRecorderField
            value={audio}
            onChange={(v) => {
              setAudio(v);
              clearError();
            }}
            disabled={saving}
          />
        )}
      </FormSection>

      {/* Dónde y cuándo */}
      <FormSection icon="map-marker-outline" title="Dónde y cuándo">
        <PlaceField
          label="¿Dónde están? (opcional)"
          placeholder="Ej.: Café de la plaza, Playa Brava"
          value={place}
          onChangeText={(v) => {
            setPlace(v);
            setPlaceKind(null);
          }}
          onPick={(p) => setPlaceKind(p.kind || null)}
          maxLength={120}
        />
        <View style={styles.days}>
          <DayStrip days={days} value={day} onChange={setDay} />
        </View>
        <View style={styles.fields}>
          <TimeField label="Hora" value={time} onChange={setTime} />
        </View>
      </FormSection>

      {existing ? (
        <Panel style={{ marginTop: space.xl }}>
          <SettingsRow
            icon="delete-outline"
            title="Borrar entrada"
            description="Se borra para todo el grupo"
            danger
            last
            onPress={saving ? undefined : () => setConfirmDelete(true)}
          />
        </Panel>
      ) : null}

      {existing ? (
        <ConfirmDialog
          visible={confirmDelete}
          title="¿Borrar la entrada?"
          message="Se borra del diario para todo el grupo, con su foto o video, el audio, las reacciones y los comentarios."
          confirmLabel="Borrar"
          busy={deleting}
          onConfirm={onDelete}
          onDismiss={() => setConfirmDelete(false)}
        />
      ) : null}

      <SourceDialog
        visible={choosing}
        onPicked={([f]) => {
          setPicked(f);
          setVideo(null);
          clearError();
        }}
        onDismiss={() => setChoosing(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  days: { marginHorizontal: -space.lg, marginVertical: -space.xs },
  fields: { marginBottom: -12 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md },
  photoTools: { position: 'absolute', right: space.sm, bottom: space.sm, flexDirection: 'row', gap: space.sm },
  photoPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: space.md, borderRadius: radius.pill },
  mediaChoices: { flexDirection: 'row', gap: space.sm },
  mediaChoice: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: space.lg,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  choiceNote: { textAlign: 'center' },
  mediaTools: { flexDirection: 'row', gap: space.sm },
  toolPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: space.md, borderRadius: radius.pill },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  addIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  progress: { height: 6, borderRadius: 3 },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
});
