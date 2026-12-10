import { app } from '../src/app.js';
import { connectDatabase } from '../src/db/connect.js';

let dbPromise: Promise<void> | null = null;

function ensureDatabase(): Promise<void> {
  dbPromise ??= connectDatabase().catch((error: unknown) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

/**
 * Vercel serverless entry. The Express app is a (req, res, next) function at
 * runtime, so it can be invoked directly once the DB connection is warm.
 */
export default async function handler(req: unknown, res: unknown): Promise<void> {
  try {
    await ensureDatabase();
  } catch (error) {
    console.error('Database connect failed:', error);
    const raw = error instanceof Error ? error.message : String(error);
    // Never leak credentials — scrub anything that looks like user:pass@
    const message = raw.replace(/:\/\/([^:]+):([^@]+)@/g, '://$1:***@');
    (res as { status(code: number): { json(body: unknown): void } }).status(500).json({
      error: 'db_unavailable',
      message,
    });
    return;
  }
  (app as unknown as (req: unknown, res: unknown) => void)(req, res);
}
