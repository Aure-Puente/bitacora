import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CollectionState from '../components/CollectionState';
import EmptyState from '../components/EmptyState';
import PollCard from '../components/PollCard';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import usePolls from '../hooks/usePolls';
import { gutter, space } from '../theme/tokens';

export default function VotacionesScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentTrip, appMembers: members, membersById } = useTrip();
  const { polls, loading, error } = usePolls(currentTrip.id);
  const { activities } = useActivities(currentTrip.id);

  const open = polls.filter((p) => p.status !== 'closed');
  const closed = polls.filter((p) => p.status === 'closed');
  const onAdd = () => navigation.navigate('CrearVotacion');

  const renderPolls = (list) => (
    <View style={styles.cards}>
      {list.map((poll) => (
        <PollCard
          key={poll.id}
          poll={poll}
          trip={currentTrip}
          myUid={user.uid}
          members={members}
          membersById={membersById}
          inItinerary={activities.some((a) => a.pollId === poll.id)}
          onConvert={(option) => navigation.navigate('AgregarActividad', { title: option.text, pollId: poll.id })}
        />
      ))}
    </View>
  );

  const head = (icon, title) => (
    <View style={styles.head}>
      <Icon source={icon} size={16} color={theme.colors.onSurfaceVariant} />
      <Text variant="titleSmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {title}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}>
        <CollectionState loading={loading} error={error} skeleton="cards" count={2}>
          {polls.length === 0 ? (
            <View>
              <EmptyState
                icon="vote-outline"
                title="Todavía no hay votaciones"
                subtitle="¿Qué bodega visitamos? ¿Dónde cenamos? Armá una pregunta y que vote el grupo."
              />
              <Button mode="contained" icon="plus" onPress={onAdd} style={styles.emptyButton} contentStyle={{ height: 52 }}>
                Crear votación
              </Button>
            </View>
          ) : (
            <>
              {open.length ? (
                <>
                  {head('vote-outline', open.length === 1 ? 'Abierta' : 'Abiertas')}
                  {renderPolls(open)}
                </>
              ) : null}
              {closed.length ? (
                <>
                  {head('lock-outline', closed.length === 1 ? 'Cerrada' : 'Cerradas')}
                  {renderPolls(closed)}
                </>
              ) : null}
            </>
          )}
        </CollectionState>
      </ScrollView>
      {polls.length > 0 ? (
        <FAB
          icon="plus"
          label="Votación"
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
  emptyButton: { marginTop: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.md, marginBottom: space.sm },
  cards: { gap: space.md, marginBottom: space.md },
  fab: { position: 'absolute', right: gutter },
});
