import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

import useLocalFile from '../hooks/useLocalFile';
import { radius, space } from '../theme/tokens';
import { formatClip } from '../utils/journal';

const BARS = 30;

// Alturas de la "onda" (decorativa): siempre las mismas para el mismo audio.
function waveOf(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return Array.from({ length: BARS }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const wave = Math.sin((i / BARS) * Math.PI); // más alta en el medio
    return 0.25 + 0.75 * (0.35 * wave + 0.65 * ((h % 1000) / 1000));
  });
}

// Barra del audio: botón de play, la onda que se va pintando y la duración.
function ClipBar({ wave, progress, playing, loading, duration, onToggle, compact }) {
  const theme = useTheme();
  const filled = Math.round(progress * BARS);
  return (
    <View style={[styles.bar, compact ? styles.barCompact : null, { backgroundColor: theme.colors.secondaryContainer }]}>
      <Pressable
        onPress={onToggle}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={playing ? 'Pausar audio' : 'Escuchar audio'}
        style={({ pressed }) => [styles.play, { backgroundColor: theme.colors.secondary }, pressed ? { opacity: 0.8 } : null]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={theme.colors.onSecondary} />
        ) : (
          <Icon source={playing ? 'pause' : 'play'} size={22} color={theme.colors.onSecondary} />
        )}
      </Pressable>
      <View style={styles.wave}>
        {wave.map((v, i) => (
          <View
            // eslint-disable-next-line react/no-array-index-key
            key={i}
            style={[
              styles.waveBar,
              {
                height: `${Math.round(v * 100)}%`,
                backgroundColor: i < filled ? theme.colors.secondary : theme.colors.onSecondaryContainer,
                opacity: i < filled ? 1 : 0.3,
              },
            ]}
          />
        ))}
      </View>
      <Text variant="labelMedium" style={[styles.time, { color: theme.colors.onSecondaryContainer }]}>
        {formatClip(duration)}
      </Text>
    </View>
  );
}

// Reproductor ya cargado (uri local). Arranca solo si autoPlay.
function LoadedClip({ uri, wave, duration, autoPlay, compact }) {
  const player = useAudioPlayer({ uri });
  const status = useAudioPlayerStatus(player);
  const started = useRef(false);

  useEffect(() => {
    if (autoPlay && status.isLoaded && !started.current) {
      started.current = true;
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
        .catch(() => {})
        .finally(() => player.play());
    }
  }, [autoPlay, status.isLoaded, player]);

  const total = status.duration ? status.duration * 1000 : duration;
  const ended = status.didJustFinish || (status.duration && status.currentTime >= status.duration - 0.05);
  const progress = total ? Math.min(1, (status.currentTime * 1000) / total) : 0;

  const onToggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (ended) await player.seekTo(0);
    player.play();
  };

  return (
    <ClipBar
      wave={wave}
      progress={ended && !status.playing ? 0 : progress}
      playing={status.playing}
      loading={!status.isLoaded}
      duration={status.playing || status.currentTime ? Math.max(0, total - status.currentTime * 1000) : total}
      onToggle={onToggle}
      compact={compact}
    />
  );
}

// Audio de una entrada del diario.
// path: ruta en Storage (se baja recién al tocar play, y queda guardado). uri: archivo local recién grabado.
export default function AudioClip({ path, uri, duration, compact }) {
  const [wanted, setWanted] = useState(false);
  const wave = useMemo(() => waveOf(path || uri || 'audio'), [path, uri]);
  const local = useLocalFile(wanted && !uri ? path : null);
  const source = uri || local.uri;

  if (source && (uri || wanted)) {
    return <LoadedClip key={source} uri={source} wave={wave} duration={duration} autoPlay={wanted} compact={compact} />;
  }
  return (
    <ClipBar
      wave={wave}
      progress={0}
      playing={false}
      loading={wanted && !local.error}
      duration={duration}
      onToggle={() => setWanted(true)}
      compact={compact}
    />
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, paddingRight: space.md, borderRadius: radius.pill },
  barCompact: { padding: 6 },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  wave: { flex: 1, height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  waveBar: { width: 3, borderRadius: 2 },
  time: { minWidth: 32, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
