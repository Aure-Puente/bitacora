import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import BarList from '../components/BarList';
import DayColumns from '../components/DayColumns';
import Donut, { DonutCenter } from '../components/Donut';
import EmptyState from '../components/EmptyState';
import FormSection from '../components/FormSection';
import MemberAvatar from '../components/MemberAvatar';
import { shortName } from '../components/MemberTile';
import ScreenContainer from '../components/ScreenContainer';
import Segmented from '../components/Segmented';
import { CATEGORIES, categoryById, categoryColor } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { exportReport } from '../services/reportService';
import { brand, palettes } from '../theme/colors';
import { radius, space } from '../theme/tokens';
import { tripDays } from '../utils/itinerary';
import { friendlyError } from '../utils/firebaseErrors';
import { formatCents } from '../utils/money';
import { byCategory, byDay, byPerson } from '../utils/stats';

// Botón redondeado de las acciones de arriba.
function ActionPill({ icon, label, onPress, busy }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={theme.colors.primary} />
      ) : (
        <Icon source={icon} size={18} color={theme.colors.primary} />
      )}
      <Text variant="labelLarge" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function GraficosScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, expenses, members, membersById, totalCents, currency, balances, transfers } = useTrip();
  const [personMode, setPersonMode] = useState('consumed');
  const [picked, setPicked] = useState(null); // categoría resaltada en la dona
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

  // La dona va en el orden fijo de las categorías; la lista de abajo, de mayor a menor.
  const ring = CATEGORIES.map((c) => ({
    id: c.id,
    value: (categories.find((x) => x.id === c.id) || {}).cents || 0,
    color: categoryColor(c.id, theme),
  }));
  const current = picked && categories.find((c) => c.id === picked);

  return (
    <ScreenContainer>
      <View style={styles.actions}>
        <ActionPill icon="file-pdf-box" label="Exportar PDF" onPress={onExport} busy={exporting} />
        <ActionPill icon="party-popper" label="El viaje en números" onPress={() => navigation.navigate('ResumenViaje')} />
      </View>

      {/* En qué se gastó: dona + leyenda */}
      <FormSection
        icon="chart-donut"
        title="En qué se gastó"
        right={
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {categories.length === 1 ? '1 categoría' : `${categories.length} categorías`}
          </Text>
        }
      >
        <View style={styles.donut}>
          <Donut
            items={ring}
            selected={picked}
            accessibilityLabel={`Gastos por categoría: ${categories
              .map((c) => `${categoryById(c.id).label} ${percent(c.cents)}`)
              .join(', ')}`}
            center={
              current ? (
                <DonutCenter label={categoryById(current.id).label} value={money(current.cents)} detail={percent(current.cents)} />
              ) : (
                <DonutCenter
                  label="Total"
                  value={money(totalCents)}
                  detail={expenses.length === 1 ? '1 gasto' : `${expenses.length} gastos`}
                />
              )
            }
          />
        </View>
        <View style={styles.legend}>
          {categories.map((c) => {
            const category = categoryById(c.id);
            const on = picked === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setPicked(on ? null : c.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${category.label}: ${money(c.cents)}, ${percent(c.cents)}`}
                style={[styles.legendRow, on ? { backgroundColor: theme.colors.surfaceVariant } : null]}
              >
                <View style={[styles.swatch, { backgroundColor: categoryColor(c.id, theme) }]} />
                <Icon source={category.icon} size={18} color={theme.colors.onSurfaceVariant} />
                <Text variant="bodyMedium" numberOfLines={1} style={{ flex: 1 }}>
                  {category.label}
                </Text>
                <Text variant="labelMedium" style={[styles.pct, { color: theme.colors.onSurfaceVariant }]}>
                  {percent(c.cents)}
                </Text>
                <Text variant="titleSmall" style={styles.legendValue}>
                  {money(c.cents)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </FormSection>

      {/* Por persona */}
      <FormSection icon="account-multiple-outline" title="Por persona">
        <Segmented
          options={[
            { value: 'consumed', label: 'Le toca' },
            { value: 'paid', label: 'Pagó' },
          ]}
          value={personMode}
          onChange={setPersonMode}
        />
        <BarList
          items={people[personMode].map((p) => ({
            id: p.id,
            label: shortName(membersById[p.id], p.id === user.uid),
            value: p.cents,
            valueText: money(p.cents),
            left: <MemberAvatar member={membersById[p.id]} size={32} />,
          }))}
        />
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {personMode === 'consumed'
            ? 'Lo que le corresponde a cada uno según cómo se dividió cada gasto.'
            : 'Lo que pagó cada uno, sin contar los pagos para saldar.'}
        </Text>
      </FormSection>

      {/* Por día */}
      <FormSection icon="calendar-month-outline" title="Por día">
        {spentOnTrip ? (
          <DayColumns days={daily.days} currency={currency} />
        ) : (
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Todavía no hay gastos en los días del viaje.
          </Text>
        )}
        {daily.before > 0 || daily.after > 0 ? (
          <View style={styles.outside}>
            {daily.before > 0 ? (
              <View style={[styles.outsidePill, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Icon source="airplane-takeoff" size={16} color={theme.colors.onSurfaceVariant} />
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  Antes del viaje
                </Text>
                <Text variant="labelLarge">{money(daily.before)}</Text>
              </View>
            ) : null}
            {daily.after > 0 ? (
              <View style={[styles.outsidePill, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Icon source="airplane-landing" size={16} color={theme.colors.onSurfaceVariant} />
                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  Después
                </Text>
                <Text variant="labelLarge">{money(daily.after)}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </FormSection>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  action: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  donut: { alignItems: 'center', paddingVertical: space.sm },
  legend: { gap: 2, marginHorizontal: -space.sm },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  pct: { minWidth: 40, textAlign: 'right' },
  legendValue: { minWidth: 84, textAlign: 'right' },
  outside: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  outsidePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    height: 32,
    borderRadius: radius.pill,
  },
});
