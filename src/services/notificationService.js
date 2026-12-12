import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { chunkMessages, planReminders, planTripReminders, REMINDER_HOUR } from '../utils/notifications';
import { db } from './firebase';
import { arrayRemove, arrayUnion, collection, doc, getDoc, getDocs, query, updateDoc, where } from './sdk/firestore';
import { getSyncState, subscribeSync } from './syncService';

// Avisos: push entre integrantes (los envía la app de quien hace el cambio, con el servicio de Expo)
// y recordatorios locales de cuotas (los programa cada celular).
const PUSH_URL = 'https://exp.host/--/api/v2/push/send';

let ready = null;

// Canales de Android y cómo se muestran con la app abierta. Antes de pedir permiso (Android 13).
export function setupNotifications() {
  if (!ready) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    ready =
      Platform.OS === 'android'
        ? Promise.all([
            Notifications.setNotificationChannelAsync('avisos', {
              name: 'Avisos del grupo',
              description: 'Gastos, saldos, cuotas, diario, álbum, plan y el viaje',
              importance: Notifications.AndroidImportance.HIGH,
            }),
            Notifications.setNotificationChannelAsync('recordatorios', {
              name: 'Recordatorios',
              description: 'Cuenta regresiva, actividades, equipaje y cuotas',
              importance: Notifications.AndroidImportance.DEFAULT,
            }),
          ]).catch((e) => console.warn('Canales de avisos:', e))
        : Promise.resolve();
  }
  return ready;
}

export async function notificationsAllowed() {
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

async function pushToken() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

// Escribe (o borra) el token de este celular en mi ficha de cada viaje: así me pueden avisar.
async function updateToken(uid, change) {
  const token = await pushToken();
  const trips = await getDocs(query(collection(db, 'trips'), where('memberIds', 'array-contains', uid)));
  await Promise.all(
    trips.docs.map((t) =>
      updateDoc(doc(db, 'trips', t.id, 'members', uid), { pushTokens: change(token) }).catch(() => {})
    )
  );
  return token;
}

// Pide permiso (si `ask`) y registra este celular. Devuelve true si quedó activado.
export async function registerDevice(uid, { ask = false } = {}) {
  await setupNotifications();
  let allowed = await notificationsAllowed();
  if (!allowed && ask) allowed = (await Notifications.requestPermissionsAsync()).granted;
  if (!allowed || !getSyncState().online) return allowed;
  await updateToken(uid, arrayUnion);
  return true;
}

// Al cerrar sesión: este celular deja de recibir avisos de esa cuenta.
export async function unregisterDevice(uid) {
  if (!getSyncState().online || !(await notificationsAllowed())) return;
  await updateToken(uid, arrayRemove);
}

// --- Envío --------------------------------------------------------------------
// Sin señal quedan en memoria y salen al volver la conexión (mientras la app siga abierta).

let outbox = [];
let flushing = false;

async function post(batch) {
  const response = await fetch(PUSH_URL, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify(batch),
  });
  if (!response.ok) throw new Error(`Expo respondió ${response.status}`);
}

async function flush() {
  if (flushing || !outbox.length || !getSyncState().online) return;
  flushing = true;
  const messages = outbox;
  outbox = [];
  try {
    // eslint-disable-next-line no-restricted-syntax
    for (const batch of chunkMessages(messages)) {
      // eslint-disable-next-line no-await-in-loop
      await post(batch);
    }
  } catch (e) {
    // Un aviso que no sale no es grave: no se reintenta para no mandar repetidos.
    console.warn('No se pudieron enviar avisos:', e);
  } finally {
    flushing = false;
  }
}

subscribeSync((state) => {
  if (state.online) flush();
});

export function sendPush(messages) {
  if (!messages.length) return;
  outbox = outbox.concat(messages);
  flush();
}

// Aviso de prueba a este mismo celular, para revisar que todo esté configurado.
export async function sendTestPush() {
  const token = await pushToken();
  await post([
    {
      to: token,
      sound: 'default',
      channelId: 'avisos',
      title: 'Bitácora',
      body: 'Los avisos funcionan en este celular.',
    },
  ]);
}

// Viaje e integrantes leídos en el momento (para avisar de un viaje que no es el abierto:
// al sumarse, al salir o cuando termina de subir fotos).
export async function loadTripAudience(tripId) {
  const [tripSnap, membersSnap] = await Promise.all([
    getDoc(doc(db, 'trips', tripId)),
    getDocs(collection(db, 'trips', tripId, 'members')),
  ]);
  if (!tripSnap.exists()) return null;
  const membersById = {};
  membersSnap.docs.forEach((d) => {
    membersById[d.id] = { id: d.id, ...d.data() };
  });
  return { trip: { id: tripSnap.id, ...tripSnap.data() }, membersById };
}

// Temas apagados: se guardan en mi ficha de cada viaje (como los tokens).
export async function setMutedTopics(uid, topics) {
  const trips = await getDocs(query(collection(db, 'trips'), where('memberIds', 'array-contains', uid)));
  await Promise.all(trips.docs.map((t) => updateDoc(doc(db, 'trips', t.id, 'members', uid), { mutedTopics: topics })));
}

// --- Recordatorios del viaje (cuenta regresiva, actividades, equipaje) --------------

export async function syncTripReminders(tripId, wanted) {
  await setupNotifications();
  if (!(await notificationsAllowed())) return;
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  const { schedule, cancel } = planTripReminders(tripId, wanted, scheduled);
  await Promise.all(cancel.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  await Promise.all(
    schedule.map((r) =>
      Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: r.data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, channelId: 'recordatorios', date: r.date },
      })
    )
  );
}

// --- Recordatorios de cuotas --------------------------------------------------

export async function syncReminders(tripId, wanted) {
  await setupNotifications();
  if (!(await notificationsAllowed())) return;
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  const { schedule, cancel } = planReminders(tripId, wanted, scheduled);
  await Promise.all(cancel.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  // Programar con el mismo id reemplaza el anterior (por ejemplo, con el texto actualizado).
  await Promise.all(
    schedule.map((r) =>
      Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: r.data },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
          channelId: 'recordatorios',
          day: r.day,
          hour: REMINDER_HOUR,
          minute: 0,
        },
      })
    )
  );
}
