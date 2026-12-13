import crypto from 'node:crypto';

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }

  const [salt, originalHex] = parts;
  if (!salt || !originalHex) {
    return false;
  }

  try {
    const originalBuffer = Buffer.from(originalHex, 'hex');
    const candidateBuffer = crypto.scryptSync(password, salt, KEY_LENGTH);
    if (originalBuffer.length !== candidateBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(originalBuffer, candidateBuffer);
  } catch {
    return false;
  }
}
