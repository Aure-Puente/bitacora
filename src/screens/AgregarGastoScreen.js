import React, { useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, TextInput as NativeInput, View } from 'react-native';
import { Button, Icon, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';

import ConfirmDialog from '../components/ConfirmDialog';
import DateTimeField from '../components/DateTimeField';
import FormError from '../components/FormError';
import FormSection from '../components/FormSection';
import MemberTile, { MemberGrid } from '../components/MemberTile';
import Panel from '../components/Panel';
import Pick, { PickRow } from '../components/Pick';
import ScreenContainer from '../components/ScreenContainer';
import Segmented from '../components/Segmented';
import SettingsRow from '../components/SettingsRow';
import SourceDialog from '../components/SourceDialog';
import SplitEditor, { parseInputs } from '../components/SplitEditor';
import StorageImage from '../components/StorageImage';
import { CATEGORIES } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { useTrip } from '../context/TripContext';
import useFiles from '../hooks/useFiles';
import { deleteExpense, saveExpense } from '../services/expenseService';
import { deleteFile, uploadFile } from '../services/fileService';
import { tick } from '../services/haptics';
import { sendPush } from '../services/notificationService';
import { radius, space } from '../theme/tokens';
import { crossedLevel } from '../utils/budget';
import { convertCents, lastRate, rateToText } from '../utils/currency';
import { toDate } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import { expenseDeletedMessages, expenseEditedMessages, expenseMessages } from '../utils/notifications';
import { currencySymbol, EXPENSE_CURRENCIES, formatCents, parseAmount } from '../utils/money';
import { toCents } from '../utils/settle';
import { equalInput, FULL_PERCENT, resolveShares, SPLIT_MODES, unitsToText } from '../utils/split';

// Enteros guardados -> texto de los campos.
function inputToTexts(input) {
  const texts = {};
  Object.keys(input || {}).forEach((id) => {
    texts[id] = unitsToText(input[id]);
  });
  return texts;
}

// Crea un gasto o, si recibe params.expenseId, lo edita.
export default function AgregarGastoScreen({ navigation, route }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, members, membersById, expenses, totalCents, currency } = useTrip();

  const expenseId = route.params && route.params.expenseId;
  const existing = useMemo(
    () => expenses.find((e) => e.id === expenseId) || null,
    [expenses, expenseId]
  );
  const allIds = useMemo(() => members.map((m) => m.uid || m.id), [members]);
  // Vos primero, después el resto en el orden del viaje.
  const ordered = useMemo(
    () => [...members].sort((a, b) => Number((b.uid || b.id) === user.uid) - Number((a.uid || a.id) === user.uid)),
    [members, user.uid]
  );

  const [description, setDescription] = useState(existing ? existing.description : '');
  // El monto se escribe en la moneda del gasto, que puede no ser la del viaje.
  const [expenseCurrency, setExpenseCurrency] = useState((existing && existing.currency) || currency);
  const [rateText, setRateText] = useState(existing ? rateToText(existing.rate) : '');
  const [amountText, setAmountText] = useState(
    existing ? String(existing.currency ? existing.originalAmount : existing.amount).replace('.', ',') : ''
  );
  const [amountFocused, setAmountFocused] = useState(false);
  const [paidBy, setPaidBy] = useState(existing ? existing.paidBy : user.uid);
  // null = todos los integrantes de hoy. Al guardar queda fijo: quien se suma después no paga gastos anteriores.
  const [splitIds, setSplitIds] = useState(existing ? existing.splitBetween : null);
  const [splitMode, setSplitMode] = useState((existing && existing.splitMode) || 'equal');
  const [splitTexts, setSplitTexts] = useState(inputToTexts(existing && existing.splitInput));
  const [category, setCategory] = useState(existing ? existing.category : 'comida');
  const [date, setDate] = useState(existing ? toDate(existing.date) || new Date() : new Date());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { field, text }
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Ticket: el guardado (receiptId) o uno recién elegido, que se sube al guardar el gasto.
  const { files } = useFiles(currentTrip.id, user.uid);
  const [receiptId, setReceiptId] = useState((existing && existing.receiptId) || null);
  const [newReceipt, setNewReceipt] = useState(null);
  const [choosingReceipt, setChoosingReceipt] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const uploadedRef = useRef(null); // si el gasto falla después de subirlo, no lo sube dos veces
  const receipt = files.find((f) => f.id === receiptId);
  const { online } = useConnection();

  const effectiveSplit = splitIds || allIds;
  const amount = parseAmount(amountText);
  const validAmount = Number.isFinite(amount) && amount > 0;

  // Todo en centavos: lo escrito (moneda del gasto) y lo que vale en la moneda del viaje.
  const isForeign = expenseCurrency !== currency;
  const rate = parseAmount(rateText);
  const validRate = !isForeign || (Number.isFinite(rate) && rate > 0);
  const originalCents = validAmount ? toCents(amount) : 0;
  const tripCents = isForeign ? (validRate ? convertCents(originalCents, rate) : 0) : originalCents;
  const perPerson = effectiveSplit.length ? Math.round(tripCents / effectiveSplit.length) : 0;

  const inputTotal = splitMode === 'percent' ? FULL_PERCENT : originalCents;
  const splitInput = parseInputs(splitTexts);
  const { shares, missing } = resolveShares({ input: splitInput, inputTotal, totalCents: tripCents });

  const clearError = () => {
    if (error) setError(null);
  };

  const onCurrency = (next) => {
    setExpenseCurrency(next);
    if (next !== currency) setRateText(rateToText(lastRate(expenses, next)));
  };

  // Arranca con lo mismo que partes iguales, para corregir solo lo que cambia.
  const onSplitMode = (next) => {
    setSplitMode(next);
    clearError();
    if (next === 'equal') return;
    setSplitTexts(inputToTexts(equalInput(effectiveSplit, next === 'percent' ? FULL_PERCENT : originalCents)));
  };

  const toggleSplit = (id) => {
    tick();
    clearError();
    const set = new Set(effectiveSplit);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    const next = allIds.filter((m) => set.has(m));
    setSplitIds(next.length === allIds.length ? null : next);
  };

  const onSave = async () => {
    setError(null);
    if (!validAmount) {
      setError({ field: 'amount', text: 'Poné cuánto salió.' });
      return;
    }
    if (!validRate) {
      setError({ field: 'rate', text: `Poné la cotización: cuánto vale 1 ${expenseCurrency} en ${currency}.` });
      return;
    }
    if (tripCents <= 0) {
      setError({ field: 'rate', text: 'Con esa cotización el gasto queda en cero.' });
      return;
    }
    if (!description.trim()) {
      setError({ field: 'description', text: 'Escribí qué se pagó (ej: Cena).' });
      return;
    }
    if (splitMode === 'equal' && !effectiveSplit.length) {
      setError({ field: 'split', text: 'Elegí entre quiénes se divide.' });
      return;
    }
    if (splitMode !== 'equal' && !shares) {
      setError({
        field: 'split',
        text: splitMode === 'percent' ? 'Los porcentajes tienen que sumar 100 %.' : 'Los montos tienen que sumar el total del gasto.',
      });
      return;
    }
    setSaving(true);
    try {
      let finalReceiptId = receiptId;
      if (newReceipt && (online || uploadedRef.current)) {
        if (!uploadedRef.current) {
          uploadedRef.current = await uploadFile(
            currentTrip.id,
            user,
            newReceipt,
            { kind: 'ticket', visibility: 'group', name: `Ticket: ${description.trim()}` },
            setUploadProgress
          );
        }
        finalReceiptId = uploadedRef.current;
      }
      const saved = {
        description: description.trim(),
        amount: tripCents / 100,
        paidBy,
        splitBetween: splitMode === 'equal' ? effectiveSplit : Object.keys(shares),
        shares: splitMode === 'equal' ? null : shares,
      };
      const savedId = await saveExpense(
        currentTrip.id,
        user,
        {
          description,
          amount: tripCents / 100,
          paidBy,
          splitBetween: splitMode === 'equal' ? effectiveSplit : Object.keys(shares),
          category,
          date,
          receiptId: finalReceiptId,
          split: splitMode === 'equal' ? {} : { mode: splitMode, input: splitInput, shares },
          foreign: isForeign ? { currency: expenseCurrency, originalAmount: originalCents / 100, rate } : {},
        },
        existing ? existing.id : undefined
      );
      // Si se cambió o quitó un ticket mío, se borra el anterior (el de otra persona queda en Documentos).
      const oldId = existing && existing.receiptId;
      const old = oldId && oldId !== finalReceiptId && files.find((f) => f.id === oldId);
      if (old && old.ownerId === user.uid) deleteFile(currentTrip.id, old).catch(() => {});
      if (newReceipt && finalReceiptId === receiptId) {
        Alert.alert('Gasto guardado', 'Sin conexión no se puede subir el ticket. Agregalo después, editando el gasto.');
      }
      if (!existing) {
        sendPush(
          expenseMessages({ trip: currentTrip, expense: saved, expenseId: savedId, authorId: user.uid, membersById, currency })
        );
      } else {
        sendPush(
          expenseEditedMessages({
            trip: currentTrip,
            before: existing,
            after: saved,
            expenseId: existing.id,
            authorId: user.uid,
            membersById,
            currency,
          })
        );
      }
      const before = existing ? totalCents - toCents(existing.amount) : totalCents;
      const crossed = crossedLevel(existing ? totalCents : before, before + tripCents, currentTrip.budget);
      if (crossed) {
        Alert.alert(
          'Presupuesto',
          crossed === 'over'
            ? 'Con este gasto se pasaron del presupuesto del viaje.'
            : 'Ya gastaron más del 80 % del presupuesto del viaje.'
        );
      }
      navigation.goBack();
    } catch (e) {
      setError({ field: null, text: friendlyError(e) });
      setSaving(false);
      setUploadProgress(0);
    }
  };

  const onReceiptPicked = ([file]) => {
    uploadedRef.current = null;
    setNewReceipt(file);
  };

  const onReceiptRemove = () => {
    uploadedRef.current = null;
    setNewReceipt(null);
    setReceiptId(null);
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteExpense(currentTrip.id, existing.id);
      sendPush(expenseDeletedMessages({ trip: currentTrip, expense: existing, authorId: user.uid, membersById, currency }));
      setConfirmDelete(false);
      navigation.goBack();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      Alert.alert('Ups', friendlyError(e));
    }
  };

  const outline = { borderRadius: radius.md };
  const amountError = !!error && error.field === 'amount';
  const currencies = [currency, ...EXPENSE_CURRENCIES.filter((c) => c !== currency)];
  const allSplit = effectiveSplit.length === allIds.length;

  return (
    <ScreenContainer
      footer={
        <View style={{ gap: space.md }}>
          <FormError text={error && error.text} />
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            {existing ? 'Guardar cambios' : 'Guardar gasto'}
          </Button>
        </View>
      }
    >
      {/* Cuánto: el monto grande, la moneda y, si es otra, la cotización */}
      <Panel style={styles.first}>
        <Panel.Content style={{ gap: space.md }}>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            ¿Cuánto salió?
          </Text>
          <View
            style={[
              styles.amountRow,
              {
                borderBottomColor: amountError
                  ? theme.colors.error
                  : amountFocused
                    ? theme.colors.primary
                    : theme.colors.outlineVariant,
              },
            ]}
          >
            <Text variant="headlineMedium" style={{ color: amountText ? theme.colors.onSurface : theme.colors.outline }}>
              {currencySymbol(expenseCurrency)}
            </Text>
            <NativeInput
              value={amountText}
              onChangeText={(t) => {
                setAmountText(t);
                clearError();
              }}
              onFocus={() => setAmountFocused(true)}
              onBlur={() => setAmountFocused(false)}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={theme.colors.outline}
              selectionColor={theme.colors.primary}
              accessibilityLabel={`Monto en ${expenseCurrency}`}
              autoFocus={!existing}
              style={[styles.amountInput, theme.fonts.displaySmall, { color: theme.colors.onSurface }]}
            />
          </View>
          <PickRow edge={space.lg}>
            {currencies.map((c) => (
              <Pick key={c} label={c} selected={expenseCurrency === c} onPress={() => onCurrency(c)} />
            ))}
          </PickRow>
          {isForeign ? (
            <View style={[styles.rateBox, { backgroundColor: theme.colors.surfaceVariant }]}>
              <View style={styles.rateRow}>
                <Text variant="titleSmall">1 {expenseCurrency} =</Text>
                <View
                  style={[
                    styles.rateField,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: error && error.field === 'rate' ? theme.colors.error : theme.colors.outlineVariant,
                    },
                  ]}
                >
                  <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    {currencySymbol(currency)}
                  </Text>
                  <NativeInput
                    value={rateText}
                    onChangeText={(t) => {
                      setRateText(t);
                      clearError();
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={theme.colors.outline}
                    selectionColor={theme.colors.primary}
                    accessibilityLabel={`Cotización: cuánto vale 1 ${expenseCurrency} en ${currency}`}
                    style={[styles.rateInput, theme.fonts.bodyLarge, { color: theme.colors.onSurface }]}
                  />
                </View>
              </View>
              <View style={styles.rateRow}>
                <Icon source="swap-horizontal" size={16} color={theme.colors.onSurfaceVariant} />
                <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                  {tripCents > 0 ? (
                    <>
                      Se guarda como{' '}
                      <Text variant="labelLarge" style={{ color: theme.colors.onSurface }}>
                        {formatCents(tripCents, currency)}
                      </Text>
                    </>
                  ) : rateText ? (
                    'Poné el monto para ver cuánto queda.'
                  ) : (
                    `Cuánto vale 1 ${expenseCurrency} en ${currency}.`
                  )}
                </Text>
              </View>
            </View>
          ) : null}
        </Panel.Content>
      </Panel>

      {/* Qué */}
      <FormSection icon="receipt-text-outline" title="Qué se pagó">
        <TextInput
          label="Descripción"
          mode="outlined"
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            clearError();
          }}
          placeholder="Ej: Cena en el centro"
          maxLength={120}
          error={!!error && error.field === 'description'}
          outlineStyle={outline}
        />
        <View style={styles.wrap}>
          {CATEGORIES.map((c) => (
            <Pick key={c.id} icon={c.icon} label={c.label} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </View>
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
                selected={paidBy === id}
                onPress={() => {
                  tick();
                  setPaidBy(id);
                }}
              />
            );
          })}
        </MemberGrid>
      </FormSection>

      {/* Cómo se divide */}
      <FormSection
        icon="account-multiple-outline"
        title="Cómo se divide"
        right={
          splitMode === 'equal' && !allSplit && allIds.length > 1 ? (
            <Button compact mode="text" onPress={() => setSplitIds(null)}>
              Todos
            </Button>
          ) : null
        }
      >
        <Segmented
          options={SPLIT_MODES.map((m) => ({ value: m.id, label: m.label }))}
          value={splitMode}
          onChange={onSplitMode}
        />
        {splitMode === 'equal' ? (
          <>
            <MemberGrid>
              {ordered.map((m) => {
                const id = m.uid || m.id;
                const inSplit = effectiveSplit.includes(id);
                return (
                  <MemberTile
                    key={id}
                    member={m}
                    me={id === user.uid}
                    selected={inSplit}
                    detail={inSplit && tripCents > 0 ? formatCents(perPerson, currency) : inSplit ? null : 'No paga'}
                    onPress={() => toggleSplit(id)}
                  />
                );
              })}
            </MemberGrid>
            <View
              style={[
                styles.summary,
                { backgroundColor: effectiveSplit.length ? theme.colors.surfaceVariant : theme.colors.errorContainer },
              ]}
            >
              <Icon
                source={effectiveSplit.length ? 'calculator-variant-outline' : 'account-question-outline'}
                size={18}
                color={effectiveSplit.length ? theme.colors.onSurfaceVariant : theme.colors.onErrorContainer}
              />
              <Text
                variant="bodySmall"
                style={{ flex: 1, color: effectiveSplit.length ? theme.colors.onSurfaceVariant : theme.colors.onErrorContainer }}
              >
                {!effectiveSplit.length
                  ? 'Elegí al menos a una persona.'
                  : allSplit
                    ? `Entre todos${tripCents > 0 ? `: ${formatCents(perPerson, currency)} cada uno` : ''}.`
                    : `Entre ${effectiveSplit.length} ${effectiveSplit.length === 1 ? 'persona' : 'personas'}${
                        tripCents > 0 ? `: ${formatCents(perPerson, currency)} cada uno` : ''
                      }.`}
              </Text>
            </View>
          </>
        ) : (
          <SplitEditor
            mode={splitMode}
            members={ordered}
            myUid={user.uid}
            texts={splitTexts}
            missing={missing}
            currency={expenseCurrency}
            onChange={(id, text) => {
              setSplitTexts((t) => ({ ...t, [id]: text }));
              clearError();
            }}
          />
        )}
      </FormSection>

      {/* Cuándo */}
      <FormSection icon="calendar-month-outline" title="Cuándo">
        <DateTimeField mode="date" value={date} onChange={setDate} />
      </FormSection>

      {/* Ticket */}
      <FormSection
        icon="paperclip"
        title="Ticket"
        right={
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Opcional
          </Text>
        }
      >
        {newReceipt || receipt ? (
          <View style={styles.receiptRow}>
            {newReceipt ? (
              <Image source={{ uri: newReceipt.uri }} style={styles.receipt} />
            ) : (
              <Pressable
                onPress={() => navigation.navigate('VerArchivo', { fileId: receipt.id })}
                accessibilityRole="imagebutton"
                accessibilityLabel="Ver ticket"
              >
                <StorageImage path={receipt.thumbPath} style={styles.receipt} />
              </Pressable>
            )}
            <View style={{ flex: 1, gap: space.sm }}>
              <Text variant="titleSmall">{newReceipt ? 'Ticket nuevo' : 'Ticket adjunto'}</Text>
              <View style={styles.tools}>
                <Pressable
                  onPress={() => setChoosingReceipt(true)}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel="Cambiar ticket"
                  style={[styles.toolPill, { backgroundColor: theme.colors.primaryContainer }]}
                >
                  <Icon source="camera-outline" size={16} color={theme.colors.primary} />
                  <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                    Cambiar
                  </Text>
                </Pressable>
                <Pressable
                  onPress={onReceiptRemove}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel="Quitar ticket"
                  style={[styles.toolPill, { borderWidth: 1, borderColor: theme.colors.outlineVariant }]}
                >
                  <Icon source="close" size={16} color={theme.colors.error} />
                  <Text variant="labelLarge" style={{ color: theme.colors.error }}>
                    Quitar
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setChoosingReceipt(true)}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Adjuntar foto del ticket"
            style={({ pressed }) => [
              styles.attach,
              { borderColor: theme.colors.outline, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
            ]}
          >
            <View style={[styles.attachIcon, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source="camera-plus-outline" size={22} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="titleSmall">Adjuntar el ticket</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Sacale una foto o elegila de la galería
              </Text>
            </View>
          </Pressable>
        )}
        {saving && newReceipt ? <ProgressBar progress={uploadProgress} style={styles.progress} /> : null}
      </FormSection>
      <SourceDialog visible={choosingReceipt} onPicked={onReceiptPicked} onDismiss={() => setChoosingReceipt(false)} />

      {existing ? (
        <Panel style={{ marginTop: space.xl }}>
          <SettingsRow
            icon="delete-outline"
            title="Eliminar gasto"
            description="Se borra para todos y se recalculan los saldos"
            danger
            last
            onPress={saving ? undefined : () => setConfirmDelete(true)}
          />
        </Panel>
      ) : null}

      {existing ? (
        <ConfirmDialog
          visible={confirmDelete}
          title="¿Eliminar el gasto?"
          message={`"${existing.description}" se borra para todo el grupo y se recalculan los saldos.`}
          confirmLabel="Eliminar"
          busy={deleting}
          onConfirm={onDelete}
          onDismiss={() => setConfirmDelete(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  first: { marginTop: space.sm },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: 2, paddingBottom: space.xs },
  amountInput: { flex: 1, minWidth: 0, padding: 0 },
  rateBox: { borderRadius: radius.md, padding: space.md, gap: space.sm },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rateField: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  rateInput: { flex: 1, minWidth: 0, padding: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, padding: space.md },
  receiptRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  receipt: { width: 80, height: 80, borderRadius: radius.md },
  tools: { flexDirection: 'row', gap: space.sm },
  toolPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: space.md, borderRadius: radius.pill },
  attach: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  attachIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  progress: { height: 6, borderRadius: 3 },
});
