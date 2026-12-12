// Lógica pura de las tareas previas.

// Primero las pendientes, después las hechas; dentro de cada grupo, por orden de creación.
export function sortTasks(tasks, createdMs) {
  return tasks
    .slice()
    .sort(
      (a, b) =>
        Number(!!a.done) - Number(!!b.done) ||
        createdMs(a) - createdMs(b) ||
        String(a.id).localeCompare(String(b.id))
    );
}

// Responsables de una tarea. Las viejas tenían uno solo (assigneeId); las nuevas, una lista.
export function assigneesOf(task) {
  if (Array.isArray(task.assigneeIds)) return task.assigneeIds;
  return task.assigneeId ? [task.assigneeId] : [];
}

// "Vos", "Vos y Jorge", "Jorge, Lucas y Marcelo", "Todos" (si son todos los del viaje, y más de uno).
// nameOf(uid) da el nombre corto de cada uno.
export function assigneeLabel(ids, uid, nameOf, memberCount = 0) {
  if (!ids.length) return 'Sin responsable';
  if (memberCount > 1 && ids.length >= memberCount) return 'Todos';
  const names = [...ids].sort((a, b) => Number(b === uid) - Number(a === uid)).map((id) => (id === uid ? 'Vos' : nameOf(id)));
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

export function taskSummary(tasks, uid) {
  const pending = tasks.filter((t) => !t.done);
  return {
    total: tasks.length,
    done: tasks.length - pending.length,
    pending: pending.length,
    mine: pending.filter((t) => assigneesOf(t).includes(uid)).length,
  };
}
