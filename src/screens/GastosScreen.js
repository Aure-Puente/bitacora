import React, { useMemo } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Button, Divider, FAB, Icon, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import EmptyState from '../components/EmptyState';
import ExpenseRow from '../components/ExpenseRow';
import Skeleton from '../components/Skeleton';
import UnconfirmedExpenses from '../components/UnconfirmedExpenses';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { gutter, radius, space } from '../theme/tokens';
import { toDate } from '../utils/dates';
import { dayKey, formatDayRelative } from '../utils/itinerary';
import { formatCents } from '../utils/money';
import { expenseShares, toCents } from '../utils/settle';

// Gastos agrupados por día ("Hoy", "Ayer" o "Lunes 24/11"), con el total de cada día.
export default function GastosScreen({ navigation }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { expenses, members, totalCents, currency, expensesLoading } = useTrip();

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

  // Lo que pusiste vos y lo que te toca de todo el viaje.
  const mine = useMemo(() => {
    const ids = members.map((m) => m.uid || m.id);
    return expenses.reduce(
      (acc, e) => ({
        paid: acc.paid + (e.paidBy === user.uid ? toCents(e.amount) : 0),
        share: acc.share + (expenseShares(e, ids)[user.uid] || 0),
      }),
      { paid: 0, share: 0 }
    );
  }, [expenses, members, user.uid]);

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const dayTitle = (day) => {
    if (day === 'sin-fecha') return 'Sin fecha';
    if (day === dayKey(yesterday)) return 'Ayer';
    return formatDayRelative(day, now);
  };

  const money = (cents) => formatCents(cents, currency);
  const empty = !expensesLoading && !expenses.length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SectionList
        sections={expensesLoading ? [] : sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
        ListHeaderComponent={
          <>
            <UnconfirmedExpenses />
            {empty ? null : (
              <View style={[styles.summary, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                <View style={styles.summaryTop}>
                  <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
                    <Icon source="receipt-text-outline" size={24} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                      Total del viaje
                    </Text>
                    <Text variant="headlineMedium" numberOfLines={1} adjustsFontSizeToFit>
                      {expensesLoading ? '…' : money(totalCents)}
                    </Text>
                  </View>
                  <View style={[styles.countPill, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                      {expenses.length === 1 ? '1 gasto' : `${expenses.length} gastos`}
                    </Text>
                  </View>
                </View>
                <View style={[styles.stats, { borderTopColor: theme.colors.outlineVariant }]}>
                  <View style={styles.stat}>
                    <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                      Pusiste vos
                    </Text>
                    <Text variant="titleMedium">{money(mine.paid)}</Text>
                  </View>
                  <View style={[styles.stat, styles.statRight, { borderLeftColor: theme.colors.outlineVariant }]}>
                    <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                      Tu parte
                    </Text>
                    <Text variant="titleMedium" style={{ color: theme.colors.primary }}>
                      {money(mine.share)}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text variant="titleSmall" style={{ flex: 1 }}>
              {dayTitle(section.day)}
            </Text>
            <View style={[styles.dayPill, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {money(section.total)}
              </Text>
            </View>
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
            <View style={styles.empty}>
              <EmptyState
                icon="receipt-text-outline"
                title="Todavía no hay gastos"
                subtitle="Cargá lo que va pagando cada uno y la app calcula quién le debe a quién."
              />
              <Button mode="contained" icon="plus" onPress={() => navigation.navigate('AgregarGasto')} contentStyle={{ height: 52 }}>
                Agregar el primero
              </Button>
            </View>
          )
        }
      />
      {empty ? null : (
        <FAB
          icon="plus"
          label="Gasto"
          style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: space.lg + insets.bottom }]}
          color={theme.colors.onPrimary}
          onPress={() => navigation.navigate('AgregarGasto')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    marginHorizontal: gutter,
    marginTop: space.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
  },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bubble: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  countPill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4, alignSelf: 'flex-start' },
  stats: { flexDirection: 'row', marginTop: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  stat: { flex: 1, gap: 2 },
  statRight: { paddingLeft: space.lg, borderLeftWidth: StyleSheet.hairlineWidth },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: gutter + space.xs,
    paddingTop: space.xl,
    paddingBottom: space.sm,
  },
  dayPill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  row: { marginHorizontal: gutter, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { marginLeft: space.lg + 40 + space.md },
  empty: { paddingHorizontal: gutter },
  fab: { position: 'absolute', right: space.lg },
});
