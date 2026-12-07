import React, { useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';
import { Button, Icon, Text, useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { notificationsAllowed, registerDevice, sendTestPush } from '../services/notificationService';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import Panel from './Panel';

// De qué avisa la app (se muestra como chips).
const TOPICS = [
  ['cash-multiple', 'Gastos'],
  ['calendar-clock', 'Cuotas'],
  ['book-open-page-variant-outline', 'Diario'],
];

// Avisos en Ajustes: activarlos en este celular y probar que lleguen.
export default function NotificationSettings() {
  const theme = useTheme();
  const { user } = useAuth();
  const { online } = useConnection();
  const [allowed, setAllowed] = useState(null);
  const [busy, setBusy] = useState(false);

  // Al volver de los ajustes del celular puede haber cambiado el permiso.
  useEffect(() => {
    const check = () =>
      notificationsAllowed()
        .then(setAllowed)
        .catch(() => setAllowed(false));
    check();
    const subscription = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const onEnable = () =>
    run(async () => {
      const ok = await registerDevice(user.uid, { ask: true });
      setAllowed(ok);
      if (!ok) {
        Alert.alert('Avisos desactivados', 'Para recibirlos, activá las notificaciones de Bitácora en los ajustes del celular.');
      }
    });

  const onTest = () =>
    run(async () => {
      await sendTestPush();
      Alert.alert('Enviado', 'En unos segundos te tendría que llegar un aviso de prueba.');
    });

  const on = !!allowed;
  return (
    <Panel>
      <Panel.Content style={{ gap: space.md }}>
        <View style={styles.head}>
          <View
            style={[styles.bubble, { backgroundColor: on ? theme.colors.primaryContainer : theme.colors.surfaceVariant }]}
          >
            <Icon
              source={on ? 'bell-ring-outline' : 'bell-off-outline'}
              size={22}
              color={on ? theme.colors.primary : theme.colors.onSurfaceVariant}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium">{on ? 'Avisos activados' : 'Avisos apagados'}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {on ? 'Te llegan a este celular.' : 'No te enterás de lo que carga el grupo.'}
            </Text>
          </View>
          <View style={[styles.dot, { backgroundColor: on ? theme.colors.success : theme.colors.outline }]} />
        </View>

        <View style={styles.topics}>
          {TOPICS.map(([icon, label]) => (
            <View key={label} style={[styles.topic, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Icon source={icon} size={14} color={theme.colors.onSurfaceVariant} />
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {label}
              </Text>
            </View>
          ))}
        </View>

        {on ? (
          <Button mode="outlined" icon="send-outline" onPress={onTest} disabled={busy || !online}>
            Mandarme un aviso de prueba
          </Button>
        ) : (
          <Button
            mode="contained"
            icon="bell-outline"
            onPress={onEnable}
            disabled={busy || allowed === null}
            contentStyle={{ height: 44 }}
          >
            Activar avisos
          </Button>
        )}
      </Panel.Content>
    </Panel>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bubble: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
});
