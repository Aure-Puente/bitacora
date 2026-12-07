import React, { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import FileThumb from '../components/FileThumb';
import Pick, { PickRow } from '../components/Pick';
import ScreenContainer from '../components/ScreenContainer';
import SettingsRow from '../components/SettingsRow';
import SourceDialog from '../components/SourceDialog';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useBookings from '../hooks/useBookings';
import useFiles from '../hooks/useFiles';
import { forgetLocal } from '../services/fileCache';
import { deleteFile, updateFile, uploadFile } from '../services/fileService';
import { formatDate } from '../utils/dates';
import { baseName, formatSize, isPdf } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import Panel from '../components/Panel';
import { radius, space } from '../theme/tokens';

const WHO = [
  ['private', 'Solo yo', 'lock-outline', 'Nadie más del viaje lo ve'],
  ['group', 'El grupo', 'account-group-outline', 'Lo ven todos; solo vos lo borrás'],
];

// Sube un documento o, con params.fileId, edita uno propio.
// Con params.bookingId queda asociado a esa reserva y arranca visible para el grupo.
export default function SubirArchivoScreen({ navigation, route }) {
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const params = route.params || {};
  const { files, loading, error } = useFiles(currentTrip && currentTrip.id, user.uid);
  const existing = params.fileId ? files.find((f) => f.id === params.fileId) : null;

  if (!loading && !error && !(params.fileId && !existing)) {
    return <FileForm navigation={navigation} existing={existing} initialBookingId={params.bookingId} />;
  }

  return (
    <ScreenContainer>
      <CollectionState loading={loading} error={error} skeleton="form" count={3}>
        {params.fileId && !existing ? (
          <EmptyState icon="file-remove-outline" title="Este archivo ya no existe" />
        ) : (
          <FileForm navigation={navigation} existing={existing} initialBookingId={params.bookingId} />
        )}
      </CollectionState>
    </ScreenContainer>
  );
}

function FileForm({ navigation, existing, initialBookingId }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const { bookings } = useBookings(currentTrip.id);

  const [picked, setPicked] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const [name, setName] = useState(existing ? existing.name : '');
  // Los documentos arrancan privados; los de una reserva, visibles para el grupo.
  const [visibility, setVisibility] = useState(initialBookingId ? 'group' : 'private');
  const [bookingId, setBookingId] = useState((existing ? existing.bookingId : initialBookingId) || null);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isTicket = !!existing && existing.kind === 'ticket';

  const onPicked = ([file]) => {
    setPicked(file);
    setError('');
    if (!name.trim() && isPdf(file)) setName(baseName(file.name));
  };

  const onSave = async () => {
    setError('');
    if (!existing && !picked) {
      setError('Elegí una foto o un PDF.');
      return;
    }
    if (!name.trim()) {
      setError('Poné un nombre (ej: DNI, Voucher del hotel).');
      return;
    }
    setSaving(true);
    try {
      if (existing) {
        await updateFile(currentTrip.id, existing.id, { name, bookingId });
      } else {
        await uploadFile(
          currentTrip.id,
          user,
          picked,
          { kind: 'documento', visibility, name, bookingId },
          setProgress
        );
      }
      navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
      setProgress(0);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteFile(currentTrip.id, existing);
      forgetLocal(existing.path);
      forgetLocal(existing.thumbPath);
      setConfirmDelete(false);
      navigation.goBack();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

  const pdf = picked && isPdf(picked);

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
          {saving && !existing ? (
            <View style={styles.progress}>
              <View style={styles.progressText}>
                <Text variant="labelLarge">{progress > 0 ? 'Subiendo…' : 'Preparando el archivo…'}</Text>
                <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                  {progress > 0 ? `${Math.round(progress * 100)}%` : ''}
                </Text>
              </View>
              <ProgressBar progress={progress} indeterminate={progress === 0} style={styles.bar} />
            </View>
          ) : (
            <Button
              mode="contained"
              icon={existing ? 'check' : 'upload'}
              onPress={onSave}
              disabled={saving}
              loading={saving}
              contentStyle={{ height: 52 }}
            >
              {existing ? 'Guardar cambios' : 'Subir documento'}
            </Button>
          )}
        </View>
      }
    >
      {/* Editando: el archivo, con quién lo ve y cuándo se subió */}
      {existing ? (
        <Panel>
          <View style={styles.existing}>
            <FileThumb file={existing} size={64} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="titleMedium" numberOfLines={2}>
                {existing.name}
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {isPdf(existing) ? 'PDF' : 'Foto'} · {formatSize(existing.size)}
                {existing.createdAt ? ` · ${formatDate(existing.createdAt)}` : ''}
              </Text>
              <View style={[styles.badge, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Icon
                  source={existing.visibility === 'private' ? 'lock-outline' : 'account-group-outline'}
                  size={13}
                  color={theme.colors.onSurfaceVariant}
                />
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {existing.kind === 'ticket' ? 'Ticket de un gasto' : existing.visibility === 'private' ? 'Solo vos' : 'Lo ve el grupo'}
                </Text>
              </View>
            </View>
          </View>
        </Panel>
      ) : null}

      {/* El archivo: zona para tocar, o la vista previa con su botón para cambiarlo */}
      {existing ? null : picked ? (
        <Panel>
          {pdf ? (
            <View style={[styles.pdfPreview, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source="file-pdf-box" size={48} color={theme.colors.primary} />
              <Text variant="titleSmall" style={{ color: theme.colors.onPrimaryContainer }} numberOfLines={2}>
                {picked.name || 'Documento PDF'}
              </Text>
            </View>
          ) : (
            <Image source={{ uri: picked.uri }} style={[styles.preview, { backgroundColor: theme.colors.surfaceVariant }]} resizeMode="contain" />
          )}
          <View style={styles.pickedBar}>
            <Icon source="check-circle" size={18} color={theme.colors.success} />
            <Text variant="bodyMedium" style={{ flex: 1 }}>
              {pdf ? 'PDF listo para subir' : 'Foto lista para subir'}
            </Text>
            <Button compact mode="text" icon="swap-horizontal" onPress={() => setChoosing(true)} disabled={saving}>
              Cambiar
            </Button>
          </View>
        </Panel>
      ) : (
        <Pressable
          onPress={() => setChoosing(true)}
          accessibilityRole="button"
          accessibilityLabel="Elegir una foto o un PDF"
          style={({ pressed }) => [
            styles.drop,
            {
              borderColor: theme.colors.primary,
              backgroundColor: pressed ? theme.colors.primaryContainer : theme.colors.surface,
            },
          ]}
        >
          <View style={[styles.dropIcon, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon source="file-upload-outline" size={28} color={theme.colors.primary} />
          </View>
          <Text variant="titleMedium">Elegí una foto o un PDF</Text>
          <View style={styles.sources}>
            {[
              ['camera-outline', 'Cámara'],
              ['image-outline', 'Galería'],
              ['file-pdf-box', 'PDF'],
            ].map(([icon, label]) => (
              <View key={label} style={styles.source}>
                <Icon source={icon} size={14} color={theme.colors.onSurfaceVariant} />
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="bodySmall" style={{ color: theme.colors.outline }}>
            Hasta 10 MB
          </Text>
        </Pressable>
      )}

      {/* Nombre, con sugerencias */}
      <Text variant="titleSmall" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
        Nombre
      </Text>
      <TextInput
        mode="outlined"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError('');
        }}
        placeholder="Ej: DNI frente"
        maxLength={120}
        left={<TextInput.Icon icon="tag-outline" />}
        style={{ backgroundColor: theme.colors.surface }}
      />

      {/* Quién lo ve: dos tarjetas para elegir */}
      {existing ? null : (
        <>
          <Text variant="titleSmall" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
            ¿Quién lo ve?
          </Text>
          <View style={styles.who}>
            {WHO.map(([value, title, icon, text]) => {
              const selected = visibility === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setVisibility(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${title}. ${text}`}
                  style={[
                    styles.whoCard,
                    {
                      backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surface,
                      borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
                      borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <View style={styles.whoTop}>
                    <Icon source={icon} size={22} color={selected ? theme.colors.primary : theme.colors.onSurfaceVariant} />
                    <Icon
                      source={selected ? 'check-circle' : 'circle-outline'}
                      size={18}
                      color={selected ? theme.colors.primary : theme.colors.outline}
                    />
                  </View>
                  <Text variant="titleSmall" style={{ color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurface }}>
                    {title}
                  </Text>
                  <Text variant="bodySmall" style={{ color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
                    {text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {bookings.length && !isTicket ? (
        <>
          <Text variant="titleSmall" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
            ¿Es de una reserva? (opcional)
          </Text>
          <PickRow style={{ marginTop: space.sm }}>
            <Pick label="Ninguna" selected={!bookingId} onPress={() => setBookingId(null)} />
            {bookings.map((b) => (
              <Pick key={b.id} label={b.title} icon="ticket-confirmation-outline" selected={bookingId === b.id} onPress={() => setBookingId(b.id)} />
            ))}
          </PickRow>
        </>
      ) : null}

      {existing ? (
        <Panel style={{ marginTop: space.xl }}>
          <SettingsRow
            icon="delete-outline"
            title={isTicket ? 'Eliminar ticket' : 'Eliminar documento'}
            description="Se borra para todos y del celular"
            danger
            last
            onPress={saving ? undefined : () => setConfirmDelete(true)}
          />
        </Panel>
      ) : null}

      {existing ? (
        <ConfirmDialog
          visible={confirmDelete}
          leading={<FileThumb file={existing} size={48} />}
          title={`¿Eliminar "${existing.name}"?`}
          message={
            existing.visibility === 'group'
              ? 'Se borra para todo el grupo y de los celulares donde estaba guardado. No se puede deshacer.'
              : 'Se borra de la app y de este celular. No se puede deshacer.'
          }
          confirmLabel="Eliminar"
          busy={deleting}
          onConfirm={onDelete}
          onDismiss={() => setConfirmDelete(false)}
        />
      ) : null}

      <SourceDialog visible={choosing} allowPdf onPicked={onPicked} onDismiss={() => setChoosing(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  drop: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xl,
    paddingHorizontal: space.lg,
  },
  dropIcon: { width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  sources: { flexDirection: 'row', gap: space.lg },
  source: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  preview: { width: '100%', height: 220 },
  pdfPreview: { height: 140, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.lg },
  pickedBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.lg, paddingRight: space.xs, paddingVertical: space.xs },
  label: { marginTop: space.xl, marginBottom: space.sm },
  existing: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  who: { flexDirection: 'row', gap: space.sm },
  whoCard: { flex: 1, borderRadius: radius.md, padding: space.md, gap: 4 },
  whoTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.xs },
  progress: { gap: space.sm, paddingVertical: space.xs },
  progressText: { flexDirection: 'row', justifyContent: 'space-between' },
  bar: { height: 8, borderRadius: 4 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md },
});
