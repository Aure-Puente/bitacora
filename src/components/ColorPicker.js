import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { HelperText, Icon, Text, TextInput, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

import { radius, space } from '../theme/tokens';
import { TRIP_COLORS } from '../theme/tripThemes';
import { hexToHsl, hslToHex, normalizeHex, readableOn } from '../utils/color';

const HUES = Array.from({ length: 13 }, (_, i) => hslToHex(i * 30, 0.75, 0.5));

// Barra que se toca o arrastra para elegir un valor de 0 a 1.
function Slider({ colors, value, onChange, label }) {
  const [width, setWidth] = useState(1);
  const pick = (x) => onChange(Math.min(1, Math.max(0, x / width)));
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
      onResponderMove={(e) => pick(e.nativeEvent.locationX)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.min(1, Math.max(0, value + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))))}
      style={styles.slider}
    >
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.track} pointerEvents="none" />
      <View pointerEvents="none" style={[styles.thumb, { left: `${value * 100}%` }]} />
    </View>
  );
}

// Color del viaje: tonos sugeridos y un círculo "Personalizado" que despliega
// las barras de tono y luz y el HEX para escribirlo.
export default function ColorPicker({ value, onChange }) {
  const theme = useTheme();
  const [text, setText] = useState(value);
  const isPreset = TRIP_COLORS.some((c) => c.toUpperCase() === value.toUpperCase());
  const [custom, setCustom] = useState(!isPreset);
  const hsl = hexToHsl(value);

  useEffect(() => {
    setText(value);
  }, [value]);

  const onText = (t) => {
    setText(t);
    const hex = normalizeHex(t);
    if (hex) onChange(hex);
  };
  // Saturación fija y luz acotada: así el color siempre se lee bien con texto blanco u oscuro.
  const setHue = (x) => onChange(hslToHex(x * 360, Math.max(hsl.s, 0.45), Math.min(Math.max(hsl.l, 0.3), 0.55)));
  const setLight = (x) => onChange(hslToHex(hsl.h, Math.max(hsl.s, 0.2), 0.2 + x * 0.45));

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.swatches}>
        {TRIP_COLORS.map((c) => {
          const selected = c.toUpperCase() === value.toUpperCase();
          return (
            <Pressable
              key={c}
              onPress={() => {
                onChange(c);
                setCustom(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`Color ${c}`}
              style={[styles.swatch, { backgroundColor: c, borderColor: selected ? theme.colors.onSurface : 'transparent' }]}
            >
              {selected ? <Icon source="check" size={18} color={readableOn(c)} /> : null}
            </Pressable>
          );
        })}
        {/* Personalizado: arcoíris si no está elegido; el color propio si lo está. */}
        <Pressable
          onPress={() => setCustom((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: custom, selected: !isPreset }}
          accessibilityLabel="Color personalizado"
          style={[
            styles.swatch,
            { borderColor: !isPreset || custom ? theme.colors.onSurface : 'transparent', overflow: 'hidden' },
          ]}
        >
          {isPreset ? (
            <LinearGradient colors={HUES.slice(0, 12)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: value }]} />
          )}
          <Icon source="tune-variant" size={18} color={isPreset ? theme.colors.onHero : readableOn(value)} />
        </Pressable>
      </View>

      {custom ? (
        <View style={[styles.custom, { backgroundColor: theme.colors.surfaceVariant }]}>
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Tono
          </Text>
          <Slider colors={HUES} value={hsl.h / 360} onChange={setHue} label="Tono" />
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Luz
          </Text>
          <Slider
            colors={[hslToHex(hsl.h, Math.max(hsl.s, 0.2), 0.2), hslToHex(hsl.h, Math.max(hsl.s, 0.2), 0.65)]}
            value={(Math.min(Math.max(hsl.l, 0.2), 0.65) - 0.2) / 0.45}
            onChange={setLight}
            label="Luz"
          />
          <View style={styles.hexRow}>
            <View style={[styles.preview, { backgroundColor: value }]} />
            <TextInput
              label="HEX"
              mode="outlined"
              value={text}
              onChangeText={onText}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              dense
              style={{ flex: 1 }}
            />
          </View>
          {!normalizeHex(text) ? (
            <HelperText type="error" visible style={{ marginTop: -space.sm }}>
              Escribí un color de 6 dígitos, por ejemplo #6B1E3A.
            </HelperText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  custom: { borderRadius: radius.md, padding: space.md, gap: space.sm },
  slider: { height: 32, justifyContent: 'center' },
  track: { height: 14, borderRadius: radius.pill },
  thumb: {
    position: 'absolute',
    width: 26,
    height: 26,
    marginLeft: -13,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: 'transparent',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  preview: { width: 44, height: 44, borderRadius: radius.md },
});
