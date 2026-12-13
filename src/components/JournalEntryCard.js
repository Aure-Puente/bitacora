import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { deleteJournalEntry, setReaction, updateJournalText } from '../services/journalService';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { nextReaction, reactionSummary } from '../utils/journal';
import AudioClip from './AudioClip';
import ConfirmDialog from './ConfirmDialog';
import JournalTextDialog from './JournalTextDialog';
import MemberAvatar from './MemberAvatar';
import Panel from './Panel';
import RoundButton from './RoundButton';
import StorageImage from './StorageImage';
import VideoClip from './VideoClip';

function Action({ icon, activeIcon, count, active, label, onPress }) {
  const theme = useTheme();
  const color = active ? theme.colors.primary : theme.colors.onSurfaceVariant;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={`${label}: ${count}`}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        active
          ? { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.primaryContainer }
          : { borderColor: theme.colors.outlineVariant },
        pressed ? { opacity: 0.7 } : null,
      ]}
    >
      <Icon source={active ? activeIcon : icon} size={18} color={color} />
      <Text variant="labelLarge" style={{ color }}>
        {count}
      </Text>
    </Pressable>
  );
}

// Una entrada del diario: quién, cuándo y dónde, la foto, el texto, y abajo reacciones y comentarios.
// Quien la escribió la puede editar (solo el texto) o borrar (todo: texto, foto, audio o video y comentarios).
// onDeleted: después de borrarla (por ejemplo, para volver atrás desde el detalle).
export default function JournalEntryCard({ entry, photo, commentCount = 0, time, onPress, onOpenPhoto, onComments, onDeleted }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const author = membersById[entry.authorId];
  const { likes, dislikes, mine } = reactionSummary(entry, user.uid);
  const own = entry.authorId === user.uid;
  const hasMedia = !!(entry.photoFileId || entry.audioPath || entry.videoPath);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const saveText = async (text) => {
    setBusy(true);
    try {
      await updateJournalText(currentTrip.id, entry.id, text);
      setEditing(false);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteJournalEntry(currentTrip.id, entry.id, {
        audio: entry.audioPath,
        video: entry.videoPath ? { path: entry.videoPath, thumbPath: entry.videoThumbPath } : null,
        photo: photo || null,
      });
      setConfirmDelete(false);
      if (onDeleted) onDeleted();
    } catch (e) {
      setBusy(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

  const what = entry.videoPath ? 'el video' : entry.photoFileId ? 'la foto' : entry.audioPath ? 'el audio' : null;
  const sub = [time, entry.place].filter(Boolean).join(' · ');

  const react = (value) =>
    setReaction(currentTrip.id, entry.id, user.uid, nextReaction(mine, value)).catch((e) =>
      Alert.alert('Ups', friendlyError(e))
    );

  return (
    <Panel onPress={onPress}>
      <View style={styles.head}>
        <MemberAvatar member={author} size={32} />
        <View style={{ flex: 1 }}>
          <Text variant="titleSmall" numberOfLines={1}>
            {own ? 'Vos' : (author && author.displayName) || 'Alguien'}
          </Text>
          {sub ? (
            <View style={styles.place}>
              <Icon
                source={entry.place ? 'map-marker-outline' : 'clock-outline'}
                size={14}
                color={theme.colors.onSurfaceVariant}
              />
              <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                {sub}
              </Text>
            </View>
          ) : null}
        </View>
        {own ? (
          <View style={styles.tools}>
            {entry.text ? <RoundButton icon="pencil-outline" label="Editar el texto" onPress={() => setEditing(true)} /> : null}
            <RoundButton icon="trash-can-outline" label="Borrar la entrada" onPress={() => setConfirmDelete(true)} danger />
          </View>
        ) : null}
      </View>
      {photo ? (
        <Pressable onPress={onOpenPhoto} accessibilityRole="imagebutton" accessibilityLabel="Ver foto" style={styles.photoWrap}>
          <StorageImage path={photo.thumbPath} style={styles.photo} />
        </Pressable>
      ) : null}
      {entry.videoPath ? (
        <VideoClip
          path={entry.videoPath}
          thumbPath={entry.videoThumbPath}
          duration={entry.videoDuration}
          aspect={entry.videoAspect}
        />
      ) : null}
      {entry.audioPath ? (
        <View style={[styles.audio, photo ? { marginTop: space.md } : null]}>
          <AudioClip path={entry.audioPath} duration={entry.audioDuration} />
        </View>
      ) : null}
      {entry.text ? (
        <Text variant="bodyLarge" style={styles.text}>
          {entry.text}
        </Text>
      ) : null}
      <View style={[styles.actions, { borderTopColor: theme.colors.outlineVariant }]}>
        <Action icon="thumb-up-outline" activeIcon="thumb-up" label="Me gusta" count={likes} active={mine === 'like'} onPress={() => react('like')} />
        <Action
          icon="thumb-down-outline"
          activeIcon="thumb-down"
          label="No me gusta"
          count={dislikes}
          active={mine === 'dislike'}
          onPress={() => react('dislike')}
        />
        <View style={{ flex: 1 }} />
        <Action icon="comment-outline" activeIcon="comment" label="Comentarios" count={commentCount} onPress={onComments} />
      </View>

      {own ? (
        <>
          <JournalTextDialog
            visible={editing}
            initial={entry.text}
            required={!hasMedia}
            busy={busy}
            onSave={saveText}
            onDismiss={() => setEditing(false)}
          />
          <ConfirmDialog
            visible={confirmDelete}
            title="¿Borrar la entrada?"
            message={`Se borra para todo el grupo: ${[what, entry.text ? 'el texto' : null].filter(Boolean).join(', ')} y los comentarios.`}
            confirmLabel="Borrar"
            busy={busy}
            onConfirm={remove}
            onDismiss={() => setConfirmDelete(false)}
          />
        </>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  place: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tools: { flexDirection: 'row', gap: space.sm },
  photoWrap: {},
  photo: { width: '100%', aspectRatio: 4 / 3 },
  text: { paddingHorizontal: space.md, marginTop: space.md },
  audio: { paddingHorizontal: space.md },
  actions: {
    flexDirection: 'row',
    gap: space.sm,
    padding: space.md,
    paddingTop: space.md,
    marginTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
