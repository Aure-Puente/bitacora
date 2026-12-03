import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, HelperText, Icon, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';

import ColorPicker from '../components/ColorPicker';
import DateTimeField from '../components/DateTimeField';
import ScreenContainer from '../components/ScreenContainer';
import TripIcon from '../components/TripIcon';
import { useTrip } from '../context/TripContext';
import { radius, space } from '../theme/tokens';
import { DEFAULT_TRIP_COLOR, DEFAULT_TRIP_ICON, TRIP_ICONS, tripColorOf, tripIconOf } from '../theme/tripThemes';
import { normalizeHex } from '../utils/color';
import { toDate } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';
import { CURRENCIES } from '../utils/money';

function defaultDeparture() {
  const d = new Date();
  d.setDate(d.getDate() + 60);
  d.setHours(8, 0, 0, 0);
  return d;
}

function Group({ title, children }) {
  return (
    <View style={styles.group}>
      <Text variant="titleSmall" style={styles.groupTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

// Crea un viaje nuevo o, con params.editing = true, edita el viaje actual.
export default function CrearViajeScreen({ navigation, route }) {
  const theme = useTheme();
  const { currentTrip, createTrip, updateTrip } = useTrip();
  const editing = !!(route.params && route.params.editing && currentTrip);
  const initial = editing ? currentTrip : null;

  const [name, setName] = useState(initial ? initial.name : '');
  const [destination, setDestination] = useState(initial ? initial.destination || '' : '');
  const [icon, setIcon] = useState(initial ? tripIconOf(initial) : DEFAULT_TRIP_ICON);
  const [color, setColor] = useState(initial ? tripColorOf(initial) : DEFAULT_TRIP_COLOR);
  const [currency, setCurrency] = useState(initial ? initial.currency || 'ARS' : 'ARS');
  const [departure, setDeparture] = useState(initial ? toDate(initial.departureAt) : defaultDeparture());
  const [returnDate, setReturnDate] = useState(() => {
    if (initial) return toDate(initial.returnAt);
    const d = defaultDeparture();
    d.setDate(d.getDate() + 7);
    d.setHours(20, 0, 0, 0);
    return d;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const onSave = async () => {
    setError('');
    if (!name.trim()) {
      setError('Poné un nombre al viaje.');
      return;
    }
    if (!normalizeHex(color)) {
      setError('El color no es válido.');
      return;
    }
    if (returnDate.getTime() <= departure.getTime()) {
      setError('El regreso tiene que ser después de la salida.');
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
      };
      if (editing) {
        const moved = departure.getTime() !== toDate(initial.departureAt).getTime();
        await updateTrip(currentTrip.id, { ...data, unlinkDeparture: moved && !!initial.departureBookingId });
        navigation.goBack();
      } else {
        await createTrip(data);
        navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
      }
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <ScreenContainer
      footer={
        <Button mode="contained" onPress={onSave} loading={saving} disabled={saving} contentStyle={{ height: 52 }}>
          {editing ? 'Guardar cambios' : 'Crear viaje'}
        </Button>
      }
    >
      {/* Vista previa: así se va a ver en Mis viajes */}
      <View style={[styles.preview, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
        <TripIcon icon={icon} color={color} size={56} />
        <View style={{ flex: 1 }}>
          <Text variant="titleLarge" numberOfLines={1}>
            {name.trim() || 'Nombre del viaje'}
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
            {destination.trim() || 'Destino'}
          </Text>
        </View>
        <View style={[styles.previewBar, { backgroundColor: color }]} />
      </View>

      <Group title="Datos">
        <TextInput label="Nombre del viaje" mode="outlined" value={name} onChangeText={setName} placeholder="Ej: Mendoza" />
        <TextInput
          label="Destino"
          mode="outlined"
          value={destination}
          onChangeText={setDestination}
          placeholder="Ej: Mendoza, Argentina"
        />
        <HelperText type="info" visible style={styles.helper}>
          Con "Ciudad, País" el clima de Inicio encuentra el lugar justo.
        </HelperText>
      </Group>

      <Group title="Ícono">
        <View style={styles.icons}>
          {TRIP_ICONS.map((name_) => {
            const selected = icon === name_;
            return (
              <Pressable
                key={name_}
                onPress={() => setIcon(name_)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Ícono ${name_}`}
                style={[
                  styles.iconCell,
                  {
                    backgroundColor: selected ? color : theme.colors.surface,
                    borderColor: selected ? color : theme.colors.outlineVariant,
                  },
                ]}
              >
                <Icon source={name_} size={24} color={selected ? '#FFFFFF' : theme.colors.onSurfaceVariant} />
              </Pressable>
            );
          })}
        </View>
      </Group>

      <Group title="Color del viaje">
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginBottom: space.md }}>
          Marca los detalles del viaje (su ícono y algunas líneas). La app mantiene siempre sus colores.
        </Text>
        <ColorPicker value={color} onChange={setColor} />
      </Group>

      <Group title="Moneda">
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
      </Group>

      <Group title="Fechas">
        <DateTimeField label="Salida (vuelo)" value={departure} onChange={setDeparture} />
        <DateTimeField label="Regreso" value={returnDate} onChange={setReturnDate} />
        {initial && initial.departureBookingId ? (
          <HelperText type="info" visible style={styles.helper}>
            La salida sigue a un vuelo de Reservas. Si la cambiás acá, deja de seguirlo.
          </HelperText>
        ) : null}
      </Group>

      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}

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
    overflow: 'hidden',
  },
  previewBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  group: { marginTop: space.xl, gap: space.md },
  groupTitle: { marginBottom: -space.xs },
  helper: { marginTop: -space.sm },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  iconCell: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
