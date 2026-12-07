import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import * as Updates from 'expo-updates';

import { useUploads } from '../context/UploadContext';
import { radius, space } from '../theme/tokens';
import CompassRose from './CompassRose';
import ConfirmDialog from './ConfirmDialog';

const CHECK_EVERY_MS = 30 * 60 * 1000;

// La rosa de los vientos de la app sobre el degradé de la marca.
function AppBadge() {
  const theme = useTheme();
  return (
    <LinearGradient
      colors={[theme.colors.heroStart, theme.colors.heroEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.badge}
    >
      <CompassRose size={28} color={theme.colors.onHero} north={theme.colors.secondary} hole={theme.colors.heroStart} />
    </LinearGradient>
  );
}

// Avisa cuando se bajó una versión nueva (EAS Update) y ofrece reiniciar para usarla.
// Si no se reinicia, se aplica sola la próxima vez que se abra la app.
export default function UpdateNotice() {
  const theme = useTheme();
  const { isUpdatePending } = Updates.useUpdates();
  const { active: uploading } = useUploads();
  const [dismissed, setDismissed] = useState(false);
  const [restarting, setRestarting] = useState(false);

  // Además de al abrir, busca al volver a la app después de un rato.
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return undefined;
    let last = Date.now();
    const subscription = AppState.addEventListener('change', async (status) => {
      if (status !== 'active' || Date.now() - last < CHECK_EVERY_MS) return;
      last = Date.now();
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          await Updates.fetchUpdateAsync();
          setDismissed(false);
        }
      } catch (e) {
        // sin señal: se prueba la próxima vez
      }
    });
    return () => subscription.remove();
  }, []);

  const restart = () => {
    setRestarting(true);
    Updates.reloadAsync().catch(() => setRestarting(false));
  };

  return (
    <ConfirmDialog
      visible={isUpdatePending && !dismissed && !uploading}
      leading={<AppBadge />}
      badge="arrow-down"
      danger={false}
      title="Hay una versión nueva"
      confirmLabel="Reiniciar ahora"
      cancelLabel="Más tarde"
      busy={restarting}
      onConfirm={restart}
      onDismiss={() => setDismissed(true)}
    >
      <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: space.lg }}>
        Bitácora tiene mejoras listas para usar. Se reinicia en un segundo y listo.
      </Text>
      <View style={[styles.note, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Icon source="clock-outline" size={18} color={theme.colors.onSurfaceVariant} />
        <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
          Si elegís más tarde, se aplica sola la próxima vez que abras la app.
        </Text>
      </View>
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  badge: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md, marginTop: space.lg },
});
