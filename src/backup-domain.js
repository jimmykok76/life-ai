import { validateTask } from './task-domain.js';
import { validateFollowUp } from './followup-domain.js';
import { createResumeContext } from './context-domain.js';

export const BACKUP_FORMAT = 'life-ai-backup';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 128 * 1024 * 1024;
const MAX_RECORDS_PER_TYPE = 10000;

function validateTimestamp(value, field) {
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(new Date(value).getTime())) throw new TypeError(`${field} must be a valid positive timestamp.`);
}

function validateUniqueIds(records, type) {
  const ids = new Set();
  for (const record of records) {
    if (!record || typeof record.id !== 'string' || !record.id.trim()) throw new TypeError(`${type} record requires an id.`);
    if (ids.has(record.id)) throw new TypeError(`${type} contains duplicate ids.`);
    ids.add(record.id);
  }
}

function validateNote(note) {
  if (!note || typeof note.id !== 'string' || !note.id.trim() || typeof note.text !== 'string' || !note.text.trim()) {
    throw new TypeError('Each note must include an id and non-empty text.');
  }
  if (!['note', 'idea'].includes(note.kind)) throw new TypeError('Each note must have kind note or idea.');
  if (note.text.length > 5000) throw new RangeError('A note exceeds the 5000-character limit.');
  validateTimestamp(note.createdAt, 'Note createdAt');
  validateTimestamp(note.updatedAt, 'Note updatedAt');
}

function validateTaskRecord(task) {
  validateTask(task);
  if (task.title.length > 160 || (task.details ?? '').length > 2000 || (task.waitingFor ?? '').length > 120) {
    throw new RangeError('A task exceeds an allowed field length.');
  }
  validateTimestamp(task.createdAt, 'Task createdAt');
  validateTimestamp(task.updatedAt, 'Task updatedAt');
}

function validateFollowUpRecord(item) {
  validateFollowUp(item);
  if (item.title.length > 160 || (item.person ?? '').length > 120 || (item.details ?? '').length > 1500) {
    throw new RangeError('A follow-up exceeds an allowed field length.');
  }
  validateTimestamp(item.createdAt, 'Follow-up createdAt');
  validateTimestamp(item.updatedAt, 'Follow-up updatedAt');
}

function validateResume(resume) {
  if (resume === null) return;
  const normalized = createResumeContext({
    resumeNote: resume?.resumeNote,
    nextAction: resume?.nextAction,
    updatedAt: resume?.updatedAt
  });
  if (resume.id !== 'current' || normalized.resumeNote !== resume.resumeNote || normalized.nextAction !== resume.nextAction) {
    throw new TypeError('Resume context has an invalid id or unnormalized text.');
  }
}

export function createBackupPayload({ notes = [], tasks = [], followUps = [], resume = null, exportedAt = new Date().toISOString() } = {}) {
  const payload = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    data: { notes, tasks, followUps, resume }
  };
  validateBackupPayload(payload);
  return payload;
}

export function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new TypeError('Backup must be a JSON object.');
  if (payload.format !== BACKUP_FORMAT) throw new TypeError('This file is not a LIFE AI backup.');
  if (payload.version !== BACKUP_VERSION) throw new TypeError('This LIFE AI backup version is not supported.');
  if (typeof payload.exportedAt !== 'string' || !Number.isFinite(Date.parse(payload.exportedAt))) {
    throw new TypeError('Backup export timestamp is invalid.');
  }
  const data = payload.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new TypeError('Backup data section is missing.');
  for (const key of ['notes', 'tasks', 'followUps']) {
    if (!Array.isArray(data[key])) throw new TypeError(`Backup ${key} must be an array.`);
    if (data[key].length > MAX_RECORDS_PER_TYPE) throw new RangeError(`Backup ${key} exceeds the record limit.`);
    validateUniqueIds(data[key], key);
  }
  data.notes.forEach(validateNote);
  data.tasks.forEach(validateTaskRecord);
  data.followUps.forEach(validateFollowUpRecord);
  if (!Object.hasOwn(data, 'resume')) throw new TypeError('Backup resume field is missing.');
  validateResume(data.resume);
  return payload;
}

export function planBackupMerge(existing, incoming) {
  const types = ['notes', 'tasks', 'followUps'];
  const plan = {};
  for (const type of types) {
    const existingIds = new Set((existing[type] ?? []).map((record) => record.id));
    const additions = incoming[type].filter((record) => !existingIds.has(record.id));
    plan[type] = { add: additions.length, skip: incoming[type].length - additions.length };
  }
  const hasExistingResume = Boolean(existing.resume);
  plan.resume = { add: incoming.resume && !hasExistingResume ? 1 : 0, skip: incoming.resume && hasExistingResume ? 1 : 0 };
  plan.totalAdd = types.reduce((sum, type) => sum + plan[type].add, 0) + plan.resume.add;
  plan.totalSkip = types.reduce((sum, type) => sum + plan[type].skip, 0) + plan.resume.skip;
  return plan;
}
