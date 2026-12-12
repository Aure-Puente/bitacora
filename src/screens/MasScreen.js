import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, ProgressBar, Text, useTheme } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';

import StatusBarScrim, { useScrim } from '../components/StatusBarScrim';
import HubCard from '../components/HubCard';
import { useLogout } from '../components/LogoutDialog';
import MemberAvatar from '../components/MemberAvatar';
import Panel from '../components/Panel';
import ScreenHeader from '../components/ScreenHeader';
import SettingsRow from '../components/SettingsRow';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useChecklist from '../hooks/useChecklist';
import useContacts from '../hooks/useContacts';
import useFiles from '../hooks/useFiles';
import { gutter, radius, space } from '../theme/tokens';
import { tripIconOf } from '../theme/tripThemes';
import { itemsOfList, progressOf } from '../utils/checklist';
import { documentsOf } from '../utils/files';

// Pestaña Más: mi perfil, lo del viaje (documentos, equipaje, contactos) y la app.

export default function MasScreen({ navigation }) {
  const theme = useTheme();
  const scrim = useScrim();
  const { user, displayName } = useAuth();
  const { currentTrip, members } = useTrip();
  const [askLogout, logoutDialog] = useLogout();
  const checklist = useChecklist(currentTrip.id);
  const contacts = useContacts(currentTrip.id);
  const files = useFiles(currentTrip.id, user.uid);

  const mine = progressOf(itemsOfList(checklist.items, user.uid));
  const shared = progressOf(itemsOfList(checklist.items, 'shared'));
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
              {/* Sin el color del viaje: el ícono va en blanco, como en Inicio */}
              <Icon source={tripIconOf(currentTrip)} size={18} color={onHero} />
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
            icon="file-document-outline"
            title="Documentos"
            loading={files.loading}
            value={docs.length ? `${docs.length} ${docs.length === 1 ? 'archivo' : 'archivos'}` : 'Sin archivos'}
            detail={docs.length ? `Último: ${docs[0].name}` : 'Pasajes, reservas, seguros y DNI a mano'}
            onPress={() => navigation.navigate('Documentos')}
          />
          <HubCard
            icon="bag-suitcase-outline"
            title="Equipaje"
            loading={checklist.loading}
            value={mine.total ? `${mine.done} de ${mine.total}` : 'Sin armar'}
            detail={packingDetail(mine, shared)}
            onPress={() => navigation.navigate('Equipaje')}
          >
            {mine.total ? <ProgressBar progress={mine.ratio} style={styles.bar} /> : null}
          </HubCard>
          <HubCard
            icon="phone-outline"
            title="Contactos"
            loading={contacts.loading}
            value={
              contacts.contacts.length
                ? `${contacts.contacts.length} ${contacts.contacts.length === 1 ? 'contacto' : 'contactos'}`
                : 'Sin contactos'
            }
            detail={contactsDetail(contacts.contacts)}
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
  bar: { height: 6, borderRadius: 3, marginTop: space.sm },
});

// Línea chica de Equipaje: cuánto me falta y, si hay, cómo va la lista compartida.
function packingDetail(mine, shared) {
  const own = !mine.total
    ? 'Armá tu lista para no olvidarte nada'
    : mine.done === mine.total
      ? 'Tu valija está lista'
      : `Te ${mine.total - mine.done === 1 ? 'falta 1' : `faltan ${mine.total - mine.done}`}`;
  return shared.total ? `${own} · Compartido ${shared.done}/${shared.total}` : own;
}

// Línea chica de Contactos: los primeros nombres, o qué conviene cargar.
function contactsDetail(list) {
  if (!list.length) return 'Hotel, remís, emergencias';
  const names = list.slice(0, 2).map((c) => c.name);
  const rest = list.length - names.length;
  return rest > 0 ? `${names.join(', ')} y ${rest} más` : names.join(' y ');
}
