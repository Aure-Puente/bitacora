import React, { useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import { Button, Icon, Snackbar, Switch, Text, useTheme } from 'react-native-paper';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';

import CompassRose from '../components/CompassRose';
import ConfirmDialog from '../components/ConfirmDialog';
import GuestDialog from '../components/GuestDialog';
import { useLeaveTrip } from '../components/LeaveTrip';
import MemberAvatar from '../components/MemberAvatar';
import NotificationSettings from '../components/NotificationSettings';
import Panel from '../components/Panel';
import ScreenContainer from '../components/ScreenContainer';
import RoundButton from '../components/RoundButton';
import Row from '../components/SettingsRow';
import TripIcon from '../components/TripIcon';
import { useAuth } from '../context/AuthContext';
import { useDownloads } from '../context/DownloadContext';
import { useThemeMode } from '../context/ThemeContext';
import { useTrip } from '../context/TripContext';
import { deleteGuest, saveGuest } from '../services/guestService';
import { palettes } from '../theme/colors';
import { heading } from '../theme/fonts';
import { radius, space } from '../theme/tokens';
import { tripColorOf } from '../theme/tripThemes';
import { formatShortDate, toDate, tripLengthText } from '../utils/dates';
import { formatSize } from '../utils/files';
import { friendlyError } from '../utils/firebaseErrors';
import { MAX_GUESTS } from '../utils/guests';

const MODES = [
  ['system', 'Sistema'],
  ['light', 'Claro'],
  ['dark', 'Oscuro'],
];

function SectionTitle({ children, right }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHead}>
      <Text variant="titleSmall" style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
        {children}
      </Text>
      {right}
    </View>
  );
}

// Miniatura de la app en claro u oscuro (para elegir la apariencia).
function ThemePreview({ mode }) {
  const half = (p, key) => (
    <View key={key} style={[styles.previewHalf, { backgroundColor: p.background }]}>
      <View style={[styles.previewBar, { backgroundColor: p.heroStart }]} />
      <View style={[styles.previewCard, { backgroundColor: p.surface, borderColor: p.outlineVariant }]}>
        <View style={[styles.previewDot, { backgroundColor: p.secondary }]} />
        <View style={[styles.previewLine, { backgroundColor: p.outline }]} />
      </View>
    </View>
  );
  return (
    <View style={styles.preview}>
      {mode === 'system'
        ? [half(palettes.light, 'l'), half(palettes.dark, 'd')]
        : half(mode === 'dark' ? palettes.dark : palettes.light, mode)}
    </View>
  );
}

// Ajustes (se abre desde Más): el viaje actual (código, integrantes) y la app (apariencia, avisos, sin conexión).
export default function AjustesScreen({ navigation }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { mode, setMode } = useThemeMode();
  const { currentTrip, members, appMembers } = useTrip();
  const downloads = useDownloads();
  const [snack, setSnack] = useState('');
  // Viajeros sin app: editing = null (cerrado) | 'new' | el viajero. removing: el que se quita.
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState('');
  const [askLeave, leaveDialog] = useLeaveTrip({
    onLeft: () => navigation.reset({ index: 0, routes: [{ name: 'Viajes' }] }),
  });

  // Recién salido del viaje (o borrado): la pantalla se está cerrando.
  if (!currentTrip) return null;

  const isOwner = currentTrip.ownerId === user.uid;
  const color = tripColorOf(currentTrip);
  const dep = toDate(currentTrip.departureAt);
  const ret = toDate(currentTrip.returnAt);
  const sameYear = dep && ret && dep.getFullYear() === ret.getFullYear();
  const dates = dep && ret ? `${formatShortDate(dep, sameYear ? dep : undefined)} → ${formatShortDate(ret)}` : '';
  const length = dep && ret ? tripLengthText(dep, ret).split(' · ')[0] : '';
  // El organizador primero, después yo, después el resto (los que no tienen la app, al final).
  const alone = appMembers.length === 1;
  const guestCount = members.length - appMembers.length;
  const people = [...members].sort((a, b) => {
    const rank = (m) => ((m.uid || m.id) === currentTrip.ownerId ? 0 : (m.uid || m.id) === user.uid ? 1 : m.guest ? 3 : 2);
    return rank(a) - rank(b);
  });
  const files = downloads.summary.files;

  const copyCode = async () => {
    await Clipboard.setStringAsync(currentTrip.code);
    setSnack('Código copiado');
  };

  const shareCode = () => {
    Share.share({
      message: `Sumate a nuestro viaje "${currentTrip.name}" en Bitácora con el código: ${currentTrip.code}`,
    }).catch(() => {});
  };

  const openGuest = (guest) => {
    setGuestError('');
    setEditing(guest || 'new');
  };

  const onSaveGuest = async (data) => {
    setGuestBusy(true);
    setGuestError('');
    try {
      await saveGuest(currentTrip.id, user, data, editing === 'new' ? null : editing);
      setEditing(null);
    } catch (e) {
      setGuestError(friendlyError(e));
    } finally {
      setGuestBusy(false);
    }
  };

  const onRemoveGuest = async () => {
    setGuestBusy(true);
    setGuestError('');
    try {
      await deleteGuest(currentTrip.id, removing);
      setRemoving(null);
    } catch (e) {
      setGuestError(friendlyError(e));
    } finally {
      setGuestBusy(false);
    }
  };

  const onClearDownloads = () => {
    Alert.alert(
      'Borrar del celular',
      downloads.auto
        ? 'Se borran las copias guardadas. Los documentos se vuelven a bajar solos mientras la opción esté activada.'
        : 'Se borran las copias guardadas. Siguen estando en el viaje.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: downloads.clear },
      ]
    );
  };

  return (
    <>
      <ScreenContainer contentContainerStyle={{ paddingTop: space.sm }}>
        {/* El viaje: datos y código de invitación, como un pasaje */}
        <Panel>
          <View style={styles.trip}>
            <TripIcon trip={currentTrip} size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="titleLarge" numberOfLines={1}>
                {currentTrip.name}
              </Text>
              {currentTrip.destination ? (
                <Text variant="bodyMedium" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                  {currentTrip.destination}
                </Text>
              ) : null}
              {dates ? (
                <View style={styles.tripDates}>
                  <Icon source="calendar-range" size={14} color={color} />
                  <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    {dates}
                    {length ? ` · ${length}` : ''}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Corte del pasaje: línea punteada con dos muescas */}
          <View style={styles.tear}>
            <View style={[styles.notch, styles.notchLeft, { backgroundColor: theme.colors.background, borderColor: theme.colors.outlineVariant }]} />
            <View style={[styles.dashes, { borderColor: theme.colors.outlineVariant }]} />
            <View style={[styles.notch, styles.notchRight, { backgroundColor: theme.colors.background, borderColor: theme.colors.outlineVariant }]} />
          </View>

          <View style={styles.ticket}>
            <View style={styles.ticketHead}>
              <Icon source="ticket-confirmation-outline" size={16} color={theme.colors.onSurfaceVariant} />
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                Código de invitación
              </Text>
            </View>
            <Pressable onPress={copyCode} accessibilityRole="button" accessibilityLabel={`Código ${currentTrip.code}, tocá para copiar`}>
              <View style={styles.codeRow}>
                {String(currentTrip.code || '')
                  .split('')
                  .map((ch, i) => (
                    <View key={i} style={[styles.codeBox, { backgroundColor: theme.colors.primaryContainer }]}>
                      <Text style={[styles.codeChar, { color: theme.colors.onPrimaryContainer }]}>{ch}</Text>
                    </View>
                  ))}
              </View>
            </Pressable>
            <View style={styles.codeActions}>
              <Button mode="contained-tonal" icon="content-copy" onPress={copyCode} style={{ flex: 1 }}>
                Copiar
              </Button>
              <Button mode="contained" icon="share-variant" onPress={shareCode} style={{ flex: 1 }}>
                Compartir
              </Button>
            </View>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
              Quien lo reciba lo ingresa en "Unirme con un código".
            </Text>
          </View>
        </Panel>

        {/* Quiénes viajan */}
        <SectionTitle>
          {members.length === 1 ? '1 viajero' : `${members.length} viajeros`}
        </SectionTitle>
        <Panel>
          {people.map((m, i) => {
            const id = m.uid || m.id;
            const owner = id === currentTrip.ownerId;
            const me = id === user.uid;
            return (
              <View
                key={id}
                style={[
                  styles.member,
                  i < people.length - 1 ? { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.outlineVariant } : null,
                ]}
              >
                <MemberAvatar member={m} size={40} />
                <View style={{ flex: 1 }}>
                  <Text variant="titleSmall" numberOfLines={1}>
                    {m.displayName}
                    {me ? <Text variant="titleSmall" style={{ color: theme.colors.onSurfaceVariant }}> · vos</Text> : null}
                  </Text>
                  {m.email || m.guest ? (
                    <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                      {m.guest ? 'Sin app' : m.email}
                    </Text>
                  ) : null}
                </View>
                {m.guest ? (
                  <View style={styles.tools}>
                    <RoundButton icon="pencil-outline" label={`Editar a ${m.displayName}`} onPress={() => openGuest(m)} />
                    <RoundButton
                      icon="trash-can-outline"
                      label={`Quitar a ${m.displayName}`}
                      danger
                      onPress={() => {
                        setGuestError('');
                        setRemoving(m);
                      }}
                    />
                  </View>
                ) : null}
                {owner ? (
                  <View style={[styles.badge, { backgroundColor: theme.colors.secondaryContainer }]}>
                    <Icon source="crown-outline" size={14} color={theme.colors.onSecondaryContainer} />
                    <Text variant="labelSmall" style={{ color: theme.colors.onSecondaryContainer }}>
                      Organiza
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
          {alone && !guestCount ? (
            <Pressable onPress={shareCode} accessibilityRole="button" style={[styles.invite, { borderColor: theme.colors.outlineVariant }]}>
              <View style={[styles.inviteIcon, { borderColor: theme.colors.primary }]}>
                <Icon source="account-plus-outline" size={20} color={theme.colors.primary} />
              </View>
              <Text variant="titleSmall" style={{ color: theme.colors.primary }}>
                Invitar al grupo
              </Text>
            </Pressable>
          ) : null}
          {guestCount < MAX_GUESTS ? (
            <Pressable
              onPress={() => openGuest(null)}
              accessibilityRole="button"
              style={[styles.invite, { borderColor: theme.colors.outlineVariant }]}
            >
              <View style={[styles.inviteIcon, { borderColor: theme.colors.primary }]}>
                <Icon source="account-plus-outline" size={20} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="titleSmall" style={{ color: theme.colors.primary }}>
                  Agregar viajero sin app
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Para sumarlo a gastos y tareas
                </Text>
              </View>
            </Pressable>
          ) : null}
        </Panel>

        {/* Acciones del viaje */}
        <Panel style={{ marginTop: space.md }}>
          {isOwner ? (
            <Row
              icon="pencil-outline"
              title="Editar viaje"
              description="Nombre, destino, fechas, ícono y color"
              onPress={() => navigation.navigate('CrearViaje', { editing: true })}
              chevron
            />
          ) : null}
          <Row
            icon={alone ? 'delete-outline' : 'exit-run'}
            title={alone ? 'Borrar viaje' : 'Salir del viaje'}
            description={alone ? 'Sos la única persona con la app: se borra todo' : 'Podés volver con el código'}
            danger
            last
            onPress={() => askLeave(currentTrip)}
            chevron
          />
        </Panel>

        {/* Apariencia */}
        <SectionTitle>Apariencia</SectionTitle>
        <View style={styles.modes}>
          {MODES.map(([value, label]) => {
            const selected = mode === value;
            return (
              <Pressable
                key={value}
                onPress={() => setMode(value)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={label}
                style={[
                  styles.mode,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
                    borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <ThemePreview mode={value} />
                <View style={styles.modeLabel}>
                  <Icon
                    source={selected ? 'check-circle' : 'circle-outline'}
                    size={16}
                    color={selected ? theme.colors.primary : theme.colors.outline}
                  />
                  <Text variant="labelLarge" style={{ color: selected ? theme.colors.primary : theme.colors.onSurface }}>
                    {label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Avisos */}
        <SectionTitle>Avisos</SectionTitle>
        <NotificationSettings />

        {/* Sin conexión */}
        <SectionTitle>Sin conexión</SectionTitle>
        <Panel>
          <Row
            icon="cloud-download-outline"
            title="Guardar documentos y reservas"
            description="Los adjuntos se bajan solos para verlos sin internet."
            right={
              <Switch
                value={downloads.auto}
                onValueChange={downloads.setAuto}
                accessibilityLabel="Guardar documentos y reservas"
              />
            }
          />
          <Row
            icon="folder-outline"
            title={files === 1 ? '1 archivo en el celular' : `${files} archivos en el celular`}
            description={downloads.progress ? 'Descargando…' : formatSize(downloads.summary.bytes)}
            last
            right={
              files ? (
                <Button compact mode="text" textColor={theme.colors.error} onPress={onClearDownloads}>
                  Borrar
                </Button>
              ) : null
            }
          />
        </Panel>

        {/* Firma */}
        <View style={styles.footer}>
          <CompassRose size={28} color={theme.colors.outline} north={theme.colors.secondary} hole={theme.colors.background} />
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Bitácora {Constants.expoConfig && Constants.expoConfig.version ? `· versión ${Constants.expoConfig.version}` : ''}
          </Text>
        </View>
      </ScreenContainer>
      {leaveDialog}
      <GuestDialog
        visible={!!editing}
        guest={editing === 'new' ? null : editing}
        busy={guestBusy}
        error={guestError}
        onSave={onSaveGuest}
        onDismiss={() => setEditing(null)}
      />
      <ConfirmDialog
        visible={!!removing}
        title={removing ? `¿Quitar a ${removing.displayName}?` : ''}
        message="Deja de aparecer en el viaje."
        leading={removing ? <MemberAvatar member={removing} size={48} /> : null}
        confirmLabel="Quitar"
        busy={guestBusy}
        onConfirm={onRemoveGuest}
        onDismiss={() => setRemoving(null)}
      >
        {guestError ? (
          <Text variant="bodySmall" style={{ color: theme.colors.error }}>
            {guestError}
          </Text>
        ) : null}
      </ConfirmDialog>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={1800}>
        {snack}
      </Snackbar>
    </>
  );
}

const NOTCH = 18;

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginTop: space.xl, marginBottom: space.md },
  trip: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  tripDates: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  tear: { height: NOTCH, justifyContent: 'center' },
  dashes: { marginHorizontal: NOTCH, borderTopWidth: 1.5, borderStyle: 'dashed' },
  notch: { position: 'absolute', width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2, borderWidth: StyleSheet.hairlineWidth },
  notchLeft: { left: -NOTCH / 2 },
  notchRight: { right: -NOTCH / 2 },
  ticket: { padding: space.lg, paddingTop: space.md, gap: space.md },
  ticketHead: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  codeBox: { flex: 1, maxWidth: 46, height: 54, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  codeChar: { fontFamily: heading, fontSize: 26 },
  codeActions: { flexDirection: 'row', gap: space.sm },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  tools: { flexDirection: 'row', gap: space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inviteIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  modes: { flexDirection: 'row', gap: space.sm },
  mode: { flex: 1, borderRadius: radius.md, padding: space.sm, gap: space.sm },
  modeLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2, paddingBottom: 2 },
  preview: { height: 64, borderRadius: radius.sm, overflow: 'hidden', flexDirection: 'row' },
  previewHalf: { flex: 1, padding: 6, gap: 5 },
  previewBar: { height: 12, borderRadius: 4 },
  previewCard: { flex: 1, borderRadius: 5, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 5 },
  previewDot: { width: 8, height: 8, borderRadius: 4 },
  footer: { alignItems: 'center', gap: 6, marginTop: space.xxl },
  previewLine: { flex: 1, height: 3, borderRadius: 2, opacity: 0.6 },
});
