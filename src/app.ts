import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { adminAuthRouter } from './routes/admin-auth.js';
import { doctorsRouter } from './routes/doctors.js';
import { slotsRouter } from './routes/slots.js';
import { specialitiesRouter } from './routes/specialities.js';
import { symptomsRouter } from './routes/symptoms.js';
import { appointmentsRouter } from './routes/appointments.js';
import { metaRouter } from './routes/meta.js';
import { staffRouter } from './routes/staff.js';
import { commissionsRouter } from './routes/commissions.js';
import { chatsRouter } from './routes/chats.js';
import { cmsRouter } from './routes/cms.js';

// The Express app without any server lifecycle. It is started two ways:
// - locally: src/server.ts (listen + DB connect)
// - Vercel:  api/index.ts (serverless, DB connected per invocation)

/** CLIENT_ORIGIN may list several allowed website origins, comma-separated.
 * Trailing slashes are stripped so `https://site.vercel.app/` and the origin
 * browsers actually send (`https://site.vercel.app`) both match. */
function parseOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export const app = express();

// The API always sits behind a proxy when hosted (Vercel) — needed for
// correct secure-cookie behavior.
app.set('trust proxy', 1);

app.use(
  cors({
    origin: [...parseOrigins(env.clientOrigin), 'http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Friendly root response — opening the backend URL in a browser shows that
// the API is alive (the real endpoints all live under /api).
app.get('/', (_req, res) => {
  res.json({ name: 'PrimeDoctors API', status: 'ok', health: '/api/health' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/admin', adminAuthRouter);
app.use('/api/doctors', doctorsRouter);
app.use('/api/doctors', slotsRouter);
app.use('/api/specialities', specialitiesRouter);
app.use('/api/symptoms', symptomsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/meta', metaRouter);
app.use('/api/staff', staffRouter);
app.use('/api/commissions', commissionsRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/cms', cmsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'not_found' });
});

// Central error handler — keeps API responses JSON even on unexpected throws.
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

// Express 4 cannot catch rejections from async route handlers — keep the API alive.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
