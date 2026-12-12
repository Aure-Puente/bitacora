import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { useConnection } from '../context/ConnectionContext';
import { Bone, SkeletonGroup } from './Skeleton';
import { fetchWeather, readCachedWeather } from '../services/weatherService';
import { dayKey, formatDayShort, tripDays } from '../utils/itinerary';
import { daysToShow, describeWeather, FRESH_MS } from '../utils/weather';
import { fonts } from '../theme/fonts';
import { radius, space } from '../theme/tokens';
import Panel from './Panel';

const round = (n) => `${Math.round(n)}°`;

// Clima del destino: ahora y los próximos días (o los del viaje, cuando ya hay pronóstico).
// frame: envuelve la tarjeta (por ejemplo, con el título de la sección). Si no hay clima para
// mostrar no se dibuja nada, ni siquiera el título.
export default function WeatherCard({ trip, frame = (card) => card }) {
  const theme = useTheme();
  const { online } = useConnection();
  const place = (trip.destination || trip.name || '').trim();
  const [weather, setWeather] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setWeather(null);
    setFailed(false);
    if (!place) return undefined;
    readCachedWeather(place).then(async (cached) => {
      if (cancelled) return;
      if (cached) setWeather(cached);
      if (!online || (cached && Date.now() - cached.fetchedAt < FRESH_MS)) return;
      try {
        const fresh = await fetchWeather(place, cached && cached.place);
        if (!cancelled) {
          if (fresh) setWeather(fresh);
          else setFailed(true);
        }
      } catch (e) {
        if (!cancelled && !cached) setFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [place, online]);

  if (!place || (!weather && failed)) return null;
  if (!weather) {
    // Mientras llega el pronóstico: la forma de la tarjeta.
    return frame(
      <Panel>
        <Panel.Content>
          <SkeletonGroup style={{ gap: 12 }}>
            <View style={styles.header}>
              <Bone width={36} height={36} round={18} />
              <View style={{ flex: 1, gap: 6 }}>
                <Bone width="50%" height={16} />
                <Bone width="35%" height={10} />
              </View>
            </View>
            <Bone height={64} />
          </SkeletonGroup>
        </Panel.Content>
      </Panel>
    );
  }

  const today = dayKey(new Date());
  const { onTrip, days } = daysToShow(
    weather.days.filter((d) => d.day >= today),
    tripDays(trip.departureAt, trip.returnAt)
  );
  const now = weather.current && describeWeather(weather.current.code, weather.current.isDay);
  const muted = { color: theme.colors.onSurfaceVariant };
  const stale = Date.now() - weather.fetchedAt > FRESH_MS;

  return frame(
    <Panel>
      <Panel.Content>
        <View style={styles.header}>
          {now ? (
            <View style={[styles.nowIcon, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon source={now.icon} size={28} color={theme.colors.primary} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" numberOfLines={1}>
              {weather.place.name}
            </Text>
            <Text variant="bodySmall" style={muted}>
              {now ? now.label : weather.place.region}
              {stale ? ' · última actualización guardada' : ''}
            </Text>
          </View>
          {weather.current ? <Text style={styles.temp}>{round(weather.current.temp)}</Text> : null}
        </View>
        {days.length ? (
          <>
            <Text variant="labelMedium" style={[styles.subtitle, muted]}>
              {onTrip ? 'Durante el viaje' : 'Próximos días'}
            </Text>
            <View style={styles.days}>
              {days.map((d) => {
                const info = describeWeather(d.code);
                const isToday = d.day === today;
                return (
                  <View
                    key={d.day}
                    style={[styles.day, isToday ? { backgroundColor: theme.colors.surfaceVariant } : null]}
                    accessible
                    accessibilityLabel={`${formatDayShort(d.day)}: ${info.label}, máxima ${round(d.max)}, mínima ${round(
                      d.min
                    )}${d.rain != null ? `, ${d.rain} % de lluvia` : ''}`}
                  >
                    <Text variant="labelSmall" style={isToday ? { color: theme.colors.onSurface } : muted}>
                      {isToday ? 'Hoy' : formatDayShort(d.day).split(' ')[0]}
                    </Text>
                    <Icon source={info.icon} size={22} color={theme.colors.onSurface} />
                    <Text variant="labelLarge">{round(d.max)}</Text>
                    <Text variant="labelSmall" style={muted}>
                      {round(d.min)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}
        <Pressable onPress={() => Linking.openURL('https://open-meteo.com/').catch(() => {})} accessibilityRole="link">
          <Text variant="labelSmall" style={[styles.credit, muted]}>
            Datos del clima: Open-Meteo.com
          </Text>
        </Pressable>
      </Panel.Content>
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nowIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  temp: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40 },
  subtitle: { marginTop: space.lg, marginBottom: space.sm },
  days: { flexDirection: 'row', gap: space.xs },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.sm, borderRadius: radius.md },
  credit: { marginTop: space.md, textAlign: 'right' },
});
