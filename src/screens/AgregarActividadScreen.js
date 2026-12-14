import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Button, Icon, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import PlaceField from '../components/PlaceField';
import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import DayStrip from '../components/DayStrip';
import EmptyState from '../components/EmptyState';
import FormSection from '../components/FormSection';
import Panel from '../components/Panel';
import Pick, { PickRow } from '../components/Pick';
import ScreenContainer from '../components/ScreenContainer';
import SettingsRow from '../components/SettingsRow';
import TimeField from '../components/TimeField';
import { ACTIVITY_STATUS } from '../constants/activityStatus';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import { deleteActivity, saveActivity } from '../services/activityService';
import { sendPush } from '../services/notificationService';
import { activityAddedMessages } from '../utils/notifications';
import { radius, space, textArea } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { insertOrder, normalizeUrl, tripDays } from '../utils/itinerary';
import { placeMapsUrl } from '../utils/places';

const NO_DAY = 'ideas';

// Crea o edita (params.activityId) una actividad.
// Opcionales al crear: params.day, params.title y params.pollId (si viene de una votación).
export default function AgregarActividadScreen({ navigation, route }) {
  const { currentTrip } = useTrip();
  const { activities, loading, error } = useActivities(currentTrip && currentTrip.id);
  const params = route.params || {};
  const existing = params.activityId ? activities.find((a) => a.id === params.activityId) : null;

  // El formulario se arma cuando ya está el dato a editar.
  if (!loading && !error && !(params.activityId && !existing)) {
    return <ActivityForm navigation={navigation} params={params} existing={existing} activities={activities} />;
  }

  return (
    <ScreenContainer>
      <CollectionState loading={loading} error={error} skeleton="form">
        {params.activityId && !existing ? (
          <EmptyState icon="map-marker-off-outline" title="Esta actividad ya no existe" />
        ) : (
          <ActivityForm navigation={navigation} params={params} existing={existing} activities={activities} />
        )}
      </CollectionState>
    </ScreenContainer>
  );
}

function ActivityForm({ navigation, params, existing, activities }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();

  const [title, setTitle] = useState(existing ? existing.title : params.title || '');
  const [day, setDay] = useState((existing ? existing.day : params.day) || null);
  const [time, setTime] = useState(existing ? existing.time : null);
  const [place, setPlace] = useState(existing ? existing.place : '');
  const [mapsUrl, setMapsUrl] = useState(existing ? existing.mapsUrl : '');
  const [notes, setNotes] = useState(existing ? existing.notes : '');
  const [status, setStatus] = useState(existing ? existing.status : 'idea');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { field, text }
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const dayItems = useMemo(() => {
    const days = tripDays(currentTrip.departureAt, currentTrip.returnAt);
    // Si quedó fuera de las fechas del viaje, su día igual aparece en la lista.
    if (existing && existing.day && !days.includes(existing.day)) days.push(existing.day);
    return days;
  }, [currentTrip.departureAt, currentTrip.returnAt, existing]);

  const onSave = async () => {
    setError(null);
    if (!title.trim()) {
      setError({ field: 'title', text: 'Poné qué van a hacer (ej: Bodega Catena).' });
      return;
    }
    const url = normalizeUrl(mapsUrl);
    if (url === null) {
      setError({ field: 'maps', text: 'El link de Maps no es válido. Dejalo vacío para buscar por el lugar.' });
      return;
    }
    // Se reubica solo si es nueva o si cambió de día u hora; si no, conserva el orden manual.
    const keepOrder = existing && existing.day === day && existing.time === time;
    const sameDay = activities.filter((a) => (a.day || null) === day && (!existing || a.id !== existing.id));
    const order = keepOrder ? existing.order : insertOrder(sameDay, time);

    setSaving(true);
    try {
      await saveActivity(
        currentTrip.id,
        user,
        { title, day, time, place, mapsUrl: url, notes, status, order, pollId: params.pollId },
        existing ? existing.id : undefined
      );
      if (!existing) sendPush(activityAddedMessages({ trip: currentTrip, activity: { title: title.trim(), day, time }, authorId: user.uid, membersById }));
      navigation.goBack();
    } catch (e) {
      setError({ field: null, text: friendlyError(e) });
      setSaving(false);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteActivity(currentTrip.id, existing.id);
      setConfirmDelete(false);
      navigation.goBack();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

  const outline = { borderRadius: radius.md };
  const clearError = () => {
    if (error) setError(null);
  };

  return (
    <ScreenContainer
      footer={
        <View style={{ gap: space.md }}>
          {error ? (
            <Animated.View
              key={error.text}
              entering={FadeInDown.duration(220)}
              exiting={FadeOut.duration(150)}
              accessibilityLiveRegion="polite"
              style={[styles.errorCard, { backgroundColor: theme.colors.errorContainer }]}
            >
              <Icon source="alert-circle-outline" size={20} color={theme.colors.onErrorContainer} />
              <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
                {error.text}
              </Text>
            </Animated.View>
          ) : null}
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            {existing ? 'Guardar cambios' : day ? 'Guardar actividad' : 'Guardar idea'}
          </Button>
        </View>
      }
    >
      {/* Qué */}
      <FormSection icon="map-marker-star-outline" title="Qué van a hacer" style={styles.first}>
        <TextInput
          label="Actividad"
          mode="outlined"
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            clearError();
          }}
          placeholder="Ej: Almuerzo en la bodega"
          maxLength={120}
          error={!!error && error.field === 'title'}
          outlineStyle={outline}
        />
        <PickRow edge={space.lg}>
          {ACTIVITY_STATUS.map((s) => (
            <Pick key={s.id} icon={s.icon} label={s.label} selected={status === s.id} onPress={() => setStatus(s.id)} />
          ))}
        </PickRow>
      </FormSection>

      {/* Cuándo */}
      <FormSection
        icon="calendar-clock"
        title="Cuándo"
        right={
          !day ? (
            <Text variant="labelMedium" style={{ color: theme.colors.secondary }}>
              Queda como idea
            </Text>
          ) : null
        }
      >
        <View style={styles.days}>
          <DayStrip
            days={dayItems}
            value={day || NO_DAY}
            onChange={(v) => setDay(v === NO_DAY ? null : v)}
            extra={[{ value: NO_DAY, label: 'Sin día', icon: 'lightbulb-outline' }]}
          />
        </View>
        <View style={styles.fields}>
          <TimeField label="Hora (opcional)" value={time} onChange={setTime} />
        </View>
      </FormSection>

      {/* Dónde */}
      <FormSection icon="map-marker-outline" title="Dónde">
        <PlaceField
          label="Lugar (opcional)"
          value={place}
          onChangeText={setPlace}
          placeholder="Ej: Parque General San Martín"
          maxLength={200}
          outlineStyle={outline}
          onPick={(p) => {
            // Si eligió un lugar de la lista y no había link, se arma uno que apunta justo ahí.
            if (!(mapsUrl || '').trim()) setMapsUrl(placeMapsUrl(p));
          }}
        />
        <TextInput
          label="Link de Maps (opcional)"
          mode="outlined"
          value={mapsUrl}
          onChangeText={(t) => {
            setMapsUrl(t);
            clearError();
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          maxLength={1000}
          error={!!error && error.field === 'maps'}
          left={<TextInput.Icon icon="link-variant" />}
          outlineStyle={outline}
        />
      </FormSection>

      {/* Notas */}
      <FormSection icon="note-text-outline" title="Notas">
        <TextInput
          mode="outlined"
          value={notes}
          onChangeText={setNotes}
          placeholder="Horarios, precios, qué llevar…"
          multiline
          numberOfLines={4}
          maxLength={2000}
          contentStyle={textArea}
          outlineStyle={outline}
        />
      </FormSection>

      {existing ? (
        <Panel style={{ marginTop: space.xl }}>
          <SettingsRow
            icon="delete-outline"
            title="Eliminar actividad"
            description="Se borra para todos"
            danger
            last
            onPress={saving ? undefined : () => setConfirmDelete(true)}
          />
        </Panel>
      ) : null}

      {existing ? (
        <ConfirmDialog
          visible={confirmDelete}
          title="¿Eliminar la actividad?"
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
  days: { marginHorizontal: -space.lg, marginVertical: -space.sm },
  fields: { marginBottom: -12 },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
});
