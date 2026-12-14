import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput as NativeInput, View } from 'react-native';
import { Icon, ProgressBar, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import SelectorChips from '../components/SelectorChips';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useChecklist from '../hooks/useChecklist';
import { tick } from '../services/haptics';
import { addChecklistItems, deleteChecklistItem, setChecklistItemDone } from '../services/checklistService';
import { gutter, radius, space } from '../theme/tokens';
import { itemsOfList, progressOf } from '../utils/checklist';
import { friendlyError } from '../utils/firebaseErrors';

const SHARED = 'shared';
const showError = (e) => Alert.alert('Ups', friendlyError(e));

// Círculo para tildar: vacío o lleno con la tilde.
function CheckCircle({ done, disabled }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.check,
        done
          ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
          : { borderColor: disabled ? theme.colors.outlineVariant : theme.colors.outline },
      ]}
    >
      {done ? <Icon source="check" size={16} color={theme.colors.onPrimary} /> : null}
    </View>
  );
}

// Un renglón de la lista: se toca para tildar; la cruz lo quita.
function ItemRow({ item, first, canEdit, doneByLabel, onToggle, onDelete }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, !first ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.outlineVariant } : null]}>
      <Pressable
        onPress={canEdit ? onToggle : undefined}
        disabled={!canEdit}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!item.done, disabled: !canEdit }}
        accessibilityLabel={item.text}
        android_ripple={{ color: theme.colors.surfaceVariant }}
        style={styles.rowMain}
      >
        <CheckCircle done={!!item.done} disabled={!canEdit} />
        <View style={{ flex: 1 }}>
          <Text
            variant="bodyLarge"
            numberOfLines={2}
            style={item.done ? { color: theme.colors.onSurfaceVariant, textDecorationLine: 'line-through' } : null}
          >
            {item.text}
          </Text>
          {doneByLabel ? (
            <Text variant="bodySmall" style={{ color: theme.colors.outline }}>
              {doneByLabel}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {canEdit ? (
        <Pressable
          onPress={onDelete}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${item.text}`}
          style={({ pressed }) => [styles.remove, pressed ? { backgroundColor: theme.colors.errorContainer } : null]}
        >
          {({ pressed }) => <Icon source="close" size={18} color={pressed ? theme.colors.error : theme.colors.outline} />}
        </Pressable>
      ) : null}
    </View>
  );
}

// Equipaje: lista compartida (la editan todos) y una personal por integrante
// (el grupo la ve, pero solo la edita su dueño).
export default function EquipajeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, appMembers: members, membersById } = useTrip();
  const tripId = currentTrip.id;
  const { items, loading, error } = useChecklist(tripId);

  const [listId, setListId] = useState(user.uid);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const idOf = (m) => m.uid || m.id;
  const firstName = (uid) => ((membersById[uid] && membersById[uid].displayName) || 'Alguien').split(' ')[0];

  const list = useMemo(() => itemsOfList(items, listId), [items, listId]);
  const pending = list.filter((i) => !i.done);
  const packed = list.filter((i) => i.done);
  const { done, total, ratio } = progressOf(list);
  const canEdit = listId === SHARED || listId === user.uid;
  const mine = listId === user.uid;

  const selectorItems = [
    { value: SHARED, label: 'Compartida', icon: 'account-group-outline' },
    { value: user.uid, label: 'La mía', member: membersById[user.uid] },
    ...members
      .filter((m) => idOf(m) !== user.uid)
      .map((m) => ({ value: idOf(m), label: firstName(idOf(m)), member: m })),
  ];

  const onAdd = () => {
    if (!text.trim()) return;
    addChecklistItems(tripId, user, listId, [text]).catch(showError);
    setText('');
  };

  const onToggle = (item) => {
    tick();
    setChecklistItemDone(tripId, item.id, !item.done, user.uid).catch(showError);
  };

  const onDelete = () => {
    deleteChecklistItem(tripId, toDelete.id).catch(showError);
    setToDelete(null);
  };

  // En la compartida se ve quién tildó cada cosa.
  const doneByLabel = (item) =>
    item.scope === SHARED && item.done && item.doneBy
      ? item.doneBy === user.uid
        ? 'Lo tildaste vos'
        : `Lo tildó ${firstName(item.doneBy)}`
      : null;

  const renderList = (rows) => (
    <View style={[styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      {rows.map((item, i) => (
        <ItemRow
          key={item.id}
          item={item}
          first={i === 0}
          canEdit={canEdit}
          doneByLabel={doneByLabel(item)}
          onToggle={() => onToggle(item)}
          onDelete={() => setToDelete(item)}
        />
      ))}
    </View>
  );

  const head = (icon, title, count) => (
    <View style={styles.head}>
      <Icon source={icon} size={16} color={theme.colors.onSurfaceVariant} />
      <Text variant="titleSmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
        {title}
      </Text>
      <Text variant="labelMedium" style={{ color: theme.colors.outline }}>
        {count}
      </Text>
    </View>
  );

  const owner = listId === SHARED ? null : membersById[listId];
  const whose = listId === SHARED ? 'Lista compartida' : mine ? 'Tu lista' : `Lista de ${firstName(listId)}`;
  const scopeNote =
    listId === SHARED ? 'La editan todos' : mine ? 'El grupo la ve, solo vos la cambiás' : 'Solo la puede cambiar su dueño';

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SelectorChips items={selectorItems} value={listId} onChange={setListId} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <CollectionState loading={loading} error={error}>
          {/* Resumen: de quién es, qué tan armada está */}
          <View style={[styles.summary, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
            <View style={styles.summaryTop}>
              <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon
                  source={owner ? 'bag-suitcase-outline' : 'account-group-outline'}
                  size={22}
                  color={theme.colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium">{whose}</Text>
                <View style={styles.scope}>
                  <Icon source={canEdit ? 'pencil-outline' : 'eye-outline'} size={13} color={theme.colors.onSurfaceVariant} />
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                    {scopeNote}
                  </Text>
                </View>
              </View>
              <Text variant="headlineSmall" style={{ color: total && done === total ? theme.colors.primary : theme.colors.onSurface }}>
                {done}
                <Text variant="titleSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  /{total}
                </Text>
              </Text>
            </View>
            <ProgressBar progress={ratio} style={styles.bar} />
            {total && done === total ? (
              <Text variant="labelMedium" style={{ color: theme.colors.primary }}>
                ¡Valija lista!
              </Text>
            ) : null}
          </View>

          {/* Agregar: campo redondeado y botón al lado */}
          {canEdit ? (
            <View
              style={[
                styles.add,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: focused ? theme.colors.primary : theme.colors.outlineVariant,
                  borderWidth: focused ? 1.5 : 1,
                },
              ]}
            >
              <Icon source="plus-circle-outline" size={20} color={focused ? theme.colors.primary : theme.colors.outline} />
              <NativeInput
                value={text}
                onChangeText={setText}
                onSubmitEditing={onAdd}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                submitBehavior="submit"
                returnKeyType="done"
                maxLength={100}
                placeholder={listId === SHARED ? 'Agregar algo para el grupo' : 'Agregar algo para llevar'}
                placeholderTextColor={theme.colors.outline}
                selectionColor={theme.colors.primary}
                accessibilityLabel="Agregar a la lista"
                style={[styles.input, theme.fonts.bodyLarge, { color: theme.colors.onSurface }]}
              />
              <Pressable
                onPress={onAdd}
                disabled={!text.trim()}
                accessibilityRole="button"
                accessibilityLabel="Agregar"
                style={[
                  styles.addButton,
                  { backgroundColor: text.trim() ? theme.colors.primary : theme.colors.surfaceVariant },
                ]}
              >
                <Icon source="arrow-up" size={20} color={text.trim() ? theme.colors.onPrimary : theme.colors.outline} />
              </Pressable>
            </View>
          ) : null}

          {list.length === 0 ? (
            <EmptyState
              icon="bag-suitcase-outline"
              title="La lista está vacía"
              subtitle={
                canEdit
                  ? 'Escribí arriba lo que hay que llevar y tildalo cuando esté en la valija.'
                  : `${firstName(listId)} todavía no cargó nada.`
              }
            />
          ) : (
            <>
              {pending.length ? (
                <>
                  {head('bag-suitcase-outline', 'Falta guardar', pending.length)}
                  {renderList(pending)}
                </>
              ) : null}
              {packed.length ? (
                <>
                  {head('check-circle-outline', 'Ya en la valija', packed.length)}
                  {renderList(packed)}
                </>
              ) : null}
            </>
          )}
        </CollectionState>
      </ScrollView>

      <ConfirmDialog
        visible={!!toDelete}
        title="¿Quitar de la lista?"
        message={toDelete ? `"${toDelete.text}" se borra de la lista.` : ''}
        badge="delete-outline"
        confirmLabel="Quitar"
        onConfirm={onDelete}
        onDismiss={() => setToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingTop: space.xs },
  summary: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bubble: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  scope: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  bar: { height: 8, borderRadius: 4 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
    paddingLeft: space.md,
    paddingRight: 6,
    height: 52,
    borderRadius: radius.pill,
  },
  input: { flex: 1, paddingVertical: 0 },
  addButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.lg, marginBottom: space.sm },
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: space.sm },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingLeft: space.md },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  remove: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
