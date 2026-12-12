import { useEffect, useRef } from 'react';
import { CommonActions } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';

import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { useTrip } from '../context/TripContext';
import { navigationRef } from '../navigation/navigationRef';
import { registerDevice, setupNotifications } from '../services/notificationService';

// Sección del aviso -> pantalla que se abre.
const SCREENS = {
  gastos: 'Gastos',
  cuotas: 'Cuotas',
  saldos: 'Saldos',
  diario: 'Diario',
  votaciones: 'Votaciones',
  tareas: 'Tareas',
  itinerario: 'Itinerario',
  reservas: 'ListaReservas',
  album: 'Album',
  equipaje: 'Equipaje',
};

// Registra este celular para recibir avisos y, al tocar uno, abre el viaje y la sección.
export default function NotificationsBridge({ navReady }) {
  const { user } = useAuth();
  const { trips, currentTripId, selectTrip } = useTrip();
  const { online } = useConnection();
  const uid = user ? user.uid : null;
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef(null);

  useEffect(() => {
    setupNotifications();
  }, []);

  // Solo si ya dio permiso (se pide desde Ajustes). Se repite si se suma a un viaje nuevo.
  useEffect(() => {
    if (!uid || !online) return;
    registerDevice(uid).catch((e) => console.warn('Registro de avisos:', e));
  }, [uid, online, trips.length]);

  useEffect(() => {
    const data = response && response.notification.request.content.data;
    const id = response && response.notification.request.identifier;
    if (!data || !data.tripId || !uid || !navReady || handled.current === id) return;
    if (!trips.some((t) => t.id === data.tripId)) return; // todavía no llegó la lista de viajes
    handled.current = id;
    if (currentTripId !== data.tripId) selectTrip(data.tripId);
    const routes = [{ name: 'Main' }];
    if (SCREENS[data.seccion]) routes.push({ name: SCREENS[data.seccion] });
    // Avisos del diario: abre el camino y, encima, la entrada con sus comentarios.
    if (data.seccion === 'diario' && data.entryId) routes.push({ name: 'DiarioEntrada', params: { entryId: data.entryId } });
    navigationRef.dispatch(CommonActions.reset({ index: routes.length - 1, routes }));
  }, [response, uid, navReady, trips, currentTripId, selectTrip]);

  return null;
}
