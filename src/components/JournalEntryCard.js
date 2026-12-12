import React from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { setReaction } from '../services/journalService';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { nextReaction, reactionSummary } from '../utils/journal';
import AudioClip from './AudioClip';
import MemberAvatar from './MemberAvatar';
import Panel from './Panel';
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
export default function JournalEntryCard({ entry, photo, commentCount = 0, time, onPress, onOpenPhoto, onComments }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const author = membersById[entry.authorId];
  const { likes, dislikes, mine } = reactionSummary(entry, user.uid);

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
            {entry.authorId === user.uid ? 'Vos' : (author && author.displayName) || 'Alguien'}
          </Text>
          {entry.place ? (
            <View style={styles.place}>
              <Icon source="map-marker-outline" size={14} color={theme.colors.onSurfaceVariant} />
              <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                {entry.place}
              </Text>
            </View>
          ) : null}
        </View>
        {time ? (
          <View style={[styles.time, { backgroundColor: theme.colors.surfaceVariant }]}>
            <Icon source="clock-outline" size={13} color={theme.colors.onSurfaceVariant} />
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {time}
            </Text>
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
    </Panel>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  place: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, height: 24, borderRadius: radius.pill },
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
