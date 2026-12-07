import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { saveContact } from '../services/contactService';
import { radius, space } from '../theme/tokens';
import { phoneLink } from '../utils/bookings';
import { contactIcon } from '../utils/contacts';
import { friendlyError } from '../utils/firebaseErrors';

// Crear o editar (contact) un contacto útil sin salir de la lista.
// El ícono de arriba cambia según el nombre (hospital, hotel, remís…).
export default function ContactDialog({ contact, visible, onDismiss }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip } = useTrip();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { field, text }

  // Cada vez que se abre arranca con lo del contacto (o vacío).
  useEffect(() => {
    if (!visible) return;
    setName(contact ? contact.name : '');
    setPhone(contact ? contact.phone : '');
    setNote(contact ? contact.note || '' : '');
    setSaving(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, contact && contact.id]);

  const close = () => {
    if (!saving) onDismiss();
  };

  const onSave = async () => {
    if (!name.trim()) {
      setError({ field: 'name', text: 'Ponele un nombre (ej: Hotel Aconcagua).' });
      return;
    }
    if (!phoneLink(phone)) {
      setError({ field: 'phone', text: 'El teléfono no es válido. Usá números, espacios y el + del principio.' });
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveContact(currentTrip.id, user, { name, phone, note }, contact ? contact.id : undefined);
      setSaving(false);
      onDismiss();
    } catch (e) {
      setSaving(false);
      setError({ field: null, text: friendlyError(e) });
    }
  };

  const edit = (setter) => (text) => {
    setter(text);
    if (error) setError(null);
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={close}
        dismissable={!saving}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        <View style={styles.head}>
          <View>
            <View style={[styles.leading, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source={contactIcon(name)} size={24} color={theme.colors.primary} />
            </View>
            <View style={[styles.badge, { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.surface }]}>
              <Icon source={contact ? 'pencil' : 'plus'} size={13} color={theme.colors.primary} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleLarge">{contact ? 'Editar contacto' : 'Nuevo contacto'}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Lo ve todo el grupo
            </Text>
          </View>
        </View>

        <TextInput
          mode="outlined"
          label="Nombre"
          placeholder="Ej: Hospital Central"
          value={name}
          onChangeText={edit(setName)}
          maxLength={100}
          disabled={saving}
          error={error && error.field === 'name'}
          style={styles.first}
          outlineStyle={{ borderRadius: radius.md }}
        />
        <TextInput
          mode="outlined"
          label="Teléfono"
          placeholder="Ej: +54 261 555 1234"
          value={phone}
          onChangeText={edit(setPhone)}
          keyboardType="phone-pad"
          maxLength={40}
          disabled={saving}
          error={error && error.field === 'phone'}
          left={<TextInput.Icon icon="phone-outline" />}
          style={styles.input}
          outlineStyle={{ borderRadius: radius.md }}
        />
        <TextInput
          mode="outlined"
          label="Nota (opcional)"
          placeholder="Ej: atienden las 24 hs"
          value={note}
          onChangeText={edit(setNote)}
          multiline
          maxLength={500}
          disabled={saving}
          style={[styles.input, { maxHeight: 110 }]}
          outlineStyle={{ borderRadius: radius.md }}
        />

        {error ? (
          <Animated.View
            entering={FadeInDown.duration(180)}
            exiting={FadeOut.duration(120)}
            style={[styles.error, { backgroundColor: theme.colors.errorContainer }]}
          >
            <Icon source="alert-circle-outline" size={18} color={theme.colors.onErrorContainer} />
            <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
              {error.text}
            </Text>
          </Animated.View>
        ) : null}

        <View style={styles.actions}>
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 48 }}>
            {contact ? 'Guardar cambios' : 'Guardar contacto'}
          </Button>
          <Button mode="text" onPress={close} disabled={saving}>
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
  first: { marginTop: space.xl },
  input: { marginTop: space.md },
  error: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md, marginTop: space.lg },
  actions: { marginTop: space.xl, gap: space.sm },
});
