import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text, useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { useTrip } from '../context/TripContext';
import { radius, space } from '../theme/tokens';
import MemberAvatar from './MemberAvatar';

// Cerrar sesión con confirmación. Uso: const [askLogout, logoutDialog] = useLogout(); askLogout()
export function useLogout() {
  const [visible, setVisible] = useState(false);
  const ask = useCallback(() => setVisible(true), []);
  const dialog = <LogoutDialog visible={visible} onDismiss={() => setVisible(false)} />;
  return [ask, dialog];
}

function LogoutDialog({ visible, onDismiss }) {
  const theme = useTheme();
  const { user, displayName, logout } = useAuth();
  const { hasPending, backups } = useConnection();
  const { membersById } = useTrip();
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const unsynced = hasPending || backups.length > 0;
  const me = { color: theme.colors.primary, ...membersById[user.uid], displayName, photoURL: user.photoURL };

  const onConfirm = async () => {
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
      onDismiss();
    }
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={busy ? undefined : onDismiss}
        dismissable={!busy}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        {/* Encabezado: tu foto (con el sello de salir) al lado de la pregunta */}
        <View style={styles.head}>
          <View>
            <MemberAvatar member={me} size={48} />
            <View style={[styles.badge, { backgroundColor: theme.colors.errorContainer, borderColor: theme.colors.surface }]}>
              <Icon source="logout" size={14} color={theme.colors.error} />
            </View>
          </View>
          <Text variant="titleLarge" style={styles.title}>
            ¿Cerrar sesión?
          </Text>
        </View>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: space.lg }}>
          Salís de la cuenta{' '}
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurface }}>
            {user.email}
          </Text>
          . Tus viajes quedan guardados: volvés a verlos cuando entres de nuevo.
        </Text>

        {unsynced ? (
          <View style={[styles.warning, { backgroundColor: theme.colors.secondaryContainer }]}>
            <Icon source="cloud-upload-outline" size={20} color={theme.colors.onSecondaryContainer} />
            <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onSecondaryContainer }}>
              Tenés cambios sin subir. Quedan en este celular y se envían cuando vuelvas a entrar con esta cuenta.
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            mode="contained"
            buttonColor={theme.colors.error}
            textColor={theme.colors.onError}
            onPress={onConfirm}
            loading={busy}
            disabled={busy}
            contentStyle={{ height: 48 }}
          >
            Cerrar sesión
          </Button>
          <Button mode="text" onPress={onDismiss} disabled={busy}>
            Cancelar
          </Button>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: space.xl, borderRadius: radius.xl, padding: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, marginTop: space.md },
  actions: { marginTop: space.xl, gap: space.sm },
});
