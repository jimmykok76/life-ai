import { isValidDateKey } from './task-domain.js';

const ACTIVE_TASK_STATUSES = new Set(['open', 'waiting', 'deferred']);
const ACTIVE_FOLLOW_UP_STATUSES = new Set(['open']);

function normalizeDatedItems({ tasks = [], followUps = [] } = {}) {
  const items = [];
  for (const task of tasks) {
    if (!task || !ACTIVE_TASK_STATUSES.has(task.status) || !task.dueDate) continue;
    if (!isValidDateKey(task.dueDate)) continue;
    items.push({
      id: `task:${task.id}`,
      sourceId: task.id,
      type: 'task',
      title: task.title,
      details: task.details ?? '',
      person: task.waitingFor ?? '',
      dueDate: task.dueDate,
      status: task.status
    });
  }
  for (const item of followUps) {
    if (!item || !ACTIVE_FOLLOW_UP_STATUSES.has(item.status) || !item.dueDate) continue;
    if (!isValidDateKey(item.dueDate)) continue;
    items.push({
      id: `followup:${item.id}`,
      sourceId: item.id,
      type: 'followup',
      title: item.title,
      details: item.details ?? '',
      person: item.person ?? '',
      dueDate: item.dueDate,
      status: item.status
    });
  }
  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
}

export function classifyReminder(item, today) {
  if (!item || !isValidDateKey(item.dueDate) || !isValidDateKey(today)) {
    throw new TypeError('Reminder and current date must use valid YYYY-MM-DD dates.');
  }
  if (item.dueDate < today) return 'overdue';
  if (item.dueDate === today) return 'today';
  return 'upcoming';
}

export function getReminderItems(data, today) {
  return normalizeDatedItems(data).map((item) => ({ ...item, bucket: classifyReminder(item, today) }));
}

export function filterReminderItems(items, view = 'all') {
  if (!['all', 'overdue', 'today', 'upcoming'].includes(view)) {
    throw new TypeError('Unsupported reminder view.');
  }
  return view === 'all' ? [...items] : items.filter((item) => item.bucket === view);
}

function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldIcsLine(line) {
  const encoder = new TextEncoder();
  const chunks = [];
  let current = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 73 && current) {
      chunks.push(current);
      current = ` ${character}`;
      bytes = 1 + size;
    } else {
      current += character;
      bytes += size;
    }
  }
  chunks.push(current);
  return chunks.join('\r\n');
}

function nextDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function buildCalendarIcs(items, { generatedAt = new Date() } = {}) {
  if (!Array.isArray(items)) throw new TypeError('Calendar items must be an array.');
  if (!(generatedAt instanceof Date) || !Number.isFinite(generatedAt.getTime())) {
    throw new TypeError('Calendar export timestamp must be a valid Date.');
  }
  const stamp = generatedAt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LIFE AI//Personal Calendar Export//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id || typeof item.title !== 'string' || !item.title.trim() || !isValidDateKey(item.dueDate)) {
      throw new TypeError('Each calendar item requires an id, title and valid due date.');
    }
    const description = [item.person, item.details].filter(Boolean).join(' — ');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(item.id)}@life-ai.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${item.dueDate.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${nextDateKey(item.dueDate).replace(/-/g, '')}`,
      `SUMMARY:${escapeIcsText(item.title)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
