import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text, TextInput, useTheme } from 'react-native-paper';

import { radius, space, textArea } from '../theme/tokens';

// Editar el texto de una entrada del diario. required: si la entrada no tiene foto, audio ni video,
// el texto no puede quedar vacío.
export default function JournalTextDialog({ visible, initial, required, busy, onSave, onDismiss }) {
  const theme = useTheme();
  const [text, setText] = useState(initial || '');

  useEffect(() => {
    if (visible) setText(initial || '');
  }, [visible, initial]);

  const empty = !text.trim();
  const unchanged = text.trim() === (initial || '').trim();

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={busy ? undefined : onDismiss}
        dismissable={!busy}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        <View style={styles.head}>
          <View style={[styles.leading, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon source="pencil-outline" size={24} color={theme.colors.primary} />
          </View>
          <Text variant="titleLarge" style={{ flex: 1 }}>
            Editar texto
          </Text>
        </View>
        <TextInput
          mode="outlined"
          value={text}
          onChangeText={setText}
          placeholder="Contalo como se lo contarías al grupo"
          multiline
          maxLength={2000}
          disabled={busy}
          autoFocus
          contentStyle={textArea}
          style={styles.input}
          outlineStyle={{ borderRadius: radius.md }}
        />
        {required && empty ? (
          <Text variant="bodySmall" style={{ color: theme.colors.error, marginTop: space.sm }}>
            Sin foto ni audio, la entrada necesita texto. Si querés sacarla, borrala.
          </Text>
        ) : null}
        <View style={styles.actions}>
          <Button
            mode="contained"
            onPress={() => onSave(text)}
            loading={busy}
            disabled={busy || unchanged || (required && empty)}
            contentStyle={{ height: 48 }}
          >
            Guardar cambios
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
  leading: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  input: { marginTop: space.xl, maxHeight: 220 },
  actions: { marginTop: space.xl, gap: space.sm },
});
