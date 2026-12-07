import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Button, HelperText, Icon, Text, TextInput, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

import AvatarPicker from '../components/AvatarPicker';
import { useLogout } from '../components/LogoutDialog';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import SettingsRow from '../components/SettingsRow';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { radius, space } from '../theme/tokens';
import { formatMonthYear } from '../utils/dates';
import { friendlyError } from '../utils/firebaseErrors';

function SectionTitle({ children }) {
  const theme = useTheme();
  return (
    <Text variant="titleSmall" style={[styles.section, { color: theme.colors.onSurfaceVariant }]}>
      {children}
    </Text>
  );
}

// Chip translúcido sobre el degradado.
function GlassChip({ icon, text }) {
  const theme = useTheme();
  return (
    <View style={styles.chip}>
      <View style={[StyleSheet.absoluteFill, styles.glass, { backgroundColor: theme.colors.onHero }]} />
      <Icon source={icon} size={14} color={theme.colors.onHero} />
      <Text variant="labelMedium" style={{ color: theme.colors.onHero }}>
        {text}
      </Text>
    </View>
  );
}

// Mi perfil: foto y nombre (se ven en todos los viajes) y la cuenta.
export default function PerfilScreen({ navigation }) {
  const theme = useTheme();
  const { user, displayName, changeAvatar, changeName } = useAuth();
  const { membersById, trips } = useTrip();
  const [askLogout, logoutDialog] = useLogout();
  const [name, setName] = useState(displayName);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const me = { color: theme.colors.primary, ...membersById[user.uid], displayName, photoURL: user.photoURL };
  const dirty = name.trim() !== (displayName || '');
  const google = (user.providerData || []).some((p) => p && p.providerId === 'google.com');
  const since = user.metadata && user.metadata.creationTime ? formatMonthYear(new Date(user.metadata.creationTime)) : '';
  const tripCount = (trips || []).length;

  const onAvatar = async (uri) => {
    setUploading(true);
    try {
      await changeAvatar(uri);
    } catch (e) {
      Alert.alert('Ups', friendlyError(e));
    } finally {
      setUploading(false);
    }
  };

  const onSave = async () => {
    setError('');
    if (!name.trim()) {
      setError('Escribí tu nombre.');
      return;
    }
    setSaving(true);
    try {
      await changeName(name);
      navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <>
      <ScreenContainer
        contentContainerStyle={{ paddingTop: space.sm }}
        // El botón aparece recién cuando cambiaste el nombre.
        footer={
          dirty ? (
            <Button
              mode="contained"
              icon="check"
              onPress={onSave}
              loading={saving}
              disabled={saving || uploading}
              contentStyle={{ height: 52 }}
            >
              Guardar nombre
            </Button>
          ) : null
        }
      >
        {/* Portada: la foto, el nombre y un par de datos */}
        <LinearGradient
          colors={[theme.colors.heroStart, theme.colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={[styles.ring, { borderColor: theme.colors.secondary }]}>
            <AvatarPicker member={me} size={104} busy={uploading} onChange={onAvatar} badgeBorder={theme.colors.heroEnd} />
          </View>
          <Text variant="headlineSmall" style={[styles.name, { color: theme.colors.onHero }]} numberOfLines={1}>
            {name.trim() || displayName}
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onHero, opacity: 0.75 }}>
            {uploading ? 'Guardando la foto…' : 'Tocá la foto para cambiarla'}
          </Text>
          <View style={styles.chips}>
            <GlassChip icon="map-marker-path" text={tripCount === 1 ? '1 viaje' : `${tripCount} viajes`} />
            {since ? <GlassChip icon="compass-outline" text={`Desde ${since}`} /> : null}
          </View>
        </LinearGradient>

        {/* Nombre */}
        <SectionTitle>Cómo te ven</SectionTitle>
        <Panel>
          <Panel.Content>
            <TextInput
              label="Tu nombre"
              mode="outlined"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setError('');
              }}
              autoCapitalize="words"
              maxLength={60}
              error={!!error}
              left={<TextInput.Icon icon="account-outline" />}
              style={{ backgroundColor: theme.colors.surface }}
            />
            <HelperText type={error ? 'error' : 'info'} visible style={styles.helper}>
              {error || 'Aparece en los gastos, el diario y las votaciones de todos tus viajes.'}
            </HelperText>
          </Panel.Content>
        </Panel>

        {/* Cuenta */}
        <SectionTitle>Cuenta</SectionTitle>
        <Panel>
          <SettingsRow icon="email-outline" title={user.email || 'Sin mail'} description="Con este mail entrás a Bitácora" />
          <SettingsRow
            icon={google ? 'google' : 'lock-outline'}
            title={google ? 'Entrás con Google' : 'Entrás con mail y contraseña'}
            description={google ? 'La contraseña la maneja tu cuenta de Google' : 'Si la olvidás, la recuperás desde la pantalla de ingreso'}
            last
          />
        </Panel>

        <Panel style={{ marginTop: space.md }}>
          <SettingsRow icon="logout" title="Cerrar sesión" description="Tus viajes quedan guardados en la cuenta" danger last onPress={askLogout} />
        </Panel>
      </ScreenContainer>
      {logoutDialog}
    </>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, alignItems: 'center', paddingTop: space.xl, paddingBottom: space.lg, paddingHorizontal: space.lg },
  ring: { borderWidth: 2.5, borderRadius: 999, padding: 3 },
  name: { marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginTop: space.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  glass: { opacity: 0.14 },
  section: { marginTop: space.xl, marginBottom: space.md },
  helper: { paddingHorizontal: 0, marginBottom: -space.sm },
});
