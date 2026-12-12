import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import { useVideoPlayer, VideoView } from 'expo-video';

import useLocalFile from '../hooks/useLocalFile';
import { radius, space } from '../theme/tokens';
import { formatClip } from '../utils/journal';
import StorageImage from './StorageImage';

// Proporción del recuadro: respeta el video, pero sin que uno vertical ocupe toda la pantalla.
const frameOf = (aspect) => Math.max(0.75, Math.min(aspect || 4 / 3, 16 / 9));

// Reproductor ya cargado: arranca solo, con los controles del sistema (pausa, pantalla completa).
function Player({ uri }) {
  const player = useVideoPlayer({ uri }, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls
      fullscreenOptions={{ enable: true }}
    />
  );
}

// Video corto de una entrada del diario. Se ve la miniatura y se baja recién al tocar play.
// path/thumbPath: en Storage. uri/posterUri: archivos locales (recién grabado, en el formulario).
export default function VideoClip({ path, thumbPath, uri, posterUri, duration, aspect, rounded = false }) {
  const theme = useTheme();
  const [wanted, setWanted] = useState(false);
  const local = useLocalFile(wanted && !uri ? path : null);
  const source = uri || local.uri;
  const playing = wanted && source;

  return (
    <View
      style={[
        styles.frame,
        { aspectRatio: frameOf(aspect), backgroundColor: theme.colors.surfaceVariant },
        rounded ? { borderRadius: radius.md } : null,
      ]}
    >
      {playing ? (
        <Player uri={source} />
      ) : (
        <Pressable
          onPress={() => setWanted(!local.error)}
          accessibilityRole="button"
          accessibilityLabel={`Ver video de ${formatClip(duration)}`}
          style={StyleSheet.absoluteFill}
        >
          {posterUri ? (
            <Image source={{ uri: posterUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : thumbPath ? (
            <StorageImage path={thumbPath} style={StyleSheet.absoluteFill} />
          ) : null}
          <View style={styles.center}>
            <View style={[styles.play, { backgroundColor: theme.colors.secondary }]}>
              {wanted && !local.error ? (
                <ActivityIndicator color={theme.colors.onSecondary} />
              ) : (
                <Icon source={local.error ? 'refresh' : 'play'} size={30} color={theme.colors.onSecondary} />
              )}
            </View>
          </View>
          <View style={[styles.badge, { backgroundColor: theme.colors.surface }]}>
            <Icon source="video-outline" size={14} color={theme.colors.onSurface} />
            <Text variant="labelMedium" style={{ color: theme.colors.onSurface }}>
              {formatClip(duration)}
            </Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', opacity: 0.95 },
  badge: {
    position: 'absolute',
    left: space.sm,
    bottom: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    height: 24,
    borderRadius: radius.pill,
    opacity: 0.92,
  },
});
