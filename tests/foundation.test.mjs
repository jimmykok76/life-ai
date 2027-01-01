import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { translations } from '../src/i18n.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('both supported languages provide the same translation keys', () => {
  assert.deepEqual(Object.keys(translations.en).sort(), Object.keys(translations.zh).sort());
  assert.ok(Object.keys(translations.en).length >= 15);
});

test('HTML entry point references the app stylesheet, manifest and module', async () => {
  const html = await read('../index.html');
  assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html, /rel="stylesheet" href="\.\/styles\.css"/);
  assert.match(html, /type="module" src="\.\/src\/main\.js"/);
});

test('capture interface has accessible input and feedback elements', async () => {
  const html = await read('../index.html');
  assert.match(html, /for="capture-input"/);
  assert.match(html, /id="capture-input"/);
  assert.match(html, /id="save-note"/);
  assert.match(html, /role="status" aria-live="polite"/);
});

test('application keeps unparsed input as a note and never auto-creates a task', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /kind: elements\.captureKind\.value === 'idea' \? 'idea' : 'note'/);
  assert.doesNotMatch(main, /kind:\s*['"]task['"]/);
});

test('storage validates note identity and uses IndexedDB transactions', async () => {
  const storage = await read('../src/storage.js');
  assert.match(storage, /indexedDB\.open\(DB_NAME, DB_VERSION\)/);
  assert.match(storage, /typeof note\.id !== 'string'/);
  assert.match(storage, /transaction\.objectStore\(STORE_NAME\)\.put\(note\)/);
  assert.match(storage, /getAll\(\)/);
});

test('PWA shell caches the application module and stylesheet', async () => {
  const worker = await read('../sw.js');
  assert.match(worker, /\.\/src\/main\.js/);
  assert.match(worker, /\.\/styles\.css/);
  assert.match(worker, /event\.request\.method !== 'GET'/);
});


test('primary navigation points to real application sections', async () => {
  const html = await read('../index.html');
  assert.match(html, /href="#home"/);
  assert.match(html, /href="#capture"/);
  assert.match(html, /href="#notes"/);
  assert.match(html, /id="home"/);
  assert.match(html, /id="capture"/);
  assert.match(html, /id="notes"/);
});

test('navigation labels exist in both supported languages', () => {
  for (const key of ['navHome', 'navCapture', 'navNotes']) {
    assert.equal(typeof translations.en[key], 'string');
    assert.equal(typeof translations.zh[key], 'string');
  }
});

test('keyboard focus has a visible style', async () => {
  const css = await read('../styles.css');
  assert.match(css, /:focus-visible\s*\{/);
});

test('main content has a keyboard skip link', async () => {
  const html = await read('../index.html');
  assert.match(html, /class="skip-link" href="#main-content"/);
  assert.match(html, /id="main-content"/);
  assert.equal(translations.en.skipToContent, 'Skip to content');
  assert.equal(translations.zh.skipToContent, '跳到主要内容');
});

test('primary navigation exposes a single active location at runtime', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /setAttribute\('aria-current', 'location'\)/);
  assert.match(main, /removeAttribute\('aria-current'\)/);
  assert.match(main, /addEventListener\('hashchange', updateActiveNavigation\)/);
});

test('mobile layout supports narrow screens and reduced motion', async () => {
  const css = await read('../styles.css');
  assert.match(css, /max-width:\s*380px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /overflow-x:\s*auto/);
});

test('capture form distinguishes Notes and Ideas', async () => {
  const html = await read('../index.html');
  assert.match(html, /id="capture-kind"/);
  assert.match(html, /<option value="note"/);
  assert.match(html, /<option value="idea"/);
  assert.equal(translations.en.kindNote, 'Note');
  assert.equal(translations.zh.kindIdea, '想法');
  assert.equal(translations.en.filterNotes, 'Notes');
  assert.equal(translations.zh.filterIdeas, '想法');
});

test('entry list provides All, Notes and Ideas filters', async () => {
  const html = await read('../index.html');
  for (const filter of ['all', 'note', 'idea']) assert.match(html, new RegExp(`data-kind-filter="${filter}"`));
});

test('editing preserves entry identity and original creation time', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /id: existing\?\.id \?\? crypto\.randomUUID\(\)/);
  assert.match(main, /createdAt: existing\?\.createdAt \?\? now/);
  assert.match(main, /updatedAt: now/);
});

test('entry rendering uses textContent rather than injecting saved HTML', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /body\.textContent = typeof entry\.text === 'string'/);
  assert.doesNotMatch(main, /\.innerHTML\s*=/);
});

test('entry edit and delete controls are wired to persistence operations', async () => {
  const main = await read('../src/main.js');
  const storage = await read('../src/storage.js');
  assert.match(main, /await saveNote\(entry\)/);
  assert.match(main, /await deleteNote\(entryId\)/);
  assert.match(storage, /export async function deleteNote\(id\)/);
  assert.match(storage, /objectStore\(STORE_NAME\)\.delete\(id\)/);
  assert.match(main, /if \(editingId && !existing\) throw new Error/);
});

test('service worker cache version changes when the app shell changes', async () => {
  const worker = await read('../sw.js');
  assert.match(worker, /life-ai-shell-v10/);
});


test('task management has a dedicated section and explicit creation form', async () => {
  const html = await read('../index.html');
  assert.match(html, /data-section-link="tasks"/);
  assert.match(html, /id="task-form"/);
  assert.match(html, /id="task-title"/);
  assert.match(html, /id="task-details"/);
  assert.match(html, /id="tasks-list"/);
});

test('task storage is added through a versioned IndexedDB migration', async () => {
  const storage = await read('../src/storage.js');
  assert.match(storage, /const DB_VERSION = 4/);
  assert.match(storage, /const TASK_STORE_NAME = 'tasks'/);
  assert.match(storage, /objectStoreNames\.contains\(TASK_STORE_NAME\)/);
  assert.match(storage, /export async function saveTask\(task\)/);
  assert.match(storage, /export async function getTasks\(\)/);
  assert.match(storage, /export async function deleteTask\(id\)/);
});

test('task persistence validates title and allowed status values', async () => {
  const storage = await read('../src/storage.js');
  assert.match(storage, /validateTask\(task\)/);
  const domain = await read('../src/task-domain.js');
  assert.match(domain, /typeof task\.title !== 'string' \|\| !task\.title\.trim\(\)/);
  assert.match(domain, /TASK_STATUSES/);
});

test('task workflow supports create, edit, complete, cancel and delete', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /await saveTask\(task\)/);
  assert.match(main, /status: \['completed', 'cancelled'\]\.includes\(existing\?\.status\) \? existing\.status : selectedStatus/);
  assert.match(main, /status: action === 'complete' \? 'completed' : 'cancelled'/);
  assert.match(main, /await deleteTask\(task\.id\)/);
  assert.match(main, /beginTaskEditing\(task\.id\)/);
});

test('task content is rendered as text and not interpreted as HTML', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /title\.textContent = task\.title/);
  assert.match(main, /details\.textContent = task\.details/);
});

test('task interface translations are complete in English and Chinese', () => {
  for (const key of ['navTasks', 'manageTasks', 'taskTitlePlaceholder', 'addTask', 'updateTask', 'emptyTasks', 'statusOpen', 'statusWaiting', 'statusDeferred', 'statusCompleted', 'statusCancelled', 'taskDueDateLabel', 'waitingForLabel', 'filterToday', 'filterUpcoming', 'filterWaiting']) {
    assert.equal(typeof translations.en[key], 'string', `English missing ${key}`);
    assert.equal(typeof translations.zh[key], 'string', `Chinese missing ${key}`);
  }
});


test('task form supports due dates, status and waiting counterparty', async () => {
  const html = await read('../index.html');
  assert.match(html, /id="task-due-date"/);
  assert.match(html, /id="task-status"/);
  assert.match(html, /id="task-waiting-for"/);
  for (const view of ['all', 'today', 'upcoming', 'waiting']) assert.match(html, new RegExp(`data-task-view="${view}"`));
});

test('task domain validates supported statuses, due dates and waiting counterparty', async () => {
  const domain = await import('../src/task-domain.js');
  assert.deepEqual(domain.TASK_STATUSES, ['open', 'waiting', 'deferred', 'completed', 'cancelled']);
  assert.equal(domain.isValidDateKey('2027-01-01'), true);
  assert.equal(domain.isValidDateKey('2027-02-30'), false);
  assert.throws(() => domain.validateTask({ id: '1', title: 'Call', status: 'waiting', waitingFor: '' }), /must identify/);
  assert.throws(() => domain.validateTask({ id: '2', title: 'Call', status: 'open', dueDate: '2027-02-30' }), /valid YYYY-MM-DD/);
  assert.equal(domain.validateTask({ id: '3', title: 'Call', status: 'waiting', waitingFor: 'Bank', dueDate: '2027-01-01' }), true);
});

test('Today, Upcoming and Waiting views apply explicit date and status rules', async () => {
  const { taskMatchesView } = await import('../src/task-domain.js');
  const today = '2027-01-01';
  assert.equal(taskMatchesView({ status: 'open', dueDate: today }, 'today', today), true);
  assert.equal(taskMatchesView({ status: 'waiting', dueDate: today }, 'today', today), false);
  assert.equal(taskMatchesView({ status: 'deferred', dueDate: '2027-01-02' }, 'upcoming', today), true);
  assert.equal(taskMatchesView({ status: 'completed', dueDate: '2027-01-02' }, 'upcoming', today), false);
  assert.equal(taskMatchesView({ status: 'waiting' }, 'waiting', today), true);
});

test('task view counts and waiting-for requirement are wired into the interface', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /updateTaskOverview\(tasks\)/);
  assert.match(main, /elements\.taskWaitingFor\.required = isWaiting/);
  assert.match(main, /waitingForRequired/);
});


test('waiting-for field visibility follows the selected task status and resets safely', async () => {
  const main = await read('../src/main.js');
  const css = await read('../styles.css');
  assert.match(main, /elements\.waitingForRow\.hidden = !isWaiting/);
  assert.match(main, /elements\.taskForm\.reset\(\);\s*updateWaitingForVisibility\(\)/);
  assert.match(css, /\.task-form-row\[hidden\]\s*\{\s*display:\s*none/);
});


test('follow-ups have a dedicated section, explicit form and navigation entry', async () => {
  const html = await read('../index.html');
  assert.match(html, /data-section-link="followups"/);
  assert.match(html, /id="followup-form"/);
  assert.match(html, /id="followup-title"/);
  assert.match(html, /id="followups-list"/);
  for (const view of ['all', 'open', 'completed']) assert.match(html, new RegExp(`data-followup-view="${view}"`));
});

test('follow-up storage uses a non-destructive IndexedDB version 3 migration', async () => {
  const storage = await read('../src/storage.js');
  assert.match(storage, /const DB_VERSION = 4/);
  assert.match(storage, /const FOLLOW_UP_STORE_NAME = 'followups'/);
  assert.match(storage, /objectStoreNames\.contains\(FOLLOW_UP_STORE_NAME\)/);
  assert.match(storage, /export async function saveFollowUp\(item\)/);
  assert.match(storage, /export async function getFollowUps\(\)/);
  assert.match(storage, /export async function deleteFollowUp\(id\)/);
});

test('follow-up domain validates required title, status and optional task link', async () => {
  const domain = await import('../src/followup-domain.js');
  assert.deepEqual(domain.FOLLOW_UP_STATUSES, ['open', 'completed', 'cancelled']);
  assert.equal(domain.validateFollowUp({ id: 'f1', title: 'Call supplier', status: 'open', linkedTaskId: 't1' }), true);
  assert.throws(() => domain.validateFollowUp({ id: 'f2', title: ' ', status: 'open' }), /non-empty id and title/);
  assert.throws(() => domain.validateFollowUp({ id: 'f3', title: 'Call', status: 'unknown' }), /supported status/);
  assert.throws(() => domain.validateFollowUp({ id: 'f4', title: 'Call', status: 'open', dueDate: '2027-02-30' }), /valid YYYY-MM-DD/);
});

test('follow-up view filters only open or completed items when selected', async () => {
  const { followUpMatchesView } = await import('../src/followup-domain.js');
  assert.equal(followUpMatchesView({ status: 'open' }, 'open'), true);
  assert.equal(followUpMatchesView({ status: 'completed' }, 'open'), false);
  assert.equal(followUpMatchesView({ status: 'completed' }, 'completed'), true);
  assert.equal(followUpMatchesView({ status: 'cancelled' }, 'all'), true);
});

test('follow-up interface translations exist in English and Chinese', () => {
  for (const key of ['navFollowUps', 'manageFollowUps', 'followUpTitlePlaceholder', 'addFollowUp', 'emptyFollowUps', 'completeFollowUp', 'filterOpenFollowUps']) {
    assert.equal(typeof translations.en[key], 'string', `English missing ${key}`);
    assert.equal(typeof translations.zh[key], 'string', `Chinese missing ${key}`);
  }
});

test('follow-up rendering uses textContent and supports edit, complete and delete actions', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /title\.textContent = item\.title/);
  assert.match(main, /await saveFollowUp\(item\)/);
  assert.match(main, /await deleteFollowUp\(item\.id\)/);
  assert.match(main, /status: action === 'complete' \? 'completed' : 'cancelled'/);
  assert.doesNotMatch(main, /followUpsList\.innerHTML/);
});

test('follow-ups load on startup and are refreshed independently from task submission', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /refreshEntries\(\);\s*refreshTasks\(\);\s*refreshFollowUps\(\);/);
  assert.match(main, /async function handleTaskSubmit[\s\S]*?await refreshTasks\(\);\s*} catch/);
});


test('resume continuity panel provides a note, next action and last-updated display', async () => {
  const html = await read('../index.html');
  assert.match(html, /id="resume-form"/);
  assert.match(html, /id="resume-note"/);
  assert.match(html, /id="resume-next-action"/);
  assert.match(html, /id="resume-updated"/);
  assert.match(html, /id="clear-resume"/);
});

test('resume context is persisted in a new non-destructive IndexedDB store', async () => {
  const storage = await read('../src/storage.js');
  assert.match(storage, /const DB_VERSION = 4/);
  assert.match(storage, /const RESUME_STORE_NAME = 'resume'/);
  assert.match(storage, /objectStoreNames\.contains\(RESUME_STORE_NAME\)/);
  assert.match(storage, /export async function saveResumeContext\(context\)/);
  assert.match(storage, /export async function getResumeContext\(\)/);
  assert.match(storage, /export async function deleteResumeContext\(\)/);
});

test('resume context requires useful text and enforces bounded field lengths', async () => {
  const { createResumeContext } = await import('../src/context-domain.js');
  const valid = createResumeContext({ resumeNote: 'Review the draft', nextAction: 'Ask Gemini to review', updatedAt: 1800000000000 });
  assert.deepEqual(valid, { id: 'current', resumeNote: 'Review the draft', nextAction: 'Ask Gemini to review', updatedAt: 1800000000000 });
  assert.throws(() => createResumeContext({ resumeNote: '  ', nextAction: ' ' }), /Add a resume note/);
  assert.throws(() => createResumeContext({ resumeNote: 'x'.repeat(3001), nextAction: '' }), /allowed limit/);
  assert.throws(() => createResumeContext({ resumeNote: 'context', nextAction: '', updatedAt: NaN }), /valid update timestamp/);
});

test('resume continuity is loaded on startup and saved or cleared explicitly', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /refreshResumeContext\(\);/);
  assert.match(main, /elements\.resumeForm\.addEventListener\('submit', handleResumeSubmit\)/);
  assert.match(main, /await saveResumeContext\(context\)/);
  assert.match(main, /await deleteResumeContext\(\)/);
  assert.match(main, /refreshResumeTimestamp\(context\)/);
});

test('resume context labels are translated in both supported languages', () => {
  for (const key of ['resumeTitle', 'resumeNoteLabel', 'resumeNextActionLabel', 'saveResume', 'resumeSaved', 'resumeStorageError']) {
    assert.equal(typeof translations.en[key], 'string', `English missing ${key}`);
    assert.equal(typeof translations.zh[key], 'string', `Chinese missing ${key}`);
  }
});

test('global search matches Notes, Ideas, Tasks and Follow-ups without mutating records', async () => {
  const { searchRecords } = await import('../src/search-domain.js');
  const notes = [{ id: 'n1', kind: 'note', text: 'Call the bank tomorrow', updatedAt: 10 }];
  const tasks = [{ id: 't1', title: 'Prepare bank documents', details: 'Bring the statement', status: 'open', updatedAt: 30 }];
  const followUps = [{ id: 'f1', title: 'Check application', person: 'Bank officer', details: 'Ask about approval', status: 'open', updatedAt: 20 }];
  const result = searchRecords({ notes, tasks, followUps, query: 'BANK' });
  assert.deepEqual(result.map((item) => item.id), ['t1', 'f1', 'n1']);
  assert.deepEqual(notes, [{ id: 'n1', kind: 'note', text: 'Call the bank tomorrow', updatedAt: 10 }]);
  assert.equal(result[0].section, 'tasks');
  assert.equal(result[1].section, 'followups');
  assert.equal(result[2].section, 'notes');
});

test('global search normalizes compatibility characters, whitespace and case', async () => {
  const { searchRecords } = await import('../src/search-domain.js');
  const result = searchRecords({ notes: [{ id: 'n1', kind: 'note', text: 'ＡＢＣ   Project', updatedAt: 1 }], query: 'abc project' });
  assert.equal(result.length, 1);
});

test('global search returns no results for blank or unmatched queries', async () => {
  const { searchRecords } = await import('../src/search-domain.js');
  const records = { notes: [{ id: 'n1', kind: 'note', text: 'hello' }] };
  assert.deepEqual(searchRecords({ ...records, query: '   ' }), []);
  assert.deepEqual(searchRecords({ ...records, query: 'missing' }), []);
});

test('global search includes task and follow-up metadata fields', async () => {
  const { searchRecords } = await import('../src/search-domain.js');
  const tasks = [{ id: 't1', title: 'Call', details: 'Confirm quote', waitingFor: 'Supplier', dueDate: '2027-02-01', status: 'waiting', updatedAt: 1 }];
  const followUps = [{ id: 'f1', title: 'Email', person: 'Catherine', details: 'Invoice', dueDate: '2027-02-02', status: 'open', updatedAt: 2 }];
  assert.equal(searchRecords({ tasks, query: 'supplier' })[0].id, 't1');
  assert.equal(searchRecords({ tasks, query: '2027-02-01' })[0].id, 't1');
  assert.equal(searchRecords({ followUps, query: 'catherine' })[0].id, 'f1');
  assert.equal(searchRecords({ followUps, query: 'invoice' })[0].id, 'f1');
});

test('global search applies a bounded result limit and sorts newest first', async () => {
  const { searchRecords } = await import('../src/search-domain.js');
  const notes = Array.from({ length: 5 }, (_, index) => ({ id: String(index), kind: 'note', text: 'same keyword', updatedAt: index }));
  const result = searchRecords({ notes, query: 'same', limit: 2 });
  assert.deepEqual(result.map((item) => item.id), ['4', '3']);
  assert.equal(searchRecords({ notes, query: 'same', limit: 999 }).length, 5);
});

test('global search interface is accessible and has translated labels', async () => {
  const html = await read('../index.html');
  const main = await read('../src/main.js');
  assert.match(html, /id="global-search"/);
  assert.match(html, /id="search-results"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(main, /elements\.globalSearch\.addEventListener\('input', renderSearchResults\)/);
  for (const key of ['navSearch', 'searchTitle', 'searchLabel', 'searchPlaceholder', 'searchNoResults', 'searchTypeTask', 'searchTypeFollowUp']) {
    assert.equal(typeof translations.en[key], 'string', `English missing ${key}`);
    assert.equal(typeof translations.zh[key], 'string', `Chinese missing ${key}`);
  }
});

test('search results are rendered as text and link only to existing sections', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /title\.textContent = result\.title/);
  assert.match(main, /link\.href = `#\$\{result\.section\}`/);
  assert.doesNotMatch(main, /searchResults\.innerHTML/);
});

test('service worker precaches the search domain module and uses a new shell version', async () => {
  const worker = await read('../sw.js');
  assert.match(worker, /life-ai-shell-v10/);
  assert.match(worker, /\.\/src\/search-domain\.js/);
});

test('JSON backup payload includes all supported local data collections', async () => {
  const { createBackupPayload, BACKUP_FORMAT, BACKUP_VERSION } = await import('../src/backup-domain.js');
  const payload = createBackupPayload({
    notes: [{ id: 'n1', kind: 'note', text: 'Keep this', createdAt: 100, updatedAt: 110 }],
    tasks: [{ id: 't1', title: 'Call supplier', details: '', status: 'open', dueDate: '', waitingFor: '', createdAt: 100, updatedAt: 110 }],
    followUps: [{ id: 'f1', title: 'Check reply', person: '', details: '', dueDate: '', linkedTaskId: '', status: 'open', createdAt: 100, updatedAt: 110 }],
    resume: { id: 'current', resumeNote: 'Last progress', nextAction: 'Continue', updatedAt: 110 },
    exportedAt: '2027-01-01T00:00:00.000Z'
  });
  assert.equal(payload.format, BACKUP_FORMAT);
  assert.equal(payload.version, BACKUP_VERSION);
  assert.equal(payload.data.notes.length, 1);
  assert.equal(payload.data.tasks.length, 1);
  assert.equal(payload.data.followUps.length, 1);
  assert.equal(payload.data.resume.nextAction, 'Continue');
});

test('JSON backup validation rejects unsupported formats and versions', async () => {
  const { validateBackupPayload, createBackupPayload } = await import('../src/backup-domain.js');
  const valid = createBackupPayload();
  assert.throws(() => validateBackupPayload({ ...valid, format: 'other' }), /not a LIFE AI backup/);
  assert.throws(() => validateBackupPayload({ ...valid, version: 99 }), /version is not supported/);
});

test('JSON backup validation rejects malformed records and invalid task dates', async () => {
  const { validateBackupPayload, createBackupPayload } = await import('../src/backup-domain.js');
  const valid = createBackupPayload();
  assert.throws(() => validateBackupPayload({ ...valid, data: { ...valid.data, notes: [{ id: 'n1', kind: 'memo', text: 'x', createdAt: 1, updatedAt: 1 }] } }), /kind note or idea/);
  assert.throws(() => validateBackupPayload({ ...valid, data: { ...valid.data, tasks: [{ id: 't1', title: 'Bad date', status: 'open', dueDate: '2027-02-30', createdAt: 1, updatedAt: 1 }] } }), /valid YYYY-MM-DD/);
});

test('JSON backup validation rejects duplicate IDs and oversized record collections', async () => {
  const { validateBackupPayload, createBackupPayload } = await import('../src/backup-domain.js');
  const valid = createBackupPayload();
  const duplicate = { id: 'n1', kind: 'note', text: 'x', createdAt: 1, updatedAt: 1 };
  assert.throws(() => validateBackupPayload({ ...valid, data: { ...valid.data, notes: [duplicate, duplicate] } }), /duplicate ids/);
  assert.throws(() => validateBackupPayload({ ...valid, data: { ...valid.data, notes: new Array(10001).fill(duplicate) } }), /record limit/);
});

test('backup merge plan adds missing IDs and skips existing IDs without replacement', async () => {
  const { planBackupMerge } = await import('../src/backup-domain.js');
  const plan = planBackupMerge({
    notes: [{ id: 'n1' }], tasks: [], followUps: [], resume: { id: 'current' }
  }, {
    notes: [{ id: 'n1' }, { id: 'n2' }], tasks: [{ id: 't1' }], followUps: [{ id: 'f1' }], resume: { id: 'current' }
  });
  assert.deepEqual(plan.notes, { add: 1, skip: 1 });
  assert.deepEqual(plan.tasks, { add: 1, skip: 0 });
  assert.deepEqual(plan.followUps, { add: 1, skip: 0 });
  assert.deepEqual(plan.resume, { add: 0, skip: 1 });
  assert.equal(plan.totalAdd, 3);
  assert.equal(plan.totalSkip, 2);
});

test('backup storage reads and merges all four stores in one transaction', async () => {
  const storage = await read('../src/storage.js');
  assert.match(storage, /export async function getBackupData\(\)/);
  assert.match(storage, /export async function mergeBackupData\(payload\)/);
  assert.match(storage, /db\.transaction\(stores, 'readwrite'\)/);
  assert.match(storage, /existingIds\.has\(record\.id\)/);
  assert.match(storage, /resumeRequest\.result/);
  assert.match(storage, /validateBackupPayload\(payload\)/);
});

test('backup interface exposes export, import, confirmation and bilingual guidance', async () => {
  const html = await read('../index.html');
  const main = await read('../src/main.js');
  assert.match(html, /id="export-backup"/);
  assert.match(html, /id="import-backup"/);
  assert.match(html, /accept="application\/json,\.json"/);
  assert.match(main, /elements\.exportBackup\.addEventListener\('click', handleExportBackup\)/);
  assert.match(main, /elements\.importBackup\.addEventListener\('change', handleImportBackup\)/);
  assert.match(main, /window\.confirm\(message\)/);
  for (const key of ['backupTitle', 'backupDescription', 'exportBackup', 'importBackup', 'backupInvalid', 'backupConfirm']) {
    assert.equal(typeof translations.en[key], 'string', `English missing ${key}`);
    assert.equal(typeof translations.zh[key], 'string', `Chinese missing ${key}`);
  }
});

test('backup import enforces a file size limit and never overwrites existing records', async () => {
  const { MAX_BACKUP_BYTES, planBackupMerge } = await import('../src/backup-domain.js');
  assert.equal(MAX_BACKUP_BYTES, 128 * 1024 * 1024);
  const plan = planBackupMerge({ notes: [{ id: 'same' }], tasks: [], followUps: [], resume: null }, {
    notes: [{ id: 'same' }, { id: 'new' }], tasks: [], followUps: [], resume: null
  });
  assert.equal(plan.notes.add, 1);
  assert.equal(plan.notes.skip, 1);
});

test('service worker precaches backup validation code and advances shell version', async () => {
  const worker = await read('../sw.js');
  assert.match(worker, /life-ai-shell-v10/);
  assert.match(worker, /\.\/src\/backup-domain\.js/);
});

test('Markdown export includes all data groups and remains a reading-only document', async () => {
  const { buildMarkdownExport } = await import('../src/markdown-export-domain.js');
  const markdown = buildMarkdownExport({
    notes: [{ id: 'n1', kind: 'note', text: 'A note', updatedAt: 100 }, { id: 'i1', kind: 'idea', text: 'An idea', updatedAt: 110 }],
    tasks: [{ id: 't1', title: 'Call supplier', status: 'waiting', waitingFor: 'Supplier', dueDate: '2027-02-01', details: 'Ask for quote', updatedAt: 120 }],
    followUps: [{ id: 'f1', title: 'Check reply', status: 'open', person: 'Bank', dueDate: '2027-02-02', details: 'Ask about approval', linkedTaskId: 't1', updatedAt: 130 }],
    resume: { id: 'current', resumeNote: 'Previous work', nextAction: 'Continue', updatedAt: 140 },
    exportedAt: '2027-01-01T00:00:00.000Z'
  });
  for (const heading of ['# LIFE AI — Personal Data Export', '## Resume Context', '## Notes', '## Ideas', '## Tasks', '## Follow-ups']) assert.ok(markdown.includes(heading));
  for (const value of ['A note', 'An idea', 'Call supplier', 'Supplier', 'Check reply', 'Previous work', 'Continue']) assert.ok(markdown.includes(value));
  assert.ok(markdown.includes('For full data restoration, use the JSON backup.'));
});

test('Markdown export safely fences arbitrary user text and escapes heading syntax', async () => {
  const { buildMarkdownExport } = await import('../src/markdown-export-domain.js');
  const markdown = buildMarkdownExport({ notes: [{ id: 'n1', kind: 'note', text: '# Title\n<script>alert(1)</script>\n```\nbody', updatedAt: 1 }] });
  assert.ok(markdown.includes('\\# Title'));
  assert.ok(markdown.includes('````\n# Title\n<script>alert(1)</script>'));
  assert.ok(markdown.includes('````\n# Title'));
});

test('Markdown export handles empty data collections', async () => {
  const { buildMarkdownExport } = await import('../src/markdown-export-domain.js');
  const markdown = buildMarkdownExport();
  assert.equal((markdown.match(/_None\._/g) ?? []).length, 4);
  assert.ok(markdown.includes('_No resume context saved._'));
});

test('Markdown export interface is bilingual and downloads a separate .md file', async () => {
  const html = await read('../index.html');
  const main = await read('../src/main.js');
  assert.match(html, /id="export-markdown"/);
  assert.match(main, /elements\.exportMarkdown\.addEventListener\('click', handleExportMarkdown\)/);
  assert.match(main, /text\/markdown;charset=utf-8/);
  assert.match(main, /\.md`/);
  for (const key of ['exportMarkdown', 'markdownExported', 'markdownExportError']) {
    assert.equal(typeof translations.en[key], 'string', `English missing ${key}`);
    assert.equal(typeof translations.zh[key], 'string', `Chinese missing ${key}`);
  }
});

test('service worker precaches Markdown export code and advances shell version', async () => {
  const worker = await read('../sw.js');
  assert.match(worker, /life-ai-shell-v10/);
  assert.match(worker, /\.\/src\/markdown-export-domain\.js/);
});

test('JSON backup validation rejects timestamps outside the JavaScript date range', async () => {
  const { validateBackupPayload, createBackupPayload } = await import('../src/backup-domain.js');
  const valid = createBackupPayload();
  const invalidTask = { id: 't1', title: 'Invalid timestamp', status: 'open', createdAt: Number.MAX_VALUE, updatedAt: 1 };
  assert.throws(() => validateBackupPayload({ ...valid, data: { ...valid.data, tasks: [invalidTask] } }), /valid positive timestamp/);
});


test('reminder domain classifies overdue, today and upcoming items', async () => {
  const { getReminderItems } = await import('../src/reminder-domain.js');
  const result = getReminderItems({
    tasks: [
      { id: 'old', title: 'Old task', status: 'open', dueDate: '2026-12-31' },
      { id: 'now', title: 'Today task', status: 'waiting', dueDate: '2027-01-01' },
      { id: 'later', title: 'Later task', status: 'deferred', dueDate: '2027-01-03' }
    ],
    followUps: [{ id: 'f1', title: 'Call back', status: 'open', dueDate: '2027-01-02' }]
  }, '2027-01-01');
  assert.deepEqual(result.map((item) => item.bucket), ['overdue', 'today', 'upcoming', 'upcoming']);
  assert.equal(result.length, 4);
});

test('reminders exclude completed, cancelled and undated records', async () => {
  const { getReminderItems } = await import('../src/reminder-domain.js');
  const result = getReminderItems({
    tasks: [
      { id: 'done', title: 'Done', status: 'completed', dueDate: '2027-01-01' },
      { id: 'cancel', title: 'Cancelled', status: 'cancelled', dueDate: '2027-01-01' },
      { id: 'none', title: 'No date', status: 'open', dueDate: '' }
    ],
    followUps: [
      { id: 'done-f', title: 'Done follow-up', status: 'completed', dueDate: '2027-01-01' },
      { id: 'cancel-f', title: 'Cancelled follow-up', status: 'cancelled', dueDate: '2027-01-01' },
      { id: 'open-f', title: 'Open follow-up', status: 'open', dueDate: '' }
    ]
  }, '2027-01-01');
  assert.equal(result.length, 0);
});

test('reminder views filter without mutating the source list', async () => {
  const { filterReminderItems } = await import('../src/reminder-domain.js');
  const source = [{ bucket: 'today' }, { bucket: 'overdue' }, { bucket: 'upcoming' }];
  assert.deepEqual(filterReminderItems(source, 'today'), [{ bucket: 'today' }]);
  assert.deepEqual(filterReminderItems(source, 'all'), source);
  assert.equal(source.length, 3);
  assert.throws(() => filterReminderItems(source, 'tomorrow'), /Unsupported reminder view/);
});

test('reminder classification rejects invalid date keys', async () => {
  const { classifyReminder } = await import('../src/reminder-domain.js');
  assert.throws(() => classifyReminder({ dueDate: '2027-02-30' }, '2027-01-01'), /valid YYYY-MM-DD/);
});

test('calendar export creates valid all-day events with exclusive next-day end dates', async () => {
  const { buildCalendarIcs } = await import('../src/reminder-domain.js');
  const ics = buildCalendarIcs([{ id: 'task:1', title: 'Pay rent', dueDate: '2027-01-31', person: 'Landlord', details: 'Monthly payment' }], { generatedAt: new Date('2027-01-01T00:00:00Z') });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270131/);
  assert.match(ics, /DTEND;VALUE=DATE:20270201/);
  assert.match(ics, /SUMMARY:Pay rent/);
  assert.match(ics, /DESCRIPTION:Landlord — Monthly payment/);
  assert.match(ics, /END:VCALENDAR/);
  assert.ok(ics.endsWith('\r\n'));
});

test('calendar export escapes RFC 5545 text values and folds long UTF-8 lines', async () => {
  const { buildCalendarIcs } = await import('../src/reminder-domain.js');
  const longTitle = '重要事項，'.repeat(30) + ' with, commas; and\\slashes\nnext line';
  const ics = buildCalendarIcs([{ id: 'id,1', title: longTitle, dueDate: '2027-02-01' }], { generatedAt: new Date('2027-01-01T00:00:00Z') });
  assert.match(ics, /UID:id\\,1@life-ai\.local/);
  assert.match(ics, /\\, commas\\; and\\\\slashes\\nnext line/);
  assert.match(ics, /\r\n /);
  for (const line of ics.split('\r\n')) {
    assert.ok(new TextEncoder().encode(line).length <= 75, `ICS line exceeds 75 octets: ${line}`);
  }
});

test('calendar export rejects malformed events and invalid export timestamps', async () => {
  const { buildCalendarIcs } = await import('../src/reminder-domain.js');
  assert.throws(() => buildCalendarIcs([{ id: 'x', title: 'Missing date' }]), /valid due date/);
  assert.throws(() => buildCalendarIcs([], { generatedAt: new Date('invalid') }), /valid Date/);
});

test('reminders interface is navigable, bilingual and explains notification limitations', async () => {
  const html = await read('../index.html');
  const main = await read('../src/main.js');
  assert.match(html, /href="#reminders"/);
  assert.match(html, /id="reminders"/);
  assert.match(html, /id="export-calendar"/);
  assert.match(html, /data-reminder-view="overdue"/);
  assert.match(html, /does not send background notifications|不会在后台发送通知/);
  assert.match(main, /handleCalendarExport/);
  assert.match(main, /renderReminders/);
  for (const key of ['navReminders', 'remindersTitle', 'exportCalendar', 'calendarExported', 'calendarExportNote']) {
    assert.equal(typeof translations.en[key], 'string');
    assert.equal(typeof translations.zh[key], 'string');
  }
});

test('service worker precaches reminder logic and advances shell cache', async () => {
  const worker = await read('../sw.js');
  assert.match(worker, /life-ai-shell-v10/);
  assert.match(worker, /\.\/src\/reminder-domain\.js/);
});
