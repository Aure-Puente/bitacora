import { Platform } from 'react-native';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';

// Fraunces para títulos y números grandes (da el aire de "diario de viaje"). Se carga al abrir la app.
export const serif = 'Fraunces_700Bold';
export const fontAssets = { Fraunces_700Bold };

// Serif del sistema: para el splash, que se ve antes de que cargue Fraunces.
export const systemSerif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });
