import crypto from 'node:crypto';
import {
  ensureNeonSchema,
  isNeonConfigured,
  mutateLocalStore,
  queryNeon,
  readLocalStore,
  type StoredUserRow,
} from './db.ts';
import type { PublicUser } from '../../src/types/portal.ts';

interface NeonUserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
  last_login_at: string | null;
}

function mapNeonUser(row: NeonUserRecord): StoredUserRow {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: new Date(row.created_at).toISOString(),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
  };
}

export function toPublicUser(user: StoredUserRow): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export async function findUserByEmail(email: string): Promise<StoredUserRow | null> {
  const normalized = email.trim().toLowerCase();
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonUserRecord>(
        `SELECT id, name, email, password_hash, created_at, last_login_at
         FROM users
         WHERE email = $1
         LIMIT 1`,
        [normalized],
      );
      return rows[0] ? mapNeonUser(rows[0]) : null;
    }

    const store = await readLocalStore();
    return store.users.find((u) => u.email === normalized) ?? null;
  } catch (error) {
    console.error('findUserByEmail failed:', error);
    throw new Error('No se pudo consultar el usuario en el servidor.', { cause: error });
  }
}

export async function findUserById(userId: string): Promise<StoredUserRow | null> {
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonUserRecord>(
        `SELECT id, name, email, password_hash, created_at, last_login_at
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [userId],
      );
      return rows[0] ? mapNeonUser(rows[0]) : null;
    }

    const store = await readLocalStore();
    return store.users.find((u) => u.id === userId) ?? null;
  } catch (error) {
    console.error('findUserById failed:', error);
    throw new Error('No se pudo verificar la cuenta del usuario.', { cause: error });
  }
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<StoredUserRow> {
  const id = crypto.randomUUID();
  const normalizedEmail = input.email.trim().toLowerCase();
  const now = new Date().toISOString();

  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonUserRecord>(
        `INSERT INTO users (id, name, email, password_hash, created_at, last_login_at)
         VALUES ($1, $2, $3, $4, $5, $5)
         RETURNING id, name, email, password_hash, created_at, last_login_at`,
        [id, input.name, normalizedEmail, input.passwordHash, now],
      );
      if (!rows[0]) {
        throw new Error('User insert returned no rows.');
      }
      return mapNeonUser(rows[0]);
    }

    return await mutateLocalStore((store) => {
      if (store.users.some((u) => u.email === normalizedEmail)) {
        const duplicateErr = new Error('DUPLICATE_EMAIL');
        throw duplicateErr;
      }
      const created: StoredUserRow = {
        id,
        name: input.name,
        email: normalizedEmail,
        passwordHash: input.passwordHash,
        createdAt: now,
        lastLoginAt: now,
      };
      store.users.push(created);
      return created;
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_EMAIL') {
      throw error;
    }
    console.error('createUser failed:', error);
    throw new Error('No se pudo registrar el usuario en este momento.', { cause: error });
  }
}

export async function updateLastLogin(userId: string): Promise<StoredUserRow | null> {
  const now = new Date().toISOString();
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonUserRecord>(
        `UPDATE users
         SET last_login_at = $2
         WHERE id = $1
         RETURNING id, name, email, password_hash, created_at, last_login_at`,
        [userId, now],
      );
      return rows[0] ? mapNeonUser(rows[0]) : null;
    }

    return await mutateLocalStore((store) => {
      const target = store.users.find((u) => u.id === userId);
      if (!target) return null;
      target.lastLoginAt = now;
      return target;
    });
  } catch (error) {
    console.error('updateLastLogin failed:', error);
    throw new Error('No se pudo actualizar el acceso del usuario.', { cause: error });
  }
}

export async function updateUserName(userId: string, name: string): Promise<StoredUserRow | null> {
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonUserRecord>(
        `UPDATE users
         SET name = $2
         WHERE id = $1
         RETURNING id, name, email, password_hash, created_at, last_login_at`,
        [userId, name],
      );
      return rows[0] ? mapNeonUser(rows[0]) : null;
    }

    return await mutateLocalStore((store) => {
      const target = store.users.find((u) => u.id === userId);
      if (!target) return null;
      target.name = name;
      return target;
    });
  } catch (error) {
    console.error('updateUserName failed:', error);
    throw new Error('No se pudo actualizar el nombre del usuario.', { cause: error });
  }
}
