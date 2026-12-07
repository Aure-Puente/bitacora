import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import HubCard from '../components/HubCard';
import { useLogout } from '../components/LogoutDialog';
import MemberAvatar from '../components/MemberAvatar';
import Panel from '../components/Panel';
import ScreenHeader from '../components/ScreenHeader';
import SettingsRow from '../components/SettingsRow';
import TripIcon from '../components/TripIcon';
import { bookingTypeById } from '../constants/bookingTypes';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useBookings from '../hooks/useBookings';
import useContacts from '../hooks/useContacts';
import useFiles from '../hooks/useFiles';
import { gutter, radius, space } from '../theme/tokens';
import { splitBookings } from '../utils/bookings';
import { documentsOf } from '../utils/files';
import { dayKey } from '../utils/itinerary';

// Pestaña Más: mi perfil, los papeles del viaje (reservas, documentos, contactos) y la app.

export default function MasScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim();
  const { user, displayName } = useAuth();
  const { currentTrip, members } = useTrip();
  const [askLogout, logoutDialog] = useLogout();
  const bookings = useBookings(currentTrip.id);
  const contacts = useContacts(currentTrip.id);
  const files = useFiles(currentTrip.id, user.uid);

  const now = new Date();
  const { upcoming } = useMemo(() => splitBookings(bookings.bookings, dayKey(now)), [bookings.bookings]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = upcoming.length ? upcoming[0].items[0] : null;
  const docs = documentsOf(files.files);
  const me = members.find((m) => (m.uid || m.id) === user.uid);

  const onHero = theme.colors.onHero;

  return (
    <View style={{ flex: 1 }}>
    <ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Más" onTripPress={() => navigation.navigate('Viajes')} />
      <View style={styles.body}>
        {/* Perfil */}
        <Pressable
          onPress={() => navigation.navigate('Perfil')}
          accessibilityRole="button"
          accessibilityLabel="Editar mi perfil"
          style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          <LinearGradient
            colors={[theme.colors.heroStart, theme.colors.heroEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profile}
          >
            <View style={styles.profileTop}>
              <View style={[styles.avatarRing, { borderColor: theme.colors.secondary }]}>
                <MemberAvatar member={{ color: theme.colors.primary, ...me, displayName, photoURL: user.photoURL }} size={56} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="titleLarge" style={{ color: onHero }} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text variant="bodySmall" style={{ color: onHero, opacity: 0.75 }} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
              <View style={styles.edit}>
                <View style={[StyleSheet.absoluteFill, styles.glass, { backgroundColor: onHero }]} />
                <Icon source="pencil-outline" size={18} color={onHero} />
              </View>
            </View>
            <View style={styles.profileTrip}>
              <View style={[StyleSheet.absoluteFill, styles.glass, { backgroundColor: onHero, borderRadius: radius.pill }]} />
              <TripIcon trip={currentTrip} size={22} />
              <Text variant="labelLarge" style={{ color: onHero }} numberOfLines={1}>
                {currentTrip.name}
              </Text>
              <Text variant="labelMedium" style={{ color: onHero, opacity: 0.75 }}>
                · {members.length === 1 ? '1 viajero' : `${members.length} viajeros`}
              </Text>
            </View>
          </LinearGradient>
        </Pressable>

        {/* Del viaje */}
        <Text variant="titleMedium" style={styles.title}>
          Del viaje
        </Text>
        <View style={styles.grid}>
          <HubCard
            wide
            icon={next ? bookingTypeById(next.type).icon : 'ticket-confirmation-outline'}
            title={next ? 'Próxima reserva' : 'Reservas'}
            loading={bookings.loading}
            value={next ? next.title : bookings.bookings.length ? 'Ya pasaron todas' : 'Sin reservas'}
            onPress={() => navigation.navigate('ListaReservas')}
          />
          <HubCard
            icon="file-document-outline"
            title="Documentos"
            loading={files.loading}
            value={docs.length ? `${docs.length} ${docs.length === 1 ? 'archivo' : 'archivos'}` : 'Sin archivos'}
            onPress={() => navigation.navigate('Documentos')}
          />
          <HubCard
            icon="phone-outline"
            title="Contactos"
            loading={contacts.loading}
            value={
              contacts.contacts.length
                ? `${contacts.contacts.length} ${contacts.contacts.length === 1 ? 'cargado' : 'cargados'}`
                : 'Sin contactos'
            }
            onPress={() => navigation.navigate('Contactos')}
          />
        </View>

        {/* App */}
        <Text variant="titleMedium" style={styles.title}>
          App
        </Text>
        <Panel>
          <SettingsRow
            icon="cog-outline"
            title="Ajustes"
            description="Código, integrantes, apariencia y avisos"
            chevron
            onPress={() => navigation.navigate('Ajustes')}
          />
          <SettingsRow
            icon="swap-horizontal"
            title="Cambiar de viaje"
            description="Ver todos tus viajes o crear uno"
            chevron
            onPress={() => navigation.navigate('Viajes')}
          />
          <SettingsRow icon="logout" title="Cerrar sesión" danger last onPress={askLogout} />
        </Panel>
      </View>
    </ScrollView>
      <StatusBarScrim covered={scrim.covered} hero={scrim.hero} />
      {logoutDialog}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  body: { paddingHorizontal: gutter },
  profile: { borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatarRing: { borderWidth: 2, borderRadius: 999, padding: 2 },
  edit: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  glass: { opacity: 0.14, borderRadius: 19 },
  profileTrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
    paddingLeft: 4,
    paddingRight: space.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  title: { marginTop: space.xl, marginBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
