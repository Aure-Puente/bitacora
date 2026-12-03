import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Divider, FAB, Text, useTheme } from 'react-native-paper';

import EmptyState from '../components/EmptyState';
import ExpenseRow from '../components/ExpenseRow';
import Skeleton from '../components/Skeleton';
import UnconfirmedExpenses from '../components/UnconfirmedExpenses';
import { useTrip } from '../context/TripContext';
import { gutter, radius, space } from '../theme/tokens';
import { toDate } from '../utils/dates';
import { dayKey, formatDayRelative } from '../utils/itinerary';
import { formatCents } from '../utils/money';
import { toCents } from '../utils/settle';

// Gastos agrupados por día ("Hoy", "Mañana" o "Lunes 24/11"), con el total de cada día.
export default function GastosScreen({ navigation }) {
  const theme = useTheme();
  const { expenses, totalCents, currency, expensesLoading } = useTrip();

  const sections = useMemo(() => {
    const groups = [];
    expenses.forEach((e) => {
      const day = dayKey(toDate(e.date)) || 'sin-fecha';
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.data.push(e);
      else groups.push({ day, data: [e] });
    });
    return groups.map((g) => ({ ...g, total: g.data.reduce((s, e) => s + toCents(e.amount), 0) }));
  }, [expenses]);

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const dayTitle = (day) => {
    if (day === 'sin-fecha') return 'Sin fecha';
    if (day === dayKey(yesterday)) return 'Ayer';
    return formatDayRelative(day, now);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SectionList
        sections={expensesLoading ? [] : sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListHeaderComponent={
          <>
            <UnconfirmedExpenses />
            <View style={styles.summary}>
              <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                Total del viaje
              </Text>
              <Text variant="displaySmall">{expensesLoading ? '…' : formatCents(totalCents, currency)}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                {expenses.length === 1 ? '1 gasto cargado' : `${expenses.length} gastos cargados`}
              </Text>
            </View>
          </>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text variant="titleSmall" style={{ flex: 1 }}>
              {dayTitle(section.day)}
            </Text>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
              {formatCents(section.total, currency)}
            </Text>
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View
              style={[
                styles.row,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                  borderTopWidth: first ? StyleSheet.hairlineWidth : 0,
                  borderBottomWidth: last ? StyleSheet.hairlineWidth : 0,
                  borderTopLeftRadius: first ? radius.lg : 0,
                  borderTopRightRadius: first ? radius.lg : 0,
                  borderBottomLeftRadius: last ? radius.lg : 0,
                  borderBottomRightRadius: last ? radius.lg : 0,
                },
              ]}
            >
              {first ? null : <Divider style={styles.divider} />}
              <ExpenseRow expense={item} showDate={false} onPress={() => navigation.navigate('AgregarGasto', { expenseId: item.id })} />
            </View>
          );
        }}
        ListEmptyComponent={
          expensesLoading ? (
            <Skeleton variant="list" count={6} />
          ) : (
            <EmptyState
              icon="receipt-text-outline"
              title="Todavía no hay gastos"
              subtitle="Cargá lo que va pagando cada uno y la app calcula quién le debe a quién."
              actionLabel="Agregar el primero"
              onAction={() => navigation.navigate('AgregarGasto')}
            />
          )
        }
      />
      <FAB
        icon="plus"
        label="Gasto"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => navigation.navigate('AgregarGasto')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { paddingHorizontal: gutter, paddingTop: space.md, paddingBottom: space.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter + space.xs, paddingTop: space.xl, paddingBottom: space.sm },
  row: { marginHorizontal: gutter, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { marginLeft: 56 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
});
