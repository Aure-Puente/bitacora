import React, { useMemo } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Divider, List, Text, useTheme } from 'react-native-paper';

import HubCard from '../components/HubCard';
import MemberAvatar from '../components/MemberAvatar';
import Panel from '../components/Panel';
import ScreenHeader from '../components/ScreenHeader';
import { bookingTypeById } from '../constants/bookingTypes';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { useTrip } from '../context/TripContext';
import useBookings from '../hooks/useBookings';
import useContacts from '../hooks/useContacts';
import useFiles from '../hooks/useFiles';
import { gutter, space } from '../theme/tokens';
import { splitBookings } from '../utils/bookings';
import { documentsOf } from '../utils/files';
import { dayKey, formatDayRelative } from '../utils/itinerary';

// Pestaña Más: mi perfil, los papeles del viaje (reservas, documentos, contactos) y la app.
export default function MasScreen({ navigation }) {
  const theme = useTheme();
  const { user, displayName, logout } = useAuth();
  const { currentTrip, members } = useTrip();
  const { hasPending, backups } = useConnection();
  const bookings = useBookings(currentTrip.id);
  const contacts = useContacts(currentTrip.id);
  const files = useFiles(currentTrip.id, user.uid);

  const now = new Date();
  const { upcoming } = useMemo(() => splitBookings(bookings.bookings, dayKey(now)), [bookings.bookings]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = upcoming.length ? upcoming[0].items[0] : null;
  const docs = documentsOf(files.files);
  const me = members.find((m) => (m.uid || m.id) === user.uid);

  const onLogout = () => {
    const unsynced = hasPending || backups.length > 0;
    Alert.alert(
      'Cerrar sesión',
      unsynced
        ? 'Tenés cambios sin sincronizar. Quedan en este celular y se envían cuando vuelvas a entrar con tu cuenta.'
        : '¿Querés cerrar tu sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => logout() },
      ]
    );
  };

  const chevron = (props) => <List.Icon {...props} icon="chevron-right" />;

  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Más" onTripPress={() => navigation.navigate('Viajes')} />
      <View style={styles.body}>
        {/* Perfil */}
        <Panel onPress={() => navigation.navigate('Perfil')} accessibilityLabel="Editar mi perfil">
          <Panel.Content style={styles.profile}>
            <MemberAvatar member={{ color: theme.colors.primary, ...me, displayName, photoURL: user.photoURL }} size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="titleMedium">{displayName}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
            <List.Icon icon="pencil-outline" color={theme.colors.onSurfaceVariant} />
          </Panel.Content>
        </Panel>

        {/* Del viaje */}
        <Text variant="titleMedium" style={styles.title}>
          Del viaje
        </Text>
        <View style={styles.grid}>
          <HubCard
            wide
            icon={next ? bookingTypeById(next.type).icon : 'ticket-confirmation-outline'}
            title="Reservas"
            loading={bookings.loading}
            value={next ? next.title : bookings.bookings.length ? 'Ya pasaron todas' : 'Cargá vuelos y alojamiento'}
            detail={
              next
                ? `${formatDayRelative(next.day, now)}${next.time ? ` · ${next.time} hs` : ''}${next.code ? ` · ${next.code}` : ''}`
                : `${bookings.bookings.length} en total`
            }
            onPress={() => navigation.navigate('ListaReservas')}
          />
          <HubCard
            icon="file-document-outline"
            title="Documentos"
            loading={files.loading}
            value={docs.length ? `${docs.length} ${docs.length === 1 ? 'archivo' : 'archivos'}` : 'Ninguno'}
            detail={`${docs.filter((f) => f.visibility === 'private').length} solo tuyos`}
            onPress={() => navigation.navigate('Documentos')}
          />
          <HubCard
            icon="phone-outline"
            title="Contactos"
            loading={contacts.loading}
            value={contacts.contacts.length ? String(contacts.contacts.length) : 'Ninguno'}
            detail={contacts.contacts.length ? contacts.contacts.slice(0, 2).map((c) => c.name).join(', ') : 'Alojamiento, emergencias'}
            onPress={() => navigation.navigate('Contactos')}
          />
        </View>

        {/* App */}
        <Text variant="titleMedium" style={styles.title}>
          App
        </Text>
        <Panel>
          <List.Item
            title="Ajustes"
            description="Apariencia, avisos, sin conexión, código e integrantes"
            descriptionNumberOfLines={2}
            left={(props) => <List.Icon {...props} icon="cog-outline" />}
            right={chevron}
            onPress={() => navigation.navigate('Ajustes')}
          />
          <Divider />
          <List.Item
            title="Cambiar de viaje"
            left={(props) => <List.Icon {...props} icon="swap-horizontal" />}
            right={chevron}
            onPress={() => navigation.navigate('Viajes')}
          />
          <Divider />
          <List.Item
            title="Cerrar sesión"
            titleStyle={{ color: theme.colors.error }}
            left={(props) => <List.Icon {...props} icon="logout" color={theme.colors.error} />}
            onPress={onLogout}
          />
        </Panel>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  body: { paddingHorizontal: gutter },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { marginTop: space.xl, marginBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
