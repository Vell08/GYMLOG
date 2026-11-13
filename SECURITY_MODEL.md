# Security model — GYMLOG (monday-lift-journal)

## System overview and trust boundaries
GYMLOG is a single-user, offline-first workout tracker PWA built with Lovable (TanStack Start + React, Vite, vite-plugin-pwa). There are **no accounts, no backend data store and no server functions**: all user data lives in the browser.

Trust boundaries:
1. **Browser origin ↔ other web origins** — the published app at `https://monday-lift-journal.lovable.app` (and any origin it shares storage with).
2. **App ↔ user-supplied files** — JSON backups restored on the Settings page.
3. **App ↔ third-party content** — exercise CSV and GIFs from `raw.githubusercontent.com/omercotkd/exercises-gifs`, Google Fonts.
4. **Edge SSR worker ↔ internet** — Cloudflare-style worker (Lovable hosting) that only renders pages.

## Components
| Name | Covers |
|---|---|
| **UI** | `src/routes/**`, `src/components/**` (incl. Lovable `src/components/ui/**`), `src/hooks/**` |
| **Local Storage** | `src/lib/db.ts` (IndexedDB `gymlog` + localStorage snapshots), `src/lib/workout.ts`, `src/lib/body.ts`, `src/lib/routines.ts` |
| **Backup Import/Export** | `src/routes/settings.tsx`, `db.exportAll` / `db.importAll`, `validateBodyBackup` in `src/lib/body.ts` |
| **Exercise Library** | `src/lib/exercises.ts`, `src/components/ExercisePicker.tsx`, GIF rendering in `ActiveWorkout.tsx` / `workout/$dayId.tsx`, `exercises.csv` |
| **PWA / Service Worker** | `src/lib/pwa.ts`, `VitePWA` config in `vite.config.ts`, `public/manifest.webmanifest` |
| **SSR Server** | `src/server.ts`, `src/start.ts` (error + CSRF middleware), `src/lib/error-capture.ts`, `src/lib/error-page.ts`, `src/lib/lovable-error-reporting.ts`, `src/router.tsx` |

## Entry points and who can reach them
- Public page routes (`/`, `/workout`, `/workout/$dayId`, `/journal`, `/history`, `/progress`, `/settings`) — anyone on the internet; SSR renders them without user data.
- **Restore from JSON** (`settings.tsx` → `db.importAll`) — any file the user is tricked into restoring. Only shallow validation: `app === "GYMLOG"`, sessions have string `id` + `exercises` array; journal entries are not validated; body records are validated by `validateBodyBackup`. Imported values (e.g. `exerciseId`, names, notes) flow into rendering and into GIF URLs (`exerciseGifUrl(id)` → `${GIF_BASE}/${id}.gif`).
- **Exercise CSV** fetched from GitHub, parsed with papaparse, cached in localStorage (`gymlog:exercise-library:v3`); GIFs cached by the service worker (`gymlog-exercise-gifs`).
- URL query `?sw=off` disables the service worker.

## Assets and data sensitivity
- Workout sessions, pain/injury journal, body measurements and goals, settings — all on-device only.
- **User statement:** none of this data is very sensitive; it is a personal hobby app. Confidentiality impact of exposing this data is therefore low.
- Integrity/availability of the user's local data (e.g. a restore that wipes or corrupts data) and the integrity of the app's executing code (XSS / script injection) still matter.

## Attacker profiles (user: all of these matter)
- Malicious website or link the user visits/clicks (cross-origin attacks, crafted URLs).
- Malicious backup file the user is persuaded to restore.
- Compromised or malicious third-party content: the `omercotkd/exercises-gifs` repo (CSV + GIFs), Google Fonts, npm dependencies.

## Existing controls
- React escaping for rendered strings; no `dangerouslySetInnerHTML` / `eval` found in app code.
- CSRF middleware for server functions (`src/start.ts`), though no server functions exist.
- Service worker refuses dev/preview/iframe hosts (`src/lib/pwa.ts`).
- Restore asks for confirmation before replacing data; body records strictly validated.
- SSR error page hides error details from responses.

## Out of scope / accepted risk
- **User statement:** nothing is out of scope; report everything.

## Infrastructure
- Hosted on Lovable (Cloudflare worker target via `@lovable.dev/vite-tanstack-config`). **User statement:** the infrastructure configuration lives in this same repository (`vite.config.ts`, `.lovable/project.json`, `public/manifest.webmanifest`, `bunfig.toml`); there is no separate infrastructure repo.

## Open questions
- None currently.
