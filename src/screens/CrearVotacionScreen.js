import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, IconButton, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import FormSection from '../components/FormSection';
import ScreenContainer from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { sendPush } from '../services/notificationService';
import { createPoll } from '../services/pollService';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { pollOpenedMessages } from '../utils/notifications';
import { cleanOptions, MAX_OPTIONS, MIN_OPTIONS } from '../utils/polls';

export default function CrearVotacionScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const [question, setQuestion] = useState('');
  const [texts, setTexts] = useState(['', '']);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { field, text }

  const setText = (index, text) => {
    setTexts(texts.map((t, i) => (i === index ? text : t)));
    if (error) setError(null);
  };

  const onSave = async () => {
    setError(null);
    if (!question.trim()) {
      setError({ field: 'question', text: 'Escribí la pregunta (ej: ¿Qué bodega visitamos?).' });
      return;
    }
    const options = cleanOptions(texts);
    if (options.length < MIN_OPTIONS) {
      setError({ field: 'options', text: 'Cargá al menos dos opciones distintas.' });
      return;
    }
    setSaving(true);
    try {
      const pollId = await createPoll(currentTrip.id, user, { question, options });
      // Aviso a todo el grupo (sale apenas haya señal).
      sendPush(pollOpenedMessages({ trip: currentTrip, poll: { question: question.trim() }, pollId, authorId: user.uid, membersById }));
      navigation.goBack();
    } catch (e) {
      setError({ field: null, text: friendlyError(e) });
      setSaving(false);
    }
  };

  const outline = { borderRadius: radius.md };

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
          <Button mode="contained" icon="send" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            Crear y avisar al grupo
          </Button>
        </View>
      }
    >
      <FormSection icon="help-circle-outline" title="La pregunta" style={styles.first}>
        <TextInput
          label="Pregunta"
          mode="outlined"
          value={question}
          onChangeText={(t) => {
            setQuestion(t);
            if (error) setError(null);
          }}
          placeholder="Ej: ¿Qué bodega visitamos?"
          maxLength={200}
          error={!!error && error.field === 'question'}
          outlineStyle={outline}
        />
      </FormSection>

      <FormSection
        icon="format-list-bulleted"
        title="Opciones"
        right={
          <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
            {texts.length}/{MAX_OPTIONS}
          </Text>
        }
      >
        {texts.map((text, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <View key={i} style={styles.optionRow}>
            <View style={[styles.number, { backgroundColor: theme.colors.primaryContainer }]}>
              <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                {i + 1}
              </Text>
            </View>
            <TextInput
              mode="outlined"
              placeholder={i === 0 ? 'Ej: Bodega Zuccardi' : i === 1 ? 'Ej: Bodega Catena' : `Opción ${i + 1}`}
              value={text}
              onChangeText={(t) => setText(i, t)}
              maxLength={100}
              dense
              error={!!error && error.field === 'options' && !text.trim()}
              style={{ flex: 1 }}
              outlineStyle={outline}
            />
            {texts.length > MIN_OPTIONS ? (
              <IconButton
                icon="close"
                size={18}
                onPress={() => setTexts(texts.filter((_, j) => j !== i))}
                accessibilityLabel={`Quitar opción ${i + 1}`}
                style={styles.remove}
              />
            ) : null}
          </View>
        ))}
        {texts.length < MAX_OPTIONS ? (
          <Button mode="contained-tonal" icon="plus" onPress={() => setTexts([...texts, ''])} style={styles.add}>
            Agregar opción
          </Button>
        ) : null}
      </FormSection>

      <View style={[styles.note, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Icon source="bell-ring-outline" size={18} color={theme.colors.onSurfaceVariant} />
        <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
          Le llega un aviso a todo el grupo. Después no se puede cambiar la pregunta ni las opciones, y los votos se ven
          con nombre.
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  number: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  remove: { margin: 0 },
  add: { alignSelf: 'flex-start' },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md, marginTop: space.lg },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
});
