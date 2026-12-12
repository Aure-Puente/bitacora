import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, IconButton, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import MemberAvatar from '../components/MemberAvatar';
import RoundButton from '../components/RoundButton';
import SourceDialog from '../components/SourceDialog';
import StorageImage from '../components/StorageImage';
import { useAuth } from '../context/AuthContext';
import { useDownloads } from '../context/DownloadContext';
import { useTrip } from '../context/TripContext';
import { useUploads } from '../context/UploadContext';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import { exportToFolder } from '../services/fileCache';
import { setAlbumUrl } from '../services/fileService';
import { gutter, radius, space } from '../theme/tokens';
import { albumOf, chunk, groupByDay } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import { diaryPhotoIds } from '../utils/journal';
import { dayKey, formatDayLong, normalizeUrl } from '../utils/itinerary';

const COLUMNS = 3;
const GAP = 4;

// "Hoy", "Ayer" o "Martes 8/12".
function dayTitle(key) {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key === dayKey(now)) return 'Hoy';
  if (key === dayKey(yesterday)) return 'Ayer';
  return formatDayLong(key);
}

// Dominio del link, para mostrarlo corto (photos.google.com).
function hostOf(url) {
  const match = /^https?:\/\/([^/?#]+)/i.exec(url || '');
  return match ? match[1].replace(/^www\./, '') : url;
}

// Avatares encimados de quienes subieron fotos.
function AvatarStack({ members }) {
  const theme = useTheme();
  return (
    <View style={styles.stack}>
      {members.slice(0, 4).map((m, i) => (
        <View
          key={m.uid || m.id}
          style={{ marginLeft: i ? -6 : 0, borderRadius: 14, borderWidth: 2, borderColor: theme.colors.surface }}
        >
          <MemberAvatar member={m} size={24} />
        </View>
      ))}
    </View>
  );
}

// Pastilla de acción de la tarjeta de resumen.
function ActionPill({ icon, label, onPress, disabled, done }) {
  const theme = useTheme();
  const fg = done ? theme.colors.onSurfaceVariant : theme.colors.onPrimaryContainer;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.actionPill,
        { backgroundColor: done ? theme.colors.surfaceVariant : theme.colors.primaryContainer },
        pressed ? { opacity: 0.7 } : null,
      ]}
    >
      <Icon source={icon} size={18} color={done ? theme.colors.success : theme.colors.primary} />
      <Text variant="labelLarge" style={{ color: fg, flexShrink: 1 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

// Aviso de progreso (subida o copia a una carpeta).
function StatusCard({ tone, icon, title, progress, note, onClose }) {
  const theme = useTheme();
  const colors = {
    work: [theme.colors.primaryContainer, theme.colors.primary],
    ok: [theme.colors.primaryContainer, theme.colors.success],
    error: [theme.colors.errorContainer, theme.colors.error],
  }[tone];
  return (
    <View style={[styles.card, styles.status, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <View style={[styles.bubble, { backgroundColor: colors[0] }]}>
        <Icon source={icon} size={20} color={colors[1]} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Text variant="titleSmall">{title}</Text>
        {progress !== undefined ? (
          <ProgressBar progress={progress} color={tone === 'error' ? theme.colors.error : undefined} style={styles.bar} />
        ) : null}
        {note ? (
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {note}
          </Text>
        ) : null}
      </View>
      {onClose ? <IconButton icon="close" size={18} onPress={onClose} accessibilityLabel="Cerrar aviso" style={styles.close} /> : null}
    </View>
  );
}

// Álbum del viaje: fotos compartidas, agrupadas por día, y link a Drive o Google Photos.
export default function AlbumScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { files, loading, error } = useFiles(currentTrip.id, user.uid);
  const journal = useJournal(currentTrip.id);
  const uploads = useUploads();
  const downloads = useDownloads();

  const [choosing, setChoosing] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [confirmExport, setConfirmExport] = useState(false);
  const [exporting, setExporting] = useState(null); // { done, total }

  const photos = useMemo(() => albumOf(files, diaryPhotoIds(journal.entries)), [files, journal.entries]);
  // Lista plana para la grilla: encabezado de cada día y sus filas de fotos.
  const items = useMemo(() => {
    const today = dayKey(new Date());
    return groupByDay(photos, (p) => (p.createdAt ? dayKey(p.createdAt) : null), today).flatMap((g) => [
      { type: 'day', key: `dia-${g.day}`, day: g.day, count: g.photos.length },
      ...chunk(g.photos, COLUMNS).map((row) => ({ type: 'row', key: row[0].id, row })),
    ]);
  }, [photos]);
  const authors = useMemo(() => {
    const ids = [...new Set(photos.map((p) => p.ownerId))];
    return ids.map((id) => membersById[id]).filter(Boolean);
  }, [photos, membersById]);

  const toKeep = photos.filter((f) => !downloads.isDownloaded(f));
  const showUploads = uploads.total > 0 && uploads.tripId === currentTrip.id;

  const onKeep = async () => {
    const failed = await downloads.save(toKeep);
    if (failed) Alert.alert('Faltaron algunas', `${failed} no se pudieron guardar. Probá con mejor señal.`);
  };

  const onPicked = (list) => uploads.enqueue(currentTrip.id, user, list, { kind: 'album', visibility: 'group' });

  const startExport = async () => {
    setConfirmExport(false);
    setExporting({ done: 0, total: photos.length });
    const result = await exportToFolder(photos, (done, total) => setExporting({ done, total }));
    setExporting(null);
    if (!result) return;
    Alert.alert(
      result.failed ? 'Se guardaron algunas' : 'Listo',
      result.failed
        ? `Se copiaron ${result.copied} fotos y ${result.failed} no se pudieron copiar. Probá de nuevo con buena señal.`
        : `Se copiaron ${result.copied} fotos a la carpeta que elegiste.`
    );
  };

  const onOpenLink = () => {
    const url = normalizeUrl(currentTrip.albumUrl);
    if (url) Linking.openURL(url).catch(() => Alert.alert('Ups', 'No pudimos abrir el link.'));
  };

  const keepLabel = downloads.progress
    ? `Bajando ${downloads.progress.done + 1}/${downloads.progress.total}`
    : toKeep.length
      ? 'Sin internet'
      : 'Guardadas';

  const header = (
    <View style={styles.header}>
      {/* Resumen: cuántas fotos, de quiénes y qué se puede hacer con todas */}
      {photos.length ? (
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant, gap: space.md }]}>
          <View style={styles.summaryTop}>
            <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source="image-multiple-outline" size={22} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="titleLarge">
                {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {authors.length === 1 ? 'Subidas por 1 persona' : `Subidas por ${authors.length} personas`}
              </Text>
            </View>
            <AvatarStack members={authors} />
          </View>
          <View style={styles.actionRow}>
            <ActionPill
              icon={toKeep.length ? 'cellphone-arrow-down' : 'cellphone-check'}
              label={keepLabel}
              onPress={onKeep}
              disabled={!toKeep.length || !!downloads.progress}
              done={!toKeep.length}
            />
            <ActionPill
              icon="folder-download-outline"
              label="A la galería"
              onPress={() => setConfirmExport(true)}
              disabled={!!exporting}
            />
          </View>
        </View>
      ) : null}

      {/* Álbum externo (Drive o Google Photos) */}
      <Pressable
        onPress={currentTrip.albumUrl ? onOpenLink : () => setLinkOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={currentTrip.albumUrl ? 'Abrir álbum externo' : 'Agregar link a Drive o Google Photos'}
        android_ripple={{ color: theme.colors.surfaceVariant }}
        style={({ pressed }) => [
          styles.card,
          styles.linkCard,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
          pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
        ]}
      >
        <View style={[styles.bubble, { backgroundColor: theme.colors.secondaryContainer }]}>
          <Icon source="cloud-outline" size={22} color={theme.colors.secondary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="titleSmall">Álbum externo</Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
            {currentTrip.albumUrl ? hostOf(currentTrip.albumUrl) : 'Sumá un link a Drive o Google Photos'}
          </Text>
        </View>
        {currentTrip.albumUrl ? (
          <>
            <RoundButton icon="pencil-outline" label="Cambiar link" onPress={() => setLinkOpen(true)} />
            <Icon source="open-in-new" size={20} color={theme.colors.primary} />
          </>
        ) : (
          <RoundButton icon="plus" label="Agregar link" onPress={() => setLinkOpen(true)} />
        )}
      </Pressable>

      {showUploads ? (
        <StatusCard
          tone={uploads.active ? 'work' : uploads.failed ? 'error' : 'ok'}
          icon={uploads.active ? 'cloud-upload-outline' : uploads.failed ? 'alert-circle-outline' : 'check-circle-outline'}
          title={
            uploads.active
              ? `Subiendo ${uploads.done + 1} de ${uploads.total}…`
              : uploads.failed
                ? `${uploads.failed} de ${uploads.total} no se pudieron subir`
                : uploads.total === 1
                  ? 'Se subió 1 foto'
                  : `Se subieron ${uploads.total} fotos`
          }
          progress={uploads.active ? (uploads.done + uploads.progress) / uploads.total : undefined}
          note={uploads.active ? 'Podés seguir usando la app, pero no la cierres.' : uploads.lastError || null}
          onClose={uploads.active ? undefined : uploads.dismiss}
        />
      ) : null}

      {exporting ? (
        <StatusCard
          tone="work"
          icon="folder-download-outline"
          title={`Copiando ${exporting.done} de ${exporting.total}…`}
          progress={exporting.total ? exporting.done / exporting.total : 0}
        />
      ) : null}
    </View>
  );

  const renderItem = ({ item }) => {
    if (item.type === 'day') {
      return (
        <View style={styles.dayHead}>
          <Text variant="titleSmall" style={{ flex: 1 }}>
            {dayTitle(item.day)}
          </Text>
          <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
            {item.count} {item.count === 1 ? 'foto' : 'fotos'}
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.row}>
        {item.row.map((photo) => (
          <Pressable
            key={photo.id}
            onPress={() => navigation.navigate('VerArchivo', { fileId: photo.id })}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Foto de ${(membersById[photo.ownerId] && membersById[photo.ownerId].displayName) || 'alguien'}`}
            style={({ pressed }) => [styles.cell, { backgroundColor: theme.colors.surfaceVariant }, pressed ? { opacity: 0.8 } : null]}
          >
            <StorageImage path={photo.thumbPath} style={styles.photo} />
            <View style={[styles.owner, { borderColor: theme.colors.surface }]}>
              <MemberAvatar member={membersById[photo.ownerId]} size={22} />
            </View>
          </Pressable>
        ))}
        {Array.from({ length: COLUMNS - item.row.length }, (_, i) => (
          <View key={`vacio-${i}`} style={styles.cellEmpty} />
        ))}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <CollectionState loading={loading} error={error} skeleton="grid" count={3}>
        <FlatList
          data={items}
          keyExtractor={(item) => item.key}
          contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <View>
              <EmptyState
                icon="image-multiple-outline"
                title="Todavía no hay fotos"
                subtitle="Suban acá las mejores fotos del viaje para tenerlas todas juntas."
              />
              <Button mode="contained" icon="plus" onPress={() => setChoosing(true)} contentStyle={{ height: 52 }} style={styles.emptyButton}>
                Agregar fotos
              </Button>
            </View>
          }
          renderItem={renderItem}
        />
      </CollectionState>

      {photos.length > 0 ? (
        <FAB
          icon="image-plus"
          label="Fotos"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={() => setChoosing(true)}
        />
      ) : null}

      <SourceDialog visible={choosing} multiple onPicked={onPicked} onDismiss={() => setChoosing(false)} />
      {linkOpen ? <LinkDialog trip={currentTrip} onDismiss={() => setLinkOpen(false)} /> : null}
      <ConfirmDialog
        visible={confirmExport}
        badge="folder-download-outline"
        danger={false}
        title="Guardar todas en el celular"
        message={
          Platform.OS === 'android'
            ? `Elegí o creá una carpeta (por ejemplo, dentro de Imágenes) y copiamos ahí las ${photos.length} fotos para que aparezcan en tu galería.`
            : `Elegí una carpeta de la app Archivos y copiamos ahí las ${photos.length} fotos.`
        }
        confirmLabel="Elegir carpeta"
        onConfirm={startExport}
        onDismiss={() => setConfirmExport(false)}
      />
    </View>
  );
}

// Link al álbum externo: lo ve todo el grupo; vacío lo quita.
function LinkDialog({ trip, onDismiss }) {
  const theme = useTheme();
  const [url, setUrl] = useState(trip.albumUrl || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (value) => {
    const clean = normalizeUrl(value);
    if (clean === null) {
      setError('El link no es válido. Copialo entero desde Drive o Google Photos.');
      return;
    }
    setSaving(true);
    try {
      await setAlbumUrl(trip.id, clean);
      onDismiss();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <ConfirmDialog
      visible
      badge="cloud-outline"
      danger={false}
      title="Álbum externo"
      message="Pegá el link de una carpeta de Drive o un álbum de Google Photos. Lo ve todo el grupo."
      confirmLabel="Guardar link"
      busy={saving}
      onConfirm={() => save(url)}
      onDismiss={onDismiss}
    >
      <TextInput
        label="Link"
        mode="outlined"
        value={url}
        onChangeText={(t) => {
          setUrl(t);
          if (error) setError('');
        }}
        placeholder="https://photos.app.goo.gl/…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={1000}
        error={!!error}
        left={<TextInput.Icon icon="link-variant" />}
        outlineStyle={{ borderRadius: radius.md }}
        style={{ marginTop: space.lg }}
      />
      {error ? (
        <Text variant="bodySmall" style={{ color: theme.colors.error, marginTop: 6 }}>
          {error}
        </Text>
      ) : null}
      {trip.albumUrl ? (
        <Button mode="text" icon="link-variant-off" textColor={theme.colors.error} onPress={() => save('')} disabled={saving} style={styles.unlink}>
          Quitar link
        </Button>
      ) : null}
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingTop: space.xs },
  header: { gap: space.sm, marginBottom: space.xs },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bubble: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  stack: { flexDirection: 'row', alignItems: 'center' },
  actionRow: { flexDirection: 'row', gap: space.sm },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  linkCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, overflow: 'hidden' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  close: { margin: 0 },
  bar: { height: 6, borderRadius: 3 },
  dayHead: { flexDirection: 'row', alignItems: 'center', marginTop: space.lg, marginBottom: space.sm },
  row: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
  cell: { flex: 1, aspectRatio: 1, borderRadius: radius.sm, overflow: 'hidden' },
  cellEmpty: { flex: 1, aspectRatio: 1 },
  photo: { width: '100%', height: '100%' },
  owner: { position: 'absolute', left: 6, bottom: 6, borderRadius: 13, borderWidth: 2 },
  emptyButton: { marginTop: space.sm },
  unlink: { alignSelf: 'flex-start', marginTop: space.sm, marginLeft: -space.sm },
  fab: { position: 'absolute', right: gutter },
});
