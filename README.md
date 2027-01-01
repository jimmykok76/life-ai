# LIFE AI

A free-first, local-first personal assistant for capturing and managing everyday notes, ideas, tasks and follow-ups.

LIFE AI is designed to help one person remember what matters, keep track of commitments and pick up where they left off — without requiring a paid AI service or cloud account.

## Features

- Responsive personal dashboard with Home, Capture, Notes, Tasks, Follow-ups, Reminders and Search sections.
- English and Simplified Chinese interface.
- Notes and Ideas: create, edit, delete and filter.
- Tasks: create, edit, complete, cancel and delete, with Open, Waiting, Deferred, Completed and Cancelled statuses.
- Task due dates and Today, Upcoming and Waiting views.
- Follow-ups with optional person or organization, due date, details and link to an existing task.
- Resume Note, Last Updated and Next Action for lightweight continuity between sessions.
- Local keyword search across Notes, Ideas, Tasks and Follow-ups.
- In-app reminders for dated open tasks and follow-ups, with Overdue, Today and Upcoming filters.
- Manual OS Calendar handoff by exporting dated items as an `.ics` file.
- Local-first IndexedDB storage.
- Complete JSON backup and validated, non-destructive merge import.
- Reading-oriented Markdown export.
- Basic PWA manifest and service-worker shell caching.
- GitHub Actions workflow for automated checks.

## Privacy and data

- Your records are stored locally in the browser profile on the device you use.
- LIFE AI v1 does not include automatic cloud sync, analytics, third-party AI API calls or automatic WhatsApp/email access.
- Export JSON backups regularly and keep them somewhere safe. Browser storage can be cleared or evicted by the operating system.
- The in-app Reminders view does not send background notifications. Export dated items to your device calendar if you need operating-system calendar alerts; those alerts depend on your calendar app settings.

## Run locally

Use Node.js 22+ or Python 3 to serve this directory over HTTP. Service-worker and installable PWA behaviour require localhost or HTTPS.

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Development checks

```bash
npm run check
npm test
```

The browser-specific IndexedDB smoke page is `tests/browser-smoke.html`. Open it from a local HTTP server. Automated unit/static tests do not replace testing on real iPhone and Windows browsers.

## Project status

This repository contains the LIFE AI v1 source snapshot. Automated checks currently pass, but real-device browser behaviour, IndexedDB persistence under real usage, JSON backup/restore in a browser, `.ics` import and service-worker update behaviour still require hands-on validation. Do not treat the project as a production-ready service until those checks are completed.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the proposed contribution workflow and scope boundaries.

## License

LIFE AI is distributed under the [MIT License](LICENSE).
