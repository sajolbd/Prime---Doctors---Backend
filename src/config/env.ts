import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing env var: ${name} — set it in Vercel (Settings → Environment Variables) or .env locally`);
  }
  return value;
}

// Required vars are read lazily so a missing variable produces a readable
// JSON error (db_unavailable / internal_error) instead of crashing the
// whole function at module load on Vercel.
export const env = {
  get mongodbUri(): string {
    return required('MONGODB_URI');
  },
  port: Number(process.env.PORT ?? 4000),
  get jwtSecret(): string {
    return required('JWT_SECRET');
  },
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000',
  /** Demo reset code window (minutes). The code itself is fixed for this demo. */
  resetCodeTtlMinutes: 30,
};
