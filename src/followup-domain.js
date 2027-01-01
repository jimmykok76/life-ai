import { isValidDateKey } from './task-domain.js';

export const FOLLOW_UP_STATUSES = Object.freeze(['open', 'completed', 'cancelled']);

export function validateFollowUp(item) {
  if (!item || typeof item.id !== 'string' || !item.id || typeof item.title !== 'string' || !item.title.trim()) {
    throw new TypeError('A follow-up must include a non-empty id and title.');
  }
  if (!FOLLOW_UP_STATUSES.includes(item.status)) {
    throw new TypeError('A follow-up must have a supported status.');
  }
  if (item.dueDate && !isValidDateKey(item.dueDate)) {
    throw new TypeError('A follow-up due date must be a valid YYYY-MM-DD date.');
  }
  if (item.linkedTaskId !== '' && item.linkedTaskId !== undefined && typeof item.linkedTaskId !== 'string') {
    throw new TypeError('A linked task id must be a string.');
  }
  return true;
}

export function followUpMatchesView(item, view) {
  if (view === 'open') return item.status === 'open';
  if (view === 'completed') return item.status === 'completed';
  return view === 'all';
}
