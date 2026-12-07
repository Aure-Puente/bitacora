import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Text, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';

import CodeInput from '../components/CodeInput';
import JoinWelcome from '../components/JoinWelcome';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import { useTrip } from '../context/TripContext';
import { radius, space } from '../theme/tokens';
import { extractTripCode, TRIP_CODE_LENGTH } from '../utils/code';
import { friendlyError } from '../utils/firebaseErrors';

const NOT_FOUND = 'Ese código no existe. Revisalo e intentá de nuevo.';

// Error lindo: título corto y qué hacer.
function errorCopy(message) {
  if (message === NOT_FOUND) {
    return {
      icon: 'ticket-outline',
      title: 'Ese código no existe',
      body: 'Revisá que esté bien escrito o pedile a quien armó el viaje que te lo mande de nuevo.',
    };
  }
  if (message === 'paste') {
    return {
      icon: 'content-paste',
      title: 'No encontramos un código',
      body: 'Lo que copiaste no tiene un código de 6 caracteres. Copiá el mensaje de invitación o el código solo.',
    };
  }
  return { icon: 'wifi-alert', title: 'No pudimos unirte', body: message };
}

// Unirse a un viaje con el código de 6 caracteres que comparte quien lo armó.
export default function UnirseViajeScreen({ navigation }) {
  const theme = useTheme();
  const { joinTrip, trips, currentTripId, members } = useTrip();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(null); // { id, already }

  const join = async (value) => {
    if (loading || value.length < TRIP_CODE_LENGTH) return;
    setError('');
    setLoading(true);
    try {
      const before = trips.map((t) => t.id);
      const id = await joinTrip(value);
      setJoined({ id, already: before.includes(id) });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  };

  // Al completar los 6 casilleros se intenta unir solo.
  const onChange = (value) => {
    setError('');
    setCode(value);
    if (value.length === TRIP_CODE_LENGTH && value !== code) join(value);
  };

  const onPaste = async () => {
    const found = extractTripCode(await Clipboard.getStringAsync());
    if (found) onChange(found);
    else setError('paste');
  };

  const enter = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });

  const trip = joined ? trips.find((t) => t.id === joined.id) : null;
  const tripMembers = joined && currentTripId === joined.id ? members : [];
  const copy = error ? errorCopy(error) : null;

  return (
    <ScreenContainer
      footer={
        <Button
          mode="contained"
          onPress={() => join(code)}
          loading={loading}
          disabled={loading || code.length < TRIP_CODE_LENGTH}
          contentStyle={{ height: 52 }}
        >
          {loading ? 'Buscando el viaje…' : 'Unirme al viaje'}
        </Button>
      }
    >
      <View style={styles.hero}>
        <View style={[styles.halo, { backgroundColor: theme.colors.primaryContainer }]} />
        <View style={[styles.badge, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <Icon source="ticket-confirmation-outline" size={34} color={theme.colors.primary} />
        </View>
        <View style={[styles.dot, { backgroundColor: theme.colors.secondary }]} />
      </View>

      <Text variant="headlineMedium" style={styles.center}>
        Sumate a un viaje
      </Text>
      <Text variant="bodyMedium" style={[styles.center, styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
        Ingresá el código de {TRIP_CODE_LENGTH} caracteres que te pasó alguien del grupo.
      </Text>

      <CodeInput value={code} onChange={onChange} error={!!error && error !== 'paste'} disabled={loading} />

      {copy ? (
        <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut.duration(150)}>
          <View style={[styles.error, { backgroundColor: theme.colors.errorContainer }]} accessibilityLiveRegion="polite">
            <View style={[styles.errorIcon, { backgroundColor: theme.colors.surface }]}>
              <Icon source={copy.icon} size={20} color={theme.colors.error} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="titleSmall" style={{ color: theme.colors.onErrorContainer }}>
                {copy.title}
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onErrorContainer, opacity: 0.85, marginTop: 2 }}>
                {copy.body}
              </Text>
            </View>
          </View>
        </Animated.View>
      ) : null}

      <Button mode="text" icon="content-paste" onPress={onPaste} disabled={loading} style={styles.paste}>
        Pegar código
      </Button>

      <Panel style={styles.help}>
        <Panel.Content style={styles.helpRow}>
          <View style={[styles.helpIcon, { backgroundColor: theme.colors.secondaryContainer }]}>
            <Icon source="lightbulb-on-outline" size={20} color={theme.colors.onSecondaryContainer} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleSmall">¿No tenés el código?</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}>
              Quien armó el viaje lo ve en Más → Ajustes y te lo puede mandar por WhatsApp. Si te llegó el mensaje
              entero, copialo y tocá "Pegar código".
            </Text>
          </View>
        </Panel.Content>
      </Panel>

      <JoinWelcome visible={!!joined} trip={trip} members={tripMembers} already={joined && joined.already} onEnter={enter} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', height: 132, marginTop: space.sm },
  halo: { position: 'absolute', width: 120, height: 120, borderRadius: 60, opacity: 0.5 },
  badge: {
    width: 68,
    height: 68,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5, top: 14, right: '32%' },
  center: { textAlign: 'center' },
  subtitle: { marginTop: space.xs, marginBottom: space.xl, paddingHorizontal: space.md },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.lg,
    padding: space.md,
    marginTop: space.lg,
  },
  errorIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  paste: { alignSelf: 'center', marginTop: space.md },
  help: { marginTop: space.xl },
  helpRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  helpIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
