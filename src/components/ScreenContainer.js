import React, { useContext } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { HeaderHeightContext } from '@react-navigation/elements';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import useKeyboardVisible from '../hooks/useKeyboardVisible';

// Contenedor base: fondo del tema + padding. scroll=false para pantallas con FlatList propio.
export default function ScreenContainer({
  children,
  scroll = true,
  style,
  contentContainerStyle,
  refreshControl,
  header,
  footer,
  scrollRef,
}) {
  const theme = useTheme();
  const headerHeight = useContext(HeaderHeightContext) || 0;
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const background = { flex: 1, backgroundColor: theme.colors.background };

  if (!scroll) {
    return <View style={[background, style]}>{children}</View>;
  }
  // Android dibuja de borde a borde: la ventana ya no se achica con el teclado, hay que esquivarlo acá.
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={[background, style]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          { padding: 16, paddingBottom: footer ? 32 : 96 },
          header ? { paddingTop: 0 } : null,
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        {header ? <View style={{ marginHorizontal: -16 }}>{header}</View> : null}
        {children}
      </ScrollView>
      {/* Acción principal fija abajo (por ejemplo, Guardar): siempre a mano, aunque el formulario sea largo. */}
      {footer ? (
        <View
          style={{
            paddingHorizontal: 16,
            paddingTop: 12,
            // Aire propio además de la barra del sistema, para que el botón no quede pegado abajo.
            // Con el teclado abierto la barra queda tapada: el botón va justo arriba del teclado.
            paddingBottom: keyboard ? 12 : insets.bottom + 16,
            backgroundColor: theme.colors.background,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.colors.outlineVariant,
          }}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
