import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import BudgetDialog from '../components/BudgetDialog';
import HubCard from '../components/HubCard';
import MoneyHeroCard from '../components/MoneyHeroCard';
import ScreenHeader from '../components/ScreenHeader';
import UnconfirmedExpenses from '../components/UnconfirmedExpenses';
import { categoryById } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import usePlans from '../hooks/usePlans';
import { gutter, space } from '../theme/tokens';
import { budgetStatus } from '../utils/budget';
import { formatCents } from '../utils/money';
import { byCategory } from '../utils/stats';

// Pestaña Dinero: el total, tu saldo y el acceso a cada sección.
export default function DineroScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim();
  const { user } = useAuth();
  const { currentTrip, expenses, totalCents, balances, transfers, currency, expensesLoading } = useTrip();
  const { plans, loading: plansLoading } = usePlans(currentTrip.id);
  const [editingBudget, setEditingBudget] = useState(false);

  const money = (cents) => formatCents(cents, currency);
  const mine = balances[user.uid] || 0;
  const myTransfers = transfers.filter((t) => t.from === user.uid || t.to === user.uid).length;
  const top = byCategory(expenses)[0];
  const last = expenses[0];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        onScroll={scrim.onScroll}
        scrollEventThrottle={16}
        style={{ backgroundColor: theme.colors.background }}
        contentContainerStyle={styles.content}
      >
        <ScreenHeader title="Dinero" subtitle="Quién pagó qué y cómo quedan" onTripPress={() => navigation.navigate('Viajes')} />
        <View style={styles.body}>
          <MoneyHeroCard
            loading={expensesLoading}
            total={money(totalCents)}
            balance={mine}
            balanceText={mine > 0 ? `Te deben ${money(mine)}` : mine < 0 ? `Debés ${money(-mine)}` : 'Estás al día'}
            budget={budgetStatus(totalCents, currentTrip.budget)}
            money={money}
            onBalance={() => navigation.navigate('Saldos')}
            onBudget={() => setEditingBudget(true)}
            onAdd={() => navigation.navigate('AgregarGasto')}
          />
        </View>

        <UnconfirmedExpenses />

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
      <BudgetDialog visible={editingBudget} trip={currentTrip} onDismiss={() => setEditingBudget(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  body: { paddingHorizontal: gutter },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: gutter, marginTop: space.md },
});
