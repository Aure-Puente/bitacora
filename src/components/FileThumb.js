import React from 'react';
import { View } from 'react-native';
import { Icon, useTheme } from 'react-native-paper';

import { radius } from '../theme/tokens';
import StorageImage from './StorageImage';

// Miniatura de un archivo: la foto (si tiene) o el ícono de PDF.
export default function FileThumb({ file, size = 52 }) {
  const theme = useTheme();
  const box = { width: size, height: size, borderRadius: size > 60 ? radius.md : radius.sm };
  if (file.thumbPath) {
    return <StorageImage path={file.thumbPath} style={[box, { backgroundColor: theme.colors.surfaceVariant }]} />;
  }
  return (
    <View style={[box, { backgroundColor: theme.colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }]}>
      <Icon source="file-pdf-box" size={size * 0.58} color={theme.colors.primary} />
    </View>
  );
}
