import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

import { radius, space } from '../theme/tokens';
import { Bone } from './Skeleton';

// Tarjeta principal de Dinero: el total del viaje, tu saldo, el presupuesto y el botón para cargar un gasto.
// balance: centavos (positivo = te deben). budget: resultado de budgetStatus o null.
export default function MoneyHeroCard({ loading, total, balance, balanceText, budget, money, onBalance, onBudget, onAdd }) {
  const theme = useTheme();
  const onHero = theme.colors.onHero;
  const over = budget && budget.level === 'over';
  const near = budget && budget.level === 'near';

  return (
    <LinearGradient colors={[theme.colors.heroStart, theme.colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.ring, { borderColor: onHero }]}>
          <Icon source="wallet-outline" size={26} color={onHero} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="labelLarge" style={{ color: onHero, opacity: 0.75 }}>
            Gastado en el viaje
          </Text>
          {loading ? (
            <Bone width="60%" height={32} style={{ marginTop: 6 }} />
          ) : (
            <Text variant="displaySmall" style={{ color: onHero }} numberOfLines={1} adjustsFontSizeToFit>
              {total}
            </Text>
          )}
        </View>
      </View>

      {/* Tu saldo: lleva a Saldos */}
      {loading ? null : (
        <Pressable
          onPress={onBalance}
          accessibilityRole="button"
          accessibilityLabel={`${balanceText}. Ver saldos`}
          style={({ pressed }) => [styles.balance, { backgroundColor: theme.colors.surface }, pressed ? { opacity: 0.85 } : null]}
        >
          <View
            style={[
              styles.balanceIcon,
              { backgroundColor: balance < 0 ? theme.colors.secondaryContainer : theme.colors.primaryContainer },
            ]}
          >
            <Icon
              source={balance > 0 ? 'arrow-bottom-left' : balance < 0 ? 'arrow-top-right' : 'check'}
              size={16}
              color={balance < 0 ? theme.colors.secondary : theme.colors.primary}
            />
          </View>
          <Text variant="titleSmall" style={{ flex: 1 }} numberOfLines={1}>
            {balanceText}
          </Text>
          <Icon source="chevron-right" size={20} color={theme.colors.onSurfaceVariant} />
        </Pressable>
      )}

      {/* Presupuesto: barra si hay, o un link para definirlo */}
      {loading ? null : budget ? (
        <Pressable onPress={onBudget} accessibilityRole="button" accessibilityLabel="Editar presupuesto" style={styles.budget}>
          <View style={styles.budgetHead}>
            <Text variant="labelMedium" style={{ flex: 1, color: onHero, opacity: 0.8 }}>
              Presupuesto {money(budget.limit)}
            </Text>
            <Text variant="labelLarge" style={{ color: over ? theme.colors.secondary : onHero }}>
              {Math.round(budget.ratio * 100)} %
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: theme.colors.heroEnd, borderColor: onHero }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(100, Math.round(budget.ratio * 100))}%`,
                  backgroundColor: over || near ? theme.colors.secondary : onHero,
                },
              ]}
            />
          </View>
          <View style={styles.budgetHead}>
            {over || near ? <Icon source="alert-outline" size={14} color={theme.colors.secondary} /> : null}
            <Text variant="bodySmall" style={{ flex: 1, color: over || near ? theme.colors.secondary : onHero, opacity: over || near ? 1 : 0.8 }}>
              {over
                ? `Se pasaron por ${money(-budget.remaining)}`
                : `${near ? 'Queda poco: ' : 'Quedan '}${money(budget.remaining)}`}
            </Text>
          </View>
        </Pressable>
      ) : (
        <Pressable
          onPress={onBudget}
          accessibilityRole="button"
          accessibilityLabel="Definir presupuesto"
          style={({ pressed }) => [styles.budgetLink, pressed ? { opacity: 0.7 } : null]}
        >
          <Icon source="target" size={16} color={onHero} />
          <Text variant="labelLarge" style={{ color: onHero }}>
            Definir presupuesto
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Agregar gasto"
        style={({ pressed }) => [styles.add, { backgroundColor: theme.colors.secondary }, pressed ? { opacity: 0.85 } : null]}
      >
        <Icon source="plus" size={20} color={theme.colors.onSecondary} />
        <Text variant="labelLarge" style={{ color: theme.colors.onSecondary }}>
          Agregar gasto
        </Text>
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, borderRadius: radius.lg, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ring: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.lg,
    paddingVertical: space.sm,
    paddingLeft: space.sm,
    paddingRight: space.md,
    borderRadius: radius.md,
  },
  balanceIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  budget: { marginTop: space.lg, gap: 6 },
  budgetHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  fill: { height: '100%', borderRadius: 4 },
  budgetLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: space.md, paddingVertical: 4 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 48,
    borderRadius: radius.pill,
    marginTop: space.lg,
  },
});
