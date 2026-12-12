import React from 'react';
import { useTheme } from 'react-native-paper';

import BrandRose from './BrandRose';

// La rosa de los vientos de Bitácora, quieta (la del splash, ya acomodada al norte).
export default function CompassMark({ size = 72 }) {
  const theme = useTheme();
  return <BrandRose size={size} dark={theme.dark} />;
}
