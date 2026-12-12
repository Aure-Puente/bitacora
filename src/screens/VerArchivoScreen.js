import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import FileThumb from '../components/FileThumb';
import MemberAvatar from '../components/MemberAvatar';
import RoundButton from '../components/RoundButton';
import ZoomableImage from '../components/ZoomableImage';
import { useAuth } from '../context/AuthContext';
import { useDownloads } from '../context/DownloadContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import useLocalFile from '../hooks/useLocalFile';
import { forgetLocal, shareFile } from '../services/fileCache';
import { deleteFile } from '../services/fileService';
import { formatTime } from '../utils/dates';
import { albumOf } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import { diaryPhotoIds } from '../utils/journal';
import { dayKey, formatDayLong } from '../utils/itinerary';
import { radius, space } from '../theme/tokens';

// Flecha redonda sobre la foto para pasar a la anterior o la siguiente.
function Arrow({ side, onPress }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={side === 'left' ? 'Foto anterior' : 'Foto siguiente'}
      style={({ pressed }) => [
        styles.arrow,
        side === 'left' ? { left: space.md } : { right: space.md },
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { opacity: 0.7 } : null,
      ]}
    >
      <Icon source={side === 'left' ? 'chevron-left' : 'chevron-right'} size={26} color={theme.colors.onSurface} />
    </Pressable>
  );
}

// Visor de imágenes con zoom. Las del álbum se recorren con las flechas.
export default function VerArchivoScreen({ navigation, route }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { files, loading, error } = useFiles(currentTrip && currentTrip.id, user.uid);
  const journal = useJournal(currentTrip && currentTrip.id);
  const [fileId, setFileId] = useState(route.params.fileId);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const downloads = useDownloads();

  const file = files.find((f) => f.id === fileId);
  const { uri, error: downloadError } = useLocalFile(file && file.path);

  // Las fotos del diario se ven solas (sin recorrer el álbum) y se borran desde su entrada.
  const diaryIds = diaryPhotoIds(journal.entries);
  const inDiary = !!file && (file.kind === 'diario' || diaryIds.has(file.id));
  const album = file && file.kind === 'album' && !inDiary ? albumOf(files, diaryIds) : [];
  const index = album.findIndex((f) => f.id === fileId);
  const owner = file && membersById[file.ownerId];
  const kept = !!file && downloads.isDownloaded(file);

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const onDelete = () =>
    run(async () => {
      try {
        await deleteFile(currentTrip.id, file);
      } finally {
        setConfirmDelete(false);
      }
      forgetLocal(file.path);
      forgetLocal(file.thumbPath);
      navigation.goBack();
    });

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <CollectionState loading={loading} error={error} skeleton="detail">
        {!file ? (
          <EmptyState icon="image-off-outline" title="Este archivo ya no existe" />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {uri ? (
                <ZoomableImage key={uri} uri={uri} />
              ) : downloadError ? (
                <EmptyState
                  icon="image-off-outline"
                  title="No pudimos bajar la imagen"
                  subtitle={friendlyError(downloadError)}
                />
              ) : (
                <View style={styles.center}>
                  <ActivityIndicator size="large" />
                </View>
              )}
              {album.length > 1 && index >= 0 ? (
                <>
                  <View style={[styles.counter, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                    <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                      {index + 1} de {album.length}
                    </Text>
                  </View>
                  {index > 0 ? (
                    <Arrow side="left" onPress={() => setFileId(album[index - 1].id)} />
                  ) : null}
                  {index < album.length - 1 ? (
                    <Arrow side="right" onPress={() => setFileId(album[index + 1].id)} />
                  ) : null}
                </>
              ) : null}
            </View>
            <View
              style={[
                styles.footer,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                  paddingBottom: insets.bottom + space.md,
                },
              ]}
            >
              <MemberAvatar member={owner} size={40} />
              <View style={{ flex: 1 }}>
                <Text variant="titleSmall" numberOfLines={1}>
                  {file.kind === 'album' || file.kind === 'diario' ? (owner && owner.displayName) || 'Alguien' : file.name}
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                  {file.createdAt ? `${formatDayLong(dayKey(file.createdAt))} · ${formatTime(file.createdAt)} hs` : 'Subiendo…'}
                </Text>
              </View>
              <View style={styles.tools}>
                <RoundButton
                  icon={kept ? 'cellphone-check' : 'cellphone-arrow-down'}
                  label={kept ? 'Dejar de guardar en el celular' : 'Guardar para ver sin internet'}
                  onPress={
                    busy || !uri
                      ? undefined
                      : () =>
                          run(async () => {
                            if (kept) downloads.remove(file);
                            else if (await downloads.save([file])) throw new Error('No pudimos guardarlo. Revisá tu internet.');
                          })
                  }
                />
                <RoundButton
                  icon="share-variant-outline"
                  label="Compartir"
                  onPress={busy || !uri ? undefined : () => run(() => shareFile(file))}
                />
                {file.ownerId === user.uid && !inDiary ? (
                  <RoundButton
                    icon="trash-can-outline"
                    label="Eliminar"
                    danger
                    onPress={busy ? undefined : () => setConfirmDelete(true)}
                  />
                ) : null}
              </View>
            </View>
          </>
        )}
      </CollectionState>
      {file ? (
        <ConfirmDialog
          visible={confirmDelete}
          leading={<FileThumb file={file} size={48} />}
          title={file.kind === 'album' ? '¿Eliminar esta foto?' : `¿Eliminar "${file.name}"?`}
          message={
            file.visibility === 'group'
              ? 'Se borra para todo el grupo y de los celulares donde estaba guardada. No se puede deshacer.'
              : 'Se borra de la app y de este celular. No se puede deshacer.'
          }
          confirmLabel="Eliminar"
          busy={busy}
          onConfirm={onDelete}
          onDismiss={() => setConfirmDelete(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  tools: { flexDirection: 'row', gap: space.sm },
  counter: {
    position: 'absolute',
    top: space.md,
    alignSelf: 'center',
    paddingHorizontal: space.md,
    height: 28,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    opacity: 0.92,
  },
});
