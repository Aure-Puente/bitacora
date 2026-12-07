import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { bookingTypeById } from '../constants/bookingTypes';
import { radius, space } from '../theme/tokens';
import { bookingMapsLink, flightChips } from '../utils/bookings';
import BookingBubble from './BookingBubble';
import RoundButton from './RoundButton';

// Renglón con ícono (dirección, nota, adjuntos).
function Line({ icon, children, lines = 2 }) {
  const theme = useTheme();
  return (
    <View style={styles.line}>
      <Icon source={icon} size={15} color={theme.colors.outline} />
      <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }} numberOfLines={lines}>
        {children}
      </Text>
    </View>
  );
}

// Una reserva: tocarla la abre para editar; el código se copia y la dirección se abre en Maps.
// isDeparture: es el vuelo de la cuenta regresiva | attachments: cantidad de adjuntos | past: ya pasó
export default function BookingCard({ booking, isDeparture, attachments = 0, past, onPress, onCopy, onEdit, onDelete }) {
  const theme = useTheme();
  const type = bookingTypeById(booking.type);
  const maps = bookingMapsLink(booking);
  const chips = flightChips(booking.flight);

  const openMaps = () => {
    Linking.openURL(maps).catch(() => Alert.alert('Ups', 'No pudimos abrir Maps.'));
  };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${type.label}: ${booking.title}`}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: isDeparture ? theme.colors.primary : theme.colors.outlineVariant },
        isDeparture ? { borderWidth: 1.5 } : null,
        pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
        past ? { opacity: 0.75 } : null,
      ]}
    >
      {/* Encabezado: tipo, hora, título y las acciones */}
      <View style={styles.head}>
        <BookingBubble type={booking.type} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="labelMedium" style={{ color: theme.colors.primary }}>
            {type.label}
          </Text>
          <Text variant="titleMedium" numberOfLines={2}>
            {booking.title}
          </Text>
          {booking.time ? (
            <View style={styles.time}>
              <Icon source="clock-outline" size={15} color={theme.colors.primary} />
              <Text variant="labelLarge" style={{ color: theme.colors.onSurface }}>
                {booking.time} hs
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.tools}>
          <RoundButton icon="pencil-outline" label={`Editar ${booking.title}`} onPress={onEdit} />
          <RoundButton icon="trash-can-outline" label={`Borrar ${booking.title}`} onPress={onDelete} danger />
        </View>
      </View>

      {isDeparture ? (
        <View style={[styles.departure, { backgroundColor: theme.colors.primaryContainer }]}>
          <Icon source="timer-sand" size={14} color={theme.colors.primary} />
          <Text variant="labelMedium" style={{ color: theme.colors.onPrimaryContainer }}>
            Vuelo de salida · cuenta regresiva
          </Text>
        </View>
      ) : null}

      {chips.length ? (
        <View style={styles.chips}>
          {chips.map((c) => (
            <View key={c} style={[styles.chip, { borderColor: theme.colors.outlineVariant }]}>
              <Text variant="labelMedium" style={{ color: theme.colors.onSurface }}>
                {c}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {booking.address || booking.notes || attachments ? (
        <View style={{ gap: 4 }}>
          {booking.address ? <Line icon="map-marker-outline">{booking.address}</Line> : null}
          {booking.notes ? (
            <Line icon="note-text-outline" lines={3}>
              {booking.notes}
            </Line>
          ) : null}
          {attachments ? <Line icon="paperclip">{attachments === 1 ? '1 adjunto' : `${attachments} adjuntos`}</Line> : null}
        </View>
      ) : null}

      {booking.code || maps ? (
        <View style={[styles.actions, { borderTopColor: theme.colors.outlineVariant }]}>
          {booking.code ? (
            <Pressable
              onPress={() => onCopy(booking.code)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Copiar código ${booking.code}`}
              style={({ pressed }) => [
                styles.code,
                { backgroundColor: theme.colors.secondaryContainer },
                pressed ? { opacity: 0.7 } : null,
              ]}
            >
              <Text variant="labelSmall" style={{ color: theme.colors.onSecondaryContainer, opacity: 0.8 }}>
                CÓDIGO
              </Text>
              <Text variant="titleSmall" style={[styles.codeText, { color: theme.colors.onSecondaryContainer }]}>
                {booking.code}
              </Text>
              <Icon source="content-copy" size={14} color={theme.colors.onSecondaryContainer} />
            </Pressable>
          ) : null}
          {maps ? (
            <Pressable
              onPress={openMaps}
              hitSlop={6}
              accessibilityRole="link"
              style={({ pressed }) => [styles.maps, { backgroundColor: theme.colors.primaryContainer }, pressed ? { opacity: 0.7 } : null]}
            >
              <Icon source="map-marker-outline" size={16} color={theme.colors.onPrimaryContainer} />
              <Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
                Maps
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  time: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  tools: { flexDirection: 'row', gap: space.sm, alignSelf: 'flex-start' },
  departure: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 3 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  code: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    height: 36,
    borderRadius: radius.pill,
  },
  codeText: { letterSpacing: 1 },
  maps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    height: 36,
    borderRadius: radius.pill,
  },
});
