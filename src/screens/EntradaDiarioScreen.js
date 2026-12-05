import React, { useMemo, useState } from 'react';
import { Alert, Image, StyleSheet, View } from 'react-native';
import { Button, HelperText, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';

import CollectionState from '../components/CollectionState';
import EmptyState from '../components/EmptyState';
import ScreenContainer from '../components/ScreenContainer';
import DayStrip from '../components/DayStrip';
import SourceDialog from '../components/SourceDialog';
import StorageImage from '../components/StorageImage';
import TimeField from '../components/TimeField';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import { uploadFile } from '../services/fileService';
import { deleteJournalEntry, saveJournalEntry } from '../services/journalService';
import { sendPush } from '../services/notificationService';
import { friendlyError } from '../utils/firebaseErrors';
import { dayKey, formatDayShort, tripDays } from '../utils/itinerary';
import { nowTime } from '../utils/journal';
import { journalEntryMessages } from '../utils/notifications';

// Crea (params.day opcional) o edita (params.entryId) una entrada del diario. La foto va al álbum del viaje.
export default function EntradaDiarioScreen({ navigation, route }) {
  const { currentTrip } = useTrip();
  const { entries, loading, error } = useJournal(currentTrip && currentTrip.id);
  const params = route.params || {};
  const existing = params.entryId ? entries.find((e) => e.id === params.entryId) : null;

  if (!loading && !error && !(params.entryId && !existing)) {
    return <EntryForm navigation={navigation} existing={existing} initialDay={params.day} />;
  }

  return (
    <ScreenContainer>
      <CollectionState loading={loading} error={error} skeleton="form">
        {params.entryId && !existing ? (
          <EmptyState icon="notebook-remove-outline" title="Esta entrada ya no existe" />
        ) : (
          <EntryForm navigation={navigation} existing={existing} initialDay={params.day} />
        )}
      </CollectionState>
    </ScreenContainer>
  );
}

function EntryForm({ navigation, existing, initialDay }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { files } = useFiles(currentTrip.id, user.uid);

  const days = useMemo(
    () => tripDays(currentTrip.departureAt, currentTrip.returnAt),
    [currentTrip.departureAt, currentTrip.returnAt]
  );
  // Entrada nueva: hoy si estamos de viaje, y la hora de este momento.
  const today = dayKey(new Date());
  const [day, setDay] = useState((existing ? existing.day : initialDay) || (days.includes(today) ? today : days[0]));
  const [time, setTime] = useState(existing ? existing.time || null : nowTime());
  const [place, setPlace] = useState(existing ? existing.place || '' : '');
  const [text, setText] = useState(existing ? existing.text : '');
  const [photoFileId, setPhotoFileId] = useState(existing ? existing.photoFileId : null);
  const [picked, setPicked] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const photo = photoFileId && files.find((f) => f.id === photoFileId);

  const onSave = async () => {
    setError('');
    if (!text.trim() && !picked && !photoFileId) {
      setError('Escribí algo o agregá una foto.');
      return;
    }
    setSaving(true);
    try {
      let fileId = photoFileId;
      if (picked) {
        fileId = await uploadFile(
          currentTrip.id,
          user,
          picked,
          { kind: 'album', visibility: 'group', name: `Diario ${formatDayShort(day)}` },
          setProgress
        );
      }
      const entry = { day, time, place, text, photoFileId: fileId };
      const id = await saveJournalEntry(currentTrip.id, user, entry, existing ? existing.id : undefined);
      // Solo las entradas nuevas avisan al grupo (editar no molesta a nadie).
      if (!existing) {
        sendPush(journalEntryMessages({ trip: currentTrip, entry, entryId: id, authorId: user.uid, membersById }));
      }
      navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
      setProgress(0);
    }
  };

  const onDelete = () => {
    Alert.alert('Borrar entrada', 'La foto, si tiene, queda en el álbum.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteJournalEntry(currentTrip.id, existing.id);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Ups', friendlyError(e));
          }
        },
      },
    ]);
  };

  return (
    <ScreenContainer
      footer={
        <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
          {existing ? 'Guardar cambios' : 'Guardar'}
        </Button>
      }
    >
      <Text variant="titleSmall" style={styles.label}>
        Día
      </Text>
      <View style={styles.days}>
        <DayStrip days={days} value={day} onChange={setDay} />
      </View>
      <TimeField label="Hora" value={time} onChange={setTime} />
      <TextInput
        label="¿Dónde están? (opcional)"
        placeholder="Ej.: Café de la plaza, Playa Brava"
        mode="outlined"
        value={place}
        onChangeText={setPlace}
        maxLength={120}
        left={<TextInput.Icon icon="map-marker-outline" />}
        style={styles.input}
      />
      <TextInput
        label="¿Qué están haciendo?"
        mode="outlined"
        value={text}
        onChangeText={setText}
        multiline
        numberOfLines={6}
        maxLength={2000}
        style={styles.input}
      />

      {picked ? (
        <Image source={{ uri: picked.uri }} style={styles.photo} resizeMode="cover" />
      ) : photo ? (
        <StorageImage path={photo.thumbPath} style={styles.photo} />
      ) : null}
      <View style={styles.row}>
        <Button mode="outlined" icon="camera-outline" onPress={() => setChoosing(true)} disabled={saving}>
          {picked || photo ? 'Cambiar foto' : 'Agregar foto'}
        </Button>
        {picked || photo ? (
          <Button
            mode="text"
            onPress={() => {
              setPicked(null);
              setPhotoFileId(null);
            }}
            disabled={saving}
          >
            Quitar
          </Button>
        ) : null}
      </View>
      <HelperText type="info" visible>
        La foto también queda en el álbum del viaje. Para subirla hace falta conexión.
      </HelperText>

      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}
      {saving && picked ? <ProgressBar progress={progress} style={styles.progress} /> : null}

      {existing ? (
        <Button
          mode="text"
          textColor={theme.colors.error}
          icon="delete-outline"
          onPress={onDelete}
          disabled={saving}
          style={{ marginTop: 8 }}
        >
          Borrar entrada
        </Button>
      ) : null}

      <SourceDialog visible={choosing} onPicked={([f]) => setPicked(f)} onDismiss={() => setChoosing(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 4 },
  days: { marginHorizontal: -16, marginBottom: 8 },
  input: { marginBottom: 12 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8 },
  progress: { height: 8, borderRadius: 4, marginTop: 8 },
});
