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
          style={styles.cover}
        >
          {posterUri ? (
            <Image source={{ uri: posterUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : thumbPath ? (
            <StorageImage path={thumbPath} style={StyleSheet.absoluteFill} />
          ) : null}
          {/* Botón en el medio del cuadro: centrado por el propio Pressable, no por una capa encima. */}
          <View style={[styles.play, { backgroundColor: theme.colors.secondary, borderColor: theme.colors.surface }]}>
            {wanted && !local.error ? (
              <ActivityIndicator color={theme.colors.onSecondary} />
            ) : (
              <Icon source={local.error ? 'refresh' : 'play'} size={32} color={theme.colors.onSecondary} />
            )}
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
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3, // el triángulo del play se ve corrido a la izquierda si no
    elevation: 4,
  },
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
