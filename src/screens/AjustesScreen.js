import React, { useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';
import {
  Button,
  Divider,
  IconButton,
  List,
  SegmentedButtons,
  Snackbar,
  Switch,
  Text,
  useTheme,
} from 'react-native-paper';
import * as Clipboard from 'expo-clipboard';

import MemberAvatar from '../components/MemberAvatar';
import NotificationSettings from '../components/NotificationSettings';
import ScreenContainer from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { useDownloads } from '../context/DownloadContext';
import { useThemeMode } from '../context/ThemeContext';
import { useTrip } from '../context/TripContext';
import { heading } from '../theme/fonts';
import { formatSize } from '../utils/files';
import Panel from '../components/Panel';

// Ajustes (se abre desde Más): apariencia, avisos, sin conexión y el viaje actual.
export default function AjustesScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { mode, setMode } = useThemeMode();
  const { currentTrip, members } = useTrip();
  const downloads = useDownloads();
  const [snack, setSnack] = useState('');

  const isOwner = currentTrip.ownerId === user.uid;

  const copyCode = async () => {
    await Clipboard.setStringAsync(currentTrip.code);
    setSnack('Código copiado');
  };

  const shareCode = () => {
    Share.share({
      message: `Sumate a nuestro viaje "${currentTrip.name}" en Bitácora con el código: ${currentTrip.code}`,
    }).catch(() => {});
  };

  const onClearDownloads = () => {
    Alert.alert(
      'Borrar del celular',
      downloads.auto
        ? 'Se borran las copias guardadas. Los documentos se vuelven a bajar solos mientras la opción esté activada.'
        : 'Se borran las copias guardadas. Siguen estando en el viaje.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: downloads.clear },
      ]
    );
  };

  return (
    <>
      <ScreenContainer>
        {/* Apariencia */}
        <Text variant="titleMedium" style={[styles.title, { marginTop: 0 }]}>
          Apariencia
        </Text>
        <SegmentedButtons
          value={mode}
          onValueChange={setMode}
          buttons={[
            { value: 'system', label: 'Sistema', icon: 'theme-light-dark' },
            { value: 'light', label: 'Claro', icon: 'white-balance-sunny' },
            { value: 'dark', label: 'Oscuro', icon: 'weather-night' },
          ]}
        />

        {/* Avisos */}
        <Text variant="titleMedium" style={styles.title}>
          Avisos
        </Text>
        <NotificationSettings />

        {/* Sin conexión */}
        <Text variant="titleMedium" style={styles.title}>
          Sin conexión
        </Text>
        <Panel>
          <List.Item
            title="Guardar documentos y reservas"
            description="Los adjuntos se bajan solos para verlos sin internet."
            descriptionNumberOfLines={3}
            right={() => (
              <View style={{ justifyContent: 'center' }}>
                <Switch
                  value={downloads.auto}
                  onValueChange={downloads.setAuto}
                  accessibilityLabel="Guardar documentos y reservas"
                />
              </View>
            )}
          />
          <Divider />
          <List.Item
            title={
              downloads.summary.files === 1
                ? '1 archivo guardado'
                : `${downloads.summary.files} archivos guardados`
            }
            description={downloads.progress ? 'Descargando…' : formatSize(downloads.summary.bytes)}
            right={() =>
              downloads.summary.files ? (
                <Button compact mode="text" onPress={onClearDownloads}>
                  Borrar
                </Button>
              ) : null
            }
          />
        </Panel>

        {/* Viaje actual */}
        <Text variant="titleMedium" style={styles.title}>
          {currentTrip.name}
        </Text>
        <Panel>
          <Panel.Content>
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              Código de invitación
            </Text>
            <View style={styles.codeRow}>
              <Text style={[styles.code, { color: theme.colors.primary }]}>{currentTrip.code}</Text>
              <IconButton icon="content-copy" onPress={copyCode} accessibilityLabel="Copiar código" />
              <IconButton icon="share-variant" onPress={shareCode} accessibilityLabel="Compartir código" />
            </View>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Pasáselo a quien quieras sumar: lo ingresa en "Unirme con un código".
            </Text>
          </Panel.Content>
        </Panel>

        <Text variant="titleMedium" style={styles.title}>
          Integrantes ({members.length})
        </Text>
        <Panel>
          {members.map((m, i) => {
            const id = m.uid || m.id;
            return (
              <View key={id}>
                {i > 0 ? <Divider /> : null}
                <List.Item
                  title={m.displayName + (id === user.uid ? ' (vos)' : '')}
                  description={id === currentTrip.ownerId ? 'Organizó el viaje' : m.email || undefined}
                  left={() => (
                    <View style={{ justifyContent: 'center', marginLeft: 12 }}>
                      <MemberAvatar member={m} size={36} />
                    </View>
                  )}
                />
              </View>
            );
          })}
        </Panel>

        <View style={{ marginTop: 20, gap: 10 }}>
          {isOwner ? (
            <Button
              mode="outlined"
              icon="pencil-outline"
              onPress={() => navigation.navigate('CrearViaje', { editing: true })}
            >
              Editar viaje (fechas, colores, nombre)
            </Button>
          ) : null}
        </View>
      </ScreenContainer>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={1800}>
        {snack}
      </Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 24, marginBottom: 10 },
  codeRow: { flexDirection: 'row', alignItems: 'center' },
  code: { flex: 1, fontFamily: heading, fontSize: 34, letterSpacing: 6 },
});
