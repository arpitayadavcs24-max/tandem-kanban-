# Tandem

A free Kanban board for tracking your work, alone or with your team.

Anyone can open the site, create a profile (name required; email, role and workspace name optional) and start tracking tasks. Nothing is pre-filled: no names, no sample tasks.

## Features
- Profiles: create, switch, edit and delete. Several people can share one device with separate boards
- Your own team: add the names of people you work with and assign tasks to them
- Kanban board with drag and drop, move buttons and keyboard arrows, with animated moves
- Tasks with notes, assignee, priority, due date and status; edit, delete with undo
- Search and filter by person and priority
- Dashboard: completion ring, counts, overdue tasks, status and open work per person
- Activity log, backup and restore (copy and paste), light and dark themes
- Optional "Simulate teammates" demo showing live cursors and conflict warnings for teammates you added
- Responsive and accessible (skip link, focus styles, ARIA labels, reduced motion)

## Run locally
No build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

## Structure
```
index.html   landing page, profile form, workspace, dialogs
style.css    design tokens, layout, themes
app.js       profiles, state, rendering, drag and drop, dashboard, backup
```

## Privacy and limits
Profiles and tasks are stored in the browser's local storage on each person's own device and are never sent anywhere. Boards are not shared between devices. Real shared boards would need a backend (accounts, a database and WebSockets), which is the natural next step.

## Deploy
Push to GitHub, then Settings → Pages → deploy from the `main` branch root. Everyone who opens the link gets their own private, local profile.
