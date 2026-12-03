import React, { useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  HelperText,
  ProgressBar,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';

import DateTimeField from '../components/DateTimeField';
import MemberChip from '../components/MemberChip';
import ScreenContainer from '../components/ScreenContainer';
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
import { sendPush } from '../services/notificationService';
import { crossedLevel } from '../utils/budget';
import { convertCents, lastRate, rateToText } from '../utils/currency';
import { toDate } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import { expenseMessages } from '../utils/notifications';
import { EXPENSE_CURRENCIES, formatCents, parseAmount } from '../utils/money';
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

  const [description, setDescription] = useState(existing ? existing.description : '');
  // El monto se escribe en la moneda del gasto, que puede no ser la del viaje.
  const [expenseCurrency, setExpenseCurrency] = useState((existing && existing.currency) || currency);
  const [rateText, setRateText] = useState(existing ? rateToText(existing.rate) : '');
  const [amountText, setAmountText] = useState(
    existing ? String(existing.currency ? existing.originalAmount : existing.amount).replace('.', ',') : ''
  );
  const [paidBy, setPaidBy] = useState(existing ? existing.paidBy : user.uid);
  // null = todos los integrantes de hoy. Al guardar queda fijo: quien se suma después no paga gastos anteriores.
  const [splitIds, setSplitIds] = useState(existing ? existing.splitBetween : null);
  const [splitMode, setSplitMode] = useState((existing && existing.splitMode) || 'equal');
  const [splitTexts, setSplitTexts] = useState(inputToTexts(existing && existing.splitInput));
  const [category, setCategory] = useState(existing ? existing.category : 'comida');
  const [date, setDate] = useState(existing ? toDate(existing.date) || new Date() : new Date());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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

  const onCurrency = (next) => {
    setExpenseCurrency(next);
    if (next !== currency) setRateText(rateToText(lastRate(expenses, next)));
  };

  // Arranca con lo mismo que partes iguales, para corregir solo lo que cambia.
  const onSplitMode = (next) => {
    setSplitMode(next);
    if (next === 'equal') return;
    setSplitTexts(inputToTexts(equalInput(effectiveSplit, next === 'percent' ? FULL_PERCENT : originalCents)));
  };

  const toggleSplit = (id) => {
    const set = new Set(effectiveSplit);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    const next = allIds.filter((m) => set.has(m));
    setSplitIds(next.length === allIds.length ? null : next);
  };

  const onSave = async () => {
    setError('');
    if (!description.trim()) {
      setError('Escribí una descripción (ej: Cena).');
      return;
    }
    if (!validAmount) {
      setError('Ingresá un monto mayor a cero.');
      return;
    }
    if (!validRate) {
      setError(`Ingresá la cotización: cuánto vale 1 ${expenseCurrency} en ${currency}.`);
      return;
    }
    if (tripCents <= 0) {
      setError('Con esa cotización el gasto queda en cero.');
      return;
    }
    if (splitMode === 'equal' && !effectiveSplit.length) {
      setError('Elegí entre quiénes se divide el gasto.');
      return;
    }
    if (splitMode !== 'equal' && !shares) {
      setError(
        splitMode === 'percent' ? 'Los porcentajes tienen que sumar 100 %.' : 'Los montos tienen que sumar el total del gasto.'
      );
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
      setError(friendlyError(e));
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

  const onDelete = () => {
    Alert.alert('Eliminar gasto', '¿Seguro que querés eliminar este gasto?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteExpense(currentTrip.id, existing.id);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Ups', friendlyError(e));
          }
        },
      },
    ]);
  };

  return (
    <ScreenContainer
      footer={
        <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
          {existing ? 'Guardar cambios' : 'Guardar gasto'}
        </Button>
      }
    >
      <TextInput
        label="¿Qué se pagó?"
        mode="outlined"
        value={description}
        onChangeText={setDescription}
        placeholder="Ej: Cena en el centro"
        style={styles.input}
      />
      <TextInput
        label="Monto"
        mode="outlined"
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        left={<TextInput.Affix text={expenseCurrency === 'ARS' ? '$' : expenseCurrency} />}
        style={styles.input}
      />
      <View style={styles.wrapRow}>
        {[currency, ...EXPENSE_CURRENCIES.filter((c) => c !== currency)].map((c) => (
          <Chip key={c} compact selected={expenseCurrency === c} showSelectedOverlay onPress={() => onCurrency(c)}>
            {c}
          </Chip>
        ))}
      </View>
      {isForeign ? (
        <>
          <TextInput
            label={`Cotización: 1 ${expenseCurrency} en ${currency}`}
            mode="outlined"
            value={rateText}
            onChangeText={setRateText}
            keyboardType="decimal-pad"
            style={styles.rate}
          />
          <HelperText type="info" visible>
            {tripCents > 0
              ? `Se guarda como ${formatCents(tripCents, currency)}.`
              : 'Queda propuesta la última que usaron.'}
          </HelperText>
        </>
      ) : null}

      <Text variant="titleSmall" style={styles.label}>
        ¿Quién pagó?
      </Text>
      <View style={styles.wrapRow}>
        {members.map((m) => {
          const id = m.uid || m.id;
          return (
            <MemberChip key={id} member={m} selected={paidBy === id} onPress={() => setPaidBy(id)} />
          );
        })}
      </View>

      <Text variant="titleSmall" style={styles.label}>
        ¿Cómo se divide?
      </Text>
      <SegmentedButtons
        value={splitMode}
        onValueChange={onSplitMode}
        buttons={SPLIT_MODES.map((m) => ({ value: m.id, label: m.label }))}
        style={{ marginBottom: 12 }}
      />
      {splitMode === 'equal' ? (
        <View style={styles.wrapRow}>
          <Chip
            selected={effectiveSplit.length === allIds.length}
            showSelectedOverlay
            icon="account-group"
            onPress={() => setSplitIds(null)}
          >
            Todos
          </Chip>
          {members.map((m) => {
            const id = m.uid || m.id;
            return (
              <MemberChip
                key={id}
                member={m}
                selected={effectiveSplit.includes(id)}
                onPress={() => toggleSplit(id)}
              />
            );
          })}
        </View>
      ) : (
        <SplitEditor
          mode={splitMode}
          members={members}
          texts={splitTexts}
          missing={missing}
          currency={expenseCurrency}
          onChange={(id, text) => setSplitTexts((t) => ({ ...t, [id]: text }))}
        />
      )}
      {splitMode === 'equal' && tripCents > 0 && effectiveSplit.length ? (
        <HelperText type="info" visible>
          Aprox. {formatCents(perPerson, currency)} por persona ({effectiveSplit.length}{' '}
          {effectiveSplit.length === 1 ? 'persona' : 'personas'}).
        </HelperText>
      ) : null}

      <Text variant="titleSmall" style={styles.label}>
        Categoría
      </Text>
      <View style={styles.wrapRow}>
        {CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            icon={c.icon}
            selected={category === c.id}
            showSelectedOverlay
            onPress={() => setCategory(c.id)}
          >
            {c.label}
          </Chip>
        ))}
      </View>

      <View style={{ marginTop: 12 }}>
        <DateTimeField label="Fecha" mode="date" value={date} onChange={setDate} />
      </View>

      <Text variant="titleSmall" style={styles.label}>
        Ticket (opcional)
      </Text>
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
          <View style={{ alignItems: 'flex-start' }}>
            <Button mode="text" icon="camera-outline" disabled={saving} onPress={() => setChoosingReceipt(true)}>
              Cambiar
            </Button>
            <Button mode="text" icon="close" disabled={saving} onPress={onReceiptRemove}>
              Quitar
            </Button>
          </View>
        </View>
      ) : (
        <Button
          mode="outlined"
          icon="camera-outline"
          disabled={saving}
          onPress={() => setChoosingReceipt(true)}
          style={{ alignSelf: 'flex-start' }}
        >
          Adjuntar foto del ticket
        </Button>
      )}
      <SourceDialog
        visible={choosingReceipt}
        onPicked={onReceiptPicked}
        onDismiss={() => setChoosingReceipt(false)}
      />
      {saving && newReceipt ? <ProgressBar progress={uploadProgress} style={styles.progress} /> : null}

      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}

      {existing ? (
        <Button
          mode="text"
          textColor={theme.colors.error}
          icon="delete-outline"
          onPress={onDelete}
          disabled={saving}
          style={{ marginTop: 8 }}
        >
          Eliminar gasto
        </Button>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rate: { marginTop: 8 },
  receiptRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  receipt: { width: 96, height: 96, borderRadius: 12 },
  progress: { height: 8, borderRadius: 4, marginTop: 12 },
  input: { marginBottom: 12 },
  label: { marginTop: 16, marginBottom: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
});
