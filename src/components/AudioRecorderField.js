import React, { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon, ProgressBar, Text, useTheme } from 'react-native-paper';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { tick } from '../services/haptics';
import { radius, space } from '../theme/tokens';
import { formatClip, MAX_AUDIO_SECONDS } from '../utils/journal';
import AudioClip from './AudioClip';

const LIMIT_MS = MAX_AUDIO_SECONDS * 1000;
const LEVELS = 24;

// Punto rojo que late mientras graba.
function RecDot() {
  const theme = useTheme();
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.35, { duration: 600 }), -1, true);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View style={[styles.recDot, { backgroundColor: theme.colors.error }, style]} />;
}

// Grabar un audio corto (hasta 15 s) para la entrada del diario.
// value: { uri?, path?, duration } | null. onChange(value | null).
export default function AudioRecorderField({ value, onChange, disabled }) {
  const theme = useTheme();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 100);
  const [recording, setRecording] = useState(false);
  const [levels, setLevels] = useState(() => Array(LEVELS).fill(0));
  const stopping = useRef(false);
  const lastDuration = useRef(0);

  // Nivel de la voz (metering en dB, de -60 a 0) para la onda en vivo.
  useEffect(() => {
    if (!recording) return;
    lastDuration.current = state.durationMillis || lastDuration.current;
    const db = typeof state.metering === 'number' ? state.metering : -60;
    const level = Math.max(0.08, Math.min(1, (db + 60) / 60));
    setLevels((l) => [...l.slice(1), level]);
  }, [recording, state.durationMillis, state.metering]);

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
      const duration = Math.min(LIMIT_MS, lastDuration.current || state.durationMillis || 0);
      if (recorder.uri && duration > 300) onChange({ uri: recorder.uri, duration });
    } catch (e) {
      Alert.alert('Ups', 'No pudimos guardar el audio. Probá de nuevo.');
    } finally {
      setRecording(false);
      stopping.current = false;
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    }
  };

  // Se corta solo al llegar al límite.
  useEffect(() => {
    if (recording && state.durationMillis >= LIMIT_MS) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, state.durationMillis]);

  const start = async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Falta el permiso del micrófono',
        'Para grabar audios en el diario, habilitá el micrófono para Bitácora en los ajustes del celular.',
        [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
        ]
      );
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      lastDuration.current = 0;
      setLevels(Array(LEVELS).fill(0));
      recorder.record({ forDuration: MAX_AUDIO_SECONDS + 1 });
      tick();
      setRecording(true);
    } catch (e) {
      Alert.alert('Ups', 'No pudimos empezar a grabar. Probá de nuevo.');
    }
  };

  // Grabando: punto rojo, tiempo, onda en vivo y botón para cortar.
  if (recording) {
    const ms = state.durationMillis || 0;
    return (
      <View style={[styles.box, { backgroundColor: theme.colors.errorContainer }]}>
        <View style={styles.recTop}>
          <RecDot />
          <Text variant="titleSmall" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
            Grabando…
          </Text>
          <Text variant="titleSmall" style={{ color: theme.colors.onErrorContainer, fontVariant: ['tabular-nums'] }}>
            {formatClip(ms)} / {formatClip(LIMIT_MS)}
          </Text>
        </View>
        <View style={styles.levels}>
          {levels.map((l, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <View key={i} style={[styles.level, { height: `${Math.round(l * 100)}%`, backgroundColor: theme.colors.error }]} />
          ))}
        </View>
        <ProgressBar progress={Math.min(1, ms / LIMIT_MS)} color={theme.colors.error} style={styles.progress} />
        <Pressable
          onPress={stop}
          accessibilityRole="button"
          accessibilityLabel="Terminar de grabar"
          style={({ pressed }) => [styles.stop, { backgroundColor: theme.colors.error }, pressed ? { opacity: 0.85 } : null]}
        >
          <Icon source="stop" size={20} color={theme.colors.onError} />
          <Text variant="labelLarge" style={{ color: theme.colors.onError }}>
            Listo
          </Text>
        </Pressable>
      </View>
    );
  }

  // Ya hay audio: se escucha, se regraba o se quita.
  if (value) {
    return (
      <View style={{ gap: space.sm }}>
        <AudioClip path={value.path} uri={value.uri} duration={value.duration} />
        <View style={styles.tools}>
          <Pressable
            onPress={start}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Grabar de nuevo"
            style={[styles.toolPill, { backgroundColor: theme.colors.primaryContainer }]}
          >
            <Icon source="microphone" size={16} color={theme.colors.primary} />
            <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
              Grabar de nuevo
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onChange(null)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Quitar audio"
            style={[styles.toolPill, { borderWidth: 1, borderColor: theme.colors.outlineVariant }]}
          >
            <Icon source="close" size={16} color={theme.colors.error} />
            <Text variant="labelLarge" style={{ color: theme.colors.error }}>
              Quitar
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Sin audio: botón para grabar.
  return (
    <Pressable
      onPress={start}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Grabar audio"
      style={({ pressed }) => [
        styles.empty,
        { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
      ]}
    >
      <View style={[styles.mic, { backgroundColor: theme.colors.secondaryContainer }]}>
        <Icon source="microphone" size={24} color={theme.colors.secondary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="titleSmall">Grabar un audio</Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          Hasta {MAX_AUDIO_SECONDS} segundos: el brindis, el canto, el momento
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, padding: space.md, gap: space.md },
  recTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  recDot: { width: 12, height: 12, borderRadius: 6 },
  levels: { height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  level: { width: 4, borderRadius: 2 },
  progress: { height: 4, borderRadius: 2 },
  stop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 44, borderRadius: radius.pill },
  tools: { flexDirection: 'row', gap: space.sm },
  toolPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: space.md, borderRadius: radius.pill },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  mic: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
