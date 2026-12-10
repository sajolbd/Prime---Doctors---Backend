import { env } from './config/env.js';
import { connectDatabase } from './db/connect.js';
import { app } from './app.js';

// Local development entry. On Vercel the same app runs from api/index.ts.
async function main(): Promise<void> {
  await connectDatabase();
  app.listen(env.port, () => {
    console.log(`Prime Doctors API listening on http://localhost:${env.port}`);
  });
}

void main().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
