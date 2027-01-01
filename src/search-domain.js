const SEARCHABLE_TYPES = new Set(['note', 'idea', 'task', 'followup']);

function normalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function searchableText(record, type) {
  if (type === 'note' || type === 'idea') {
    return [record.text, type].join(' ');
  }
  if (type === 'task') {
    return [record.title, record.details, record.waitingFor, record.dueDate, record.status].join(' ');
  }
  return [record.title, record.person, record.details, record.dueDate, record.status].join(' ');
}

function toResult(record, type) {
  const isEntry = type === 'note' || type === 'idea';
  return {
    id: record.id,
    type,
    title: isEntry ? record.text : record.title,
    description: isEntry ? '' : [record.details, record.person, record.waitingFor].filter(Boolean).join(' · '),
    updatedAt: Number.isFinite(record.updatedAt) ? record.updatedAt : 0,
    section: isEntry ? 'notes' : type === 'task' ? 'tasks' : 'followups'
  };
}

/** Search local records only. No network requests or inferred records are created. */
export function searchRecords({ notes = [], tasks = [], followUps = [], query = '', limit = 50 } = {}) {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return [];

  const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 200) : 50;
  const records = [
    ...notes.map((record) => ({ record, type: record.kind === 'idea' ? 'idea' : 'note' })),
    ...tasks.map((record) => ({ record, type: 'task' })),
    ...followUps.map((record) => ({ record, type: 'followup' }))
  ];

  return records
    .filter(({ record, type }) => SEARCHABLE_TYPES.has(type) && normalize(searchableText(record, type)).includes(normalizedQuery))
    .map(({ record, type }) => toResult(record, type))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, safeLimit);
}
