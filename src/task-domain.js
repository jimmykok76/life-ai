export const TASK_STATUSES = Object.freeze(['open', 'waiting', 'deferred', 'completed', 'cancelled']);
export const ACTIVE_TASK_STATUSES = Object.freeze(['open', 'waiting', 'deferred']);

export function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function taskMatchesView(task, view, today = getLocalDateKey()) {
  if (view === 'waiting') return task.status === 'waiting';
  if (view === 'today') return task.dueDate === today && ['open', 'deferred'].includes(task.status);
  if (view === 'upcoming') return Boolean(task.dueDate && task.dueDate > today && ['open', 'deferred'].includes(task.status));
  return view === 'all';
}

export function validateTask(task) {
  if (!task || typeof task.id !== 'string' || !task.id || typeof task.title !== 'string' || !task.title.trim()) {
    throw new TypeError('A task must include a non-empty id and title.');
  }
  if (!TASK_STATUSES.includes(task.status)) throw new TypeError('A task must have a supported status.');
  if (task.dueDate && !isValidDateKey(task.dueDate)) throw new TypeError('A task due date must be a valid YYYY-MM-DD date.');
  if (task.status === 'waiting' && (typeof task.waitingFor !== 'string' || !task.waitingFor.trim())) {
    throw new TypeError('A waiting task must identify who or what it is waiting for.');
  }
  return true;
}
