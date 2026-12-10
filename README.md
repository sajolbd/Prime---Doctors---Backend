# PrimeDoctors — Backend

Express + MongoDB API for the PrimeDoctors platform: patients share their problem, we counsel them, pick the best-fit BMDC-verified doctor, and take the serial/appointment on their behalf.

## Stack

- Node.js + Express 4 (ESM, TypeScript)
- MongoDB Atlas via Mongoose
- JWT auth in httpOnly cookies (`pd_token` patient, `pd_admin_token` admin/staff)
- cookie-parser, CORS (credentials, `CLIENT_ORIGIN`)

## Setup

```bash
npm install
cp .env.example .env   # then fill in real values
npm run dev            # tsx watch → http://localhost:4000
```

Environment variables (`.env`):

| Key | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `PORT` | API port (default 4000) |
| `JWT_SECRET` | Signing secret for both cookies |
| `CLIENT_ORIGIN` | Allowed CORS origin (website) |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with auto-restart (tsx watch) |
| `npm run build` | Compile TypeScript → `dist/` |
| `npm start` | Run compiled `dist/server.js` |
| `npm run seed` | Seed demo data (doctors, specialities, symptoms, staff, appointments) |
| `npm run typecheck` | `tsc --noEmit` |

## API overview

All routes live under `/api`.

| Area | Endpoints |
|---|---|
| Auth (patient) | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot`, `POST /auth/reset` |
| Admin auth | `POST /admin/login`, `POST /admin/logout`, `GET /admin/me` |
| Doctors | `GET/POST /doctors`, `GET/PUT/DELETE /doctors/:id`, `GET /doctors/:id/slots` |
| Specialities | CRUD under `/specialities` |
| Symptoms | CRUD under `/symptoms` |
| Appointments | `POST /appointments` (book), `GET /appointments/mine`, `GET /appointments` (admin), `PATCH /:id/cancel`, `PATCH /:id/confirm`, `PATCH /:id/status` (admin), `PATCH /:id/serial` (admin sets serial) |
| Meta | `GET /meta/locations`, `GET /meta/fee-bounds`, `GET /meta/suggest?q=` |
| Staff | CRUD under `/staff` |
| Commissions | `GET /commissions`, `PUT /commissions/:doctorId` (admin) |
| Chats | Counselling sessions under `/chats` (create, messages, agent reply, read, close) |
| CMS | `GET /cms` (public), `PUT /cms/:key` (admin) — hero, banner, contact, about, footer |
| Health | `GET /health` |

Serial numbers are assigned automatically at booking time (slot capacity + 1) and admins can override them per appointment via `PATCH /appointments/:id/serial`.

## Deploy to Vercel

The same codebase runs locally (`src/server.ts`) and on Vercel serverless (`api/index.ts`, routed by `vercel.json`). On Vercel, set these in **Project → Settings → Environment Variables**:

| Key | Value |
|---|---|
| `MONGODB_URI` | Atlas connection string ending in `/prime-doctors` |
| `JWT_SECRET` | Long random string (use a different one than local dev) |
| `CLIENT_ORIGIN` | Website URL(s), comma-separated (e.g. `http://localhost:3000,https://your-site.vercel.app`) |

Notes:

- MongoDB Atlas network access must allow connections from Vercel's dynamic IPs — for a demo that means `0.0.0.0/0`. Restrict + rotate credentials before real production use.
- On Vercel, auth cookies are automatically issued as `SameSite=None; Secure` (website and API live on different domains); locally they stay `SameSite=Lax`.
- Push to `main` and Vercel redeploys automatically. Verify with `GET /api/health`.

## Related apps

- `Prime Doctors - Website` — patient-facing site (Next.js, port 3000)
- `Prime Doctors - Dashboard` — admin panel (Next.js, port 3001, proxies `/api` to this backend)
