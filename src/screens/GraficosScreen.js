import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { Button, Card, Icon, SegmentedButtons, Text, useTheme } from 'react-native-paper';

import BarList from '../components/BarList';
import DayColumns from '../components/DayColumns';
import EmptyState from '../components/EmptyState';
import MemberAvatar from '../components/MemberAvatar';
import ScreenContainer from '../components/ScreenContainer';
import { categoryById } from '../constants/categories';
import { useTrip } from '../context/TripContext';
import { exportReport } from '../services/reportService';
import { brand, palettes } from '../theme/colors';
import { serif } from '../theme/fonts';
import { tripDays } from '../utils/itinerary';
import { friendlyError } from '../utils/firebaseErrors';
import { formatCents } from '../utils/money';
import { byCategory, byDay, byPerson } from '../utils/stats';

export default function GraficosScreen({ navigation }) {
  const theme = useTheme();
  const { currentTrip, expenses, members, membersById, totalCents, currency, balances, transfers } = useTrip();
  const [personMode, setPersonMode] = useState('consumed');
  const [exporting, setExporting] = useState(false);

  const onExport = async () => {
    setExporting(true);
    try {
      await exportReport({
        trip: currentTrip,
        members,
        expenses,
        balances,
        transfers,
        currency,
        colors: {
          primary: (currentTrip.theme && currentTrip.theme.primary) || brand.primary,
          ink: palettes.light.onSurface,
          muted: palettes.light.onSurfaceVariant,
          line: palettes.light.outlineVariant,
        },
      });
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setExporting(false);
    }
  };

  const memberIds = useMemo(() => members.map((m) => m.uid || m.id), [members]);
  const categories = useMemo(() => byCategory(expenses), [expenses]);
  const people = useMemo(() => byPerson(memberIds, expenses), [memberIds, expenses]);
  const daily = useMemo(
    () => byDay(expenses, tripDays(currentTrip.departureAt, currentTrip.returnAt)),
    [expenses, currentTrip.departureAt, currentTrip.returnAt]
  );

  if (!expenses.length) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="chart-bar"
          title="Todavía no hay nada para graficar"
          subtitle="Cuando carguen gastos, acá van a ver en qué, quién y cuándo."
          actionLabel="Agregar gasto"
          onAction={() => navigation.navigate('AgregarGasto')}
        />
      </ScreenContainer>
    );
  }

  const money = (cents) => formatCents(cents, currency);
  const percent = (cents) => `${Math.round((cents / totalCents) * 100)} %`;
  const spentOnTrip = daily.days.some((d) => d.cents > 0);

  return (
    <ScreenContainer>
      <Button
        mode="contained-tonal"
        icon="file-pdf-box"
        onPress={onExport}
        loading={exporting}
        disabled={exporting}
        style={styles.export}
      >
        Exportar resumen en PDF
      </Button>
      <Button mode="text" icon="party-popper" onPress={() => navigation.navigate('ResumenViaje')} style={styles.export}>
        El viaje en números
      </Button>
      <Text variant="titleMedium" style={styles.title}>
        En qué se gastó
      </Text>
      <Card>
        <Card.Content>
          <BarList
            items={categories.map((c) => {
              const category = categoryById(c.id);
              return {
                id: c.id,
                label: `${category.label} · ${percent(c.cents)}`,
                value: c.cents,
                valueText: money(c.cents),
                left: <Icon source={category.icon} size={24} color={theme.colors.onSurfaceVariant} />,
              };
            })}
          />
        </Card.Content>
      </Card>

      <Text variant="titleMedium" style={styles.title}>
        Por persona
      </Text>
      <SegmentedButtons
        value={personMode}
        onValueChange={setPersonMode}
        buttons={[
          { value: 'consumed', label: 'Le toca' },
          { value: 'paid', label: 'Pagó' },
        ]}
        style={styles.toggle}
      />
      <Card>
        <Card.Content>
          <BarList
            items={people[personMode].map((p) => ({
              id: p.id,
              label: (membersById[p.id] && membersById[p.id].displayName) || 'Alguien',
              value: p.cents,
              valueText: money(p.cents),
              left: <MemberAvatar member={membersById[p.id]} size={32} />,
            }))}
          />
        </Card.Content>
      </Card>
      <Text variant="bodySmall" style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
        {personMode === 'consumed'
          ? 'Lo que le corresponde a cada uno según cómo se dividió cada gasto.'
          : 'Lo que pagó cada uno, sin contar los pagos para saldar.'}
      </Text>

      <Text variant="titleMedium" style={styles.title}>
        Por día
      </Text>
      <Card>
        <Card.Content>
          {spentOnTrip ? (
            <DayColumns days={daily.days} currency={currency} />
          ) : (
            <Text style={{ color: theme.colors.onSurfaceVariant }}>
              Todavía no hay gastos en los días del viaje.
            </Text>
          )}
          {daily.before > 0 ? (
            <Text variant="bodyMedium" style={styles.extra}>
              Antes del viaje: {money(daily.before)}
            </Text>
          ) : null}
          {daily.after > 0 ? (
            <Text variant="bodyMedium" style={styles.extra}>
              Después del viaje: {money(daily.after)}
            </Text>
          ) : null}
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 20, marginBottom: 8, fontFamily: serif },
  export: { alignSelf: 'flex-start' },
  toggle: { marginBottom: 12 },
  note: { marginTop: 8 },
  extra: { marginTop: 12 },
});
