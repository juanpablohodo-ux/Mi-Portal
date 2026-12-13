import { Router, type Response } from 'express';
import { validateNoteInput, validateProfileUpdateInput } from '../auth/validation.ts';
import {
  createNoteForUser,
  deleteNoteForUser,
  listNotesByUserId,
  toggleNoteForUser,
} from '../data/notesRepository.ts';
import { toPublicUser, updateUserName } from '../data/usersRepository.ts';
import {
  requireAuth,
  requireCsrf,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const portalRouter = Router();

portalRouter.use(requireAuth);

portalRouter.patch(
  '/profile',
  requireCsrf,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const validation = validateProfileUpdateInput(req.body);
    if (!validation.ok || !validation.data) {
      res.status(400).json({
        error: validation.error ?? 'El nombre ingresado no es válido.',
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    try {
      const updated = await updateUserName(req.authUser!.id, validation.data.name);
      if (!updated) {
        res.status(404).json({ error: 'No se encontró tu cuenta.' });
        return;
      }

      res.status(200).json({ user: toPublicUser(updated) });
    } catch (error) {
      console.error('Update profile route error:', error);
      res.status(500).json({ error: 'No se pudo actualizar tu nombre en el servidor.' });
    }
  },
);

portalRouter.get('/notes', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const notes = await listNotesByUserId(req.authUser!.id);
    res.status(200).json({ notes });
  } catch (error) {
    console.error('List notes route error:', error);
    res.status(500).json({ error: 'No se pudieron cargar tus notas privadas.' });
  }
});

portalRouter.post(
  '/notes',
  requireCsrf,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const validation = validateNoteInput(req.body);
    if (!validation.ok || !validation.data) {
      res.status(400).json({
        error: validation.error ?? 'Revisa los datos de la nota.',
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    try {
      const note = await createNoteForUser(req.authUser!.id, validation.data);
      res.status(201).json({ note });
    } catch (error) {
      console.error('Create note route error:', error);
      res.status(500).json({ error: 'No se pudo guardar la nota privada.' });
    }
  },
);

portalRouter.patch(
  '/notes/:id',
  requireCsrf,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const noteId = String(req.params['id'] ?? '');
    if (!UUID_REGEX.test(noteId)) {
      res.status(400).json({ error: 'Identificador de nota inválido.' });
      return;
    }

    try {
      const updated = await toggleNoteForUser(req.authUser!.id, noteId);
      if (!updated) {
        res.status(404).json({ error: 'No se encontró la nota solicitada.' });
        return;
      }
      res.status(200).json({ note: updated });
    } catch (error) {
      console.error('Toggle note route error:', error);
      res.status(500).json({ error: 'No se pudo actualizar la nota.' });
    }
  },
);

portalRouter.delete(
  '/notes/:id',
  requireCsrf,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const noteId = String(req.params['id'] ?? '');
    if (!UUID_REGEX.test(noteId)) {
      res.status(400).json({ error: 'Identificador de nota inválido.' });
      return;
    }

    try {
      const deleted = await deleteNoteForUser(req.authUser!.id, noteId);
      if (!deleted) {
        res.status(404).json({ error: 'No se encontró la nota para eliminar.' });
        return;
      }
      res.status(200).json({ ok: true });
    } catch (error) {
      console.error('Delete note route error:', error);
      res.status(500).json({ error: 'No se pudo eliminar la nota.' });
    }
  },
);
