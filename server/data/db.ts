import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getDatabaseUrl } from '../config/env.ts';

export interface StoredUserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface StoredNoteRow {
  id: string;
  userId: string;
  title: string;
  content: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

interface LocalStoreData {
  users: StoredUserRow[];
  notes: StoredNoteRow[];
}

interface NeonSqlResponse<T = Record<string, unknown>> {
  rows?: T[];
  rowCount?: number;
  message?: string;
}

let neonSchemaReadyPromise: Promise<void> | null = null;
let localWriteChain: Promise<void> = Promise.resolve();
let resolvedLocalStorePath: string | null = null;

function getNeonHttpEndpoint(databaseUrl: string): string {
  const parsed = new URL(databaseUrl);
  return `https://${parsed.hostname}/sql`;
}

export function isNeonConfigured(): boolean {
  return getDatabaseUrl() !== null;
}

export async function queryNeon<T = Record<string, unknown>>(
  query: string,
  params: unknown[] = [],
): Promise<T[]> {
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }

  const endpoint = getNeonHttpEndpoint(databaseUrl);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Neon-Connection-String': databaseUrl,
    },
    body: JSON.stringify({ query, params }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    console.error('Neon SQL HTTP error:', response.status, errorText);
    throw new Error('Database query failed.');
  }

  const data = (await response.json()) as NeonSqlResponse<T>;
  return Array.isArray(data.rows) ? data.rows : [];
}

export async function ensureNeonSchema(): Promise<void> {
  if (!isNeonConfigured()) {
    return;
  }

  if (!neonSchemaReadyPromise) {
    neonSchemaReadyPromise = (async () => {
      await queryNeon(`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_login_at TIMESTAMPTZ
        );
      `);
      await queryNeon(`
        CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
      `);
      await queryNeon(`
        CREATE TABLE IF NOT EXISTS portal_notes (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await queryNeon(`
        CREATE INDEX IF NOT EXISTS idx_portal_notes_user_id ON portal_notes (user_id);
      `);
    })().catch((err) => {
      neonSchemaReadyPromise = null;
      throw err;
    });
  }

  return neonSchemaReadyPromise;
}

async function resolveLocalStorePath(): Promise<string> {
  if (resolvedLocalStorePath) {
    return resolvedLocalStorePath;
  }

  const primaryDir = path.resolve(process.cwd(), '.data');
  try {
    await fs.mkdir(primaryDir, { recursive: true });
    resolvedLocalStorePath = path.join(primaryDir, 'portal-store.json');
    return resolvedLocalStorePath;
  } catch {
    const tmpDir = path.join(os.tmpdir(), 'mi-portal-data');
    await fs.mkdir(tmpDir, { recursive: true });
    resolvedLocalStorePath = path.join(tmpDir, 'portal-store.json');
    return resolvedLocalStorePath;
  }
}

export async function readLocalStore(): Promise<LocalStoreData> {
  const filePath = await resolveLocalStorePath();
  try {
    const content = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(content) as Partial<LocalStoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      return { users: [], notes: [] };
    }
    console.error('Error reading local store:', err);
    return { users: [], notes: [] };
  }
}

export async function mutateLocalStore<T>(
  mutator: (data: LocalStoreData) => Promise<T> | T,
): Promise<T> {
  const resultPromise = localWriteChain.then(async () => {
    const filePath = await resolveLocalStorePath();
    const current = await readLocalStore();
    const result = await mutator(current);
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(current, null, 2), 'utf8');
    await fs.rename(tempPath, filePath);
    return result;
  });

  localWriteChain = resultPromise.then(
    () => undefined,
    () => undefined,
  );

  return resultPromise;
}
