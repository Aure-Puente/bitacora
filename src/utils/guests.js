// Viajeros sin app: integrantes que carga alguien del grupo (nombre y foto) para sumarlos a
// gastos, saldos, cuotas y tareas. No inician sesión: su id empieza con "g_".

export const GUEST_PREFIX = 'g_';
export const MAX_GUESTS = 20;
export const MAX_GUEST_NAME = 40;

export const isGuestId = (id) => typeof id === 'string' && id.startsWith(GUEST_PREFIX);
export const isGuest = (member) => !!(member && member.guest);

// Nombre prolijo: sin espacios de más y con largo máximo.
export function cleanGuestName(name) {
  return String(name || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_GUEST_NAME);
}

// En qué está metido (para no quitarlo y romper las cuentas). Devuelve las partes, en palabras.
// expenses: { paidBy, splitBetween[], shares? } · settlements: { from, to }
// plans: { creditorId, debtors: [{ uid }] } · tasks: { assigneeIds[], assigneeId? }
export function guestUsage(id, { expenses = [], settlements = [], plans = [], tasks = [] }) {
  const parts = [];
  const inExpense = (e) =>
    e.paidBy === id || (e.splitBetween || []).includes(id) || Object.prototype.hasOwnProperty.call(e.shares || {}, id);
  if (expenses.some(inExpense)) parts.push('gastos');
  if (settlements.some((s) => s.from === id || s.to === id)) parts.push('pagos');
  if (plans.some((p) => p.creditorId === id || (p.debtors || []).some((d) => d.uid === id))) parts.push('cuotas');
  if (tasks.some((t) => (t.assigneeIds || []).includes(id) || t.assigneeId === id)) parts.push('tareas');
  return parts;
}

// "gastos", "gastos y cuotas", "gastos, pagos y tareas".
export function listText(parts) {
  if (parts.length <= 1) return parts[0] || '';
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}
