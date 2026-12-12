import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import Animated, { FadeInDown } from 'react-native-reanimated';

import EmptyState from '../components/EmptyState';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useChecklist from '../hooks/useChecklist';
import useFiles from '../hooks/useFiles';
import useJournal from '../hooks/useJournal';
import usePolls from '../hooks/usePolls';
import { heading } from '../theme/fonts';
import { radius, space } from '../theme/tokens';
import { tripColorOf, tripIconOf } from '../theme/tripThemes';
import { mix, readableOn } from '../utils/color';
import { formatShortDate, toDate } from '../utils/dates';
import { tripDays } from '../utils/itinerary';
import { tripStats } from '../utils/tripStats';

// Las dos cifras grandes van juntas arriba; el resto, en la grilla.
const FEATURED = ['total', 'promedio'];

// Resumen del viaje con datos curiosos.
export default function ResumenViajeScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip, members, expenses, currency } = useTrip();
  const { activities } = useActivities(currentTrip.id);
  const { polls } = usePolls(currentTrip.id);
  const { files } = useFiles(currentTrip.id, user.uid);
  const { entries } = useJournal(currentTrip.id);
  const { items: checklist } = useChecklist(currentTrip.id);

  const cards = useMemo(
    () =>
      tripStats({
        trip: currentTrip,
        days: tripDays(currentTrip.departureAt, currentTrip.returnAt),
        members,
        expenses,
        activities,
        polls,
        files,
        journal: entries,
        checklist,
        currency,
      }),
    [currentTrip, members, expenses, activities, polls, files, entries, checklist, currency]
  );

  const featured = FEATURED.map((id) => cards.find((c) => c.id === id)).filter(Boolean);
  const rest = cards.filter((c) => !FEATURED.includes(c.id));

  return (
    <ScreenContainer>
      <TripCover trip={currentTrip} />
      {cards.length < 2 ? (
        <EmptyState
          icon="chart-box-outline"
          title="Todavía hay poco para contar"
          subtitle="A medida que carguen gastos, actividades y fotos, acá aparecen los números del viaje."
        />
      ) : (
        <>
          {featured.length ? (
            <Animated.View entering={FadeInDown.duration(320)}>
              <Panel style={styles.featured}>
                <View style={styles.featuredRow}>
                  {featured.map((card, i) => (
                    <React.Fragment key={card.id}>
                      {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} /> : null}
                      <View style={styles.featuredItem}>
                        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                          {card.label}
                        </Text>
                        <Text style={styles.bigValue} numberOfLines={1} adjustsFontSizeToFit>
                          {card.value}
                        </Text>
                        {card.detail ? (
                          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                            {card.detail}
                          </Text>
                        ) : null}
                      </View>
                    </React.Fragment>
                  ))}
                </View>
              </Panel>
            </Animated.View>
          ) : null}

          <View style={styles.grid}>
            {rest.map((card, i) => (
              <Animated.View key={card.id} entering={FadeInDown.delay(80 + i * 45).duration(320)} style={styles.cell}>
                <Panel style={styles.card}>
                  <Panel.Content style={styles.cardContent}>
                    <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
                      <Icon source={card.icon} size={18} color={theme.colors.primary} />
                    </View>
                    <Text variant="labelMedium" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
                      {card.label}
                    </Text>
                    <Text style={styles.value} numberOfLines={2}>
                      {card.value}
                    </Text>
                    {card.detail ? (
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {card.detail}
                      </Text>
                    ) : null}
                  </Panel.Content>
                </Panel>
              </Animated.View>
            ))}
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

// Portada con el color del viaje y nada de la paleta de la app: como el color lo elige
// cada grupo, el texto y los detalles se calculan para que se lean sobre ese color.
function TripCover({ trip }) {
  const theme = useTheme();
  const fill = tripColorOf(trip);
  const ink = readableOn(fill);
  const icon = tripIconOf(trip);
  const tint = (t) => mix(fill, ink, t);

  const start = toDate(trip.departureAt);
  const end = toDate(trip.returnAt);
  const dates = start ? (end && end.getTime() !== start.getTime() ? `${formatShortDate(start)} – ${formatShortDate(end)}` : formatShortDate(start)) : '';
  const meta = [trip.destination, dates].filter(Boolean).join(' · ');

  return (
    <View
      style={[styles.cover, { backgroundColor: fill, borderColor: mix(fill, theme.colors.onSurface, 0.12) }]}
      accessibilityRole="header"
      accessibilityLabel={`${trip.name} en números`}
    >
      {/* Ícono grande de fondo, apenas marcado, para que la tarjeta no quede plana. */}
      <View style={styles.watermark} pointerEvents="none">
        <Icon source={icon} size={150} color={tint(0.13)} />
      </View>
      <View style={[styles.coverIcon, { backgroundColor: tint(0.16) }]}>
        <Icon source={icon} size={28} color={ink} />
      </View>
      <Text style={[styles.name, { color: ink }]} numberOfLines={2}>
        {trip.name}
      </Text>
      <Text variant="bodyMedium" style={{ color: ink, opacity: 0.8 }}>
        El viaje en números
      </Text>
      {meta ? (
        <View style={[styles.metaPill, { backgroundColor: tint(0.14) }]}>
          <Icon source="calendar-blank-outline" size={14} color={ink} />
          <Text variant="labelMedium" style={{ color: ink }} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.xl,
    overflow: 'hidden',
    marginBottom: space.lg,
  },
  watermark: { position: 'absolute', right: -28, bottom: -34, transform: [{ rotate: '-12deg' }] },
  coverIcon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  name: { fontFamily: heading, fontSize: 30, lineHeight: 36 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    marginTop: space.md,
  },
  featured: { marginBottom: space.md },
  featuredRow: { flexDirection: 'row', padding: space.lg },
  featuredItem: { flex: 1, gap: 2 },
  divider: { width: StyleSheet.hairlineWidth, marginHorizontal: space.lg },
  bigValue: { fontFamily: heading, fontSize: 26, lineHeight: 34 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md - 2 },
  cell: { flexBasis: '47%', flexGrow: 1 },
  card: { flex: 1 },
  cardContent: { gap: 2 },
  bubble: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  label: { marginBottom: 2 },
  value: { fontFamily: heading, fontSize: 20, lineHeight: 26 },
});
