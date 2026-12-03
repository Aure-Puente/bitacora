import { configureFonts, MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

import { mix, readableOn } from '../utils/color';
import { palettes } from './colors';
import { fonts } from './fonts';

// Qué peso de Manrope usa cada estilo de texto de Paper.
const WEIGHTS = {
  displayLarge: fonts.extrabold,
  displayMedium: fonts.extrabold,
  displaySmall: fonts.extrabold,
  headlineLarge: fonts.extrabold,
  headlineMedium: fonts.bold,
  headlineSmall: fonts.bold,
  titleLarge: fonts.bold,
  titleMedium: fonts.bold,
  titleSmall: fonts.semibold,
  labelLarge: fonts.semibold,
  labelMedium: fonts.semibold,
  labelSmall: fonts.medium,
  bodyLarge: fonts.regular,
  bodyMedium: fonts.regular,
  bodySmall: fonts.regular,
  default: fonts.regular,
};

const appFonts = configureFonts({
  config: Object.fromEntries(
    Object.entries(WEIGHTS).map(([variant, fontFamily]) => [variant, { fontFamily, fontWeight: 'normal' }])
  ),
});

// Tema de Paper, claro u oscuro. Siempre con la paleta de Bitácora: el color de cada viaje
// solo se usa en detalles (ver tripColorOf en tripThemes.js).
export function buildTheme(isDark) {
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  const p = isDark ? palettes.dark : palettes.light;
  const containerTarget = isDark ? p.background : '#FFFFFF';
  const primaryContainer = mix(p.primary, containerTarget, isDark ? 0.75 : 0.88);
  const secondaryContainer = mix(p.secondary, containerTarget, isDark ? 0.75 : 0.8);

  return {
    ...base,
    dark: isDark,
    roundness: 5,
    fonts: appFonts,
    colors: {
      ...base.colors,
      primary: p.primary,
      onPrimary: readableOn(p.primary),
      primaryContainer,
      onPrimaryContainer: isDark ? '#FFFFFF' : mix(p.primary, '#000000', 0.45),
      secondary: p.secondary,
      onSecondary: readableOn(p.secondary),
      secondaryContainer,
      onSecondaryContainer: isDark ? '#FFFFFF' : mix(p.secondary, '#000000', 0.62),
      tertiary: p.secondary,
      onTertiary: readableOn(p.secondary),
      tertiaryContainer: secondaryContainer,
      onTertiaryContainer: isDark ? '#FFFFFF' : mix(p.secondary, '#000000', 0.62),
      background: p.background,
      onBackground: p.onSurface,
      surface: p.surface,
      onSurface: p.onSurface,
      surfaceVariant: p.surfaceVariant,
      onSurfaceVariant: p.onSurfaceVariant,
      outline: p.outline,
      outlineVariant: p.outlineVariant,
      error: p.error,
      onError: '#FFFFFF',
      success: p.success,
      // Fondo de la portada de Inicio y del splash: degradado de la marca.
      heroStart: p.heroStart,
      heroEnd: p.heroEnd,
      onHero: '#FFFFFF',
      skeleton: p.skeleton,
      elevation: isDark
        ? {
            level0: 'transparent',
            level1: p.surface,
            level2: '#1F2830',
            level3: '#242F38',
            level4: '#27333C',
            level5: '#2B3842',
          }
        : {
            level0: 'transparent',
            level1: '#FFFFFF',
            level2: '#FFFFFF',
            level3: '#FFFFFF',
            level4: '#FFFFFF',
            level5: '#FFFFFF',
          },
    },
  };
}
