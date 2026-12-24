# CareSynapse

**No patient travels blind.**

CareSynapse is a healthcare-coordination prototype for a simulated four-facility network. It supports patient record sharing, triage workflow, hospital capacity and referral coordination, and ambulance status tracking. All demo data and UI must be labelled simulated. CareSynapse does not make diagnoses.

## Structure

- `frontend/` — React, Vite, Tailwind, React Router, Recharts, and QR support.
- `backend/` — Express, Socket.IO, API layers, PostgreSQL config, and backend-only OpenAPI/Swagger.
- `database/` — supplied PostgreSQL schema, seed entry point, and DB diagram.
- `ai/` — pure JavaScript NEWS2, duplicate matching, hospital ranking, forecasting, and related algorithm modules with tests.

Backend request flow: routes → controllers → services → repositories. Keep all SQL in repositories.

## Local setup

1. Use Node.js 20 or newer.
2. Copy `.env.example` to `backend/.env` and set `DATABASE_URL`, `JWT_SECRET`, and `PORT`. Never commit real credentials.
3. Install dependencies with `npm ci`.
4. Apply `database/schema.sql` once to the target PostgreSQL database (for Supabase, use the SQL Editor). Do not rerun it over an existing schema.
5. Seed the simulated fixtures only when you have confirmed the target database. Seeding requires `CARESYNAPSE_ALLOW_SEED=true`; a non-loopback database also requires `CARESYNAPSE_ALLOW_REMOTE_SEED=true`.
6. Run `npm run dev`; Vite is available at `http://localhost:5173`, with `/api` and Socket.IO proxied to Express on port 3000.
7. Check `http://localhost:3000/api/health` for `{ "ok": true }`.
8. Run `npm run build`, then `npm start` with `NODE_ENV=production` to serve the React build, REST API, and Socket.IO from one Express origin.

Root scripts are `dev`, `build`, `start`, `seed`, and `test`. `npm test` runs the automated test suite.

## Seed data and demo logins

The deterministic seed creates four simulated facilities and role accounts, Rahima's simulated patient record and duplicate link, facility resources and schedules, a sample share/audit entry, and 90 days of simulated demand. It uses stable fixture IDs and updates only its own fixtures. The admin demo-reset endpoint re-applies these fixture upserts; it does not truncate unrelated data or erase runtime-created records.

`npm run seed` reads `DATABASE_URL` from `backend/.env` and is disabled unless explicitly enabled. In PowerShell, for an isolated local database:

```powershell
$env:CARESYNAPSE_ALLOW_SEED = "true"
npm run seed
```

For a remote database, set `CARESYNAPSE_ALLOW_REMOTE_SEED=true` as well. Verify the database target and get authorization before seeding a shared database.

All four simulated accounts use password `123`:

| Role | Name | Email |
|---|---|---|
| Admin | Simulated Administrator | `admin@caresynapse.invalid` |
| Doctor | Dr. Samira Noor (SIMULATED) | `doctor@caresynapse.invalid` |
| Driver | Kamal Hossain (SIMULATED) | `driver@caresynapse.invalid` |
| Patient | Rahima Akter (SIMULATED) | `patient@caresynapse.invalid` |

The login page provides one-click demo access for each seeded role.

Seeded data and UI must be labeled simulated. CareSynapse does not provide diagnoses.
The frontend signs in through `POST /api/auth/login`. Public self-registration is available for patient, doctor, and driver accounts through `POST /api/auth/register`; newly registered accounts are immediately active. Admin accounts remain seeded/admin-provisioned. Email ownership verification is not implemented in this demo.

## Backend API

Protected routes require `Authorization: Bearer <JWT>`. Login is `POST /api/auth/login` with `{ "email": "...", "password": "..." }`.

- **Patient:** `GET /api/patients/me/timeline`; list/create self encounters at `/api/patients/me/encounters`; create and revoke consent at `/api/patients/:id/share` and `/api/patients/:id/share/revoke`.
- **Doctor shared record:** `GET /api/patients/:id/shared-timeline` with the share code in the `x-share-code` header. Access is limited to an active share granted to that doctor.
- **Vitals/triage:** `POST` and `GET /api/patients/:patientId/vitals`; `GET /api/patients/:patientId/triage`; clinician/admin override at `/api/patients/:patientId/triage/:assessmentId/override`. NEWS2 is triage support only, not a diagnosis.
- **Capacity/referrals/ambulance:** facility capacity and schedule-conflict routes, referral create/accept/decline, ambulance request/accept/status, and driver availability routes.
- **Administration:** `GET /api/admin/audit-logs` (admin only); list/confirm/reject duplicate-link candidates at `/api/admin/patient-links`; reset deterministic fixtures at `POST /api/admin/demo-reset` (admin only).
- **AI utilities:** `/api/ai/news2`, `/api/ai/match`, `/api/ai/rank-hospitals`, `/api/ai/forecast`, and evaluation/stretch endpoints.

Sensitive API responses disable caching. Patient record views, sharing actions, and denied access are audited. Successful referral, capacity, ambulance, triage, and patient-link changes can emit Socket.IO updates.

Swagger UI is at `/api/docs`; the OpenAPI document is at `/api/openapi.yaml`.

## Live deployment

- App: <https://caresynapse.onrender.com/>
- Backend health: <https://caresynapse.onrender.com/api/health> (`{"ok":true}`)
- Swagger UI: <https://caresynapse.onrender.com/api/docs>

## Deploy shape

The Render Blueprint uses one Node web service. Express serves the built React frontend at `/`, REST endpoints under `/api`, and Socket.IO from the same origin. Set `DATABASE_URL` and `JWT_SECRET` in the Render environment. Supabase PostgreSQL remains the only database.
