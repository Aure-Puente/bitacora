import React, { useLayoutEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Text, TextInput, useTheme } from 'react-native-paper';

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
import { space } from '../theme/tokens';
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
    Alert.alert('Borrar comentario', comment.authorId === user.uid ? '¿Querés borrar tu comentario?' : '¿Querés borrar este comentario?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () => deleteComment(currentTrip.id, comment.id).catch((e) => Alert.alert('Ups', friendlyError(e))),
      },
    ]);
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
        <View style={styles.composer}>
          <TextInput
            mode="outlined"
            placeholder="Escribí un comentario"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
            dense
            style={{ flex: 1, maxHeight: 120 }}
          />
          <IconButton
            icon="send"
            mode="contained"
            containerColor={theme.colors.primary}
            iconColor={theme.colors.onPrimary}
            onPress={onSend}
            disabled={sending || !text.trim()}
            accessibilityLabel="Enviar comentario"
          />
        </View>
      }
    >
      <Text variant="labelLarge" style={{ color: theme.colors.primary, marginBottom: space.sm }}>
        {entryTime(entry)}
      </Text>
      <JournalEntryCard
        entry={entry}
        photo={photo}
        commentCount={comments.length}
        onOpenPhoto={() => navigation.navigate('VerArchivo', { fileId: photo.id })}
      />

      <Text variant="titleSmall" style={styles.title}>
        {comments.length ? `Comentarios (${comments.length})` : 'Comentarios'}
      </Text>
      {loadingComments ? <Skeleton variant="list" count={2} padded={false} /> : null}
      {!loadingComments && !comments.length ? (
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Nadie comentó todavía. ¡Sé el primero!
        </Text>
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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: space.xl, marginBottom: space.md },
  comment: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  bubble: { flex: 1, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: 2 },
  bubbleHead: { flexDirection: 'row', alignItems: 'center' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
