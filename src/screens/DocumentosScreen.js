import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import EmptyState from '../components/EmptyState';
import FileRow from '../components/FileRow';
import { useAuth } from '../context/AuthContext';
import { useDownloads } from '../context/DownloadContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import { gutter, radius, space } from '../theme/tokens';
import { documentsOf } from '../utils/files';

// Cada grupo de la lista: [clave, título, ícono, qué es]
const GROUPS = [
  ['private', 'Solo vos', 'lock-outline', 'Nadie más del viaje los ve'],
  ['group', 'Del grupo', 'account-group-outline', 'Los ve todo el viaje'],
  ['ticket', 'Tickets de gastos', 'receipt-text-outline', 'Las fotos de los tickets'],
];

function groupOf(f) {
  if (f.kind === 'ticket') return 'ticket';
  return f.visibility === 'private' ? 'private' : 'group';
}

// Vacío: el estado de siempre, con el botón grande a lo ancho.
function Empty({ onAdd }) {
  return (
    <View>
      <EmptyState
        icon="file-document-outline"
        title="Todavía no hay documentos"
        subtitle="Subí DNI, pasajes, vouchers y seguros. Elegís si los ve el grupo o solo vos."
      />
      <Button mode="contained" icon="upload" onPress={onAdd} style={styles.emptyButton} contentStyle={{ height: 52 }}>
        Subir documento
      </Button>
    </View>
  );
}

export default function DocumentosScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const { isDownloaded } = useDownloads();
  const { files, loading, error } = useFiles(currentTrip.id, user.uid);

  const docs = useMemo(() => documentsOf(files), [files]);
  const sections = GROUPS.map(([key, title, icon, hint]) => ({
    key,
    title,
    icon,
    hint,
    items: docs.filter((f) => groupOf(f) === key),
  })).filter((s) => s.items.length);
  const saved = docs.filter((f) => isDownloaded(f)).length;

  const onAdd = () => navigation.navigate('SubirArchivo');

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}>
        <CollectionState loading={loading} error={error}>
          {docs.length === 0 ? (
            <Empty onAdd={onAdd} />
          ) : (
            <>
              {/* Resumen: cuántos hay de cada uno y cuántos se ven sin señal */}
              <View style={styles.stats}>
                {GROUPS.map(([key, title, icon]) => {
                  const n = docs.filter((f) => groupOf(f) === key).length;
                  return (
                    <View
                      key={key}
                      style={[styles.stat, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
                    >
                      <Icon source={icon} size={18} color={n ? theme.colors.primary : theme.colors.outline} />
                      <Text variant="headlineSmall" style={{ color: n ? theme.colors.onSurface : theme.colors.outline }}>
                        {n}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                        {key === 'ticket' ? 'Tickets' : title}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <View style={[styles.offline, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon
                  source={saved === docs.length ? 'cellphone-check' : 'cloud-download-outline'}
                  size={18}
                  color={theme.colors.onPrimaryContainer}
                />
                <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onPrimaryContainer }}>
                  {saved === docs.length
                    ? 'Todos guardados en el celular: los ves sin señal.'
                    : `${saved} de ${docs.length} guardados en el celular para verlos sin señal.`}
                </Text>
              </View>

              {sections.map((s) => (
                <View key={s.key}>
                  <View style={styles.sectionHead}>
                    <Icon source={s.icon} size={16} color={theme.colors.onSurfaceVariant} />
                    <Text variant="titleSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {s.title}
                    </Text>
                    <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.outline }} numberOfLines={1}>
                      · {s.hint}
                    </Text>
                  </View>
                  <View style={styles.cards}>
                    {s.items.map((f) => (
                      <FileRow key={f.id} file={f} navigation={navigation} />
                    ))}
                  </View>
                </View>
              ))}
            </>
          )}
        </CollectionState>
      </ScrollView>
      {docs.length > 0 ? (
        <FAB
          icon="plus"
          label="Subir"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={onAdd}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingTop: space.sm },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: 2 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md, marginTop: space.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xl, marginBottom: space.sm },
  cards: { gap: space.sm },
  fab: { position: 'absolute', right: gutter },
  emptyButton: { marginTop: space.sm },
});
