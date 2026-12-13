import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { statusById } from '../constants/activityStatus';
import { radius, space } from '../theme/tokens';
import { formatDayLong, mapsLink } from '../utils/itinerary';

// Colores de cada estado: idea en dorado, reservado en el color del viaje, hecho apagado.
function statusTone(theme, id) {
  if (id === 'reservado') return { bg: theme.colors.primaryContainer, fg: theme.colors.onPrimaryContainer, icon: theme.colors.primary };
  if (id === 'hecho') return { bg: theme.colors.surfaceVariant, fg: theme.colors.onSurfaceVariant, icon: theme.colors.onSurfaceVariant };
  return { bg: theme.colors.secondaryContainer, fg: theme.colors.onSecondaryContainer, icon: theme.colors.secondary };
}

// Pastilla tocable de la fila de acciones.
function Pill({ icon, label, bg, fg, iconColor, onPress, chevron, a11y }) {
  const content = (
    <>
      <Icon source={icon} size={16} color={iconColor || fg} />
      <Text variant="labelLarge" style={{ color: fg }}>
        {label}
      </Text>
      {chevron ? <Icon source="chevron-down" size={16} color={fg} /> : null}
    </>
  );
  if (!onPress) return <View style={[styles.pill, { backgroundColor: bg }]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={a11y || label}
      style={({ pressed }) => [styles.pill, { backgroundColor: bg }, pressed ? { opacity: 0.7 } : null]}
    >
      {content}
    </Pressable>
  );
}

// Una actividad o idea. `handle` es la manija para arrastrarla (opcional).
// featured: versión de Inicio, más grande y repartida a lo ancho (acciones separadas abajo).
export default function ActivityCard({ activity, destination, handle, showDay, onPress, onStatus, onAssign, featured = false }) {
  const theme = useTheme();
  const status = statusById(activity.status);
  const tone = statusTone(theme, status.id);
  const done = status.id === 'hecho';
  const maps = mapsLink(activity, destination);
  const [hh, mm] = activity.time ? activity.time.split(':') : [];

  // Abre la app de Maps o, si no está instalada, el navegador.
  const openMaps = () => {
    Linking.openURL(maps).catch(() => Alert.alert('Ups', 'No pudimos abrir Maps.'));
  };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}${activity.time ? `, ${activity.time} hs` : ''}, ${status.label}`}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => [
        styles.card,
        featured ? styles.featured : null,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
        pressed ? { backgroundColor: theme.colors.surfaceVariant } : null,
      ]}
    >
      <View style={styles.top}>
        {/* Hora (o el ícono del estado si no tiene) */}
        <View
          style={[
            styles.when,
            featured ? styles.whenBig : null,
            { backgroundColor: activity.time ? theme.colors.primaryContainer : tone.bg },
          ]}
        >
          {activity.time ? (
            <>
              <Text
                variant={featured ? 'titleLarge' : 'titleMedium'}
                style={{ color: theme.colors.onPrimaryContainer, lineHeight: featured ? 26 : 22 }}
              >
                {hh}:{mm}
              </Text>
              <Text variant="labelSmall" style={{ color: theme.colors.primary, lineHeight: 14 }}>
                hs
              </Text>
            </>
          ) : (
            <Icon source={status.icon} size={22} color={tone.icon} />
          )}
        </View>

        <View style={[styles.body, done ? { opacity: 0.65 } : null]}>
          {showDay && activity.day ? (
            <Text variant="labelMedium" style={{ color: theme.colors.primary }}>
              {formatDayLong(activity.day)}
            </Text>
          ) : null}
          <Text
            variant={featured ? 'titleLarge' : 'titleMedium'}
            numberOfLines={2}
            style={done ? { textDecorationLine: 'line-through' } : null}
          >
            {activity.title}
          </Text>
          {activity.place ? (
            <View style={styles.line}>
              <Icon source="map-marker-outline" size={14} color={theme.colors.onSurfaceVariant} />
              <Text variant="bodyMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                {activity.place}
              </Text>
            </View>
          ) : null}
          {activity.notes ? (
            <Text variant="bodySmall" numberOfLines={2} style={{ color: theme.colors.onSurfaceVariant }}>
              {activity.notes}
            </Text>
          ) : null}
        </View>

        {handle}
        {featured && onPress ? (
          <Icon source="chevron-right" size={22} color={theme.colors.onSurfaceVariant} />
        ) : null}
      </View>

      {onStatus || onAssign || maps ? (
        <View
          style={[
            styles.actions,
            featured ? [styles.actionsSpread, { borderTopColor: theme.colors.outlineVariant }] : null,
          ]}
        >
          {onStatus ? (
            <Pill
              icon={status.icon}
              label={status.label}
              bg={tone.bg}
              fg={tone.fg}
              iconColor={tone.icon}
              chevron
              onPress={onStatus}
              a11y={`Estado: ${status.label}. Tocá para cambiarlo`}
            />
          ) : (
            <Pill icon={status.icon} label={status.label} bg={tone.bg} fg={tone.fg} iconColor={tone.icon} />
          )}
          {onAssign ? (
            <Pill
              icon="calendar-plus"
              label="Asignar día"
              bg={theme.colors.primary}
              fg={theme.colors.onPrimary}
              onPress={onAssign}
            />
          ) : null}
          {maps ? (
            <Pill
              icon="map-marker-outline"
              label={featured ? 'Cómo llegar' : 'Maps'}
              bg={theme.colors.primaryContainer}
              fg={theme.colors.onPrimaryContainer}
              iconColor={theme.colors.primary}
              onPress={openMaps}
              a11y="Abrir en Maps"
            />
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.md,
    paddingLeft: space.md,
    paddingRight: space.xs,
    gap: space.md,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  when: { width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  featured: { padding: space.lg, paddingRight: space.md, gap: space.lg },
  whenBig: { width: 68, height: 68 },
  body: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingRight: space.sm },
  // Estado a la izquierda y Maps a la derecha, separados por una línea.
  actionsSpread: {
    justifyContent: 'space-between',
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: space.md, borderRadius: radius.pill },
});
