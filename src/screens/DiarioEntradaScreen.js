import React, { useLayoutEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput as NativeInput, View } from 'react-native';
import { Icon, IconButton, Text, useTheme } from 'react-native-paper';

import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import JournalEntryCard from '../components/JournalEntryCard';
import MemberAvatar from '../components/MemberAvatar';
import ScreenContainer from '../components/ScreenContainer';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import useJournalComments from '../hooks/useJournalComments';
import { addComment, deleteComment } from '../services/journalService';
import { sendPush } from '../services/notificationService';
import { radius, space } from '../theme/tokens';
import { formatDate, formatTime } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import { formatDayLong } from '../utils/itinerary';
import { entryTime } from '../utils/journal';
import { journalCommentMessages } from '../utils/notifications';

// Una entrada del diario con sus comentarios. params.entryId
export default function DiarioEntradaScreen({ navigation, route }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { entries, loading } = useJournal(currentTrip.id);
  const { files } = useFiles(currentTrip.id, user.uid);
  const { byEntry, loading: loadingComments } = useJournalComments(currentTrip.id);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const entry = entries.find((e) => e.id === route.params.entryId);
  const comments = (entry && byEntry[entry.id]) || [];
  const photo = entry && entry.photoFileId && files.find((f) => f.id === entry.photoFileId);
  const mine = entry && entry.authorId === user.uid;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: entry ? formatDayLong(entry.day) : 'Diario',
      headerRight: mine
        ? () => (
            <IconButton
              icon="pencil-outline"
              onPress={() => navigation.navigate('EntradaDiario', { entryId: entry.id })}
              accessibilityLabel="Editar entrada"
            />
          )
        : undefined,
    });
  }, [navigation, entry, mine]);

  const onSend = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      await addComment(currentTrip.id, user, entry.id, text);
      sendPush(
        journalCommentMessages({ trip: currentTrip, entry, comments, commenterId: user.uid, text, membersById })
      );
      setText('');
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setSending(false);
    }
  };

  const onLongPress = (comment) => {
    // Borra quien lo escribió o quien escribió la entrada.
    if (comment.authorId !== user.uid && !mine) return;
    setToDelete(comment);
  };

  if (loading) {
    return (
      <ScreenContainer>
        <Skeleton variant="detail" padded={false} />
      </ScreenContainer>
    );
  }
  if (!entry) {
    return (
      <ScreenContainer>
        <EmptyState icon="notebook-remove-outline" title="Esta entrada ya no existe" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      footer={
        <View
          style={[
            styles.composer,
            {
              backgroundColor: theme.colors.surface,
              borderColor: focused ? theme.colors.primary : theme.colors.outlineVariant,
              borderWidth: focused ? 1.5 : 1,
            },
          ]}
        >
          <NativeInput
            placeholder="Escribí un comentario"
            placeholderTextColor={theme.colors.outline}
            selectionColor={theme.colors.primary}
            value={text}
            onChangeText={setText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            multiline
            maxLength={1000}
            accessibilityLabel="Comentario"
            style={[styles.input, theme.fonts.bodyLarge, { color: theme.colors.onSurface }]}
          />
          <Pressable
            onPress={onSend}
            disabled={sending || !text.trim()}
            accessibilityRole="button"
            accessibilityLabel="Enviar comentario"
            style={[styles.send, { backgroundColor: text.trim() ? theme.colors.primary : theme.colors.surfaceVariant }]}
          >
            <Icon source="send" size={18} color={text.trim() ? theme.colors.onPrimary : theme.colors.outline} />
          </Pressable>
        </View>
      }
    >
      <JournalEntryCard
        entry={entry}
        photo={photo}
        time={entryTime(entry)}
        commentCount={comments.length}
        onOpenPhoto={() => navigation.navigate('VerArchivo', { fileId: photo.id })}
      />

      <View style={styles.title}>
        <Icon source="comment-text-multiple-outline" size={18} color={theme.colors.onSurfaceVariant} />
        <Text variant="titleSmall" style={{ flex: 1 }}>
          Comentarios
        </Text>
        {comments.length ? (
          <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
            {comments.length}
          </Text>
        ) : null}
      </View>
      {loadingComments ? <Skeleton variant="list" count={2} padded={false} /> : null}
      {!loadingComments && !comments.length ? (
        <View style={[styles.noComments, { backgroundColor: theme.colors.surfaceVariant }]}>
          <Icon source="comment-outline" size={18} color={theme.colors.onSurfaceVariant} />
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Nadie comentó todavía.
          </Text>
        </View>
      ) : null}
      {comments.map((c) => {
        const author = membersById[c.authorId];
        return (
          <Pressable key={c.id} onLongPress={() => onLongPress(c)} style={styles.comment} accessibilityHint={c.authorId === user.uid || mine ? 'Mantené apretado para borrarlo' : undefined}>
            <MemberAvatar member={author} size={32} />
            <View style={[styles.bubble, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
              <View style={styles.bubbleHead}>
                <Text variant="labelLarge" style={{ flex: 1 }}>
                  {c.authorId === user.uid ? 'Vos' : (author && author.displayName) || 'Alguien'}
                </Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {c.createdAt ? `${formatDate(c.createdAt).slice(0, 5)} ${formatTime(c.createdAt)}` : 'Enviando…'}
                </Text>
              </View>
              <Text variant="bodyMedium">{c.text}</Text>
            </View>
          </Pressable>
        );
      })}
      <ConfirmDialog
        visible={!!toDelete}
        title="¿Borrar el comentario?"
        message={toDelete ? `"${toDelete.text}"` : ''}
        confirmLabel="Borrar"
        onConfirm={() => {
          deleteComment(currentTrip.id, toDelete.id).catch((e) => Alert.alert('Ups', friendlyError(e)));
          setToDelete(null);
        }}
        onDismiss={() => setToDelete(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xl, marginBottom: space.md },
  noComments: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md },
  comment: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  bubble: { flex: 1, borderRadius: radius.md, borderTopLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: 2 },
  bubbleHead: { flexDirection: 'row', alignItems: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    minHeight: 52,
    paddingLeft: space.lg,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 26,
  },
  input: { flex: 1, maxHeight: 120, paddingVertical: 8 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
