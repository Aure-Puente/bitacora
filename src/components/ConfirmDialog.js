import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';

// Confirmación con el estilo de la app: a la izquierda del título, lo que se toca (leading:
// una miniatura, un ícono de viaje…) con un sello de la acción; abajo el detalle y los botones.
// danger: botón rojo. busy: muestra que está trabajando y no deja cerrar.
export default function ConfirmDialog({
  visible,
  title,
  message,
  children,
  leading,
  badge = 'delete-outline',
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger = true,
  busy = false,
  onConfirm,
  onDismiss,
}) {
  const theme = useTheme();
  const tone = danger ? theme.colors.error : theme.colors.primary;
  const toneBg = danger ? theme.colors.errorContainer : theme.colors.primaryContainer;
  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={busy ? undefined : onDismiss}
        dismissable={!busy}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        <View style={styles.head}>
          <View>
            {leading || (
              <View style={[styles.leading, { backgroundColor: toneBg }]}>
                <Icon source={badge} size={24} color={tone} />
              </View>
            )}
            {leading ? (
              <View style={[styles.badge, { backgroundColor: toneBg, borderColor: theme.colors.surface }]}>
                <Icon source={badge} size={14} color={tone} />
              </View>
            ) : null}
          </View>
          <Text variant="titleLarge" style={{ flex: 1 }}>
            {title}
          </Text>
        </View>
        {message ? (
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant, marginTop: space.lg }}>
            {message}
          </Text>
        ) : null}
        {children}
        <View style={styles.actions}>
          <Button
            mode="contained"
            buttonColor={tone}
            textColor={danger ? theme.colors.onError : theme.colors.onPrimary}
            onPress={onConfirm}
            loading={busy}
            disabled={busy}
            contentStyle={{ height: 48 }}
          >
            {confirmLabel}
          </Button>
          <Button mode="text" onPress={onDismiss} disabled={busy}>
            {cancelLabel}
          </Button>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: space.xl, borderRadius: radius.xl, padding: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  leading: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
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
  actions: { marginTop: space.xl, gap: space.sm },
});
