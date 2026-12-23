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
2. Set `DATABASE_URL` and `JWT_SECRET` in the ignored `backend/.env` file. Keep credentials out of tracked files.
3. Install packages: `npm install`.
4. Apply the supplied `database/schema.sql` once in the Supabase SQL Editor.
5. Run `npm run dev`; Vite is at `http://localhost:5173`, with `/api` and Socket.IO proxied to Express on port 3000.
6. Check `http://localhost:3000/api/health`. The initial response is `{ "ok": true }`.
7. Build and run the single production service with `npm run build` then `npm start`.

Root scripts are `dev`, `build`, `start`, `seed`, and `test`. Seed implementation and the demo login list will be added after the initial setup step. `npm test` runs the initial backend checks.

Swagger UI is at `/api/docs`; the backend-only OpenAPI document is at `/api/openapi.yaml`.

## Live deployment

- App: <https://caresynapse.onrender.com/>
- Backend health: <https://caresynapse.onrender.com/api/health> (`{"ok":true}`)
- Swagger UI: <https://caresynapse.onrender.com/api/docs>

## Deploy shape

The Render Blueprint uses one Node web service. Express serves the built React frontend at `/`, REST endpoints under `/api`, and Socket.IO from the same origin. Set `DATABASE_URL` and `JWT_SECRET` in the Render environment. Supabase PostgreSQL remains the only database.
