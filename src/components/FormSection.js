import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { radius, space } from '../theme/tokens';
import Panel from './Panel';

// Bloque de un formulario: tarjeta con ícono, título y, opcional, algo a la derecha.
export default function FormSection({ icon, title, right, children, style }) {
  const theme = useTheme();
  return (
    <Panel style={[styles.section, style]}>
      <Panel.Content style={{ gap: space.md }}>
        <View style={styles.head}>
          <View style={[styles.icon, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon source={icon} size={18} color={theme.colors.primary} />
          </View>
          <Text variant="titleMedium" style={{ flex: 1 }}>
            {title}
          </Text>
          {right}
        </View>
        {children}
      </Panel.Content>
    </Panel>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
