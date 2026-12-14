import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { nearbyPlaces } from '../services/placesService';
import { radius, space } from '../theme/tokens';
import { formatDistance } from '../utils/places';

// Campo de lugar con sugerencias de lo que hay cerca (datos de OpenStreetMap). Al tocarlo vacío, o con el
// botón de la mira, busca y muestra una lista debajo; elegir uno completa el campo.
// onPick(place): opcional, recibe { name, lat, lon, ... } (por ejemplo, para armar el link de Maps).
export default function PlaceField({ label, placeholder, value, onChangeText, onPick, maxLength = 120, outlineStyle, disabled }) {
  const theme = useTheme();
  const [state, setState] = useState({ open: false, loading: false, places: [], address: '', error: null });
  const asked = useRef(false);

  const search = async () => {
    asked.current = true;
    setState((s) => ({ ...s, open: true, loading: true, error: null }));
    try {
      const { places, address, failed } = await nearbyPlaces();
      setState({ open: true, loading: false, places, address, error: failed && !places.length ? 'network' : null });
    } catch (e) {
      setState({ open: true, loading: false, places: [], address: '', error: e && e.code === 'permission' ? 'permission' : 'network' });
    }
  };

  const close = () => setState((s) => ({ ...s, open: false }));

  const pick = (name, place) => {
    onChangeText(name);
    if (place && onPick) onPick(place);
    close();
  };

  // Mientras escribís, la lista se achica a los que coinciden.
  const typed = (value || '').trim().toLocaleLowerCase('es');
  const shown = typed ? state.places.filter((p) => p.name.toLocaleLowerCase('es').includes(typed)) : state.places;

  return (
    <View>
      <TextInput
        label={label}
        placeholder={placeholder}
        mode="outlined"
        value={value || ''}
        onChangeText={onChangeText}
        onFocus={() => {
          if (!(value || '').trim() && !asked.current) search();
        }}
        maxLength={maxLength}
        disabled={disabled}
        left={<TextInput.Icon icon="map-marker-outline" />}
        right={
          <TextInput.Icon
            icon="crosshairs-gps"
            color={theme.colors.primary}
            onPress={search}
            accessibilityLabel="Buscar lugares cerca"
            disabled={disabled}
          />
        }
        outlineStyle={outlineStyle || { borderRadius: radius.md }}
      />

      {state.open ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(150)}
          style={[styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
        >
          <View style={styles.head}>
            <Icon source="crosshairs-gps" size={14} color={theme.colors.onSurfaceVariant} />
            <Text variant="labelMedium" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
              Cerca tuyo
            </Text>
            <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cerrar sugerencias">
              <Icon source="close" size={18} color={theme.colors.onSurfaceVariant} />
            </Pressable>
          </View>

          {state.loading ? (
            <View style={styles.message}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Buscando lugares cerca…
              </Text>
            </View>
          ) : state.error === 'permission' ? (
            <View style={styles.message}>
              <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                Para sugerirte lugares, la app necesita tu ubicación.
              </Text>
              <Pressable onPress={() => Linking.openSettings()} hitSlop={8} accessibilityRole="button">
                <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                  Activar
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {shown.map((p) => (
                <Suggestion
                  key={p.id}
                  icon={p.icon}
                  title={p.name}
                  subtitle={`${p.label} · ${formatDistance(p.distance)}`}
                  onPress={() => pick(p.name, p)}
                />
              ))}
              {state.address && !typed ? (
                <Suggestion
                  icon="map-marker-radius-outline"
                  title={state.address}
                  subtitle="Tu ubicación"
                  onPress={() => pick(state.address, null)}
                />
              ) : null}
              {!shown.length && !(state.address && !typed) ? (
                <View style={styles.message}>
                  <Text variant="bodySmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
                    {state.error === 'network'
                      ? 'No pudimos buscar lugares ahora. Escribilo a mano.'
                      : 'No encontramos lugares cerca. Escribilo a mano.'}
                  </Text>
                </View>
              ) : null}
              <Text variant="labelSmall" style={[styles.credit, { color: theme.colors.outline }]}>
                Lugares: © OpenStreetMap · Photon
              </Text>
            </>
          )}
        </Animated.View>
      ) : null}
    </View>
  );
}

function Suggestion({ icon, title, subtitle, onPress }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      android_ripple={{ color: theme.colors.surfaceVariant }}
      style={({ pressed }) => [styles.item, pressed ? { backgroundColor: theme.colors.surfaceVariant } : null]}
    >
      <View style={[styles.bubble, { backgroundColor: theme.colors.primaryContainer }]}>
        <Icon source={icon} size={16} color={theme.colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: 4 },
  message: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  bubble: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  credit: { textAlign: 'right', paddingHorizontal: space.md, paddingBottom: space.sm, paddingTop: 2 },
});
