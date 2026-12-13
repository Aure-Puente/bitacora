import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Button, Icon, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import CollectionState from '../components/CollectionState';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import FormSection from '../components/FormSection';
import MemberTile, { MemberGrid } from '../components/MemberTile';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import SettingsRow from '../components/SettingsRow';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useTasks from '../hooks/useTasks';
import { tick } from '../services/haptics';
import { sendPush } from '../services/notificationService';
import { deleteTask, saveTask } from '../services/taskService';
import { taskAssignedMessages } from '../utils/notifications';
import { radius, space, textArea } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { assigneeLabel, assigneesOf } from '../utils/tasks';

// Crea o edita (params.taskId) una tarea previa al viaje.
export default function AgregarTareaScreen({ navigation, route }) {
  const { currentTrip } = useTrip();
  const { tasks, loading, error } = useTasks(currentTrip && currentTrip.id);
  const taskId = route.params && route.params.taskId;
  const existing = taskId ? tasks.find((t) => t.id === taskId) : null;

  if (!loading && !error && !(taskId && !existing)) {
    return <TaskForm navigation={navigation} existing={existing} />;
  }

  return (
    <ScreenContainer>
      <CollectionState loading={loading} error={error} skeleton="form" count={2}>
        {taskId && !existing ? (
          <EmptyState icon="format-list-checks" title="Esta tarea ya no existe" />
        ) : (
          <TaskForm navigation={navigation} existing={existing} />
        )}
      </CollectionState>
    </ScreenContainer>
  );
}

function TaskForm({ navigation, existing }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, members, membersById } = useTrip();
  const memberIds = members.map((m) => m.uid || m.id);

  const [title, setTitle] = useState(existing ? existing.title : '');
  // Solo los que siguen en el viaje.
  const [assigneeIds, setAssigneeIds] = useState(
    existing ? assigneesOf(existing).filter((id) => memberIds.includes(id)) : []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const allSelected = memberIds.length > 0 && memberIds.every((id) => assigneeIds.includes(id));
  const toggle = (id) => {
    tick();
    setAssigneeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const nameOf = (id) => {
    const m = members.find((x) => (x.uid || x.id) === id);
    return ((m && m.displayName) || 'Alguien').split(' ')[0];
  };
  // Yo primero, después el resto en el orden del viaje.
  const ordered = [...members].sort((a, b) => Number((b.uid || b.id) === user.uid) - Number((a.uid || a.id) === user.uid));

  const onSave = async () => {
    setError('');
    if (!title.trim()) {
      setError('Escribí la tarea (ej: Reservar el auto).');
      return;
    }
    setSaving(true);
    try {
      await saveTask(currentTrip.id, user, { title, assigneeIds }, existing ? existing.id : undefined);
      sendPush(
        taskAssignedMessages({
          trip: currentTrip,
          title,
          before: existing ? assigneesOf(existing) : [],
          after: assigneeIds,
          authorId: user.uid,
          membersById,
        })
      );
      navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteTask(currentTrip.id, existing.id);
      setConfirmDelete(false);
      navigation.goBack();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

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
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            {existing ? 'Guardar cambios' : 'Guardar tarea'}
          </Button>
        </View>
      }
    >
      <FormSection icon="checkbox-marked-circle-outline" title="Qué hay que hacer" style={styles.first}>
        <TextInput
          label="Tarea"
          mode="outlined"
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            if (error) setError('');
          }}
          placeholder="Ej: Reservar el auto"
          maxLength={200}
          multiline
          contentStyle={textArea}
          error={!!error && !title.trim()}
          outlineStyle={{ borderRadius: radius.md }}
        />
      </FormSection>

      <FormSection
        icon="account-multiple-outline"
        title="Quiénes se encargan"
        right={
          memberIds.length > 1 ? (
            <Button compact mode="text" onPress={() => setAssigneeIds(allSelected ? [] : memberIds)}>
              {allSelected ? 'Ninguno' : 'Todos'}
            </Button>
          ) : null
        }
      >
        <MemberGrid>
          {ordered.map((m) => {
            const id = m.uid || m.id;
            return (
              <MemberTile key={id} member={m} me={id === user.uid} selected={assigneeIds.includes(id)} onPress={() => toggle(id)} />
            );
          })}
        </MemberGrid>
        <View style={[styles.summary, { backgroundColor: theme.colors.surfaceVariant }]}>
          <Icon
            source={assigneeIds.length ? 'account-check-outline' : 'account-question-outline'}
            size={18}
            color={theme.colors.onSurfaceVariant}
          />
          <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
            {assigneeIds.length
              ? `Se encarga${assigneeIds.length > 1 ? 'n' : ''}: ${assigneeLabel(assigneeIds, user.uid, nameOf, memberIds.length)}`
              : 'Sin responsable: la puede hacer cualquiera.'}
          </Text>
        </View>
      </FormSection>

      {existing ? (
        <Panel style={{ marginTop: space.xl }}>
          <SettingsRow
            icon="delete-outline"
            title="Eliminar tarea"
            description="Se borra para todo el grupo"
            danger
            last
            onPress={saving ? undefined : () => setConfirmDelete(true)}
          />
        </Panel>
      ) : null}

      {existing ? (
        <ConfirmDialog
          visible={confirmDelete}
          title="¿Eliminar la tarea?"
          message={`"${existing.title}" se borra para todo el grupo.`}
          confirmLabel="Eliminar"
          busy={deleting}
          onConfirm={onDelete}
          onDismiss={() => setConfirmDelete(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
});
