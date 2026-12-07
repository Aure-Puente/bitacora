import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Icon, Text, useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { useDownloads } from '../context/DownloadContext';
import { useTrip } from '../context/TripContext';
import { forgetLocal, openFile } from '../services/fileCache';
import { deleteFile } from '../services/fileService';
import { radius, space } from '../theme/tokens';
import { formatSize, isImage } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import ConfirmDialog from './ConfirmDialog';
import FileEditDialog from './FileEditDialog';
import FileThumb from './FileThumb';
import RoundButton from './RoundButton';

// Tarjeta de un documento o ticket. Las fotos se abren con zoom y los PDF con el visor del celular.
// Abajo del nombre, un botoncito para guardarlo en el celular (o sacarlo).
// Si es tuyo: lápiz (abre la edición acá mismo) y tacho.
export default function FileRow({ file, navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { online } = useConnection();
  const { currentTrip, membersById } = useTrip();
  const downloads = useDownloads();
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const mine = file.ownerId === user.uid;
  const owner = membersById[file.ownerId];
  const pdf = !isImage(file);
  const offline = downloads.isDownloaded(file);
  const who = mine ? 'Vos' : ((owner && owner.displayName) || 'Alguien').split(' ')[0];

  const onOpen = async () => {
    if (!pdf) {
      navigation.navigate('VerArchivo', { fileId: file.id });
      return;
    }
    setOpening(true);
    try {
      await openFile(file);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setOpening(false);
    }
  };

  const toggleOffline = async () => {
    if (offline) {
      downloads.remove(file);
      return;
    }
    if (!online) {
      Alert.alert('Sin conexión', 'Para guardarlo en el celular hace falta internet.');
      return;
    }
    setSaving(true);
    try {
      if (await downloads.save([file])) throw new Error('No pudimos guardarlo. Revisá tu internet.');
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteFile(currentTrip.id, file);
      forgetLocal(file.path);
      forgetLocal(file.thumbPath);
      setConfirmDelete(false);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${file.name}, ${pdf ? 'PDF' : 'foto'}, ${formatSize(file.size)}`}
        android_ripple={{ color: theme.colors.surfaceVariant }}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
          pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
        ]}
      >
        <FileThumb file={file} size={60} />

        <View style={styles.body}>
          <Text variant="titleSmall" numberOfLines={2}>
            {file.name}
          </Text>
          <View style={styles.meta}>
            <Icon source={mine ? 'account-circle-outline' : 'account-outline'} size={13} color={theme.colors.outline} />
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
              {who} · {formatSize(file.size)}
            </Text>
          </View>

          {/* Guardado en el celular: se toca para cambiarlo */}
          <Pressable
            onPress={toggleOffline}
            disabled={saving}
            hitSlop={8}
            accessibilityRole="switch"
            accessibilityState={{ checked: offline, busy: saving }}
            accessibilityLabel={offline ? 'Guardado en el celular. Tocá para sacarlo' : 'Guardar en el celular para verlo sin señal'}
            style={[
              styles.offline,
              offline
                ? { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.primaryContainer }
                : { borderColor: theme.colors.outlineVariant },
            ]}
          >
            {saving ? (
              <ActivityIndicator size={12} />
            ) : (
              <Icon
                source={offline ? 'cellphone-check' : 'cellphone-arrow-down'}
                size={14}
                color={offline ? theme.colors.primary : theme.colors.onSurfaceVariant}
              />
            )}
            <Text variant="labelSmall" style={{ color: offline ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
              {saving ? 'Guardando…' : offline ? 'En el celular' : 'Guardar sin señal'}
            </Text>
          </Pressable>
        </View>

        {opening ? (
          <ActivityIndicator size={18} />
        ) : mine ? (
          <View style={styles.tools}>
            <RoundButton icon="pencil-outline" label={`Editar ${file.name}`} onPress={() => setEditing(true)} />
            <RoundButton icon="trash-can-outline" label={`Borrar ${file.name}`} onPress={() => setConfirmDelete(true)} danger />
          </View>
        ) : (
          <Icon source="chevron-right" size={22} color={theme.colors.outline} />
        )}
      </Pressable>

      {mine ? (
        <>
          <FileEditDialog file={file} visible={editing} onDismiss={() => setEditing(false)} />
          <ConfirmDialog
            visible={confirmDelete}
            title={`¿Borrar ${pdf ? 'el PDF' : 'la foto'}?`}
            message={`"${file.name}" se borra para ${file.visibility === 'private' ? 'vos' : 'todo el grupo'} y no se puede recuperar.`}
            leading={<FileThumb file={file} size={48} />}
            confirmLabel="Borrar"
            busy={deleting}
            onConfirm={onDelete}
            onDismiss={() => setConfirmDelete(false)}
          />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  body: { flex: 1, gap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: -4 },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tools: { gap: space.sm },
});
