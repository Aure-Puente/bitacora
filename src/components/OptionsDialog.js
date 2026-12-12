import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';

// Diálogo para elegir una opción, con el estilo de la app.
// options: [{ value, label, icon?, description? }]. icon (opcional): ícono del encabezado.
export default function OptionsDialog({ visible, title, icon, options, selected, onSelect, onDismiss }) {
  const theme = useTheme();
  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.head}>
          {icon ? (
            <View style={[styles.headIcon, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source={icon} size={22} color={theme.colors.primary} />
            </View>
          ) : null}
          <Text variant="titleLarge" style={{ flex: 1 }}>
            {title}
          </Text>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
          {options.map((o) => {
            const on = o.value === selected;
            return (
              <Pressable
                key={o.value}
                onPress={() => onSelect(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={o.label}
                style={({ pressed }) => [
                  styles.option,
                  on
                    ? { borderColor: theme.colors.primary, borderWidth: 1.5, backgroundColor: theme.colors.primaryContainer }
                    : { borderColor: theme.colors.outlineVariant, borderWidth: 1 },
                  pressed && !on ? { backgroundColor: theme.colors.surfaceVariant } : null,
                ]}
              >
                {o.icon ? (
                  <View style={[styles.optionIcon, { backgroundColor: on ? theme.colors.surface : theme.colors.surfaceVariant }]}>
                    <Icon source={o.icon} size={18} color={on ? theme.colors.primary : theme.colors.onSurfaceVariant} />
                  </View>
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text variant="bodyLarge" numberOfLines={2} style={on ? { color: theme.colors.onPrimaryContainer } : null}>
                    {o.label}
                  </Text>
                  {o.description ? (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                      {o.description}
                    </Text>
                  ) : null}
                </View>
                {on ? <Icon source="check-circle" size={20} color={theme.colors.primary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>

        <Button mode="text" onPress={onDismiss} style={styles.cancel}>
          Cancelar
        </Button>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: space.xl, borderRadius: radius.xl, padding: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  headIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  scroll: { maxHeight: 380, marginTop: space.lg },
  list: { gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, minHeight: 52, paddingVertical: space.sm, borderRadius: radius.md },
  optionIcon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  cancel: { marginTop: space.md },
});
