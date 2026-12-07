import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, Snackbar, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';

import BookingBubble from '../components/BookingBubble';
import BookingCard from '../components/BookingCard';
import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useBookings from '../hooks/useBookings';
import useFiles from '../hooks/useFiles';
import { deleteBooking } from '../services/bookingService';
import { gutter, radius, space } from '../theme/tokens';
import { splitBookings } from '../utils/bookings';
import { filesOfBooking } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import { dayDistance, dayKey, formatDayRelative } from '../utils/itinerary';

export default function ListaReservasScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const { files } = useFiles(currentTrip.id, user.uid);
  const { bookings, loading, error } = useBookings(currentTrip.id);
  const [snack, setSnack] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const now = new Date();
  const today = dayKey(now);
  const { upcoming, past } = useMemo(() => splitBookings(bookings, today), [bookings, today]);

  const onCopy = async (code) => {
    await Clipboard.setStringAsync(code);
    setSnack('Código copiado');
  };

  const isDeparture = (b) => currentTrip.departureBookingId === b.id;
  const edit = (b) => navigation.navigate('AgregarReserva', { bookingId: b.id });
  const add = () => navigation.navigate('AgregarReserva');

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteBooking(currentTrip.id, toDelete.id, isDeparture(toDelete));
      setToDelete(null);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setDeleting(false);
    }
  };

  const renderGroup = (group, past) => (
    <View key={group.day} style={styles.group}>
      <View style={styles.dayHead}>
        <Icon source="calendar-blank-outline" size={16} color={theme.colors.onSurfaceVariant} />
        <Text variant="titleSmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {formatDayRelative(group.day, now)}
        </Text>
        {dayDistance(group.day, now) ? (
          <Text variant="bodySmall" style={{ color: theme.colors.outline }}>
            · {dayDistance(group.day, now)}
          </Text>
        ) : null}
      </View>
      {group.items.map((b) => (
        <BookingCard
          key={b.id}
          booking={b}
          past={past}
          isDeparture={isDeparture(b)}
          attachments={filesOfBooking(files, b.id).length}
          onCopy={onCopy}
          onPress={() => edit(b)}
          onEdit={() => edit(b)}
          onDelete={() => setToDelete(b)}
        />
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}>
        <CollectionState loading={loading} error={error} skeleton="cards" count={3}>
          {bookings.length === 0 ? (
            <View>
              <EmptyState
                icon="ticket-confirmation-outline"
                title="Todavía no hay reservas"
                subtitle="Cargá los vuelos, el alojamiento y las excursiones para tener los códigos a mano."
              />
              <Button mode="contained" icon="ticket-confirmation-outline" onPress={add} style={styles.emptyButton} contentStyle={{ height: 52 }}>
                Agregar reserva
              </Button>
            </View>
          ) : (
            <>
              {upcoming.map((g) => renderGroup(g, false))}
              {past.length ? (
                <>
                  <View style={styles.pastHead}>
                    <View style={[styles.rule, { backgroundColor: theme.colors.outlineVariant }]} />
                    <Text variant="labelLarge" style={{ color: theme.colors.outline }}>
                      Ya pasaron
                    </Text>
                    <View style={[styles.rule, { backgroundColor: theme.colors.outlineVariant }]} />
                  </View>
                  {past.map((g) => renderGroup(g, true))}
                </>
              ) : null}
            </>
          )}
        </CollectionState>
      </ScrollView>
      {bookings.length > 0 ? (
        <FAB
          icon="plus"
          label="Reserva"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={add}
        />
      ) : null}
      <ConfirmDialog
        visible={!!toDelete}
        leading={toDelete ? <BookingBubble type={toDelete.type} /> : null}
        title="¿Eliminar la reserva?"
        message={
          toDelete
            ? `"${toDelete.title}" se borra para todo el grupo${isDeparture(toDelete) ? '; la cuenta regresiva deja de seguir este vuelo' : ''}.`
            : ''
        }
        confirmLabel="Eliminar"
        busy={deleting}
        onConfirm={onDelete}
        onDismiss={() => setToDelete(null)}
      />
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={1800}>
        {snack}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingTop: space.sm },
  emptyButton: { marginTop: space.sm },
  group: { gap: space.sm, marginBottom: space.lg },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
  pastHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm, marginBottom: space.md },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, borderRadius: radius.pill },
  fab: { position: 'absolute', right: gutter },
});
