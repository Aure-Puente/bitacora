import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Modal, Portal, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { useConnection } from '../context/ConnectionContext';
import { useDownloads } from '../context/DownloadContext';
import { useTrip } from '../context/TripContext';
import { moveFile, updateFile } from '../services/fileService';
import { radius, space } from '../theme/tokens';
import { formatSize, isImage } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import FileThumb from './FileThumb';

// Quién lo ve: [valor, título, ícono, detalle]
const WHO = [
  ['private', 'Solo yo', 'lock-outline', 'Nadie más lo ve'],
  ['group', 'El grupo', 'account-group-outline', 'Lo ven todos'],
];

// Editar un documento propio sin salir de la lista: nombre, quién lo ve y si queda en el celular.
// Cambiar quién lo ve mueve el archivo de carpeta, así que eso necesita internet.
export default function FileEditDialog({ file, visible, onDismiss }) {
  const theme = useTheme();
  const { online } = useConnection();
  const { currentTrip } = useTrip();
  const downloads = useDownloads();

  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState('group');
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(null); // texto de lo que está haciendo
  const [error, setError] = useState('');

  const wasOffline = file ? downloads.isDownloaded(file) : false;

  // Cada vez que se abre arranca con lo que tiene el archivo.
  useEffect(() => {
    if (!visible || !file) return;
    setName(file.name);
    setVisibility(file.visibility === 'private' ? 'private' : 'group');
    setOffline(downloads.isDownloaded(file));
    setBusy(null);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, file && file.id]);

  if (!file) return null;

  const canMove = file.kind === 'documento';
  const cleanName = name.trim();
  const nameChanged = cleanName !== file.name;
  const moved = canMove && visibility !== (file.visibility === 'private' ? 'private' : 'group');
  const offlineChanged = offline !== wasOffline;
  const dirty = nameChanged || moved || offlineChanged;

  const close = () => {
    if (!busy) onDismiss();
  };

  const onSave = async () => {
    if (!cleanName) {
      setError('Ponele un nombre.');
      return;
    }
    if ((moved || (offlineChanged && offline)) && !online) {
      setError(moved ? 'Para cambiar quién lo ve hace falta internet.' : 'Para guardarlo en el celular hace falta internet.');
      return;
    }
    setError('');
    try {
      let current = file;
      // Primero lo que puede fallar (mover): si falla, no se cambió nada.
      if (moved) {
        setBusy(visibility === 'private' ? 'Haciéndolo privado…' : 'Compartiéndolo con el grupo…');
        const paths = await moveFile(currentTrip.id, file, visibility);
        current = { ...file, visibility, ...paths };
      }
      if (nameChanged) {
        setBusy('Guardando…');
        await updateFile(currentTrip.id, file.id, { name: cleanName, bookingId: file.bookingId });
      }
      if (offline && (offlineChanged || (moved && wasOffline))) {
        // Guardado (o vuelto a guardar en su ruta nueva si se movió).
        setBusy('Guardando en el celular…');
        if (await downloads.save([current])) throw new Error('No pudimos guardarlo en el celular. Revisá tu internet.');
      } else if (!offline && wasOffline) {
        downloads.remove(file);
      }
      setBusy(null);
      onDismiss();
    } catch (e) {
      setBusy(null);
      setError(friendlyError(e));
    }
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={close}
        dismissable={!busy}
        contentContainerStyle={[styles.card, { backgroundColor: theme.colors.surface }]}
      >
        {/* Encabezado: la miniatura con el sello del lápiz */}
        <View style={styles.head}>
          <View>
            <FileThumb file={file} size={48} />
            <View style={[styles.badge, { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.surface }]}>
              <Icon source="pencil" size={13} color={theme.colors.primary} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleLarge">Editar documento</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {isImage(file) ? 'Foto' : 'PDF'} · {formatSize(file.size)}
            </Text>
          </View>
        </View>

        <TextInput
          mode="outlined"
          label="Nombre"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (error) setError('');
          }}
          maxLength={120}
          disabled={!!busy}
          error={!!error && !cleanName}
          style={styles.input}
          outlineStyle={{ borderRadius: radius.md }}
          right={name ? <TextInput.Icon icon="close-circle" onPress={() => setName('')} forceTextInputFocus /> : null}
        />

        {/* Quién lo ve (los tickets son siempre del grupo) */}
        {canMove ? (
          <>
            <Text variant="labelLarge" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
              Quién lo ve
            </Text>
            <View style={styles.who}>
              {WHO.map(([value, title, icon, hint]) => {
                const selected = visibility === value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setVisibility(value)}
                    disabled={!!busy}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${title}: ${hint}`}
                    style={[
                      styles.whoCard,
                      selected
                        ? { backgroundColor: theme.colors.primaryContainer, borderColor: theme.colors.primary }
                        : { borderColor: theme.colors.outlineVariant },
                    ]}
                  >
                    <Icon source={icon} size={20} color={selected ? theme.colors.primary : theme.colors.onSurfaceVariant} />
                    <Text
                      variant="titleSmall"
                      style={{ color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurface, marginTop: 6 }}
                    >
                      {title}
                    </Text>
                    <Text variant="bodySmall" style={{ color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
                      {hint}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {/* Guardado en el celular */}
        <Pressable
          onPress={() => setOffline((v) => !v)}
          disabled={!!busy}
          accessibilityRole="switch"
          accessibilityState={{ checked: offline }}
          style={[styles.offline, { backgroundColor: theme.colors.surfaceVariant }]}
        >
          <View style={[styles.bubble, { backgroundColor: offline ? theme.colors.primaryContainer : theme.colors.surface }]}>
            <Icon
              source={offline ? 'cellphone-check' : 'cellphone-arrow-down'}
              size={20}
              color={offline ? theme.colors.primary : theme.colors.onSurfaceVariant}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="titleSmall">Guardado en el celular</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {offline ? 'Lo ves aunque no tengas señal' : 'Solo se ve con internet'}
            </Text>
          </View>
          <Switch value={offline} onValueChange={setOffline} disabled={!!busy} />
        </Pressable>

        {error ? (
          <Animated.View
            entering={FadeInDown.duration(180)}
            exiting={FadeOut.duration(120)}
            style={[styles.error, { backgroundColor: theme.colors.errorContainer }]}
          >
            <Icon source="alert-circle-outline" size={18} color={theme.colors.onErrorContainer} />
            <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
              {error}
            </Text>
          </Animated.View>
        ) : null}

        <View style={styles.actions}>
          <Button
            mode="contained"
            onPress={onSave}
            loading={!!busy}
            disabled={!!busy || !dirty}
            contentStyle={{ height: 48 }}
          >
            {busy || 'Guardar cambios'}
          </Button>
          <Button mode="text" onPress={close} disabled={!!busy}>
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
  input: { marginTop: space.xl },
  label: { marginTop: space.lg, marginBottom: space.sm },
  who: { flexDirection: 'row', gap: space.sm },
  whoCard: { flex: 1, borderRadius: radius.md, borderWidth: 1.5, padding: space.md },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.md,
    padding: space.md,
    marginTop: space.lg,
  },
  bubble: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  error: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md, marginTop: space.lg },
  actions: { marginTop: space.xl, gap: space.sm },
});
