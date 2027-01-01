# LIFE AI — Changelog

## 2027-01-01 — Batch 2 initial UI navigation
- Added primary navigation anchors for Home, Capture and Notes.
- Added English and Chinese translations for navigation labels.
- Added visible keyboard focus styling.
- Tightened the small-screen header/navigation layout.
- Added automated tests for navigation targets, translated labels and focus styling.
- Validation: `npm run check` passed; `npm test` passed (9 tests).
- Browser visual validation remains unverified in this environment.

## 2027-01-01 — Batch 2 accessibility and responsive refinement
- Added a keyboard skip-to-content link with English and Chinese labels.
- Added active-section navigation state using `aria-current="location"` and hash-change updates.
- Improved narrow-screen navigation and reduced-motion handling.
- Added three regression tests; total suite passed 12/12.
- Chromium headless did not complete in the execution environment; browser runtime remains unverified.

## 2027-01-01 — Batch 4 Notes and Ideas CRUD
- Added an explicit Note/Idea selector; unclassified capture remains a Note and never becomes a Task automatically.
- Added All / Notes / Ideas filters with bilingual labels and empty states.
- Added edit and delete actions. Editing preserves the original entry ID and creation timestamp while updating the modification timestamp.
- Added delete confirmation and storage-level deletion using IndexedDB transactions.
- Rendered user content through `textContent` to avoid treating saved text as HTML.
- Bumped the service-worker cache version to invalidate the previous application shell.
- Expanded the browser IndexedDB smoke test to cover deletion.
- Validation: JavaScript syntax check passed; Node test suite passed 18/18; `git diff --check` passed.
- Local commit: `71a2960` (`feat: add notes and ideas management`).
- Real browser runtime and device testing remain unverified.


## 2027-01-01 — Batch 5 Task Management implementation
- Added dedicated Tasks navigation and workspace, separate from Notes and Ideas.
- Added explicit task creation, editing, completion, cancellation and deletion.
- Added task title and optional details, with status and timestamps.
- Migrated IndexedDB from version 1 to version 2 by adding a `tasks` object store without deleting the existing `notes` store.
- Added English and Simplified Chinese task labels and status text.
- Added task browser smoke checks for create/read/update/delete.
- Validation: `npm run check` passed; `npm test` passed 24/24; `git diff --check` passed.
- Local commit: `0d0bffc` (`feat: add local task management`).
- Browser runtime smoke checks remain unverified; the smoke page is prepared but not executed successfully.

## 2027-01-01 — Batch 6 Task Status, Due Dates and Views
- Expanded task statuses to `open`, `waiting`, `deferred`, `completed` and `cancelled`.
- Added optional due dates and a required waiting-for counterparty label for tasks in `waiting` status.
- Added All, Today, Upcoming and Waiting task views.
- Added dashboard counts for tasks due today, upcoming active tasks and waiting tasks.
- Extracted task-domain validation and date/view rules into `src/task-domain.js` for deterministic unit testing.
- Added strict `YYYY-MM-DD` calendar-date validation and waiting-counterparty validation at the persistence boundary.
- Preserved existing IndexedDB database version and stores; new task fields are optional, so existing task records remain readable.
- Updated the service-worker cache version and precache list.
- Validation: `npm run check` passed; `npm test` passed 29/29; `git diff --check` passed.
- Browser and real-device runtime verification remain pending.
- Follow-up browser check: local HTTP server responded, but Chromium headless again timed out before DOM output; browser runtime remains unverified.


## 2027-01-01 — Batch 7 Follow-up and Commitments
- Added a dedicated Follow-ups workspace with explicit create/edit/delete and complete/cancel actions.
- Added optional person/organization, due date, details and link to an existing Task.
- Added All / Open / Completed views; cancelled items remain visible in All.
- Added IndexedDB database version 3 and a separate `followups` object store; prior stores are retained.
- Added strict due-date validation and bilingual UI labels.
- Updated service-worker cache to `life-ai-shell-v5` and precached the new follow-up domain module.
- Added six regression tests; full suite passed 35/35.
- Validation: `npm run check`, `npm test` (35/35), and `git diff --check` passed.
- Browser runtime and real-device validation remain unverified.


## 2027-01-01 — Batch 8 Context Continuity
- Added a lightweight Home panel with Resume Note, Last Updated and Next Action.
- Added explicit save/clear controls; no automatic task creation or inferred commitments.
- Added IndexedDB v4 `resume` store while preserving existing stores.
- Added bounded validation, bilingual labels and a dedicated domain helper.
- Updated service-worker cache to v6 and precached the new context-domain module.
- Validation: `npm run check` passed; `npm test` passed 41/41; `git diff --check` passed. Browser runtime and real-device checks remain unverified; headless Chromium timed out.


## 2027-01-01 — Batch 9 Global Keyword Search
- Added global search across Notes, Ideas, Tasks and Follow-ups.
- Added NFKC normalization, case-insensitive matching and whitespace normalization.
- Search is local-only; it does not mutate or infer records.
- Added a bounded result list (maximum 50), sorted newest-updated first.
- Added bilingual search UI, live result announcements and links to the relevant sections.
- User content is rendered with `textContent`; no HTML injection is used for search results.
- Updated service-worker cache to `life-ai-shell-v7` and precached `src/search-domain.js`.
- Validation: `npm run check` passed; `npm test` passed 49/49; `git diff --check` passed. Browser runtime and real-device tests remain unverified.


## 2027-01-01 — Batch 10 JSON Backup and Recovery
- Added versioned JSON backup export for Notes/Ideas, Tasks, Follow-ups and Resume context.
- Added strict import validation for format/version, collection sizes, duplicate IDs, field lengths, timestamps, statuses and dates.
- Added 128 MB import size limit and rejects timestamps outside the supported JavaScript Date range.
- Added confirmation and non-destructive merge recovery: new record IDs are added; existing IDs and existing Resume context are skipped, never overwritten.
- Merge writes all four IndexedDB stores in one read/write transaction.
- Added bilingual export/import UI and status feedback.
- Validation: `npm run check` passed; `npm test` passed 58/58; `git diff --check` passed. Browser download and live IndexedDB round-trip remain unverified.


## 2027-01-01 — Batch 11 Markdown Reading Export
- Added human-readable Markdown export for Notes, Ideas, Tasks, Follow-ups and Resume context.
- Kept Markdown as a reading/share format; JSON remains the full restoration format.
- Escaped heading text and used dynamically sized fenced code blocks for user-authored text.
- Added bilingual `.md` download action and feedback.
- Updated service-worker cache to `life-ai-shell-v9` and precached `src/markdown-export-domain.js`.
- Validation: `npm run check` passed; `npm test` passed 63/63; `git diff --check` passed. Browser download remains unverified.


## 2027-01-01 — Batch 12
- Added in-app reminder aggregation and Overdue/Today/Upcoming filters.
- Added manual `.ics` calendar export for dated active Tasks and open Follow-ups.
- Added RFC 5545 text escaping and UTF-8 line folding.
- Documented that background push notifications are not guaranteed and calendar alerts depend on OS calendar settings.
- Automated validation: 73/73 tests passed. Browser/device verification remains pending.
