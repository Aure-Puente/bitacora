import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import BudgetCard from '../components/BudgetCard';
import HubCard from '../components/HubCard';
import ScreenHeader from '../components/ScreenHeader';
import UnconfirmedExpenses from '../components/UnconfirmedExpenses';
import { categoryById } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import usePlans from '../hooks/usePlans';
import { gutter, radius, space } from '../theme/tokens';
import { formatCents } from '../utils/money';
import { byCategory } from '../utils/stats';

// Pestaña Dinero: el total, tu saldo y el acceso a cada sección.
export default function DineroScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim();
  const { user } = useAuth();
  const { currentTrip, expenses, totalCents, balances, transfers, currency, expensesLoading } = useTrip();
  const { plans, loading: plansLoading } = usePlans(currentTrip.id);

  const money = (cents) => formatCents(cents, currency);
  const mine = balances[user.uid] || 0;
  const myTransfers = transfers.filter((t) => t.from === user.uid || t.to === user.uid).length;
  const top = byCategory(expenses)[0];
  const last = expenses[0];

  return (
    <View style={{ flex: 1 }}>
    <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Dinero" onTripPress={() => navigation.navigate('Viajes')} />
      <View style={styles.body}>
        <View style={[styles.summary, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Gastado en el viaje
          </Text>
          <Text variant="displaySmall" style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
            {money(totalCents)}
          </Text>
          <View style={styles.balanceRow}>
            <View style={[styles.pill, { backgroundColor: mine > 0 ? theme.colors.primaryContainer : mine < 0 ? theme.colors.secondaryContainer : theme.colors.surfaceVariant }]}>
              <Text variant="labelLarge" style={{ color: mine < 0 ? theme.colors.onSecondaryContainer : theme.colors.onPrimaryContainer }}>
                {mine > 0 ? `Te deben ${money(mine)}` : mine < 0 ? `Debés ${money(-mine)}` : 'Estás al día'}
              </Text>
            </View>
          </View>
          <Button mode="contained" icon="plus" onPress={() => navigation.navigate('AgregarGasto')} style={styles.add} contentStyle={{ height: 48 }}>
            Agregar gasto
          </Button>
        </View>
      </View>

      <UnconfirmedExpenses />
      <View style={{ marginTop: space.md }}>
        <BudgetCard />
      </View>

      <View style={styles.grid}>
        <HubCard
          wide
          icon="receipt-text-outline"
          title="Gastos"
          loading={expensesLoading}
          value={expenses.length ? `${expenses.length} ${expenses.length === 1 ? 'gasto' : 'gastos'}` : 'Todavía no hay gastos'}
          detail={last ? `Último: ${last.description} · ${money(Math.round(last.amount * 100))}` : 'Cargá lo que va pagando cada uno'}
          onPress={() => navigation.navigate('Gastos')}
        />
        <HubCard
          icon="scale-balance"
          title="Saldos"
          loading={expensesLoading}
          value={transfers.length ? `${transfers.length} ${transfers.length === 1 ? 'pago' : 'pagos'}` : 'A mano'}
          detail={transfers.length ? (myTransfers ? `${myTransfers} con vos` : 'Ninguno con vos') : 'Nadie le debe a nadie'}
          onPress={() => navigation.navigate('Saldos')}
        />
        <HubCard
          icon="airplane"
          title="Cuotas"
          loading={plansLoading}
          value={plans.length ? `${plans.length} ${plans.length === 1 ? 'plan' : 'planes'}` : 'Sin planes'}
          detail={plans.length ? plans.map((p) => p.title).join(', ') : 'Lo que alguien pagó por todos'}
          onPress={() => navigation.navigate('Cuotas')}
        />
        <HubCard
          wide
          icon="chart-bar"
          title="Gráficos y resumen"
          loading={expensesLoading}
          value={top ? categoryById(top.id).label : 'Sin datos todavía'}
          detail={top ? `Es donde más se gastó: ${Math.round((top.cents / totalCents) * 100)} %` : 'En qué, quién y cuándo'}
          onPress={() => navigation.navigate('Graficos')}
        />
      </View>
    </ScrollView>
      <StatusBarScrim covered={scrim.covered} hero={scrim.hero} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  body: { paddingHorizontal: gutter },
  summary: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl },
  total: { marginTop: space.xs },
  balanceRow: { flexDirection: 'row', marginTop: space.md },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
  add: { marginTop: space.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: gutter, marginTop: space.sm },
});
