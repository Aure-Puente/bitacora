export const ACTIVITY_STATUS = [
  { id: 'idea', label: 'Idea', icon: 'lightbulb-outline', description: 'Todavía sin confirmar' },
  { id: 'reservado', label: 'Reservado', icon: 'bookmark-check-outline', description: 'Confirmado o pagado' },
  { id: 'hecho', label: 'Hecho', icon: 'check-circle-outline', description: 'Ya lo hicieron' },
];

export function statusById(id) {
  return ACTIVITY_STATUS.find((s) => s.id === id) || ACTIVITY_STATUS[0];
}
