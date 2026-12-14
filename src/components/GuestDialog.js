import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Modal, Portal, Text, TextInput, useTheme } from 'react-native-paper';

import { brand } from '../theme/colors';
import { radius, space } from '../theme/tokens';
import { cleanGuestName, MAX_GUEST_NAME } from '../utils/guests';
import AvatarPicker from './AvatarPicker';

// Agregar o editar un viajero sin app: nombre y foto opcional.
// guest: el que se edita (o null para uno nuevo). onSave({ name, photoUri, removePhoto }).
export default function GuestDialog({ visible, guest, busy, error, onSave, onDismiss }) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [photoUri, setPhotoUri] = useState(null); // foto nueva, todavía en el celular
  const [removePhoto, setRemovePhoto] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(guest ? guest.displayName || '' : '');
    setPhotoUri(null);
    setRemovePhoto(false);
  }, [visible, guest]);

  const clean = cleanGuestName(name);
  const unchanged = guest && clean === guest.displayName && !photoUri && !removePhoto;
  const preview = {
    displayName: clean,
    photoURL: photoUri || (removePhoto ? null : guest && guest.photoURL) || null,
    color: (guest && guest.color) || brand.primary,
  };

  const onPhoto = (uri) => {
    setPhotoUri(uri);
    setRemovePhoto(!uri);
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={busy ? undefined : onDismiss}
        dismissable={!busy}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        <Text variant="titleLarge" style={styles.title}>
          {guest ? 'Editar viajero' : 'Viajero sin app'}
        </Text>
        <AvatarPicker member={preview} size={88} busy={busy} onChange={onPhoto} badgeBorder={theme.colors.surface} />
        <TextInput
          mode="outlined"
          label="Nombre"
          value={name}
          onChangeText={setName}
          maxLength={MAX_GUEST_NAME}
          disabled={busy}
          autoFocus={!guest}
          autoCapitalize="words"
          returnKeyType="done"
          style={styles.input}
          outlineStyle={{ borderRadius: radius.md }}
        />
        {error ? (
          <Text variant="bodySmall" style={{ color: theme.colors.error, marginTop: space.sm }}>
            {error}
          </Text>
        ) : null}
        <View style={styles.actions}>
          <Button
            mode="contained"
            onPress={() => onSave({ name: clean, photoUri, removePhoto })}
            loading={busy}
            disabled={busy || !clean || unchanged}
            contentStyle={{ height: 48 }}
          >
            {guest ? 'Guardar cambios' : 'Agregar'}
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
  title: { textAlign: 'center', marginBottom: space.lg },
  input: { marginTop: space.xl },
  actions: { marginTop: space.xl, gap: space.sm },
});
