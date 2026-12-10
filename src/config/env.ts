import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing env var: ${name} — set it in Vercel (Settings → Environment Variables) or .env locally`);
  }
  return value;
}

export const env = {
  mongodbUri: required('MONGODB_URI'),
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: required('JWT_SECRET'),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000',
  /** Demo reset code window (minutes). The code itself is fixed for this demo. */
  resetCodeTtlMinutes: 30,
};
