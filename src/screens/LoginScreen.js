import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import CompassMark from '../components/CompassMark';
import FormError from '../components/FormError';
import { isFirebaseConfigured } from '../config/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { heading } from '../theme/fonts';
import { radius, space } from '../theme/tokens';
import { friendlyError } from '../utils/firebaseErrors';
import { SPLASH_ROSE_SIZE } from './SplashScreen';

const ROSE = 120;
const START_SCALE = SPLASH_ROSE_SIZE / ROSE;
const ease = Easing.inOut(Easing.cubic);
// Diferencia entre dónde está el nombre en el splash y dónde queda acá (medido desde el centro de la rosa).
const WORDS_GAP = SPLASH_ROSE_SIZE / 2 + 28 - (ROSE / 2 + space.lg);

// Entrada desde el splash: la rosa arranca donde la dejó el splash (centro de la pantalla y más grande),
// sube y se achica hasta su lugar, y el formulario aparece desde abajo. Parece una sola animación.
function useIntro() {
  const reduced = useReducedMotion();
  const box = useRef({ screen: 0, logo: null });
  const offset = useSharedValue(0); // distancia del lugar final al centro de la pantalla
  const t = useSharedValue(0); // 0 = como en el splash, 1 = en su lugar
  const form = useSharedValue(0);
  const ready = useSharedValue(0);

  const start = () => {
    const { screen, logo } = box.current;
    if (!screen || !logo || ready.value) return;
    offset.value = reduced ? 0 : screen / 2 - (logo.y + ROSE / 2);
    ready.value = 1;
    t.value = reduced ? 1 : withDelay(120, withTiming(1, { duration: 700, easing: ease }));
    form.value = reduced ? 1 : withDelay(420, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
  };

  const onScreenLayout = (e) => {
    box.current.screen = e.nativeEvent.layout.height;
    start();
  };
  const onLogoLayout = (e) => {
    box.current.logo = e.nativeEvent.layout;
    start();
  };

  const roseStyle = useAnimatedStyle(() => ({
    opacity: ready.value,
    transform: [{ translateY: offset.value * (1 - t.value) }, { scale: START_SCALE + (1 - START_SCALE) * t.value }],
  }));
  // El nombre arranca a la misma distancia de la rosa que en el splash.
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: ready.value,
    transform: [{ translateY: (offset.value + WORDS_GAP) * (1 - t.value) }],
  }));
  const formStyle = useAnimatedStyle(() => ({
    opacity: form.value,
    transform: [{ translateY: (1 - form.value) * 28 }],
  }));
  return { onScreenLayout, onLogoLayout, roseStyle, wordsStyle, formStyle };
}


export default function LoginScreen({ navigation }) {
  const theme = useTheme();
  const { login, loginWithGoogle, resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const intro = useIntro();

  const onLogin = async () => {
    setError('');
    setInfo('');
    if (!email.trim() || !password) {
      setError('Completá tu email y tu contraseña.');
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    setError('');
    setInfo('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setGoogleLoading(false);
    }
  };

  const onForgot = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Escribí tu email y volvé a tocar "¿Olvidaste tu contraseña?".');
      return;
    }
    try {
      await resetPassword(email);
      setInfo('Te enviamos un email para restablecer tu contraseña.');
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior="padding"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onLayout={intro.onScreenLayout}
      >
        <Animated.View style={[styles.logo, intro.roseStyle]} onLayout={intro.onLogoLayout}>
          <CompassMark size={ROSE} />
        </Animated.View>
        <Animated.View style={[styles.words, intro.wordsStyle]}>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>Bitácora</Text>
          <View style={styles.subRow}>
            <View style={[styles.dash, { backgroundColor: theme.colors.secondary }]} />
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              Viajes en grupo
            </Text>
            <View style={[styles.dash, { backgroundColor: theme.colors.secondary }]} />
          </View>
        </Animated.View>

        <Animated.View style={intro.formStyle}>

        {!isFirebaseConfigured ? (
          <HelperText type="error" visible style={styles.warning}>
            Falta configurar Firebase: completá src/config/firebaseConfig.js.
          </HelperText>
        ) : null}

        <TextInput
          label="Email"
          mode="outlined"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          left={<TextInput.Icon icon="email-outline" />}
          style={styles.input}
        />
        <TextInput
          label="Contraseña"
          mode="outlined"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          left={<TextInput.Icon icon="lock-outline" />}
          right={
            <TextInput.Icon
              icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              onPress={() => setShowPassword((s) => !s)}
            />
          }
          style={styles.input}
        />
        <Button mode="text" compact onPress={onForgot} style={styles.forgot}>
          ¿Olvidaste tu contraseña?
        </Button>

        {error ? (
          <View style={styles.message}>
            <FormError text={error} />
          </View>
        ) : null}
        {info ? (
          <HelperText type="info" visible>
            {info}
          </HelperText>
        ) : null}

        <Button
          mode="contained"
          onPress={onLogin}
          loading={loading}
          disabled={loading || googleLoading}
          style={styles.button}
          contentStyle={styles.buttonContent}
        >
          Ingresar
        </Button>

        <Button
          mode="outlined"
          icon="google"
          onPress={onGoogle}
          loading={googleLoading}
          disabled={loading || googleLoading}
          style={[styles.button, styles.google]}
          contentStyle={styles.buttonContent}
        >
          Continuar con Google
        </Button>

        <View style={styles.footer}>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            ¿No tenés cuenta?
          </Text>
          <Button mode="text" compact onPress={() => navigation.navigate('Registro')}>
            Crear cuenta
          </Button>
        </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  logo: { alignSelf: 'center' },
  words: { alignItems: 'center', marginTop: space.lg, marginBottom: space.xxl },
  title: { fontFamily: heading, fontSize: 36, letterSpacing: -0.5 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.xs },
  dash: { width: 18, height: 2, borderRadius: 1 },
  warning: { textAlign: 'center' },
  input: { marginBottom: space.md },
  message: { marginBottom: space.sm },
  button: { marginTop: space.sm, borderRadius: radius.pill },
  buttonContent: { height: 50 },
  google: { marginTop: space.md },
  forgot: { alignSelf: 'flex-end', marginTop: -space.xs, marginBottom: space.sm },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 16 },
});
