import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient as LinearGradientView } from 'expo-linear-gradient';
import { Icon, Text, useTheme } from 'react-native-paper';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { fonts } from '../theme/fonts';
import { gutter, radius, space } from '../theme/tokens';
import { mix } from '../utils/color';
import { formatDayLong } from '../utils/itinerary';
import { entryClock, formatClip, reactionSummary } from '../utils/journal';
import { placeArt } from '../utils/placeArt';
import { DAYPARTS, partChanges, routeLayout } from '../utils/route';
import CompassRose from './CompassRose';
import MemberAvatar from './MemberAvatar';
import StorageImage from './StorageImage';

const NODE = 72; // miniatura de cada momento
const GAP = 12; // entre la miniatura y su texto

// Recorrido del diario: un camino que baja serpenteando con cada momento como una parada en
// miniatura. El fondo cambia según la hora (madrugada, mañana, tarde, noche). Al tocar una parada
// se abre la entrada completa (onOpen).
// days: de routeDays. trip: { destination, transportIcon, tripIcon, finished }.
// onFocusY(y): dónde está lo último del recorrido (para que la pantalla se acomode ahí al entrar).
export default function JournalRoute({ days, width, trip, filesById, commentsOf, uid, membersById, onOpen, onWrite, onFocusY }) {
  const layout = useMemo(() => routeLayout(days, width, entryClock), [days, width]);
  // Lo último del recorrido: la última parada o el cartel de hoy (lo anterior al final).
  const focusY = layout.items.length > 1 ? layout.items[layout.items.length - 2].y : 0;
  useEffect(() => {
    if (onFocusY) onFocusY(focusY);
  }, [focusY, onFocusY]);
  const changes = useMemo(() => partChanges(layout.items), [layout]);
  const moments = days.reduce((n, d) => n + d.entries.length, 0);
  const tripDays = days.filter((d) => d.number).length;

  return (
    <View style={{ height: layout.height, width }}>
      <RouteBackground layout={layout} width={width} />
      <TripMarks layout={layout} width={width} icon={trip.tripIcon} changes={changes} />
      {layout.items.map((item, i) => {
        const top = item.y - item.h / 2;
        if (item.type === 'start') {
          return (
            <View key="start" style={[styles.row, { top, height: item.h }]}>
              <StartSign destination={trip.destination} icon={trip.transportIcon} />
            </View>
          );
        }
        if (item.type === 'day') {
          return (
            <View key={`d${item.group.day}`} style={[styles.row, { top, height: item.h }]}>
              <DaySign group={item.group} />
            </View>
          );
        }
        if (item.type === 'end') {
          return (
            <View key="end" style={[styles.row, { top, height: item.h }]}>
              {trip.finished ? (
                <ArrivalSign days={tripDays} moments={moments} />
              ) : (
                <EndSign onPress={onWrite} />
              )}
            </View>
          );
        }
        return (
          <RouteStop
            key={item.entry.id}
            item={item}
            top={top}
            width={width}
            showPart={changes.has(i)}
            photo={item.entry.photoFileId ? filesById[item.entry.photoFileId] : null}
            comments={commentsOf(item.entry.id)}
            uid={uid}
            author={membersById[item.entry.authorId]}
            onPress={() => onOpen(item.entry)}
            index={i}
          />
        );
      })}
    </View>
  );
}

// Fondo: franjas con el color de cada parte del día (en degradado), estrellas de noche y el camino.
// Lo recorrido va con calzada y línea ámbar; lo que falta, solo punteado.
function RouteBackground({ layout, width }) {
  const theme = useTheme();
  const base = theme.colors.background;
  const colorOf = (key) => {
    if (Array.isArray(key)) return mix(colorOf(key[0]), colorOf(key[1]), 0.5);
    return key ? theme.colors.dayparts[key].band : base;
  };
  const stars = [];
  layout.bands.forEach((b, i) => {
    if (b.mid !== 'noche' && b.mid !== 'madrugada') return;
    const ink = theme.colors.dayparts[b.mid].ink;
    for (let k = 0; k < 7; k += 1) {
      // Posiciones fijas (no al azar) para que no salten en cada render; pegadas a los bordes.
      const edge = k % 2 === 0;
      const x = edge ? 8 + ((i * 29 + k * 17) % Math.round(width * 0.14)) : width - 8 - ((i * 31 + k * 13) % Math.round(width * 0.14));
      const y = b.top + 14 + ((i * 47 + k * 37) % Math.max(1, Math.round(b.bottom - b.top - 28)));
      stars.push(<Circle key={`s${i}-${k}`} cx={x} cy={y} r={k % 3 === 0 ? 1.8 : 1.1} fill={ink} opacity={theme.dark ? 0.7 : 0.45} />);
    }
  });

  return (
    <Svg width={width} height={layout.height} style={StyleSheet.absoluteFill}>
      <Defs>
        {layout.bands.map((b, i) => (
          <LinearGradient key={i} id={`band${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colorOf(b.from)} />
            <Stop offset="0.5" stopColor={colorOf(b.mid)} />
            <Stop offset="1" stopColor={colorOf(b.to)} />
          </LinearGradient>
        ))}
      </Defs>
      {layout.bands.map((b, i) => (
        <Rect key={i} x={0} y={b.top} width={width} height={b.bottom - b.top + 1} fill={`url(#band${i})`} />
      ))}
      {stars}
      {layout.future ? (
        <Path
          d={layout.future}
          stroke={theme.colors.outline}
          strokeWidth={3}
          strokeDasharray="2 10"
          fill="none"
          strokeLinecap="round"
          opacity={0.7}
        />
      ) : null}
      {/* El camino: borde, calzada y la línea punteada del medio. */}
      <Path d={layout.path} stroke={theme.colors.outlineVariant} strokeWidth={24} fill="none" strokeLinecap="round" />
      <Path d={layout.path} stroke={theme.colors.surface} strokeWidth={20} fill="none" strokeLinecap="round" />
      <Path
        d={layout.path}
        stroke={theme.colors.secondary}
        strokeWidth={2.5}
        strokeDasharray="10 12"
        fill="none"
        strokeLinecap="round"
        opacity={0.85}
      />
    </Svg>
  );
}

// El ícono del viaje (montaña, copa, playa…) repetido muy suave por los costados, como paisaje.
// Va en las filas de los días y en algunas paradas, del lado libre y sin pisar el ícono del sol o la luna
// (ni en las paradas con lugar, que ya tienen sus propios dibujitos).
function TripMarks({ layout, width, icon, changes }) {
  const theme = useTheme();
  if (!icon) return null;
  const color = theme.colors.primary;
  const opacity = theme.dark ? 0.24 : 0.17;
  const marks = [];
  layout.items.forEach((item, i) => {
    const top = item.y - item.h / 2;
    if (item.type === 'day' || item.type === 'start') {
      if (i % 2 === 1) return;
      const right = (i / 2) % 2 === 0;
      marks.push({ key: `t${i}`, top: item.y - 16, [right ? 'right' : 'left']: 14 + (i % 3) * 6, size: 34, rotate: right ? 10 : -10 });
    } else if (item.type === 'stop' && i % 3 === 0 && !changes.has(i) && !item.entry.place) {
      const left = item.side === 'left';
      marks.push({ key: `t${i}`, top: top + item.h - 44, [left ? 'left' : 'right']: 12, size: 28, rotate: left ? -8 : 8 });
    }
  });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width }]}>
      {marks.map(({ key, size, rotate, ...pos }) => (
        <View key={key} style={[styles.mark, pos, { opacity, transform: [{ rotate: `${rotate}deg` }] }]}>
          <Icon source={icon} size={size} color={color} />
        </View>
      ))}
    </View>
  );
}

// El comienzo del viaje: el camino arranca acá. Medallón con el transporte (anillo ámbar) y a dónde
// van, en una tarjeta compacta pero distinta a los carteles de los días.
function StartSign({ destination, icon }) {
  const theme = useTheme();
  return (
    <View style={[styles.startCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.secondary }]}>
      <View style={[styles.medalRing, { borderColor: theme.colors.secondary }]}>
        <LinearGradientView colors={[theme.colors.heroStart, theme.colors.heroEnd]} style={styles.medal}>
          <Icon source={icon || 'flag-variant'} size={22} color={theme.colors.onHero} />
        </LinearGradientView>
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text variant="titleMedium" style={{ fontFamily: fonts.extrabold }}>
          Salida
        </Text>
        {destination ? (
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
            Rumbo a {destination}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// Anillo que late alrededor del día de hoy: "estás acá".
function Pulse({ color, size = 32, reach = 0.9 }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduced) t.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduced, t]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - t.value), transform: [{ scale: 1 + t.value * reach }] }));
  if (reduced) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.pulse, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]}
    />
  );
}

// Cartel de cada día. Con momentos: grande. Sin momentos: chico y apagado. Si todavía no llegó,
// con borde punteado. Hoy: con la etiqueta "Hoy" y el anillo que late.
function DaySign({ group }) {
  const theme = useTheme();
  const count = group.entries.length;
  const today = group.status === 'today';
  const future = group.status === 'future' && !count;
  const title = group.number ? `Día ${group.number}` : 'Fuera del viaje';

  if (!count && !today) {
    return (
      <Animated.View
        entering={FadeIn.duration(250)}
        style={[
          styles.sign,
          styles.small,
          { backgroundColor: future ? theme.colors.background : theme.colors.surface, borderColor: theme.colors.outline },
          future ? styles.dashed : { borderColor: theme.colors.outlineVariant },
        ]}
      >
        <View style={[styles.smallIcon, { borderColor: theme.colors.outline }]}>
          <Text style={[styles.smallNumber, { color: theme.colors.onSurfaceVariant }]}>{group.number || '·'}</Text>
        </View>
        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {title} · {formatDayLong(group.day)}
          {future ? '' : ' · sin momentos'}
        </Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      style={[
        styles.sign,
        { backgroundColor: theme.colors.surface, borderColor: today ? theme.colors.secondary : theme.colors.outlineVariant },
        today ? { borderWidth: 1.5 } : null,
      ]}
    >
      <View>
        {today ? <Pulse color={theme.colors.secondary} /> : null}
        <View style={[styles.signIcon, { backgroundColor: theme.colors.primary }]}>
          <Text style={[styles.dayNumber, { color: theme.colors.onPrimary }]}>{group.number || '·'}</Text>
        </View>
      </View>
      <View>
        <View style={styles.titleRow}>
          <Text variant="titleSmall">{title}</Text>
          {today ? (
            <View style={[styles.today, { backgroundColor: theme.colors.secondary }]}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSecondary }}>
                Hoy
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {formatDayLong(group.day)} · {count ? `${count} ${count === 1 ? 'momento' : 'momentos'}` : 'todavía sin momentos'}
        </Text>
      </View>
    </Animated.View>
  );
}

// Final de un viaje que ya terminó.
function ArrivalSign({ days, moments }) {
  const theme = useTheme();
  return (
    <View style={styles.end}>
      <View style={[styles.endRose, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}>
        <Icon source="flag-checkered" size={26} color={theme.colors.onPrimary} />
      </View>
      <Text variant="titleSmall" style={{ marginTop: space.sm }}>
        Llegada
      </Text>
      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {days} {days === 1 ? 'día' : 'días'} · {moments} {moments === 1 ? 'momento' : 'momentos'}
      </Text>
    </View>
  );
}

function EndSign({ onPress }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Sumar un momento" style={styles.end}>
      <View style={[styles.endRose, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
        <CompassRose size={32} color={theme.colors.primary} north={theme.colors.secondary} hole={theme.colors.surface} />
      </View>
      <Text variant="titleSmall" style={{ marginTop: space.sm }}>
        El viaje sigue
      </Text>
      <Text variant="bodySmall" style={{ color: theme.colors.primary }}>
        Sumá el próximo momento
      </Text>
    </Pressable>
  );
}

// Qué es el momento, en pocas palabras, cuando no tiene texto.
function kindText(entry) {
  if (entry.videoPath) return `Un video de ${formatClip(entry.videoDuration)}`;
  if (entry.photoFileId) return 'Una foto';
  if (entry.audioPath) return `Un audio de ${formatClip(entry.audioDuration)}`;
  return '';
}

// Una parada: la miniatura sobre el camino y, al costado, quién, qué y cuándo.
function RouteStop({ item, top, width, showPart, photo, comments, uid, author, onPress, index }) {
  const theme = useTheme();
  const { entry, x, side, part } = item;
  const tone = part ? theme.colors.dayparts[part] : null;
  const info = part ? DAYPARTS[part] : null;
  const clock = entryClock(entry);
  const { likes } = reactionSummary(entry, uid);
  const left = side === 'left';
  const captionLeft = left ? x + NODE / 2 + GAP : gutter;
  const captionWidth = left ? width - gutter - captionLeft : x - NODE / 2 - GAP - gutter;
  const thumb = photo ? photo.thumbPath : entry.videoThumbPath || null;
  const name = entry.authorId === uid ? 'Vos' : (author && author.displayName) || 'Alguien';
  const snippet = entry.text || kindText(entry);
  const meta = [info ? info.label : null, clock ? `${clock} hs` : 'Recién'].filter(Boolean).join(' · ');
  const art = placeArt(entry.place, entry.placeKind, entry.id);

  return (
    <View style={[styles.row, { top, height: item.h }]} pointerEvents="box-none">
      {art ? <PlaceArt icons={art.icons} item={item} width={width} color={tone ? tone.ink : theme.colors.primary} /> : null}
      {/* Ícono grande y muy suave al borde cuando empieza otra parte del día. */}
      {showPart && info ? (
        <View
          pointerEvents="none"
          style={[styles.partMark, left ? { left: 6 } : { right: 6 }, { opacity: theme.dark ? 0.35 : 0.28 }]}
        >
          <Icon source={info.icon} size={30} color={tone.ink} />
        </View>
      ) : null}

      <Animated.View
        entering={FadeInDown.duration(320).delay(Math.min(index, 8) * 50)}
        style={[styles.nodeWrap, { left: x - NODE / 2, top: item.h / 2 - NODE / 2 }]}
      >
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${meta}${entry.place ? `, en ${entry.place}` : ''}. ${snippet}`}
          style={({ pressed }) => [
            styles.node,
            { borderColor: theme.colors.surface, backgroundColor: theme.colors.primaryContainer },
            pressed ? { transform: [{ scale: 0.95 }] } : null,
          ]}
        >
          {thumb ? (
            <StorageImage path={thumb} style={styles.nodeImage} />
          ) : (
            <Icon
              source={entry.audioPath ? 'microphone' : 'format-quote-open'}
              size={30}
              color={entry.audioPath ? theme.colors.secondary : theme.colors.primary}
            />
          )}
          {entry.videoPath ? (
            <View style={[styles.play, { backgroundColor: theme.colors.secondary }]}>
              <Icon source="play" size={16} color={theme.colors.onSecondary} />
            </View>
          ) : null}
        </Pressable>
        {tone ? (
          <View style={[styles.partBadge, { backgroundColor: theme.colors.surface, borderColor: tone.band }]}>
            <Icon source={info.icon} size={14} color={tone.ink} />
          </View>
        ) : null}
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(Math.min(index, 8) * 50 + 60)}
        style={[styles.captionWrap, { left: captionLeft, width: captionWidth }]}
      >
        <Pressable
          onPress={onPress}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={({ pressed }) => [
            styles.caption,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant },
            pressed ? { opacity: 0.85 } : null,
          ]}
        >
          <View style={styles.captionHead}>
            <MemberAvatar member={author} size={18} />
            <Text variant="labelLarge" numberOfLines={1} style={{ flex: 1 }}>
              {name}
            </Text>
            {likes ? <Counter icon="thumb-up-outline" value={likes} /> : null}
            {comments ? <Counter icon="comment-outline" value={comments} /> : null}
          </View>
          {snippet ? (
            <Text variant="bodySmall" numberOfLines={2} style={{ marginTop: 2 }}>
              {snippet}
            </Text>
          ) : null}
          <Text variant="labelSmall" numberOfLines={1} style={{ marginTop: 4, color: tone ? tone.ink : theme.colors.onSurfaceVariant }}>
            {meta}
          </Text>
          {entry.place ? (
            <View style={styles.placeRow}>
              <Icon source="map-marker" size={12} color={theme.colors.primary} />
              <Text variant="labelSmall" numberOfLines={1} style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                {entry.place}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

// Dibujitos del lugar (pizzas, chops, montañas…) muy suaves alrededor de la parada, del lado del
// borde para no pisar el camino ni el texto: uno arriba, uno al costado y uno abajo.
function PlaceArt({ icons, item, width, color }) {
  const theme = useTheme();
  const left = item.side === 'left';
  const outer = left ? item.x : width - item.x; // del borde de la pantalla al centro de la parada
  const edge = outer - NODE / 2; // espacio libre entre el borde y la miniatura
  const spots = [
    { size: 26, top: 12, offset: edge - 10, rotate: -12 },
    { size: 30, top: item.h / 2 - 15, offset: Math.max(4, (edge - 30) / 2), rotate: 8 },
    { size: 22, top: item.h - 40, offset: edge - 4, rotate: 14 },
  ];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: theme.dark ? 0.38 : 0.32 }]}>
      {spots.map(({ size, top, offset, rotate }, k) => (
        <View
          key={k}
          style={[styles.mark, { top, [left ? 'left' : 'right']: offset, transform: [{ rotate: `${left ? -rotate : rotate}deg` }] }]}
        >
          <Icon source={icons[k]} size={size} color={color} />
        </View>
      ))}
    </View>
  );
}

function Counter({ icon, value }) {
  const theme = useTheme();
  return (
    <View style={styles.counter}>
      <Icon source={icon} size={12} color={theme.colors.onSurfaceVariant} />
      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  sign: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: 6,
    paddingRight: space.lg,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 2,
  },
  signIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { fontFamily: fonts.extrabold, fontSize: 15 },
  end: { alignItems: 'center' },
  medalRing: { width: 54, height: 54, borderRadius: 27, borderWidth: 2.5, padding: 2.5 },
  medal: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  startCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: 6,
    paddingRight: space.xl,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    elevation: 3,
  },
  small: { paddingVertical: 4, paddingLeft: 4, paddingRight: space.md, elevation: 0 },
  dashed: { borderStyle: 'dashed', borderWidth: 1 },
  smallIcon: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  smallNumber: { fontFamily: fonts.bold, fontSize: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  today: { paddingHorizontal: 7, height: 18, borderRadius: radius.pill, justifyContent: 'center' },
  pulse: { position: 'absolute' },
  mark: { position: 'absolute' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  endRose: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  partMark: { position: 'absolute', top: 10 },
  nodeWrap: { position: 'absolute', width: NODE, height: NODE },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  nodeImage: { width: '100%', height: '100%' },
  play: { position: 'absolute', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
  partBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  captionWrap: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  caption: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, paddingVertical: space.sm, elevation: 1 },
  captionHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
