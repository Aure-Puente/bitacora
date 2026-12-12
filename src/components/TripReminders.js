import { useEffect, useMemo } from 'react';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import useActivities from '../hooks/useActivities';
import useChecklist from '../hooks/useChecklist';
import { syncTripReminders } from '../services/notificationService';
import { activityReminders, countdownReminders, isMuted, packingReminder } from '../utils/notifications';
import { tripTransport } from '../utils/transport';

// Programa en este celular los recordatorios del viaje abierto: cuenta regresiva, actividades del
// itinerario (una hora antes) y equipaje (el día anterior). Se reprograman cada vez que cambian
// los datos con la app abierta. Si apagué "Recordatorios" en Ajustes, se cancelan.
export default function TripReminders() {
  const { user } = useAuth();
  const { currentTrip, membersById } = useTrip();
  const { activities, loading: loadingActivities } = useActivities(currentTrip.id);
  const { items, loading: loadingItems } = useChecklist(currentTrip.id);
  const muted = isMuted(membersById[user.uid], 'recordatorios');

  const wanted = useMemo(() => {
    if (muted) return [];
    const now = new Date();
    return [
      ...countdownReminders({ trip: currentTrip, transport: tripTransport(currentTrip), now }),
      ...activityReminders({ trip: currentTrip, activities, now }),
      ...packingReminder({ trip: currentTrip, items, uid: user.uid, now }),
    ];
  }, [muted, currentTrip, activities, items, user.uid]);
  const key = JSON.stringify(wanted);

  useEffect(() => {
    if (loadingActivities || loadingItems) return;
    syncTripReminders(currentTrip.id, wanted).catch((e) => console.warn('Recordatorios del viaje:', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loadingActivities, loadingItems, currentTrip.id]);

  return null;
}
