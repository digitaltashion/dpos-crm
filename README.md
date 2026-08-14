# D POS Sales CRM — Phase 1 (Sales Team)

An offline-first, installable Progressive Web App for D POS Technologies' sales
team — leads, follow-ups, activities, pipeline, targets, and daily reports.
Built on the **same client-side stack as Glowdesk**: vanilla HTML/CSS/JS
(ES2023+), no frontend framework, Dexie/IndexedDB for storage, hash-routed SPA
with lazy-loaded modules.

**This is a frontend-only app — there is no backend.** All data (leads,
users, activities, follow-ups) lives in this browser's IndexedDB. Role-based
navigation and "my data vs team data" scoping are enforced in the UI layer
only (see `js/utils/auth.js`) — there is no server to enforce them, since the
project was scoped as client-side-only. Multiple salespeople sharing one CRM
in real time will need a real backend later (Phase 2 / Main System).

## Quick start

```bash
npx serve .
# or
python3 -m http.server 8080
```

Open the URL on desktop Chrome/Edge or a phone and "Add to Home Screen" to
install it. First load needs internet once (CDN libs); every load after that
works offline.

## Demo accounts

| Username | Password    | Role         |
|----------|-------------|--------------|
| admin    | admin123    | Admin        |
| manager  | manager123  | Manager      |
| ali      | sales123    | Salesperson  |

## What's implemented (Phase 1 core loop)

- Login + role-based nav (Salesperson / Manager / Admin)
- Salesperson dashboard: greeting, today's tasks, KPIs, target progress
- Manager dashboard: team KPIs + per-salesperson performance table
- Quick Add Lead with duplicate detection (phone/WhatsApp/email)
- Lead/Customer profile: WhatsApp / Call / SMS / Email quick actions,
  Overview / Activities / Follow-Ups / Notes / History tabs, status change
- Activity logging (call, WhatsApp, meeting, demo, etc.)
- Follow-ups: overdue/today/tomorrow/upcoming buckets, complete/reschedule
- Pipeline: drag-and-drop Kanban (Sortable.js) across all lead stages
- Daily targets: set + track progress
- Daily Report: on-screen summary, PDF download (jsPDF), WhatsApp share text
- Manager: CSV data export (leads/activities/follow-ups) with filters
- Settings: company info, lead sources, add team members

## Known gaps / next phase

- XLSX export (spec section 29) — only CSV export shipped so far
- Notifications module is not yet a stored entity (badge/bell UI not wired)
- Global search across all entities (spec section 34) not yet built
- Settings: editable roles/permissions UI, lead-source-specific fields
- No backend — see the note above if this ever needs multi-device shared data

## Customizing

- Theme: `css/main.css` → `:root` block (currently a deep-blue/teal D POS
  palette, adapted from Glowdesk's theming system)
- Replace `icons/*.png` with real D POS branding
- Country code for WhatsApp links: Settings → Company (defaults to `92`)
