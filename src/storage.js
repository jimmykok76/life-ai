import { validateTask } from './task-domain.js';
import { validateFollowUp } from './followup-domain.js';
import { validateBackupPayload } from './backup-domain.js';

const DB_NAME = 'life-ai-local';
const DB_VERSION = 4;
const STORE_NAME = 'notes';
const TASK_STORE_NAME = 'tasks';
const FOLLOW_UP_STORE_NAME = 'followups';
const RESUME_STORE_NAME = 'resume';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('This browser does not support local database storage.'));
      return;
    }

    let settled = false;
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(TASK_STORE_NAME)) {
        db.createObjectStore(TASK_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(FOLLOW_UP_STORE_NAME)) {
        db.createObjectStore(FOLLOW_UP_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(RESUME_STORE_NAME)) {
        db.createObjectStore(RESUME_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      settled = true;
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => {
      settled = true;
      reject(request.error ?? new Error('Unable to open local storage.'));
    };
    request.onblocked = () => {
      if (!settled) reject(new Error('Local storage upgrade is blocked by another open LIFE AI tab.'));
    };
  });
}

export async function saveNote(note) {
  if (!note || typeof note.id !== 'string' || !note.id || typeof note.text !== 'string') {
    throw new TypeError('A note must include a non-empty id and text.');
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(note);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(note); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to save note.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Saving note was cancelled.')); };
  });
}

export async function getNotes() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    let request;
    try {
      transaction = db.transaction(STORE_NAME, 'readonly');
      request = transaction.objectStore(STORE_NAME).getAll();
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    request.onsuccess = () => {
      const notes = request.result;
      resolve(notes.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)));
    };
    request.onerror = () => reject(request.error ?? new Error('Unable to load notes.'));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to read local storage.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Reading local storage was cancelled.')); };
  });
}

export async function deleteNote(id) {
  if (typeof id !== 'string' || !id) {
    throw new TypeError('A note id must be a non-empty string.');
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).delete(id);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(true); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to delete note.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Deleting note was cancelled.')); };
  });
}


export async function saveTask(task) {
  validateTask(task);
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(TASK_STORE_NAME, 'readwrite');
      transaction.objectStore(TASK_STORE_NAME).put(task);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(task); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to save task.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Saving task was cancelled.')); };
  });
}

export async function getTasks() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    let request;
    try {
      transaction = db.transaction(TASK_STORE_NAME, 'readonly');
      request = transaction.objectStore(TASK_STORE_NAME).getAll();
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    request.onsuccess = () => {
      resolve(request.result.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)));
    };
    request.onerror = () => reject(request.error ?? new Error('Unable to load tasks.'));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to read tasks.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Reading tasks was cancelled.')); };
  });
}

export async function deleteTask(id) {
  if (typeof id !== 'string' || !id) throw new TypeError('A task id must be a non-empty string.');
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(TASK_STORE_NAME, 'readwrite');
      transaction.objectStore(TASK_STORE_NAME).delete(id);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(true); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to delete task.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Deleting task was cancelled.')); };
  });
}


export async function saveFollowUp(item) {
  validateFollowUp(item);
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(FOLLOW_UP_STORE_NAME, 'readwrite');
      transaction.objectStore(FOLLOW_UP_STORE_NAME).put(item);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(item); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to save follow-up.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Saving follow-up was cancelled.')); };
  });
}

export async function getFollowUps() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    let request;
    try {
      transaction = db.transaction(FOLLOW_UP_STORE_NAME, 'readonly');
      request = transaction.objectStore(FOLLOW_UP_STORE_NAME).getAll();
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    request.onsuccess = () => resolve(request.result.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)));
    request.onerror = () => reject(request.error ?? new Error('Unable to load follow-ups.'));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to read follow-ups.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Reading follow-ups was cancelled.')); };
  });
}

export async function deleteFollowUp(id) {
  if (typeof id !== 'string' || !id) throw new TypeError('A follow-up id must be a non-empty string.');
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(FOLLOW_UP_STORE_NAME, 'readwrite');
      transaction.objectStore(FOLLOW_UP_STORE_NAME).delete(id);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(true); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to delete follow-up.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Deleting follow-up was cancelled.')); };
  });
}


export async function saveResumeContext(context) {
  if (!context || context.id !== 'current' || typeof context.resumeNote !== 'string' || typeof context.nextAction !== 'string' || !Number.isFinite(context.updatedAt)) {
    throw new TypeError('Resume context must include the current id, text fields and a valid update timestamp.');
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(RESUME_STORE_NAME, 'readwrite');
      transaction.objectStore(RESUME_STORE_NAME).put(context);
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(context); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to save resume context.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Saving resume context was cancelled.')); };
  });
}

export async function getResumeContext() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    let request;
    try {
      transaction = db.transaction(RESUME_STORE_NAME, 'readonly');
      request = transaction.objectStore(RESUME_STORE_NAME).get('current');
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error ?? new Error('Unable to load resume context.'));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to read resume context.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Reading resume context was cancelled.')); };
  });
}

export async function deleteResumeContext() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(RESUME_STORE_NAME, 'readwrite');
      transaction.objectStore(RESUME_STORE_NAME).delete('current');
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => { db.close(); resolve(true); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to clear resume context.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Clearing resume context was cancelled.')); };
  });
}


export async function getBackupData() {
  const db = await openDatabase();
  const stores = [STORE_NAME, TASK_STORE_NAME, FOLLOW_UP_STORE_NAME, RESUME_STORE_NAME];
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = db.transaction(stores, 'readonly');
      const notesRequest = transaction.objectStore(STORE_NAME).getAll();
      const tasksRequest = transaction.objectStore(TASK_STORE_NAME).getAll();
      const followUpsRequest = transaction.objectStore(FOLLOW_UP_STORE_NAME).getAll();
      const resumeRequest = transaction.objectStore(RESUME_STORE_NAME).get('current');
      const result = { notes: null, tasks: null, followUps: null, resume: null };
      notesRequest.onsuccess = () => { result.notes = notesRequest.result; };
      tasksRequest.onsuccess = () => { result.tasks = tasksRequest.result; };
      followUpsRequest.onsuccess = () => { result.followUps = followUpsRequest.result; };
      resumeRequest.onsuccess = () => { result.resume = resumeRequest.result ?? null; };
      transaction.oncomplete = () => { db.close(); resolve(result); };
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Unable to read backup data.')); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Reading backup data was cancelled.')); };
  });
}

export async function mergeBackupData(payload) {
  validateBackupPayload(payload);
  const db = await openDatabase();
  const stores = [STORE_NAME, TASK_STORE_NAME, FOLLOW_UP_STORE_NAME, RESUME_STORE_NAME];
  return new Promise((resolve, reject) => {
    let transaction;
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      db.close();
      reject(error);
    };
    try {
      transaction = db.transaction(stores, 'readwrite');
      const noteStore = transaction.objectStore(STORE_NAME);
      const taskStore = transaction.objectStore(TASK_STORE_NAME);
      const followUpStore = transaction.objectStore(FOLLOW_UP_STORE_NAME);
      const resumeStore = transaction.objectStore(RESUME_STORE_NAME);
      const requests = [
        [noteStore, payload.data.notes],
        [taskStore, payload.data.tasks],
        [followUpStore, payload.data.followUps]
      ];
      const counts = { notes: { added: 0, skipped: 0 }, tasks: { added: 0, skipped: 0 }, followUps: { added: 0, skipped: 0 }, resume: { added: 0, skipped: 0 } };
      for (const [store, incoming] of requests) {
        const request = store.getAll();
        request.onsuccess = () => {
          const existingIds = new Set(request.result.map((record) => record.id));
          const type = store === noteStore ? 'notes' : store === taskStore ? 'tasks' : 'followUps';
          for (const record of incoming) {
            if (existingIds.has(record.id)) { counts[type].skipped += 1; continue; }
            store.put(record);
            existingIds.add(record.id);
            counts[type].added += 1;
          }
        };
      }
      const resumeRequest = resumeStore.get('current');
      resumeRequest.onsuccess = () => {
        if (payload.data.resume && !resumeRequest.result) {
          resumeStore.put(payload.data.resume);
          counts.resume.added = 1;
        } else if (payload.data.resume) {
          counts.resume.skipped = 1;
        }
      };
      transaction.oncomplete = () => {
        if (settled) return;
        settled = true;
        db.close();
        resolve(counts);
      };
    } catch (error) {
      fail(error);
      return;
    }
    transaction.onerror = () => fail(transaction.error ?? new Error('Unable to merge backup data.'));
    transaction.onabort = () => fail(transaction.error ?? new Error('Backup import was cancelled.'));
  });
}
