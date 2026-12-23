# CareSynapse

**No patient travels blind.**

Initial monorepo scaffold for a simulated four-facility healthcare coordination demo. All demo data and UI must be labelled simulated. CareSynapse does not make diagnoses.

## Structure

- `frontend/` — React, Vite, Tailwind, React Router, Recharts, and QR support.
- `backend/` — Express, Socket.IO, API layers, PostgreSQL config, and backend-only OpenAPI/Swagger.
- `database/` — supplied PostgreSQL schema, seed entry point, and DB diagram.
- `ai/` — pure JavaScript algorithm modules and their tests (implementation is a later step).

Backend request flow: routes → controllers → services → repositories. Keep all SQL in repositories.

## Local setup

1. Use Node.js 20 or newer.
2. Copy `.env.example` to `backend/.env` and set `DATABASE_URL`, `JWT_SECRET`, and `PORT`. Keep credentials out of tracked files.
3. Install packages: `npm ci` (or `npm install` when updating dependencies).
4. Apply the supplied `database/schema.sql` once in the Supabase SQL Editor.
5. Run `npm run dev`; Vite is at `http://localhost:5173`, with `/api` and Socket.IO proxied to Express on port 3000.
6. Check `http://localhost:3000/api/health`. The initial response is `{ "ok": true }`.
7. Build with `npm run build`, then run `npm start` with `NODE_ENV=production` to serve the frontend, REST API, and Socket.IO from the same Express origin.

Root scripts are `dev`, `build`, `start`, `seed`, and `test`. `npm test` runs the available checks.

## Seed data and demo logins

Apply `database/schema.sql` once to the target PostgreSQL database before seeding. The seed uses stable simulated fixture IDs and upserts only those rows; the demo reset endpoint never truncates unrelated data.

`npm run seed` reads `DATABASE_URL` from `backend/.env` and is disabled by default. To run it against a loopback-only test database, explicitly set `CARESYNAPSE_ALLOW_SEED=true`. A non-loopback database additionally requires `CARESYNAPSE_ALLOW_REMOTE_SEED=true`; verify the target carefully before opting in. Do not run seeding against a shared database without authorization.

All four simulated accounts use password `123`:

| Role | Name | Email |
|---|---|---|
| Admin | Simulated Administrator | `admin@caresynapse.invalid` |
| Doctor | Dr. Samira Noor (SIMULATED) | `doctor@caresynapse.invalid` |
| Driver | Kamal Hossain (SIMULATED) | `driver@caresynapse.invalid` |
| Patient | Rahima Akter (SIMULATED) | `patient@caresynapse.invalid` |

Seeded data and UI must be labeled simulated. CareSynapse does not provide diagnoses.

Swagger UI is at `/api/docs`; the backend-only OpenAPI document is at `/api/openapi.yaml`.

## Live deployment

- App: <https://caresynapse.onrender.com/>
- Backend health: <https://caresynapse.onrender.com/api/health> (`{"ok":true}`)
- Swagger UI: <https://caresynapse.onrender.com/api/docs>

## Deploy shape

The Render Blueprint uses one Node web service. Express serves the built React frontend at `/`, REST endpoints under `/api`, and Socket.IO from the same origin. Set `DATABASE_URL` and `JWT_SECRET` in the Render environment. Supabase PostgreSQL remains the only database.
