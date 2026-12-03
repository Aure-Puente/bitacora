import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import HubCard from '../components/HubCard';
import ScreenHeader from '../components/ScreenHeader';
import StorageImage from '../components/StorageImage';
import { bookingTypeById } from '../constants/bookingTypes';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useBookings from '../hooks/useBookings';
import useContacts from '../hooks/useContacts';
import useFiles from '../hooks/useFiles';
import { gutter, radius, space } from '../theme/tokens';
import { splitBookings } from '../utils/bookings';
import { albumOf, documentsOf } from '../utils/files';
import { dayKey, formatDayRelative } from '../utils/itinerary';

// Pestaña Reservas: lo próximo reservado y el acceso a documentos, contactos y álbum.
export default function ReservasScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip } = useTrip();
  const bookings = useBookings(currentTrip.id);
  const contacts = useContacts(currentTrip.id);
  const files = useFiles(currentTrip.id, user.uid);

  const now = new Date();
  const { upcoming } = useMemo(() => splitBookings(bookings.bookings, dayKey(now)), [bookings.bookings]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = upcoming.length ? upcoming[0].items[0] : null;
  const docs = documentsOf(files.files);
  const photos = albumOf(files.files);

  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.content}>
      <ScreenHeader title="Reservas" subtitle="Papeles, contactos y fotos" onTripPress={() => navigation.navigate('Viajes')} />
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
        <HubCard
          wide
          icon="image-multiple-outline"
          title="Álbum"
          loading={files.loading}
          value={photos.length ? `${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}` : 'Todavía sin fotos'}
          detail={currentTrip.albumUrl ? 'Con link a Drive o Google Photos' : undefined}
          onPress={() => navigation.navigate('Album')}
        >
          {photos.length ? (
            <View style={styles.thumbs}>
              {photos.slice(0, 4).map((p) => (
                <StorageImage key={p.id} path={p.thumbPath} style={styles.thumb} />
              ))}
            </View>
          ) : null}
        </HubCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: gutter },
  thumbs: { flexDirection: 'row', gap: 6, marginTop: space.md },
  thumb: { flex: 1, aspectRatio: 1, borderRadius: radius.sm },
});
