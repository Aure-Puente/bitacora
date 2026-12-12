import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Icon, IconButton, Modal, Portal, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import ColorPicker from '../components/ColorPicker';
import DateTimeField from '../components/DateTimeField';
import Section from '../components/FormSection';
import ScreenContainer from '../components/ScreenContainer';
import TripIcon from '../components/TripIcon';
import { useTrip } from '../context/TripContext';
import { radius, space } from '../theme/tokens';
import { DEFAULT_TRIP_COLOR, DEFAULT_TRIP_ICON, TRIP_ICONS, tripColorOf, tripIconOf } from '../theme/tripThemes';
import { normalizeHex, readableOn } from '../utils/color';
import { formatShortDate, toDate, tripLengthText } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import Pick, { PickRow } from '../components/Pick';
import { isTransport, TRANSPORTS } from '../utils/transport';
import { useAuth } from '../context/AuthContext';
import { sendPush } from '../services/notificationService';
import { tripDatesMessages } from '../utils/notifications';
import { CURRENCIES } from '../utils/money';

function defaultDeparture() {
  const d = new Date();
  d.setDate(d.getDate() + 60);
  d.setHours(8, 0, 0, 0);
  return d;
}

function IconCell({ name, selected, color, onPress }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`Ícono ${name}`}
      style={[
        styles.iconCell,
        {
          backgroundColor: selected ? color : theme.colors.surfaceVariant,
          borderColor: selected ? color : 'transparent',
        },
      ]}
    >
      <Icon source={name} size={24} color={selected ? readableOn(color) : theme.colors.onSurfaceVariant} />
    </Pressable>
  );
}

// Crea un viaje nuevo o, con params.editing = true, edita el viaje actual.
export default function CrearViajeScreen({ navigation, route }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, createTrip, updateTrip, membersById } = useTrip();
  const editing = !!(route.params && route.params.editing && currentTrip);
  const initial = editing ? currentTrip : null;

  const [name, setName] = useState(initial ? initial.name : '');
  const [destination, setDestination] = useState(initial ? initial.destination || '' : '');
  const [icon, setIcon] = useState(initial ? tripIconOf(initial) : DEFAULT_TRIP_ICON);
  const [color, setColor] = useState(initial ? tripColorOf(initial) : DEFAULT_TRIP_COLOR);
  const [currency, setCurrency] = useState(initial ? initial.currency || 'ARS' : 'ARS');
  // Cómo viajan (opcional): si no eligen, Inicio usa íconos de calendario.
  const [transport, setTransport] = useState(initial && isTransport(initial.transport) ? initial.transport : null);
  const [departure, setDeparture] = useState(initial ? toDate(initial.departureAt) : defaultDeparture());
  const [returnDate, setReturnDate] = useState(() => {
    if (initial) return toDate(initial.returnAt);
    const d = defaultDeparture();
    d.setDate(d.getDate() + 7);
    d.setHours(20, 0, 0, 0);
    return d;
  });
  const [allIcons, setAllIcons] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { field: 'name' | 'dates' | null, text }
  const scrollRef = useRef(null);
  const nameRef = useRef(null);

  // La fila de íconos arranca con el elegido al principio (se arma una sola vez para que no salte al tocar).
  const [rowIcons] = useState(() => [icon, ...TRIP_ICONS.filter((i) => i !== icon)]);

  const datesOk = returnDate.getTime() > departure.getTime();
  // El aviso de fechas se va solo cuando se corrigen.
  const shownError = error && !(error.field === 'dates' && datesOk) ? error : null;
  const length = datesOk ? tripLengthText(departure, returnDate) : '';
  // "3 feb → 10 feb 2027": el año una sola vez (y solo si no es el actual).
  const sameYear = departure.getFullYear() === returnDate.getFullYear();
  const range = `${formatShortDate(departure, sameYear ? departure : undefined)} → ${formatShortDate(returnDate)}`;

  const onSave = async () => {
    setError(null);
    if (!name.trim()) {
      setError({ field: 'name', text: 'Falta el nombre del viaje.' });
      // Lleva al campo y lo deja listo para escribir.
      if (scrollRef.current) scrollRef.current.scrollTo({ y: 0, animated: true });
      if (nameRef.current) nameRef.current.focus();
      return;
    }
    if (!normalizeHex(color)) {
      setError({ field: null, text: 'El color no es válido.' });
      return;
    }
    if (!datesOk) {
      setError({ field: 'dates', text: 'El regreso tiene que ser después de la salida.' });
      return;
    }
    setSaving(true);
    try {
      const data = {
        name,
        destination,
        icon,
        theme: { primary: normalizeHex(color), accent: normalizeHex(color) },
        currency,
        departureAt: departure,
        returnAt: returnDate,
        transport,
      };
      if (editing) {
        const moved = departure.getTime() !== toDate(initial.departureAt).getTime();
        await updateTrip(currentTrip.id, { ...data, unlinkDeparture: moved && !!initial.departureBookingId });
        sendPush(
          tripDatesMessages({
            trip: { ...currentTrip, name: name.trim() },
            before: initial,
            after: { departureAt: departure, returnAt: returnDate },
            authorId: user.uid,
            membersById,
          })
        );
        navigation.goBack();
      } else {
        await createTrip(data);
        navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
      }
    } catch (e) {
      setError({ field: null, text: friendlyError(e) });
      setSaving(false);
    }
  };

  return (
    <ScreenContainer
      scrollRef={scrollRef}
      footer={
        <View style={{ gap: space.md }}>
          {shownError ? (
            <Animated.View
              key={shownError.text}
              entering={FadeInDown.duration(220)}
              exiting={FadeOut.duration(150)}
              accessibilityLiveRegion="polite"
              style={[styles.errorCard, { backgroundColor: theme.colors.errorContainer }]}
            >
              <Icon source="alert-circle-outline" size={20} color={theme.colors.onErrorContainer} />
              <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onErrorContainer }}>
                {shownError.text}
              </Text>
            </Animated.View>
          ) : null}
          <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
            {editing ? 'Guardar cambios' : 'Crear viaje'}
          </Button>
        </View>
      }
    >
      {/* Vista previa: así se va a ver en Mis viajes */}
      <View style={[styles.preview, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
        <TripIcon icon={icon} color={color} size={60} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="titleLarge" numberOfLines={1} style={!name.trim() ? { color: theme.colors.onSurfaceVariant } : null}>
            {name.trim() || 'Nombre del viaje'}
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
            {destination.trim() || 'Destino'}
          </Text>
          <View style={styles.previewDates}>
            <Icon source="calendar-range" size={14} color={color} />
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
              {range}
              {length ? ` · ${length.split(' · ')[0]}` : ''}
            </Text>
          </View>
        </View>
      </View>

      <Section icon="text-box-outline" title="Datos">
        <View>
          <TextInput
            ref={nameRef}
            label="Nombre del viaje"
            mode="outlined"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (error && error.field === 'name') setError(null);
            }}
            placeholder="Ej: Escapada de verano"
            error={!!error && error.field === 'name'}
            style={{ backgroundColor: theme.colors.surface }}
          />
          {error && error.field === 'name' ? (
            <HelperText type="error" visible style={styles.helper}>
              Ponele un nombre para reconocerlo en Mis viajes.
            </HelperText>
          ) : null}
        </View>
        <View>
          <TextInput
            label="Destino"
            mode="outlined"
            value={destination}
            onChangeText={setDestination}
            placeholder="Ej: Mendoza, Argentina"
            left={<TextInput.Icon icon="map-marker-outline" />}
            style={{ backgroundColor: theme.colors.surface }}
          />
          <HelperText type="info" visible style={styles.helper}>
            Con "Ciudad, País" el clima de Inicio encuentra el lugar justo.
          </HelperText>
        </View>
      </Section>

      <Section icon="calendar-range" title="Fechas">
        <View style={{ gap: space.sm }}>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Cómo viajan
          </Text>
          <PickRow edge={space.lg}>
            {TRANSPORTS.map((t) => (
              <Pick
                key={t.id}
                label={t.label}
                icon={t.icon}
                selected={transport === t.id}
                onPress={() => setTransport((cur) => (cur === t.id ? null : t.id))}
              />
            ))}
          </PickRow>
        </View>
        <DateTimeField label="Salida" value={departure} onChange={setDeparture} />
        <DateTimeField label="Regreso" value={returnDate} onChange={setReturnDate} />
        <View
          style={[
            styles.length,
            datesOk ? null : styles.lengthError,
            { backgroundColor: datesOk ? theme.colors.secondaryContainer : theme.colors.errorContainer },
          ]}
        >
          <Icon
            source={datesOk ? 'weather-night' : 'alert-circle-outline'}
            size={18}
            color={datesOk ? theme.colors.onSecondaryContainer : theme.colors.onErrorContainer}
          />
          <Text
            variant="labelLarge"
            style={{ flexShrink: 1, color: datesOk ? theme.colors.onSecondaryContainer : theme.colors.onErrorContainer }}
          >
            {datesOk ? length : 'El regreso tiene que ser después de la salida'}
          </Text>
        </View>
        {initial && initial.departureBookingId ? (
          <HelperText type="info" visible style={styles.helper}>
            La salida sigue a un vuelo de Reservas. Si la cambiás acá, deja de seguirlo.
          </HelperText>
        ) : null}
      </Section>

      <Section icon="palette-outline" title="Estilo">
        <View style={styles.subHead}>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant, flex: 1 }}>
            Ícono
          </Text>
          <Button compact mode="text" onPress={() => setAllIcons(true)}>
            Ver todos
          </Button>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconRow} contentContainerStyle={styles.iconRowContent}>
          {rowIcons.map((n) => (
            <IconCell key={n} name={n} color={color} selected={icon === n} onPress={() => setIcon(n)} />
          ))}
        </ScrollView>

        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant, marginTop: space.sm }}>
          Color
        </Text>
        <ColorPicker value={color} onChange={setColor} />
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          Marca los detalles del viaje (su ícono y algunas líneas). La app mantiene siempre sus colores.
        </Text>
      </Section>

      <Section icon="cash-multiple" title="Moneda">
        <SegmentedButtons
          value={currency}
          onValueChange={setCurrency}
          buttons={CURRENCIES.map((c) => ({ value: c.value, label: c.label, disabled: editing }))}
        />
        {editing ? (
          <HelperText type="info" visible style={styles.helper}>
            La moneda no se puede cambiar una vez creado el viaje.
          </HelperText>
        ) : null}
      </Section>

      {/* Todos los íconos */}
      <Portal>
        <Modal
          visible={allIcons}
          onDismiss={() => setAllIcons(false)}
          contentContainerStyle={[styles.sheet, { backgroundColor: theme.colors.surface }]}
        >
          <View style={styles.sheetHead}>
            <Text variant="titleLarge" style={{ flex: 1 }}>
              Elegí un ícono
            </Text>
            <IconButton icon="close" onPress={() => setAllIcons(false)} accessibilityLabel="Cerrar" />
          </View>
          <View style={styles.grid}>
            {TRIP_ICONS.map((n) => (
              <IconCell
                key={n}
                name={n}
                color={color}
                selected={icon === n}
                onPress={() => {
                  setIcon(n);
                  setAllIcons(false);
                }}
              />
            ))}
          </View>
        </Modal>
      </Portal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  previewDates: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  subHead: { flexDirection: 'row', alignItems: 'center', marginBottom: -space.sm },
  helper: { paddingHorizontal: 0, marginBottom: -space.sm },
  length: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  // En error ocupa todo el ancho y el texto baja de renglón si no entra.
  lengthError: { alignSelf: 'stretch', alignItems: 'flex-start', borderRadius: radius.md, paddingVertical: space.sm + 2 },
  iconRow: { flexGrow: 0, marginHorizontal: -space.lg },
  iconRowContent: { gap: space.sm, paddingHorizontal: space.lg },
  iconCell: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md },
  sheet: { margin: space.lg, borderRadius: radius.xl, padding: space.lg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
});
