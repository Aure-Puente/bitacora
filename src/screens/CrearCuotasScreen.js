import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput as NativeInput, View } from 'react-native';
import { Button, Icon, Text, TextInput, useTheme } from 'react-native-paper';

import FormError from '../components/FormError';
import FormSection from '../components/FormSection';
import MemberTile, { MemberGrid } from '../components/MemberTile';
import OptionsDialog from '../components/OptionsDialog';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { tick } from '../services/haptics';
import { createPlan } from '../services/planService';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { installmentAmounts } from '../utils/installments';
import { currencySymbol, formatCents, parseAmount } from '../utils/money';
import { DEFAULT_REMINDER_DAY } from '../utils/notifications';
import { splitCents, toCents } from '../utils/settle';

const MAX_INSTALLMENTS = 60;
const DAYS = Array.from({ length: 28 }, (_, i) => ({ value: i + 1, label: `Día ${i + 1} de cada mes` }));

// Botón redondo de − / + del contador de cuotas.
function StepButton({ icon, onPress, disabled, label }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: theme.colors.primaryContainer, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Icon source={icon} size={22} color={theme.colors.primary} />
    </Pressable>
  );
}

// Plan de cuotas: quien pagó (por ej. los vuelos) y cuánto le devuelve cada uno, en N cuotas.
export default function CrearCuotasScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, members, currency } = useTrip();

  const [title, setTitle] = useState('Vuelos');
  const [totalText, setTotalText] = useState('');
  const [totalFocused, setTotalFocused] = useState(false);
  const [installments, setInstallments] = useState(12);
  const [reminderDay, setReminderDay] = useState(DEFAULT_REMINDER_DAY);
  const [choosingDay, setChoosingDay] = useState(false);
  const [creditorId, setCreditorId] = useState(user.uid);
  const [participantIds, setParticipantIds] = useState(null); // null = todos
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { field, text }

  // Vos primero, después el resto en el orden del viaje.
  const ordered = useMemo(
    () => [...members].sort((a, b) => Number((b.uid || b.id) === user.uid) - Number((a.uid || a.id) === user.uid)),
    [members, user.uid]
  );
  const allIds = useMemo(() => members.map((m) => m.uid || m.id), [members]);
  const ids = useMemo(
    () => Array.from(new Set([creditorId, ...(participantIds || allIds)])),
    [creditorId, participantIds, allIds]
  );
  const debtorIds = ids.filter((id) => id !== creditorId);

  const total = parseAmount(totalText);
  const validTotal = Number.isFinite(total) && total > 0;
  // En centavos: la suma da siempre el total (los sueltos quedan a cargo de quien pagó, que va primero).
  const shares = validTotal ? splitCents(toCents(total), ids) : {};
  const share = shares[debtorIds[0]] || 0;
  const perInstallment = share ? installmentAmounts(share, installments)[0] : 0;

  const clearError = () => {
    if (error) setError(null);
  };

  const toggleParticipant = (id) => {
    if (id === creditorId) return;
    tick();
    clearError();
    const set = new Set(ids);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    const next = allIds.filter((m) => set.has(m));
    setParticipantIds(next.length === allIds.length ? null : next);
  };

  const changeInstallments = (delta) => {
    tick();
    setInstallments((n) => Math.max(1, Math.min(MAX_INSTALLMENTS, n + delta)));
  };

  const onSave = async () => {
    setError(null);
    if (!validTotal) {
      setError({ field: 'total', text: 'Poné el total que se pagó.' });
      return;
    }
    if (!title.trim()) {
      setError({ field: 'title', text: 'Poné un nombre al plan (ej: Vuelos).' });
      return;
    }
    if (!debtorIds.length) {
      setError({ field: 'debtors', text: 'Elegí al menos a una persona que devuelva.' });
      return;
    }
    setSaving(true);
    try {
      await createPlan(currentTrip.id, {
        title,
        totalAmount: total,
        installments,
        creditorId,
        debtors: debtorIds.map((uid) => ({ uid, owed: shares[uid] / 100 })),
        createdBy: user.uid,
        reminderDay,
      });
      navigation.goBack();
    } catch (e) {
      setError({ field: null, text: friendlyError(e) });
      setSaving(false);
    }
  };

  const totalError = !!error && error.field === 'total';

  return (
    <ScreenContainer
      footer={
        <View style={{ gap: space.md }}>
          <FormError text={error && error.text} />
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            Crear plan
          </Button>
        </View>
      }
    >
      {/* Total y nombre */}
      <Panel style={styles.first}>
        <Panel.Content style={{ gap: space.md }}>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            ¿Cuánto se pagó en total?
          </Text>
          <View
            style={[
              styles.amountRow,
              {
                borderBottomColor: totalError
                  ? theme.colors.error
                  : totalFocused
                    ? theme.colors.primary
                    : theme.colors.outlineVariant,
              },
            ]}
          >
            <Text variant="headlineMedium" style={{ color: totalText ? theme.colors.onSurface : theme.colors.outline }}>
              {currencySymbol(currency)}
            </Text>
            <NativeInput
              value={totalText}
              onChangeText={(t) => {
                setTotalText(t);
                clearError();
              }}
              onFocus={() => setTotalFocused(true)}
              onBlur={() => setTotalFocused(false)}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={theme.colors.outline}
              selectionColor={theme.colors.primary}
              accessibilityLabel="Total que se pagó"
              autoFocus
              style={[styles.amountInput, theme.fonts.displaySmall, { color: theme.colors.onSurface }]}
            />
          </View>
          <TextInput
            label="Nombre del plan"
            mode="outlined"
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              clearError();
            }}
            placeholder="Ej: Vuelos"
            maxLength={80}
            error={!!error && error.field === 'title'}
            outlineStyle={{ borderRadius: radius.md }}
          />
        </Panel.Content>
      </Panel>

      {/* Cuotas y recordatorio */}
      <FormSection icon="calendar-sync-outline" title="Cuotas">
        <View style={styles.stepper}>
          <StepButton icon="minus" label="Una cuota menos" onPress={() => changeInstallments(-1)} disabled={installments <= 1} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="headlineMedium">{installments}</Text>
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {installments === 1 ? 'cuota' : 'cuotas'}
            </Text>
          </View>
          <StepButton
            icon="plus"
            label="Una cuota más"
            onPress={() => changeInstallments(1)}
            disabled={installments >= MAX_INSTALLMENTS}
          />
        </View>
        <Pressable
          onPress={() => setChoosingDay(true)}
          accessibilityRole="button"
          accessibilityLabel={`Recordatorio: día ${reminderDay} de cada mes. Cambiar`}
          style={({ pressed }) => [
            styles.field,
            { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
          ]}
        >
          <Icon source="bell-ring-outline" size={20} color={theme.colors.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyLarge">Día {reminderDay} de cada mes</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Recordatorio a quienes deben
            </Text>
          </View>
          <Icon source="chevron-down" size={20} color={theme.colors.onSurfaceVariant} />
        </Pressable>
      </FormSection>

      {/* Quién pagó */}
      <FormSection icon="wallet-outline" title="Quién pagó">
        <MemberGrid>
          {ordered.map((m) => {
            const id = m.uid || m.id;
            return (
              <MemberTile
                key={id}
                member={m}
                me={id === user.uid}
                single
                selected={creditorId === id}
                onPress={() => {
                  tick();
                  setCreditorId(id);
                }}
              />
            );
          })}
        </MemberGrid>
      </FormSection>

      {/* Quiénes devuelven */}
      <FormSection icon="account-multiple-outline" title="Quiénes le devuelven">
        <MemberGrid>
          {ordered
            .filter((m) => (m.uid || m.id) !== creditorId)
            .map((m) => {
              const id = m.uid || m.id;
              const on = ids.includes(id);
              return (
                <MemberTile
                  key={id}
                  member={m}
                  me={id === user.uid}
                  selected={on}
                  detail={on ? (share ? formatCents(share, currency) : null) : 'No participa'}
                  onPress={() => toggleParticipant(id)}
                />
              );
            })}
        </MemberGrid>
        <View style={[styles.note, { backgroundColor: theme.colors.surfaceVariant }]}>
          <Icon source="calculator-variant-outline" size={18} color={theme.colors.onSurfaceVariant} />
          <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
            Se reparte en partes iguales entre {ids.length} {ids.length === 1 ? 'persona' : 'personas'}, contando a quien pagó.
          </Text>
        </View>
      </FormSection>

      {/* Cómo queda */}
      {share && debtorIds.length ? (
        <View style={[styles.preview, { backgroundColor: theme.colors.primaryContainer }]}>
          <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
            Cada uno devuelve
          </Text>
          <Text variant="headlineSmall" style={{ color: theme.colors.onPrimaryContainer }}>
            {formatCents(share, currency)}
          </Text>
          <View style={styles.previewRow}>
            <Icon source="calendar-month-outline" size={16} color={theme.colors.primary} />
            <Text variant="bodyMedium" style={{ color: theme.colors.onPrimaryContainer }}>
              {installments === 1 ? 'En 1 cuota' : `${installments} cuotas de ${formatCents(perInstallment, currency)}`}
            </Text>
          </View>
        </View>
      ) : null}

      <OptionsDialog
        visible={choosingDay}
        title="Día del recordatorio"
        icon="bell-ring-outline"
        options={DAYS}
        selected={reminderDay}
        onSelect={(day) => {
          setChoosingDay(false);
          setReminderDay(day);
        }}
        onDismiss={() => setChoosingDay(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: 2, paddingBottom: space.xs },
  amountInput: { flex: 1, minWidth: 0, padding: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  step: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  preview: { marginTop: space.lg, borderRadius: radius.lg, padding: space.lg, gap: 2 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
});
