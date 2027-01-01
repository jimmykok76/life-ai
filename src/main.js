import { getNotes, saveNote, deleteNote, getTasks, saveTask, deleteTask, getFollowUps, saveFollowUp, deleteFollowUp, getResumeContext, saveResumeContext, deleteResumeContext, getBackupData, mergeBackupData } from './storage.js';
import { translations } from './i18n.js';
import { getLocalDateKey, taskMatchesView } from './task-domain.js';
import { followUpMatchesView } from './followup-domain.js';
import { createResumeContext } from './context-domain.js';
import { searchRecords } from './search-domain.js';
import { createBackupPayload, validateBackupPayload, planBackupMerge, MAX_BACKUP_BYTES } from './backup-domain.js';
import { buildMarkdownExport } from './markdown-export-domain.js';
import { getReminderItems, filterReminderItems, buildCalendarIcs } from './reminder-domain.js';

const elements = {
  languageToggle: document.querySelector('#language-toggle'),
  globalSearch: document.querySelector('#global-search'),
  searchResults: document.querySelector('#search-results'),
  searchCount: document.querySelector('#search-count'),
  exportBackup: document.querySelector('#export-backup'),
  exportMarkdown: document.querySelector('#export-markdown'),
  importBackup: document.querySelector('#import-backup'),
  backupFeedback: document.querySelector('#backup-feedback'),
  resumeForm: document.querySelector('#resume-form'),
  resumeNote: document.querySelector('#resume-note'),
  resumeNextAction: document.querySelector('#resume-next-action'),
  resumeUpdated: document.querySelector('#resume-updated'),
  resumeFeedback: document.querySelector('#resume-feedback'),
  saveResume: document.querySelector('#save-resume'),
  clearResume: document.querySelector('#clear-resume'),
  captureInput: document.querySelector('#capture-input'),
  captureKind: document.querySelector('#capture-kind'),
  saveNote: document.querySelector('#save-note'),
  cancelEdit: document.querySelector('#cancel-edit'),
  feedback: document.querySelector('#capture-feedback'),
  notesList: document.querySelector('#notes-list'),
  noteCount: document.querySelector('#note-count'),
  sectionLinks: [...document.querySelectorAll('[data-section-link]')],
  filters: [...document.querySelectorAll('[data-kind-filter]')],
  taskForm: document.querySelector('#task-form'),
  taskTitle: document.querySelector('#task-title'),
  taskDetails: document.querySelector('#task-details'),
  taskDueDate: document.querySelector('#task-due-date'),
  taskStatus: document.querySelector('#task-status'),
  taskWaitingFor: document.querySelector('#task-waiting-for'),
  waitingForRow: document.querySelector('#waiting-for-row'),
  taskViews: [...document.querySelectorAll('[data-task-view]')],
  todayCount: document.querySelector('#today-count'),
  upcomingCount: document.querySelector('#upcoming-count'),
  waitingCount: document.querySelector('#waiting-count'),
  saveTask: document.querySelector('#save-task'),
  cancelTaskEdit: document.querySelector('#cancel-task-edit'),
  taskFeedback: document.querySelector('#task-feedback'),
  tasksList: document.querySelector('#tasks-list'),
  taskCount: document.querySelector('#task-count'),
  followUpForm: document.querySelector('#followup-form'),
  followUpTitle: document.querySelector('#followup-title'),
  followUpPerson: document.querySelector('#followup-person'),
  followUpDueDate: document.querySelector('#followup-due-date'),
  followUpTask: document.querySelector('#followup-task'),
  followUpDetails: document.querySelector('#followup-details'),
  followUpFeedback: document.querySelector('#followup-feedback'),
  saveFollowUp: document.querySelector('#save-followup'),
  cancelFollowUpEdit: document.querySelector('#cancel-followup-edit'),
  followUpsList: document.querySelector('#followups-list'),
  followUpCount: document.querySelector('#followup-count'),
  followUpViews: [...document.querySelectorAll('[data-followup-view]')],
  reminderCount: document.querySelector('#reminder-count'),
  remindersList: document.querySelector('#reminders-list'),
  reminderFeedback: document.querySelector('#reminder-feedback'),
  exportCalendar: document.querySelector('#export-calendar'),
  reminderViews: [...document.querySelectorAll('[data-reminder-view]')]
};

let editingId = null;
let activeFilter = 'all';
let cachedEntries = [];
let editingTaskId = null;
let cachedTasks = [];
let activeTaskView = 'all';
let editingFollowUpId = null;
let cachedFollowUps = [];
let activeFollowUpView = 'all';
let cachedResumeContext = null;
let activeReminderView = 'all';

function refreshResumeTimestamp(context) {
  if (!context?.updatedAt || !Number.isFinite(context.updatedAt)) {
    elements.resumeUpdated.textContent = translations[language].resumeNeverUpdated;
    return;
  }
  elements.resumeUpdated.textContent = `${translations[language].resumeUpdated}: ${formatEntryDate(context.updatedAt)}`;
}

async function refreshResumeContext() {
  try {
    cachedResumeContext = await getResumeContext();
    elements.resumeNote.value = cachedResumeContext?.resumeNote ?? '';
    elements.resumeNextAction.value = cachedResumeContext?.nextAction ?? '';
    elements.clearResume.hidden = !cachedResumeContext;
    refreshResumeTimestamp(cachedResumeContext);
  } catch (error) {
    console.error('LIFE AI: failed to load resume context', error);
    elements.resumeFeedback.textContent = translations[language].resumeStorageError;
  }
}

async function handleResumeSubmit(event) {
  event.preventDefault();
  try {
    const context = createResumeContext({
      resumeNote: elements.resumeNote.value,
      nextAction: elements.resumeNextAction.value
    });
    elements.saveResume.disabled = true;
    await saveResumeContext(context);
    cachedResumeContext = context;
    elements.clearResume.hidden = false;
    refreshResumeTimestamp(context);
    elements.resumeFeedback.textContent = translations[language].resumeSaved;
  } catch (error) {
    console.error('LIFE AI: failed to save resume context', error);
    elements.resumeFeedback.textContent = error instanceof TypeError && /Add a resume note/.test(error.message)
      ? translations[language].resumeRequired
      : translations[language].resumeStorageError;
  } finally {
    elements.saveResume.disabled = false;
  }
}

async function handleClearResume() {
  try {
    await deleteResumeContext();
    cachedResumeContext = null;
    elements.resumeForm.reset();
    elements.clearResume.hidden = true;
    refreshResumeTimestamp(null);
    elements.resumeFeedback.textContent = translations[language].resumeCleared;
  } catch (error) {
    console.error('LIFE AI: failed to clear resume context', error);
    elements.resumeFeedback.textContent = translations[language].resumeStorageError;
  }
}

function readSavedLanguage() {
  try {
    return localStorage.getItem('life-ai-language') === 'zh' ? 'zh' : 'en';
  } catch (error) {
    console.warn('LIFE AI: language preference is unavailable', error);
    return 'en';
  }
}

let language = readSavedLanguage();

function updateActiveNavigation() {
  const requested = location.hash.slice(1);
  const activeSection = ['capture', 'notes', 'tasks', 'followups', 'reminders', 'search'].includes(requested) ? requested : 'home';
  for (const link of elements.sectionLinks) {
    if (link.dataset.sectionLink === activeSection) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

function applyLanguage() {
  const dictionary = translations[language];
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n;
    if (Object.hasOwn(dictionary, key)) node.textContent = dictionary[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.dataset.i18nPlaceholder;
    if (Object.hasOwn(dictionary, key)) node.placeholder = dictionary[key];
  });
  elements.languageToggle.textContent = language === 'en' ? '中' : 'EN';
  elements.languageToggle.setAttribute('aria-label', language === 'en' ? 'Switch to Chinese' : '切换为英文');
  elements.captureKind.setAttribute('aria-label', dictionary.entryTypeLabel);
  renderEntries(cachedEntries);
  renderTasks(cachedTasks);
  renderFollowUps(cachedFollowUps);
  renderReminders();
  renderSearchResults();
  updateWaitingForVisibility();
  if (editingTaskId) elements.saveTask.textContent = dictionary.updateTask;
  if (editingFollowUpId) elements.saveFollowUp.textContent = dictionary.updateFollowUp;
  if (editingId) elements.saveNote.textContent = dictionary.updateEntry;
  refreshResumeTimestamp(cachedResumeContext);
}

function formatEntryDate(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', {
    dateStyle: 'medium', timeStyle: 'short'
  }).format(date);
}

function renderEntries(entries) {
  cachedEntries = entries;
  const visibleEntries = activeFilter === 'all'
    ? entries
    : entries.filter((entry) => entry.kind === activeFilter);
  elements.noteCount.textContent = String(visibleEntries.length);
  elements.notesList.replaceChildren();
  if (visibleEntries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = activeFilter === 'all'
      ? translations[language].emptyNotes
      : translations[language][activeFilter === 'idea' ? 'emptyFilteredIdeas' : 'emptyFilteredNotes'];
    elements.notesList.append(empty);
    return;
  }

  for (const entry of visibleEntries.slice(0, 50)) {
    const article = document.createElement('article');
    article.className = 'note-item';
    article.dataset.entryId = entry.id;

    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    const kind = document.createElement('span');
    kind.className = 'entry-kind';
    kind.textContent = translations[language][entry.kind === 'idea' ? 'kindIdea' : 'kindNote'];
    meta.append(kind);

    const body = document.createElement('p');
    body.textContent = typeof entry.text === 'string' ? entry.text : '';
    article.append(meta, body);

    const formattedDate = formatEntryDate(entry.updatedAt);
    if (formattedDate) {
      const time = document.createElement('time');
      time.dateTime = new Date(entry.updatedAt).toISOString();
      time.textContent = formattedDate;
      article.append(time);
    }

    const actions = document.createElement('div');
    actions.className = 'entry-actions';
    for (const [action, labelKey] of [['edit', 'editEntry'], ['delete', 'deleteEntry']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-button';
      button.dataset.entryAction = action;
      button.dataset.entryId = entry.id;
      button.textContent = translations[language][labelKey];
      actions.append(button);
    }
    article.append(actions);
    elements.notesList.append(article);
  }
}


function updateTaskOverview(tasks) {
  const today = getLocalDateKey();
  elements.todayCount.textContent = String(tasks.filter((task) => taskMatchesView(task, 'today', today)).length);
  elements.upcomingCount.textContent = String(tasks.filter((task) => taskMatchesView(task, 'upcoming', today)).length);
  elements.waitingCount.textContent = String(tasks.filter((task) => task.status === 'waiting').length);
}

function updateWaitingForVisibility() {
  const isWaiting = elements.taskStatus.value === 'waiting';
  elements.waitingForRow.hidden = !isWaiting;
  elements.taskWaitingFor.required = isWaiting;
}

function renderTasks(tasks) {
  cachedTasks = tasks;
  updateTaskOverview(tasks);
  renderReminders();
  updateFollowUpTaskOptions();
  const visibleTasks = tasks.filter((task) => taskMatchesView(task, activeTaskView));
  elements.taskCount.textContent = String(visibleTasks.length);
  elements.tasksList.replaceChildren();
  if (visibleTasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = activeTaskView === 'all' && tasks.length === 0
      ? translations[language].emptyTasks
      : translations[language].emptyTaskView;
    elements.tasksList.append(empty);
    return;
  }

  for (const task of visibleTasks.slice(0, 100)) {
    const article = document.createElement('article');
    article.className = 'note-item task-item';
    article.dataset.taskId = task.id;
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    const status = document.createElement('span');
    status.className = `entry-kind task-status status-${task.status}`;
    status.textContent = translations[language][`status${task.status[0].toUpperCase()}${task.status.slice(1)}`];
    meta.append(status);
    const title = document.createElement('h3');
    title.className = 'task-title';
    title.textContent = task.title;
    article.append(meta, title);
    if (task.details) {
      const details = document.createElement('p');
      details.className = 'task-details';
      details.textContent = task.details;
      article.append(details);
    }
    if (task.waitingFor) {
      const waiting = document.createElement('p');
      waiting.className = 'task-details';
      waiting.textContent = `${translations[language].waitingForLabel}: ${task.waitingFor}`;
      article.append(waiting);
    }
    if (task.dueDate) {
      const due = document.createElement('time');
      due.className = 'task-due-date';
      due.dateTime = task.dueDate;
      due.textContent = `${translations[language].dueDate}: ${new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${task.dueDate}T00:00:00Z`))}`;
      article.append(due);
    }
    const formattedDate = formatEntryDate(task.updatedAt);
    if (formattedDate) {
      const time = document.createElement('time');
      time.dateTime = new Date(task.updatedAt).toISOString();
      time.textContent = formattedDate;
      article.append(time);
    }
    const actions = document.createElement('div');
    actions.className = 'entry-actions';
    const actionSpecs = [['edit', 'editTask']];
    if (['open', 'waiting', 'deferred'].includes(task.status)) actionSpecs.push(['complete', 'completeTask'], ['cancel', 'cancelTask']);
    actionSpecs.push(['delete', 'deleteTask']);
    for (const [action, label] of actionSpecs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-button';
      button.dataset.taskAction = action;
      button.dataset.taskId = task.id;
      button.textContent = translations[language][label];
      actions.append(button);
    }
    article.append(actions);
    elements.tasksList.append(article);
  }
}

function updateFollowUpTaskOptions(selectedId = elements.followUpTask.value) {
  const dictionary = translations[language];
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = dictionary.followUpNoLinkedTask;
  elements.followUpTask.replaceChildren(placeholder);
  for (const task of cachedTasks) {
    const option = document.createElement('option');
    option.value = task.id;
    option.textContent = task.title;
    elements.followUpTask.append(option);
  }
  elements.followUpTask.value = cachedTasks.some((task) => task.id === selectedId) ? selectedId : '';
}

function renderFollowUps(items) {
  cachedFollowUps = items;
  renderReminders();
  const visible = items.filter((item) => followUpMatchesView(item, activeFollowUpView));
  elements.followUpCount.textContent = String(visible.length);
  elements.followUpsList.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = translations[language].emptyFollowUps;
    elements.followUpsList.append(empty);
    return;
  }
  for (const item of visible.slice(0, 100)) {
    const article = document.createElement('article');
    article.className = 'note-item task-item';
    article.dataset.followupId = item.id;
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    const status = document.createElement('span');
    status.className = `entry-kind task-status status-${item.status}`;
    status.textContent = item.status === 'completed' ? translations[language].statusCompleted : translations[language].statusOpen;
    meta.append(status);
    const title = document.createElement('h3');
    title.className = 'task-title';
    title.textContent = item.title;
    article.append(meta, title);
    if (item.person) {
      const person = document.createElement('p');
      person.className = 'task-details';
      person.textContent = item.person;
      article.append(person);
    }
    if (item.details) {
      const details = document.createElement('p');
      details.className = 'task-details';
      details.textContent = item.details;
      article.append(details);
    }
    if (item.dueDate) {
      const due = document.createElement('time');
      due.className = 'task-due-date';
      due.dateTime = item.dueDate;
      due.textContent = `${translations[language].followUpDueDateLabel}: ${new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${item.dueDate}T00:00:00Z`))}`;
      article.append(due);
    }
    if (item.linkedTaskId) {
      const linked = cachedTasks.find((task) => task.id === item.linkedTaskId);
      if (linked) {
        const relation = document.createElement('p');
        relation.className = 'task-details';
        relation.textContent = `${translations[language].followUpLinkedTask}: ${linked.title}`;
        article.append(relation);
      }
    }
    const actions = document.createElement('div');
    actions.className = 'entry-actions';
    const specs = [['edit', 'editFollowUp']];
    if (item.status === 'open') specs.push(['complete', 'completeFollowUp'], ['cancel', 'cancelFollowUp']);
    specs.push(['delete', 'deleteFollowUp']);
    for (const [action, label] of specs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-button';
      button.dataset.followupAction = action;
      button.dataset.followupId = item.id;
      button.textContent = translations[language][label];
      actions.append(button);
    }
    article.append(actions);
    elements.followUpsList.append(article);
  }
}

function renderReminders() {
  if (!elements.remindersList) return;
  const dictionary = translations[language];
  const allItems = getReminderItems({ tasks: cachedTasks, followUps: cachedFollowUps }, getLocalDateKey());
  const visibleItems = filterReminderItems(allItems, activeReminderView);
  elements.reminderCount.textContent = String(visibleItems.length);
  elements.remindersList.replaceChildren();
  if (!visibleItems.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = dictionary.remindersEmpty;
    elements.remindersList.append(empty);
    return;
  }
  for (const item of visibleItems.slice(0, 100)) {
    const article = document.createElement('article');
    article.className = 'note-item reminder-item';
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    const type = document.createElement('span');
    type.className = 'entry-kind';
    type.textContent = item.type === 'task' ? dictionary.reminderTask : dictionary.reminderFollowUp;
    const bucket = document.createElement('span');
    bucket.className = `entry-kind reminder-bucket reminder-${item.bucket}`;
    bucket.textContent = dictionary[item.bucket === 'overdue' ? 'reminderOverdue' : item.bucket === 'today' ? 'reminderToday' : 'reminderUpcoming'];
    meta.append(type, bucket);
    const title = document.createElement('h3');
    title.className = 'task-title';
    title.textContent = item.title;
    const due = document.createElement('time');
    due.className = 'task-due-date';
    due.dateTime = item.dueDate;
    due.textContent = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${item.dueDate}T00:00:00Z`));
    article.append(meta, title, due);
    if (item.person) {
      const person = document.createElement('p');
      person.className = 'task-details';
      person.textContent = item.person;
      article.append(person);
    }
    const link = document.createElement('a');
    link.className = 'text-button search-open-link';
    link.href = item.type === 'task' ? '#tasks' : '#followups';
    link.textContent = dictionary.searchOpen;
    article.append(link);
    elements.remindersList.append(article);
  }
}

async function handleCalendarExport() {
  elements.exportCalendar.disabled = true;
  try {
    const items = getReminderItems({ tasks: cachedTasks, followUps: cachedFollowUps }, getLocalDateKey());
    if (!items.length) {
      elements.reminderFeedback.textContent = translations[language].calendarExportEmpty;
      return;
    }
    const calendar = buildCalendarIcs(items);
    const blob = new Blob([calendar], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `life-ai-calendar-${getLocalDateKey()}.ics`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    elements.reminderFeedback.textContent = `${translations[language].calendarExported} ${translations[language].calendarExportNote}`;
  } catch (error) {
    console.error('LIFE AI: calendar export failed', error);
    elements.reminderFeedback.textContent = translations[language].calendarExportError;
  } finally {
    elements.exportCalendar.disabled = false;
  }
}

function formatBackupMessage(template, values) {
  return template.replace(/\{(added|skipped)\}/g, (_, key) => String(values[key] ?? 0));
}

async function handleExportBackup() {
  elements.exportBackup.disabled = true;
  try {
    const data = await getBackupData();
    const payload = createBackupPayload(data);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `life-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    elements.backupFeedback.textContent = translations[language].backupExported;
  } catch (error) {
    console.error('LIFE AI: backup export failed', error);
    elements.backupFeedback.textContent = translations[language].backupStorageError;
  } finally {
    elements.exportBackup.disabled = false;
  }
}

async function handleExportMarkdown() {
  elements.exportMarkdown.disabled = true;
  try {
    const data = await getBackupData();
    const markdown = buildMarkdownExport(data);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `life-ai-export-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    elements.backupFeedback.textContent = translations[language].markdownExported;
  } catch (error) {
    console.error('LIFE AI: Markdown export failed', error);
    elements.backupFeedback.textContent = translations[language].markdownExportError;
  } finally {
    elements.exportMarkdown.disabled = false;
  }
}

async function handleImportBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  elements.importBackup.disabled = true;
  try {
    if (file.size > MAX_BACKUP_BYTES) {
      const sizeError = new Error('Backup exceeds size limit.');
      sizeError.code = 'BACKUP_TOO_LARGE';
      throw sizeError;
    }
    const text = await file.text();
    const payload = validateBackupPayload(JSON.parse(text));
    const existing = await getBackupData();
    const plan = planBackupMerge(existing, payload.data);
    if (plan.totalAdd === 0) {
      elements.backupFeedback.textContent = translations[language].backupNoNewRecords;
      return;
    }
    const message = formatBackupMessage(translations[language].backupConfirm, { added: plan.totalAdd, skipped: plan.totalSkip });
    if (!window.confirm(message)) {
      elements.backupFeedback.textContent = translations[language].backupImportCancelled;
      return;
    }
    const counts = await mergeBackupData(payload);
    const added = counts.notes.added + counts.tasks.added + counts.followUps.added + counts.resume.added;
    const skipped = counts.notes.skipped + counts.tasks.skipped + counts.followUps.skipped + counts.resume.skipped;
    elements.backupFeedback.textContent = formatBackupMessage(translations[language].backupImportDone, { added, skipped });
    await Promise.all([refreshEntries(), refreshTasks(), refreshFollowUps(), refreshResumeContext()]);
  } catch (error) {
    console.error('LIFE AI: backup import failed', error);
    elements.backupFeedback.textContent = error?.code === 'BACKUP_TOO_LARGE'
      ? translations[language].backupTooLarge
      : error instanceof TypeError || error instanceof SyntaxError || error instanceof RangeError
        ? translations[language].backupInvalid
        : translations[language].backupStorageError;
  } finally {
    elements.importBackup.value = '';
    elements.importBackup.disabled = false;
  }
}

function renderSearchResults() {
  const query = elements.globalSearch.value;
  const dictionary = translations[language];
  const results = searchRecords({ notes: cachedEntries, tasks: cachedTasks, followUps: cachedFollowUps, query });
  elements.searchResults.replaceChildren();
  elements.searchCount.textContent = query.trim() ? `${results.length} ${dictionary.searchResultCount}` : '';

  if (!query.trim()) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = dictionary.searchEmptyPrompt;
    elements.searchResults.append(empty);
    return;
  }
  if (!results.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = dictionary.searchNoResults;
    elements.searchResults.append(empty);
    return;
  }

  for (const result of results) {
    const article = document.createElement('article');
    article.className = 'note-item search-result';
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    const type = document.createElement('span');
    type.className = 'entry-kind';
    const typeKey = result.type === 'followup'
      ? 'searchTypeFollowUp'
      : `searchType${result.type[0].toUpperCase()}${result.type.slice(1)}`;
    type.textContent = dictionary[typeKey];
    meta.append(type);

    const title = document.createElement('p');
    title.className = 'search-result-title';
    title.textContent = result.title;
    article.append(meta, title);
    if (result.description) {
      const description = document.createElement('p');
      description.className = 'task-details';
      description.textContent = result.description;
      article.append(description);
    }
    const link = document.createElement('a');
    link.className = 'text-button search-open-link';
    link.href = `#${result.section}`;
    link.textContent = dictionary.searchOpen;
    article.append(link);
    elements.searchResults.append(article);
  }
}

async function refreshFollowUps() {
  try {
    renderFollowUps(await getFollowUps());
    renderSearchResults();
  } catch (error) {
    console.error('LIFE AI: failed to load follow-ups', error);
    elements.followUpsList.textContent = translations[language].followUpStorageError;
    elements.followUpCount.textContent = '—';
  }
}

function resetFollowUpEditor() {
  editingFollowUpId = null;
  elements.followUpForm.reset();
  updateFollowUpTaskOptions('');
  elements.saveFollowUp.textContent = translations[language].addFollowUp;
  elements.cancelFollowUpEdit.hidden = true;
}

function beginFollowUpEditing(id) {
  const item = cachedFollowUps.find((entry) => entry.id === id);
  if (!item) return;
  editingFollowUpId = id;
  elements.followUpTitle.value = item.title;
  elements.followUpPerson.value = item.person ?? '';
  elements.followUpDueDate.value = item.dueDate ?? '';
  elements.followUpDetails.value = item.details ?? '';
  updateFollowUpTaskOptions(item.linkedTaskId ?? '');
  elements.saveFollowUp.textContent = translations[language].updateFollowUp;
  elements.cancelFollowUpEdit.hidden = false;
  elements.followUpFeedback.textContent = '';
  location.hash = '#followups';
  elements.followUpTitle.focus();
}

async function handleFollowUpSubmit(event) {
  event.preventDefault();
  const title = elements.followUpTitle.value.trim();
  if (!title) {
    elements.followUpFeedback.textContent = translations[language].followUpTitleRequired;
    elements.followUpTitle.focus();
    return;
  }
  elements.saveFollowUp.disabled = true;
  try {
    const existing = editingFollowUpId ? cachedFollowUps.find((item) => item.id === editingFollowUpId) : null;
    if (editingFollowUpId && !existing) throw new Error('The follow-up being edited is no longer available.');
    const now = Date.now();
    const item = {
      id: existing?.id ?? crypto.randomUUID(),
      title,
      person: elements.followUpPerson.value.trim(),
      dueDate: elements.followUpDueDate.value || '',
      linkedTaskId: elements.followUpTask.value || '',
      details: elements.followUpDetails.value.trim(),
      status: existing?.status ?? 'open',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };
    await saveFollowUp(item);
    resetFollowUpEditor();
    elements.followUpFeedback.textContent = existing ? translations[language].followUpUpdated : translations[language].followUpSaved;
    await refreshFollowUps();
  } catch (error) {
    console.error('LIFE AI: failed to save follow-up', error);
    elements.followUpFeedback.textContent = translations[language].followUpStorageError;
  } finally {
    elements.saveFollowUp.disabled = false;
  }
}

async function handleFollowUpAction(event) {
  const button = event.target.closest('button[data-followup-action]');
  if (!button) return;
  const item = cachedFollowUps.find((entry) => entry.id === button.dataset.followupId);
  if (!item) return;
  const action = button.dataset.followupAction;
  if (action === 'edit') { beginFollowUpEditing(item.id); return; }
  if (action === 'delete' && !window.confirm(translations[language].confirmDeleteFollowUp)) return;
  if (action === 'cancel' && !window.confirm(translations[language].confirmCancelFollowUp)) return;
  try {
    if (action === 'delete') {
      await deleteFollowUp(item.id);
      if (editingFollowUpId === item.id) resetFollowUpEditor();
      elements.followUpFeedback.textContent = translations[language].followUpDeleted;
    } else if (action === 'complete' || action === 'cancel') {
      await saveFollowUp({ ...item, status: action === 'complete' ? 'completed' : 'cancelled', updatedAt: Date.now() });
      elements.followUpFeedback.textContent = action === 'complete' ? translations[language].followUpCompleted : translations[language].followUpUpdated;
    }
    await refreshFollowUps();
  } catch (error) {
    console.error('LIFE AI: failed to update follow-up', error);
    elements.followUpFeedback.textContent = translations[language].followUpStorageError;
  }
}

async function refreshTasks() {
  try {
    renderTasks(await getTasks());
    renderSearchResults();
  } catch (error) {
    console.error('LIFE AI: failed to load tasks', error);
    elements.tasksList.textContent = translations[language].taskStorageError;
    elements.taskCount.textContent = '—';
  }
}

function resetTaskEditor() {
  editingTaskId = null;
  elements.taskForm.reset();
  updateWaitingForVisibility();
  elements.saveTask.textContent = translations[language].addTask;
  elements.cancelTaskEdit.hidden = true;
}

function beginTaskEditing(id) {
  const task = cachedTasks.find((item) => item.id === id);
  if (!task) return;
  editingTaskId = id;
  elements.taskTitle.value = task.title;
  elements.taskDetails.value = task.details ?? '';
  elements.taskDueDate.value = task.dueDate ?? '';
  elements.taskStatus.value = ['open', 'waiting', 'deferred'].includes(task.status) ? task.status : 'open';
  elements.taskWaitingFor.value = task.waitingFor ?? '';
  updateWaitingForVisibility();
  elements.saveTask.textContent = translations[language].updateTask;
  elements.cancelTaskEdit.hidden = false;
  elements.taskFeedback.textContent = '';
  location.hash = '#tasks';
  elements.taskTitle.focus();
}

async function handleTaskSubmit(event) {
  event.preventDefault();
  const title = elements.taskTitle.value.trim();
  const selectedStatus = elements.taskStatus.value;
  const waitingFor = elements.taskWaitingFor.value.trim();
  if (selectedStatus === 'waiting' && !waitingFor) {
    elements.taskFeedback.textContent = translations[language].waitingForRequired;
    elements.taskWaitingFor.focus();
    return;
  }
  if (!title) {
    elements.taskFeedback.textContent = translations[language].taskTitleRequired;
    elements.taskTitle.focus();
    return;
  }
  elements.saveTask.disabled = true;
  try {
    const existing = editingTaskId ? cachedTasks.find((item) => item.id === editingTaskId) : null;
    if (editingTaskId && !existing) throw new Error('The task being edited is no longer available.');
    const now = Date.now();
    const task = {
      id: existing?.id ?? crypto.randomUUID(),
      title,
      details: elements.taskDetails.value.trim(),
      dueDate: elements.taskDueDate.value || '',
      status: ['completed', 'cancelled'].includes(existing?.status) ? existing.status : selectedStatus,
      waitingFor: selectedStatus === 'waiting' ? waitingFor : '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };
    await saveTask(task);
    resetTaskEditor();
    elements.taskFeedback.textContent = existing ? translations[language].taskUpdated : translations[language].taskSaved;
    await refreshTasks();
  } catch (error) {
    console.error('LIFE AI: failed to save task', error);
    elements.taskFeedback.textContent = translations[language].taskStorageError;
  } finally {
    elements.saveTask.disabled = false;
  }
}

async function handleTaskAction(event) {
  const button = event.target.closest('button[data-task-action]');
  if (!button) return;
  const task = cachedTasks.find((item) => item.id === button.dataset.taskId);
  if (!task) return;
  const action = button.dataset.taskAction;
  if (action === 'edit') { beginTaskEditing(task.id); return; }
  if (action === 'delete' && !window.confirm(translations[language].confirmDeleteTask)) return;
  if (action === 'cancel' && !window.confirm(translations[language].confirmCancelTask)) return;
  try {
    if (action === 'delete') {
      await deleteTask(task.id);
      if (editingTaskId === task.id) resetTaskEditor();
      elements.taskFeedback.textContent = translations[language].taskDeleted;
    } else if (action === 'complete' || action === 'cancel') {
      const updated = { ...task, status: action === 'complete' ? 'completed' : 'cancelled', updatedAt: Date.now() };
      await saveTask(updated);
      elements.taskFeedback.textContent = translations[language][action === 'complete' ? 'taskCompleted' : 'taskCancelled'];
    }
    await refreshTasks();
  } catch (error) {
    console.error('LIFE AI: failed to update task', error);
    elements.taskFeedback.textContent = translations[language].taskStorageError;
  }
}

async function refreshEntries() {
  try {
    renderEntries(await getNotes());
    renderSearchResults();
  } catch (error) {
    console.error('LIFE AI: failed to load entries', error);
    elements.notesList.textContent = translations[language].storageError;
    elements.noteCount.textContent = '—';
  }
}

function resetEditor() {
  editingId = null;
  elements.captureInput.value = '';
  elements.captureKind.value = 'note';
  elements.saveNote.textContent = translations[language].saveNote;
  elements.cancelEdit.hidden = true;
}

function beginEditing(id) {
  const entry = cachedEntries.find((item) => item.id === id);
  if (!entry) return;
  editingId = id;
  elements.captureInput.value = entry.text;
  elements.captureKind.value = entry.kind === 'idea' ? 'idea' : 'note';
  elements.saveNote.textContent = translations[language].updateEntry;
  elements.cancelEdit.hidden = false;
  elements.feedback.textContent = translations[language].editingEntry;
  location.hash = '#capture';
  elements.captureInput.focus();
}

async function handleSaveEntry() {
  const text = elements.captureInput.value.trim();
  if (!text) {
    elements.feedback.textContent = translations[language].emptyInput;
    elements.captureInput.focus();
    return;
  }

  elements.saveNote.disabled = true;
  elements.feedback.textContent = '';
  try {
    const existing = editingId ? cachedEntries.find((item) => item.id === editingId) : null;
    if (editingId && !existing) throw new Error('The entry being edited is no longer available. Refresh and try again.');
    const now = Date.now();
    const entry = {
      id: existing?.id ?? crypto.randomUUID(),
      text,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      kind: elements.captureKind.value === 'idea' ? 'idea' : 'note'
    };
    await saveNote(entry);
    resetEditor();
    elements.feedback.textContent = existing ? translations[language].entryUpdated : translations[language].saved;
    await refreshEntries();
  } catch (error) {
    console.error('LIFE AI: failed to save entry', error);
    elements.feedback.textContent = translations[language].storageError;
  } finally {
    elements.saveNote.disabled = false;
  }
}

async function handleEntryAction(event) {
  const button = event.target.closest('button[data-entry-action]');
  if (!button) return;
  const { entryAction, entryId } = button.dataset;
  if (entryAction === 'edit') {
    beginEditing(entryId);
    return;
  }
  if (entryAction === 'delete') {
    if (!window.confirm(translations[language].confirmDelete)) return;
    try {
      await deleteNote(entryId);
      if (editingId === entryId) resetEditor();
      elements.feedback.textContent = translations[language].entryDeleted;
      await refreshEntries();
    } catch (error) {
      console.error('LIFE AI: failed to delete entry', error);
      elements.feedback.textContent = translations[language].storageError;
    }
  }
}

elements.globalSearch.addEventListener('input', renderSearchResults);
elements.exportBackup.addEventListener('click', handleExportBackup);
elements.exportMarkdown.addEventListener('click', handleExportMarkdown);
elements.exportCalendar.addEventListener('click', handleCalendarExport);
elements.reminderViews.forEach((button) => button.addEventListener('click', () => {
  activeReminderView = button.dataset.reminderView;
  elements.reminderViews.forEach((view) => view.setAttribute('aria-pressed', String(view === button)));
  renderReminders();
}));
elements.importBackup.addEventListener('change', handleImportBackup);
elements.resumeForm.addEventListener('submit', handleResumeSubmit);
elements.clearResume.addEventListener('click', handleClearResume);
elements.languageToggle.addEventListener('click', () => {
  language = language === 'en' ? 'zh' : 'en';
  try {
    localStorage.setItem('life-ai-language', language);
  } catch (error) {
    console.warn('LIFE AI: could not persist language preference', error);
  }
  applyLanguage();
});
elements.saveNote.addEventListener('click', handleSaveEntry);
elements.cancelEdit.addEventListener('click', () => {
  resetEditor();
  elements.feedback.textContent = '';
});
elements.notesList.addEventListener('click', handleEntryAction);
elements.taskForm.addEventListener('submit', handleTaskSubmit);
elements.taskStatus.addEventListener('change', updateWaitingForVisibility);
elements.taskViews.forEach((button) => button.addEventListener('click', () => {
  activeTaskView = button.dataset.taskView;
  elements.taskViews.forEach((view) => view.setAttribute('aria-pressed', String(view === button)));
  renderTasks(cachedTasks);
}));
elements.tasksList.addEventListener('click', handleTaskAction);
elements.followUpForm.addEventListener('submit', handleFollowUpSubmit);
elements.followUpsList.addEventListener('click', handleFollowUpAction);
elements.cancelFollowUpEdit.addEventListener('click', () => { resetFollowUpEditor(); elements.followUpFeedback.textContent = ''; });
elements.followUpViews.forEach((button) => button.addEventListener('click', () => {
  activeFollowUpView = button.dataset.followupView;
  elements.followUpViews.forEach((view) => view.setAttribute('aria-pressed', String(view === button)));
  renderFollowUps(cachedFollowUps);
}));
elements.cancelTaskEdit.addEventListener('click', () => { resetTaskEditor(); elements.taskFeedback.textContent = ''; });
elements.filters.forEach((button) => button.addEventListener('click', () => {
  activeFilter = button.dataset.kindFilter;
  elements.filters.forEach((filter) => filter.setAttribute('aria-pressed', String(filter === button)));
  renderEntries(cachedEntries);
}));
window.addEventListener('hashchange', updateActiveNavigation);
elements.captureInput.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') handleSaveEntry();
});

applyLanguage();
updateActiveNavigation();
refreshEntries();
refreshTasks();
refreshFollowUps();
refreshResumeContext();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('LIFE AI: service worker registration failed', error);
    });
  });
}
