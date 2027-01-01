function safeInline(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/([`*_{}\[\]()#+.!|>~-])/g, '\\$1')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function codeBlock(value) {
  const text = String(value ?? '');
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}\n${text}\n${fence}`;
}

function timestamp(value) {
  return Number.isFinite(value) && value > 0 ? new Date(value).toISOString() : 'Unknown';
}

function inlineCode(value) {
  return `\`${String(value ?? '').replace(/`/g, '\\`')}\``;
}

function sectionOrEmpty(items, render) {
  return items.length ? items.map(render).join('\n\n') : '_None._';
}

export function buildMarkdownExport({ notes = [], tasks = [], followUps = [], resume = null, exportedAt = new Date().toISOString() } = {}) {
  const noteItems = notes.filter((item) => item.kind !== 'idea');
  const ideas = notes.filter((item) => item.kind === 'idea');
  const lines = [
    '# LIFE AI — Personal Data Export',
    '',
    `Exported: ${inlineCode(exportedAt)}`,
    '',
    '> Human-readable export. For full data restoration, use the JSON backup.',
    '',
    '## Resume Context',
    ''
  ];

  if (resume) {
    lines.push(`Last updated: ${inlineCode(timestamp(resume.updatedAt))}`, '', '### Resume Note', '', codeBlock(resume.resumeNote), '', '### Next Action', '', codeBlock(resume.nextAction));
  } else {
    lines.push('_No resume context saved._');
  }

  lines.push('', '## Notes', '', sectionOrEmpty(noteItems, (item) => [
    `### ${safeInline(item.text.slice(0, 100) || 'Untitled note')}`,
    '',
    `Updated: ${inlineCode(timestamp(item.updatedAt))}`,
    '',
    codeBlock(item.text)
  ].join('\n')));

  lines.push('', '## Ideas', '', sectionOrEmpty(ideas, (item) => [
    `### ${safeInline(item.text.slice(0, 100) || 'Untitled idea')}`,
    '',
    `Updated: ${inlineCode(timestamp(item.updatedAt))}`,
    '',
    codeBlock(item.text)
  ].join('\n')));

  lines.push('', '## Tasks', '', sectionOrEmpty(tasks, (task) => {
    const details = [
      `### ${safeInline(task.title)}`,
      '',
      `- Status: ${safeInline(task.status)}`,
      `- Due date: ${safeInline(task.dueDate || 'Not set')}`,
      `- Waiting for: ${safeInline(task.waitingFor || 'Not applicable')}`,
      `- Updated: ${safeInline(timestamp(task.updatedAt))}`
    ];
    if (task.details) details.push('', 'Details:', '', codeBlock(task.details));
    return details.join('\n');
  }));

  lines.push('', '## Follow-ups', '', sectionOrEmpty(followUps, (item) => {
    const details = [
      `### ${safeInline(item.title)}`,
      '',
      `- Status: ${safeInline(item.status)}`,
      `- Person / organization: ${safeInline(item.person || 'Not set')}`,
      `- Follow-up date: ${safeInline(item.dueDate || 'Not set')}`,
      `- Related task ID: ${safeInline(item.linkedTaskId || 'None')}`,
      `- Updated: ${safeInline(timestamp(item.updatedAt))}`
    ];
    if (item.details) details.push('', 'Details:', '', codeBlock(item.details));
    return details.join('\n');
  }));

  lines.push('', '---', '', 'End of LIFE AI export.', '');
  return lines.join('\n');
}
