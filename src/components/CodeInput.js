import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { fonts } from '../theme/fonts';
import { radius } from '../theme/tokens';
import { cleanTripCode, TRIP_CODE_LENGTH } from '../utils/code';

const GAP = 8;
const MAX_BOX = 54;

// Código de invitación en casilleros (uno por carácter). Un TextInput invisible recibe lo que se escribe.
// Los casilleros tienen tamaño fijo (calculado con el ancho disponible) para que no se muevan al escribir.
export default function CodeInput({ value, onChange, error = false, autoFocus = true, disabled = false }) {
  const theme = useTheme();
  const input = useRef(null);
  const [focused, setFocused] = useState(false);
  const [width, setWidth] = useState(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!autoFocus) return undefined;
    const t = setTimeout(() => input.current && input.current.focus(), 350); // después de la animación de entrada
    return () => clearTimeout(t);
  }, [autoFocus]);

  // Si el teclado se cierra con el botón de atrás, el campo sigue enfocado y tocar los casilleros
  // no lo vuelve a abrir. Al cerrarse el teclado se suelta el foco para poder pedirlo de nuevo.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => input.current && input.current.blur());
    return () => sub.remove();
  }, []);

  // Un "no" con la cabeza cuando el código es incorrecto.
  useEffect(() => {
    if (!error) return;
    shake.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 70 }),
      withTiming(-6, { duration: 60 }),
      withTiming(6, { duration: 60 }),
      withTiming(0, { duration: 50 })
    );
  }, [error, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const box = width ? Math.min(MAX_BOX, Math.floor((width - GAP * (TRIP_CODE_LENGTH - 1)) / TRIP_CODE_LENGTH)) : 0;
  const chars = value.split('');
  const active = Math.min(value.length, TRIP_CODE_LENGTH - 1);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.wrap}>
      {box ? (
        <Animated.View style={shakeStyle}>
          <Pressable
            onPress={() => input.current && input.current.focus()}
            accessibilityLabel="Código de invitación"
            style={styles.row}
          >
            {Array.from({ length: TRIP_CODE_LENGTH }, (_, i) => {
              const isActive = focused && i === active && !disabled && !error;
              const filled = !!chars[i];
              const border = error
                ? theme.colors.error
                : isActive
                  ? theme.colors.primary
                  : filled
                    ? theme.colors.outline
                    : theme.colors.outlineVariant;
              return (
                <View
                  key={i}
                  style={[
                    styles.box,
                    {
                      width: box,
                      height: Math.round(box * 1.2),
                      borderColor: border,
                      borderWidth: isActive || error ? 2 : 1,
                      backgroundColor: error
                        ? theme.colors.errorContainer
                        : filled
                          ? theme.colors.surface
                          : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  <Text style={[styles.char, { color: error ? theme.colors.onErrorContainer : theme.colors.onSurface }]}>
                    {chars[i] || ''}
                  </Text>
                  {isActive && !filled ? <View style={[styles.caret, { backgroundColor: theme.colors.primary }]} /> : null}
                </View>
              );
            })}
          </Pressable>
        </Animated.View>
      ) : null}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => onChange(cleanTripCode(t))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={TRIP_CODE_LENGTH + 4}
        editable={!disabled}
        caretHidden
        contextMenuHidden
        style={styles.hidden}
        accessibilityLabel="Código de invitación"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', minHeight: 64 },
  row: { flexDirection: 'row', gap: GAP, alignSelf: 'center' },
  box: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  char: { fontFamily: fonts.extrabold, fontSize: 26 },
  caret: { position: 'absolute', width: 2, height: 26, borderRadius: 1 },
  // Fuera de la vista y sin tamaño: así no empuja ni corre nada al escribir.
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, left: 0, top: 0 },
});
