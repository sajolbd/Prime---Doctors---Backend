import mongoose from 'mongoose';
import { env } from '../config/env.js';

let connecting: Promise<void> | null = null;

/**
 * Idempotent connect with an in-process cache. Locally it is called once at
 * startup; on serverless (api/index.ts) it is called per invocation and the
 * warm connection is reused across requests on the same instance.
 */
export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  connecting ??= (async () => {
    mongoose.set('strictQuery', true);
    try {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 10_000,
        maxPoolSize: 10,
      });
    } catch (error) {
      connecting = null;
      throw error;
    }
  })();
  await connecting;
}
