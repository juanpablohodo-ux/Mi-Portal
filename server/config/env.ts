import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

declare global {
  var __miPortalEphemeralSessionSecret: string | undefined;
}

export function getDatabaseUrl(): string | null {
  const raw = process.env['DATABASE_URL']?.trim();
  if (!raw || raw.startsWith('MY_')) {
    return null;
  }
  return raw;
}

export function getSessionSecret(): string {
  const configured = process.env['SESSION_SECRET']?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (!globalThis.__miPortalEphemeralSessionSecret) {
    globalThis.__miPortalEphemeralSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__miPortalEphemeralSessionSecret;
}
