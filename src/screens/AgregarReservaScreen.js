import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import BookingBubble from '../components/BookingBubble';
import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import DateTimeField from '../components/DateTimeField';
import EmptyState from '../components/EmptyState';
import FileRow from '../components/FileRow';
import FormSection from '../components/FormSection';
import Panel from '../components/Panel';
import Pick, { PickRow } from '../components/Pick';
import ScreenContainer from '../components/ScreenContainer';
import SettingsRow from '../components/SettingsRow';
import TimeField from '../components/TimeField';
import { BOOKING_TYPES, bookingTypeById } from '../constants/bookingTypes';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useBookings from '../hooks/useBookings';
import useFiles from '../hooks/useFiles';
import { deleteBooking, saveBooking } from '../services/bookingService';
import { sendPush } from '../services/notificationService';
import { bookingAddedMessages } from '../utils/notifications';
import { radius, space, textArea } from '../theme/tokens';
import { bookingDate } from '../utils/bookings';
import { toDate } from '../utils/dates';
import { filesOfBooking } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import { dayKey, dayKeyToDate, normalizeUrl } from '../utils/itinerary';

const EMPTY_FLIGHT = { airline: '', number: '', terminal: '', gate: '' };

// Crea o edita (params.bookingId) una reserva.
export default function AgregarReservaScreen({ navigation, route }) {
  const { currentTrip } = useTrip();
  const { bookings, loading, error } = useBookings(currentTrip && currentTrip.id);
  const bookingId = route.params && route.params.bookingId;
  const existing = bookingId ? bookings.find((b) => b.id === bookingId) : null;

  if (!loading && !error && !(bookingId && !existing)) {
    return <BookingForm navigation={navigation} existing={existing} />;
  }

  return (
    <ScreenContainer>
      <CollectionState loading={loading} error={error} skeleton="form">
        {bookingId && !existing ? (
          <EmptyState icon="ticket-confirmation-outline" title="Esta reserva ya no existe" />
        ) : (
          <BookingForm navigation={navigation} existing={existing} />
        )}
      </CollectionState>
    </ScreenContainer>
  );
}

function BookingForm({ navigation, existing }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();

  const [type, setType] = useState(existing ? existing.type : 'vuelo');
  const [title, setTitle] = useState(existing ? existing.title : '');
  const [code, setCode] = useState(existing ? existing.code : '');
  const [day, setDay] = useState(
    existing ? existing.day : dayKey(currentTrip.departureAt) || dayKey(new Date())
  );
  const [time, setTime] = useState(existing ? existing.time : null);
  const [address, setAddress] = useState(existing ? existing.address : '');
  const [mapsUrl, setMapsUrl] = useState(existing ? existing.mapsUrl : '');
  const [notes, setNotes] = useState(existing ? existing.notes : '');
  const [flight, setFlight] = useState((existing && existing.flight) || EMPTY_FLIGHT);
  const wasDeparture = !!existing && currentTrip.departureBookingId === existing.id;
  const [isDeparture, setIsDeparture] = useState(wasDeparture);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { files } = useFiles(currentTrip.id, user.uid);
  const attachments = existing ? filesOfBooking(files, existing.id) : [];

  const isFlight = type === 'vuelo';
  const typeInfo = bookingTypeById(type);
  const setFlightField = (field) => (text) => setFlight((f) => ({ ...f, [field]: text }));

  const onSave = async () => {
    setError('');
    if (!title.trim()) {
      setError(isFlight ? 'Poné un título (ej: Vuelo de ida).' : 'Poné un título (ej: Hotel Aconcagua).');
      return;
    }
    const url = normalizeUrl(mapsUrl);
    if (url === null) {
      setError('El link de Maps no es válido. Dejalo vacío para buscar por la dirección.');
      return;
    }
    let departure = wasDeparture ? 'unlink' : null;
    if (isFlight && isDeparture) {
      if (!time) {
        setError('Para la cuenta regresiva, cargá la hora del vuelo.');
        return;
      }
      const date = bookingDate(day, time);
      const returnDate = toDate(currentTrip.returnAt);
      if (returnDate && date.getTime() >= returnDate.getTime()) {
        setError('El vuelo de salida tiene que ser antes del regreso del viaje.');
        return;
      }
      departure = { date };
    }
    setSaving(true);
    try {
      await saveBooking(
        currentTrip.id,
        user,
        { type, title, code, day, time, address, mapsUrl: url, notes, flight, departure },
        existing ? existing.id : undefined
      );
      if (!existing) {
        sendPush(
          bookingAddedMessages({
            trip: currentTrip,
            booking: { title: title.trim(), day, time },
            typeLabel: bookingTypeById(type).label,
            authorId: user.uid,
            membersById,
          })
        );
      }
      navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteBooking(currentTrip.id, existing.id, wasDeparture);
      setConfirmDelete(false);
      navigation.goBack();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

  const outline = { borderRadius: radius.md };

  return (
    <ScreenContainer
      footer={
        <View style={{ gap: space.md }}>
          {error ? (
            <Animated.View
              key={error}
              entering={FadeInDown.duration(220)}
              exiting={FadeOut.duration(150)}
              accessibilityLiveRegion="polite"
              style={[styles.errorCard, { backgroundColor: theme.colors.errorContainer }]}
            >
              <Icon source="alert-circle-outline" size={20} color={theme.colors.onErrorContainer} />
              <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
                {error}
              </Text>
            </Animated.View>
          ) : null}
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            {existing ? 'Guardar cambios' : 'Guardar reserva'}
          </Button>
        </View>
      }
    >
      {/* Qué es */}
      <FormSection icon={typeInfo.icon} title="Qué es" style={styles.first}>
        <PickRow edge={space.lg}>
          {BOOKING_TYPES.map((t) => (
            <Pick key={t.id} icon={t.icon} label={t.label} selected={type === t.id} onPress={() => setType(t.id)} />
          ))}
        </PickRow>
        <TextInput
          label="Título"
          mode="outlined"
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            if (error) setError('');
          }}
          placeholder={isFlight ? 'Ej: Vuelo de ida' : 'Ej: Hotel Aconcagua'}
          maxLength={120}
          error={!!error && !title.trim()}
          outlineStyle={outline}
        />
        <TextInput
          label="Código de reserva (opcional)"
          mode="outlined"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={60}
          left={<TextInput.Icon icon="ticket-confirmation-outline" />}
          outlineStyle={outline}
        />
      </FormSection>

      {/* Cuándo */}
      <FormSection icon="calendar-clock" title="Cuándo">
        <View style={styles.fields}>
          <DateTimeField label="Fecha" mode="date" value={dayKeyToDate(day)} onChange={(date) => setDay(dayKey(date))} />
          <TimeField label="Hora local (opcional)" value={time} onChange={setTime} />
        </View>
        {isFlight ? (
          <Pressable
            onPress={() => setIsDeparture((v) => !v)}
            accessibilityRole="switch"
            accessibilityState={{ checked: isDeparture }}
            accessibilityLabel="Es el vuelo de salida"
            style={[
              styles.departure,
              { backgroundColor: isDeparture ? theme.colors.primaryContainer : theme.colors.surfaceVariant },
            ]}
          >
            <View style={[styles.bubble, { backgroundColor: isDeparture ? theme.colors.primary : theme.colors.surface }]}>
              <Icon source="timer-sand" size={20} color={isDeparture ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="titleSmall" style={{ color: isDeparture ? theme.colors.onPrimaryContainer : theme.colors.onSurface }}>
                Es el vuelo de salida
              </Text>
              <Text variant="bodySmall" style={{ color: isDeparture ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
                La cuenta regresiva de Inicio usa su fecha y hora.
              </Text>
            </View>
            <Switch value={isDeparture} onValueChange={setIsDeparture} />
          </Pressable>
        ) : null}
      </FormSection>

      {/* Datos del vuelo */}
      {isFlight ? (
        <FormSection
          icon="airplane-takeoff"
          title="Datos del vuelo"
          right={
            <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
              Opcional
            </Text>
          }
        >
          <TextInput
            label="Aerolínea"
            mode="outlined"
            value={flight.airline}
            onChangeText={setFlightField('airline')}
            placeholder="Ej: Aerolíneas Argentinas"
            maxLength={60}
            outlineStyle={outline}
          />
          <View style={styles.row}>
            {[
              ['number', 'Vuelo', 'AR1234'],
              ['terminal', 'Terminal', 'A'],
              ['gate', 'Puerta', '12'],
            ].map(([field, label, hint]) => (
              <TextInput
                key={field}
                label={label}
                placeholder={hint}
                mode="outlined"
                value={flight[field]}
                onChangeText={setFlightField(field)}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={12}
                style={styles.third}
                outlineStyle={outline}
              />
            ))}
          </View>
        </FormSection>
      ) : null}

      {/* Dónde */}
      <FormSection
        icon="map-marker-outline"
        title="Dónde"
        right={
          <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
            Opcional
          </Text>
        }
      >
        <TextInput
          label={isFlight ? 'Aeropuerto o dirección' : 'Dirección'}
          mode="outlined"
          value={address}
          onChangeText={setAddress}
          placeholder={isFlight ? 'Ej: Aeroparque Jorge Newbery' : 'Ej: San Lorenzo 545, Mendoza'}
          maxLength={200}
          outlineStyle={outline}
        />
        <View>
          <TextInput
            label="Link de Maps"
            mode="outlined"
            value={mapsUrl}
            onChangeText={setMapsUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={1000}
            left={<TextInput.Icon icon="link-variant" />}
            outlineStyle={outline}
          />
          <Text variant="bodySmall" style={[styles.helper, { color: theme.colors.onSurfaceVariant }]}>
            Si no ponés un link, Maps busca por la dirección.
          </Text>
        </View>
      </FormSection>

      {/* Notas */}
      <FormSection
        icon="note-text-outline"
        title="Notas"
        right={
          <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
            Opcional
          </Text>
        }
      >
        <TextInput
          label="Notas"
          mode="outlined"
          value={notes}
          onChangeText={setNotes}
          placeholder="Ej: el check-in es desde las 14 hs"
          multiline
          numberOfLines={4}
          maxLength={2000}
          contentStyle={textArea}
          outlineStyle={outline}
        />
      </FormSection>

      {/* Adjuntos */}
      <FormSection icon="paperclip" title="Adjuntos">
        {existing ? (
          <>
            {attachments.map((f) => (
              <FileRow key={f.id} file={f} navigation={navigation} />
            ))}
            <Button
              mode="contained-tonal"
              icon="paperclip"
              onPress={() => navigation.navigate('SubirArchivo', { bookingId: existing.id })}
              contentStyle={{ height: 44 }}
            >
              Adjuntar foto o PDF
            </Button>
          </>
        ) : (
          <View style={[styles.note, { backgroundColor: theme.colors.surfaceVariant }]}>
            <Icon source="information-outline" size={18} color={theme.colors.onSurfaceVariant} />
            <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
              Después de guardarla vas a poder adjuntarle el voucher, pasajes o fotos.
            </Text>
          </View>
        )}
      </FormSection>

      {existing ? (
        <Panel style={{ marginTop: space.xl }}>
          <SettingsRow
            icon="delete-outline"
            title="Eliminar reserva"
            description={wasDeparture ? 'Se borra para todos; la cuenta regresiva deja de seguir este vuelo' : 'Se borra para todos'}
            danger
            last
            onPress={saving ? undefined : () => setConfirmDelete(true)}
          />
        </Panel>
      ) : null}

      {existing ? (
        <ConfirmDialog
          visible={confirmDelete}
          leading={<BookingBubble type={existing.type} />}
          title="¿Eliminar la reserva?"
          message={`"${existing.title}" se borra para todo el grupo.`}
          confirmLabel="Eliminar"
          busy={deleting}
          onConfirm={onDelete}
          onDismiss={() => setConfirmDelete(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  fields: { marginBottom: -12 },
  departure: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.md, padding: space.md },
  bubble: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
  third: { flex: 1, minWidth: 0 },
  helper: { marginTop: 6, marginLeft: space.xs },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
});
