import React, { useEffect, useState } from 'react';
import { Alert, AppState, View } from 'react-native';
import { Button, List } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { notificationsAllowed, registerDevice, sendTestPush } from '../services/notificationService';
import { friendlyError } from '../utils/firebaseErrors';
import Panel from './Panel';

// Avisos en Ajustes: activarlos en este celular y probar que lleguen.
export default function NotificationSettings() {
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

  return (
    <Panel>
      <List.Item
        title={allowed ? 'Avisos activados en este celular' : 'Avisos desactivados'}
        description="Gastos nuevos, cuotas avisadas y confirmadas, el recordatorio mensual de cuotas, y entradas y comentarios del diario."
        descriptionNumberOfLines={3}
        left={(props) => <List.Icon {...props} icon={allowed ? 'bell-ring-outline' : 'bell-off-outline'} />}
      />
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 }}>
        {allowed ? (
          <Button mode="text" icon="send-outline" onPress={onTest} disabled={busy || !online}>
            Probar un aviso
          </Button>
        ) : (
          <Button mode="contained-tonal" icon="bell-outline" onPress={onEnable} disabled={busy || allowed === null}>
            Activar avisos
          </Button>
        )}
      </View>
    </Panel>
  );
}
