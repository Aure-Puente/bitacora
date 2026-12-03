import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import EmptyState from '../components/EmptyState';
import ScreenContainer from '../components/ScreenContainer';
import TripIcon from '../components/TripIcon';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useChecklist from '../hooks/useChecklist';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import usePolls from '../hooks/usePolls';
import { heading } from '../theme/fonts';
import { tripDays } from '../utils/itinerary';
import { tripStats } from '../utils/tripStats';
import Panel from '../components/Panel';

// Resumen del viaje con datos curiosos.
export default function ResumenViajeScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, members, expenses, currency } = useTrip();
  const { activities } = useActivities(currentTrip.id);
  const { polls } = usePolls(currentTrip.id);
  const { files } = useFiles(currentTrip.id, user.uid);
  const { entries } = useJournal(currentTrip.id);
  const { items: checklist } = useChecklist(currentTrip.id);

  const cards = useMemo(
    () =>
      tripStats({
        trip: currentTrip,
        days: tripDays(currentTrip.departureAt, currentTrip.returnAt),
        members,
        expenses,
        activities,
        polls,
        files,
        journal: entries,
        checklist,
        currency,
      }),
    [currentTrip, members, expenses, activities, polls, files, entries, checklist, currency]
  );

  return (
    <ScreenContainer>
      <View style={[styles.hero, { backgroundColor: theme.colors.heroStart }]}>
        <TripIcon trip={currentTrip} size={56} />
        <Text style={[styles.name, { color: theme.colors.onHero }]}>{currentTrip.name}</Text>
        <Text style={{ color: theme.colors.onHero, opacity: 0.8 }}>en números</Text>
      </View>
      {cards.length < 2 ? (
        <EmptyState
          icon="chart-box-outline"
          title="Todavía hay poco para contar"
          subtitle="A medida que carguen gastos, actividades y fotos, acá aparecen los números del viaje."
        />
      ) : (
        <View style={styles.grid}>
          {cards.map((card) => (
            <Panel key={card.id} style={styles.card}>
              <Panel.Content style={styles.cardContent}>
                <Icon source={card.icon} size={22} color={theme.colors.primary} />
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  {card.label}
                </Text>
                <Text style={styles.value} numberOfLines={2}>
                  {card.value}
                </Text>
                {card.detail ? (
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {card.detail}
                  </Text>
                ) : null}
              </Panel.Content>
            </Panel>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 20, alignItems: 'center', marginBottom: 16 },
  name: { fontFamily: heading, fontSize: 28, marginTop: 12, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexBasis: '47%', flexGrow: 1 },
  cardContent: { gap: 4 },
  value: { fontFamily: heading, fontSize: 20, marginTop: 2 },
});
