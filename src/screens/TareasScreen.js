import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, ProgressBar, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import MemberAvatar from '../components/MemberAvatar';
import Pick, { PickRow } from '../components/Pick';
import RoundButton from '../components/RoundButton';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useTasks from '../hooks/useTasks';
import { tick } from '../services/haptics';
import { deleteTask, setTaskDone } from '../services/taskService';
import { gutter, radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { assigneeLabel, assigneesOf, taskSummary } from '../utils/tasks';

const FILTERS = [
  ['all', 'Todas'],
  ['mine', 'Para mí'],
  ['nobody', 'Sin responsable'],
];

// Avatares encimados de los responsables (hasta 3, y "+N").
function AvatarStack({ members, size = 22 }) {
  const theme = useTheme();
  if (!members.length) return null;
  return (
    <View style={styles.stack}>
      {members.slice(0, 3).map((m, i) => (
        <View
          key={m.uid || m.id}
          style={{ marginLeft: i ? -6 : 0, borderRadius: size, borderWidth: 2, borderColor: theme.colors.surface }}
        >
          <MemberAvatar member={m} size={size} />
        </View>
      ))}
      {members.length > 3 ? (
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, marginLeft: 4 }}>
          +{members.length - 3}
        </Text>
      ) : null}
    </View>
  );
}

// Círculo para marcarla hecha: vacío o lleno con la tilde.
function CheckCircle({ done, onPress, label }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      style={[
        styles.check,
        done
          ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
          : { borderColor: theme.colors.outline },
      ]}
    >
      {done ? <Icon source="check" size={16} color={theme.colors.onPrimary} /> : null}
    </Pressable>
  );
}

function TaskCard({ task, uid, members, membersById, onToggle, onEdit, onDelete }) {
  const theme = useTheme();
  // Solo los que siguen en el viaje (si alguien salió, deja de figurar).
  const ids = assigneesOf(task).filter((id) => membersById[id] && !membersById[id].leftAt);
  const people = ids.map((id) => membersById[id]);
  const nameOf = (id) => ((membersById[id] && membersById[id].displayName) || 'Alguien').split(' ')[0];
  const doneBy = task.done && task.doneBy ? (task.doneBy === uid ? 'vos' : nameOf(task.doneBy)) : null;

  return (
    <Pressable
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={`Editar ${task.title}`}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
      ]}
    >
      <CheckCircle done={!!task.done} onPress={onToggle} label={task.done ? 'Marcar como pendiente' : 'Marcar como hecha'} />

      <View style={{ flex: 1, gap: 6 }}>
        <Text
          variant="titleSmall"
          numberOfLines={3}
          style={task.done ? { color: theme.colors.onSurfaceVariant, textDecorationLine: 'line-through' } : null}
        >
          {task.title}
        </Text>
        <View style={styles.who}>
          {people.length ? (
            <AvatarStack members={people} />
          ) : (
            <Icon source="account-question-outline" size={16} color={theme.colors.outline} />
          )}
          <Text
            variant="bodySmall"
            style={{ flex: 1, color: people.length ? theme.colors.onSurfaceVariant : theme.colors.outline }}
            numberOfLines={1}
          >
            {doneBy ? `Hecha por ${doneBy}` : assigneeLabel(ids, uid, nameOf, members.length)}
          </Text>
        </View>
      </View>

      <View style={styles.tools}>
        <RoundButton icon="pencil-outline" label={`Editar ${task.title}`} onPress={onEdit} />
        <RoundButton icon="trash-can-outline" label={`Borrar ${task.title}`} onPress={onDelete} danger />
      </View>
    </Pressable>
  );
}

export default function TareasScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, members, membersById } = useTrip();
  const { tasks, loading, error } = useTasks(currentTrip.id);
  const [filter, setFilter] = useState('all');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { done, total, pending, mine } = taskSummary(tasks, user.uid);
  const isMine = (t) => assigneesOf(t).includes(user.uid);
  const isNobody = (t) => assigneesOf(t).length === 0;
  const counts = { all: tasks.length, mine: tasks.filter(isMine).length, nobody: tasks.filter(isNobody).length };
  const shown = tasks.filter((t) => (filter === 'mine' ? isMine(t) : filter === 'nobody' ? isNobody(t) : true));
  const todo = shown.filter((t) => !t.done);
  const finished = shown.filter((t) => t.done);

  const add = () => navigation.navigate('AgregarTarea');
  const edit = (task) => navigation.navigate('AgregarTarea', { taskId: task.id });
  const onToggle = (task) => {
    tick();
    setTaskDone(currentTrip.id, task.id, !task.done, user.uid).catch((e) => Alert.alert('Ups', friendlyError(e)));
  };
  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteTask(currentTrip.id, toDelete.id);
      setToDelete(null);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setDeleting(false);
    }
  };

  const renderCards = (list) => (
    <View style={styles.cards}>
      {list.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          uid={user.uid}
          members={members}
          membersById={membersById}
          onToggle={() => onToggle(task)}
          onEdit={() => edit(task)}
          onDelete={() => setToDelete(task)}
        />
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}>
        <CollectionState loading={loading} error={error}>
          {tasks.length === 0 ? (
            <View>
              <EmptyState
                icon="format-list-checks"
                title="Todavía no hay tareas"
                subtitle="Repartan lo que hay que resolver antes de salir: reservar el auto, sacar las entradas, comprar el seguro."
              />
              <Button mode="contained" icon="plus" onPress={add} style={styles.emptyButton} contentStyle={{ height: 52 }}>
                Agregar tarea
              </Button>
            </View>
          ) : (
            <>
              {/* Resumen: cuántas faltan y cuántas te tocan */}
              <View style={[styles.summary, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                <View style={styles.summaryTop}>
                  <View style={{ flex: 1 }}>
                    <Text variant="headlineSmall">{pending ? `${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}` : '¡Todo listo!'}</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {done} de {total} {total === 1 ? 'hecha' : 'hechas'}
                    </Text>
                  </View>
                  {mine ? (
                    <View style={[styles.minePill, { backgroundColor: theme.colors.primaryContainer }]}>
                      <Icon source="account-check-outline" size={16} color={theme.colors.primary} />
                      <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                        {mine} para vos
                      </Text>
                    </View>
                  ) : null}
                </View>
                <ProgressBar progress={total ? done / total : 0} style={styles.bar} />
              </View>

              <PickRow style={{ marginTop: space.lg }}>
                {FILTERS.map(([key, label]) => (
                  <Pick key={key} label={`${label} · ${counts[key]}`} selected={filter === key} onPress={() => setFilter(key)} />
                ))}
              </PickRow>

              {shown.length === 0 ? (
                <Text variant="bodyMedium" style={[styles.none, { color: theme.colors.onSurfaceVariant }]}>
                  {filter === 'mine' ? 'No tenés tareas asignadas.' : 'Todas tienen responsable.'}
                </Text>
              ) : null}

              {todo.length ? renderCards(todo) : null}

              {finished.length ? (
                <>
                  <View style={styles.doneHead}>
                    <Icon source="check-circle-outline" size={16} color={theme.colors.onSurfaceVariant} />
                    <Text variant="titleSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      Hechas
                    </Text>
                  </View>
                  {renderCards(finished)}
                </>
              ) : null}
            </>
          )}
        </CollectionState>
      </ScrollView>

      {tasks.length > 0 ? (
        <FAB
          icon="plus"
          label="Tarea"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={add}
        />
      ) : null}

      <ConfirmDialog
        visible={!!toDelete}
        title="¿Eliminar la tarea?"
        message={toDelete ? `"${toDelete.title}" se borra para todo el grupo.` : ''}
        badge="delete-outline"
        confirmLabel="Eliminar"
        busy={deleting}
        onConfirm={onDelete}
        onDismiss={() => setToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: gutter, paddingTop: space.sm },
  emptyButton: { marginTop: space.sm },
  summary: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  minePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.md, height: 32, borderRadius: radius.pill },
  bar: { height: 8, borderRadius: 4 },
  none: { marginTop: space.xl, textAlign: 'center' },
  cards: { gap: space.sm, marginTop: space.md },
  doneHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  tools: { flexDirection: 'row', gap: space.sm },
  fab: { position: 'absolute', right: gutter },
});
