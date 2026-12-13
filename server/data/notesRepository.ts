import crypto from 'node:crypto';
import {
  ensureNeonSchema,
  isNeonConfigured,
  mutateLocalStore,
  queryNeon,
  readLocalStore,
  type StoredNoteRow,
} from './db.ts';
import type { PortalNote } from '../../src/types/portal.ts';

interface NeonNoteRecord {
  id: string;
  user_id: string;
  title: string;
  content: string;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

function mapNeonNote(row: NeonNoteRecord): PortalNote {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    completed: Boolean(row.completed),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapLocalNote(row: StoredNoteRow): PortalNote {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    completed: row.completed,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listNotesByUserId(userId: string): Promise<PortalNote[]> {
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonNoteRecord>(
        `SELECT id, user_id, title, content, completed, created_at, updated_at
         FROM portal_notes
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId],
      );
      return rows.map(mapNeonNote);
    }

    const store = await readLocalStore();
    return store.notes
      .filter((note) => note.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(mapLocalNote);
  } catch (error) {
    console.error('listNotesByUserId failed:', error);
    throw new Error('No se pudieron cargar las notas privadas.', { cause: error });
  }
}

export async function createNoteForUser(
  userId: string,
  input: { title: string; content: string },
): Promise<PortalNote> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonNoteRecord>(
        `INSERT INTO portal_notes (id, user_id, title, content, completed, created_at, updated_at)
         VALUES ($1, $2, $3, $4, FALSE, $5, $5)
         RETURNING id, user_id, title, content, completed, created_at, updated_at`,
        [id, userId, input.title, input.content, now],
      );
      if (!rows[0]) {
        throw new Error('Note insert returned no rows.');
      }
      return mapNeonNote(rows[0]);
    }

    return await mutateLocalStore((store) => {
      const created: StoredNoteRow = {
        id,
        userId,
        title: input.title,
        content: input.content,
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      store.notes.unshift(created);
      return mapLocalNote(created);
    });
  } catch (error) {
    console.error('createNoteForUser failed:', error);
    throw new Error('No se pudo guardar la nota privada.', { cause: error });
  }
}

export async function toggleNoteForUser(
  userId: string,
  noteId: string,
): Promise<PortalNote | null> {
  const now = new Date().toISOString();
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<NeonNoteRecord>(
        `UPDATE portal_notes
         SET completed = NOT completed, updated_at = $3
         WHERE id = $1 AND user_id = $2
         RETURNING id, user_id, title, content, completed, created_at, updated_at`,
        [noteId, userId, now],
      );
      return rows[0] ? mapNeonNote(rows[0]) : null;
    }

    return await mutateLocalStore((store) => {
      const note = store.notes.find((n) => n.id === noteId && n.userId === userId);
      if (!note) return null;
      note.completed = !note.completed;
      note.updatedAt = now;
      return mapLocalNote(note);
    });
  } catch (error) {
    console.error('toggleNoteForUser failed:', error);
    throw new Error('No se pudo actualizar el estado de la nota.', { cause: error });
  }
}

export async function deleteNoteForUser(userId: string, noteId: string): Promise<boolean> {
  try {
    if (isNeonConfigured()) {
      await ensureNeonSchema();
      const rows = await queryNeon<{ id: string }>(
        `DELETE FROM portal_notes
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [noteId, userId],
      );
      return rows.length > 0;
    }

    return await mutateLocalStore((store) => {
      const index = store.notes.findIndex((n) => n.id === noteId && n.userId === userId);
      if (index === -1) return false;
      store.notes.splice(index, 1);
      return true;
    });
  } catch (error) {
    console.error('deleteNoteForUser failed:', error);
    throw new Error('No se pudo eliminar la nota privada.', { cause: error });
  }
}
