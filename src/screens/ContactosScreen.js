import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import ContactDialog from '../components/ContactDialog';
import EmptyState from '../components/EmptyState';
import RoundButton from '../components/RoundButton';
import { useTrip } from '../context/TripContext';
import useContacts from '../hooks/useContacts';
import { deleteContact } from '../services/contactService';
import { gutter, radius, space } from '../theme/tokens';
import { phoneLink } from '../utils/bookings';
import { contactIcon, prettyPhone } from '../utils/contacts';
import { friendlyError } from '../utils/firebaseErrors';

function call(contact) {
  const link = phoneLink(contact.phone);
  const fail = () => Alert.alert('Ups', `No pudimos llamar al ${contact.phone}.`);
  if (link) Linking.openURL(link).catch(fail);
  else fail();
}

// Ícono del contacto en su burbuja.
function Bubble({ name, size = 48 }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.md,
        backgroundColor: theme.colors.primaryContainer,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon source={contactIcon(name)} size={size * 0.5} color={theme.colors.primary} />
    </View>
  );
}

// Tarjeta de un contacto: tocarla llama. A la derecha, editar y borrar.
function ContactCard({ contact, onEdit, onDelete }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => call(contact)}
      accessibilityRole="button"
      accessibilityLabel={`Llamar a ${contact.name}, ${contact.phone}`}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
      ]}
    >
      <Bubble name={contact.name} />

      <View style={styles.body}>
        <Text variant="titleSmall" numberOfLines={2}>
          {contact.name}
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
          {prettyPhone(contact.phone)}
        </Text>
        {contact.note ? (
          <View style={styles.note}>
            <Icon source="note-text-outline" size={13} color={theme.colors.outline} />
            <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.outline }} numberOfLines={3}>
              {contact.note}
            </Text>
          </View>
        ) : null}
        <View style={[styles.callPill, { backgroundColor: theme.colors.primary }]}>
          <Icon source="phone" size={13} color={theme.colors.onPrimary} />
          <Text variant="labelSmall" style={{ color: theme.colors.onPrimary }}>
            Llamar
          </Text>
        </View>
      </View>

      <View style={styles.tools}>
        <RoundButton icon="pencil-outline" label={`Editar ${contact.name}`} onPress={onEdit} />
        <RoundButton icon="trash-can-outline" label={`Borrar ${contact.name}`} onPress={onDelete} danger />
      </View>
    </Pressable>
  );
}

// Contactos útiles del viaje: se crean, editan y borran desde acá mismo.
export default function ContactosScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { currentTrip } = useTrip();
  const { contacts, loading, error } = useContacts(currentTrip.id);

  // editing: null = cerrado, 'new' = nuevo, o el contacto a editar
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteContact(currentTrip.id, toDelete.id);
      setToDelete(null);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}>
        <CollectionState loading={loading} error={error}>
          {contacts.length === 0 ? (
            <View>
              <EmptyState
                icon="phone-plus-outline"
                title="Todavía no hay contactos"
                subtitle="Guardá el teléfono del alojamiento, las emergencias y el hospital más cercano."
              />
              <Button
                mode="contained"
                icon="phone-plus"
                onPress={() => setEditing('new')}
                style={styles.emptyButton}
                contentStyle={{ height: 52 }}
              >
                Agregar contacto
              </Button>
            </View>
          ) : (
            <>
              <View style={[styles.hint, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon source="gesture-tap" size={18} color={theme.colors.onPrimaryContainer} />
                <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onPrimaryContainer }}>
                  Tocá un contacto para llamarlo. Los ve y los edita todo el grupo.
                </Text>
              </View>
              <View style={styles.cards}>
                {contacts.map((c) => (
                  <ContactCard key={c.id} contact={c} onEdit={() => setEditing(c)} onDelete={() => setToDelete(c)} />
                ))}
              </View>
            </>
          )}
        </CollectionState>
      </ScrollView>

      {contacts.length > 0 ? (
        <FAB
          icon="plus"
          label="Contacto"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={() => setEditing('new')}
        />
      ) : null}

      <ContactDialog
        visible={!!editing}
        contact={editing && editing !== 'new' ? editing : null}
        onDismiss={() => setEditing(null)}
      />
      <ConfirmDialog
        visible={!!toDelete}
        title="¿Borrar el contacto?"
        message={toDelete ? `"${toDelete.name}" se borra para todo el grupo.` : ''}
        leading={toDelete ? <Bubble name={toDelete.name} /> : null}
        confirmLabel="Borrar"
        busy={deleting}
        onConfirm={onDelete}
        onDismiss={() => setToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingTop: space.sm },
  emptyButton: { marginTop: space.sm },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  cards: { gap: space.sm, marginTop: space.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  body: { flex: 1, gap: 4 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: space.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    marginTop: 4,
  },
  tools: { gap: space.sm },
  fab: { position: 'absolute', right: gutter },
});
