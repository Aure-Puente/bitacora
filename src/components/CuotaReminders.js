import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import usePlanPayments from '../hooks/usePlanPayments';
import usePlans from '../hooks/usePlans';
import { syncReminders } from '../services/notificationService';
import { isMuted, reminderFor } from '../utils/notifications';

// Lee las cuotas de cada plan y avisa el resultado (un componente por plan, por los hooks).
function PlanPayments({ tripId, planId, onPayments }) {
  const payments = usePlanPayments(tripId, planId);
  useEffect(() => {
    onPayments(planId, payments);
  }, [planId, payments, onPayments]);
  return null;
}

// Programa en este celular el recordatorio mensual de cada cuota que me falta pagar del viaje abierto.
export default function CuotaReminders() {
  const { user } = useAuth();
  const { currentTrip, membersById, currency } = useTrip();
  const { plans, loading } = usePlans(currentTrip.id);
  const [paymentsByPlan, setPaymentsByPlan] = useState({});

  const onPayments = useMemo(
    () => (planId, payments) => setPaymentsByPlan((s) => (s[planId] === payments ? s : { ...s, [planId]: payments })),
    []
  );

  const mine = plans.filter((p) => (p.debtors || []).some((d) => d.uid === user.uid));
  const allLoaded = mine.every((p) => paymentsByPlan[p.id]);

  // Si apagué "Cuotas" en Ajustes, no se programa ninguno (y se cancelan los que había).
  const muted = isMuted(membersById[user.uid], 'cuotas');
  const wanted = useMemo(
    () =>
      muted
        ? []
        : mine
        .map((plan) =>
          reminderFor({
            trip: currentTrip,
            plan,
            uid: user.uid,
            payments: paymentsByPlan[plan.id] || [],
            membersById,
            currency,
          })
        )
        .filter(Boolean),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [muted, mine.map((p) => `${p.id}:${p.reminderDay}:${p.title}`).join(), paymentsByPlan, currentTrip, membersById, currency]
  );
  const key = JSON.stringify(wanted);

  useEffect(() => {
    if (loading || !allLoaded) return;
    syncReminders(currentTrip.id, wanted).catch((e) => console.warn('Recordatorios de cuotas:', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loading, allLoaded, currentTrip.id]);

  return mine.map((p) => (
    <PlanPayments key={p.id} tripId={currentTrip.id} planId={p.id} onPayments={onPayments} />
  ));
}
