import { computeBalances } from './settle';

// Salir de un viaje: qué lo impide y quién pasa a organizarlo.

// Lo que impide salir: un saldo distinto de cero o cuotas sin terminar (como deudor o como quien cobra).
// plans: [{ id, title, creditorId, installments, debtors: [{ uid }] }]
// payments: { [planId]: [{ debtorId, status }] }
export function leaveBlockers({ uid, memberIds, expenses, settlements, plans = [], payments = {} }) {
  const balanceCents = computeBalances(memberIds, expenses, settlements)[uid] || 0;
  const confirmedOf = (planId, debtorId) =>
    (payments[planId] || []).filter((p) => p.debtorId === debtorId && p.status === 'confirmed').length;

  const pendingPlans = [];
  plans.forEach((plan) => {
    const debtors = plan.debtors || [];
    const open = (d) => confirmedOf(plan.id, d.uid) < plan.installments;
    if (debtors.some((d) => d.uid === uid && open(d))) pendingPlans.push({ title: plan.title, role: 'debtor' });
    else if (plan.creditorId === uid && debtors.some(open)) pendingPlans.push({ title: plan.title, role: 'creditor' });
  });

  return { balanceCents, pendingPlans, blocked: balanceCents !== 0 || pendingPlans.length > 0 };
}

// Quién organiza el viaje después de que sale `uid`: si no era quien organizaba, no cambia;
// si lo era, pasa al integrante que se sumó primero. null si no queda nadie.
export function nextOwner(trip, uid) {
  const rest = (trip.memberIds || []).filter((id) => id !== uid);
  if (!rest.length) return null;
  return trip.ownerId === uid || !rest.includes(trip.ownerId) ? rest[0] : trip.ownerId;
}
