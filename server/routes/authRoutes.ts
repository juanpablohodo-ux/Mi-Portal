import { Router, type Request, type Response } from 'express';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import {
  clearSessionCookie,
  createSessionToken,
  extractSessionToken,
  setSessionCookie,
  verifySessionToken,
} from '../auth/session.ts';
import { validateLoginInput, validateRegistrationInput } from '../auth/validation.ts';
import {
  createUser,
  findUserByEmail,
  findUserById,
  toPublicUser,
  updateLastLogin,
} from '../data/usersRepository.ts';
import { requireCsrf } from '../middleware/requireAuth.ts';

// Hash ficticio precalculado para igualar tiempos cuando el correo no existe
const DUMMY_PASSWORD_HASH =
  '0123456789abcdef0123456789abcdef:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

export const authRouter = Router();

authRouter.post('/register', requireCsrf, async (req: Request, res: Response): Promise<void> => {
  const validation = validateRegistrationInput(req.body);
  if (!validation.ok || !validation.data) {
    res.status(400).json({
      error: validation.error ?? 'Datos de registro inválidos.',
      fieldErrors: validation.fieldErrors,
    });
    return;
  }

  const { name, email, password } = validation.data;

  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error: 'Ya existe una cuenta registrada con este correo electrónico.',
        fieldErrors: { email: 'Este correo electrónico ya está en uso.' },
      });
      return;
    }

    const passwordHash = hashPassword(password);
    const createdUser = await createUser({ name, email, passwordHash });
    const sessionToken = createSessionToken(createdUser.id);
    setSessionCookie(res, sessionToken);

    res.status(201).json({
      user: toPublicUser(createdUser),
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_EMAIL') {
      res.status(409).json({
        error: 'Ya existe una cuenta registrada con este correo electrónico.',
        fieldErrors: { email: 'Este correo electrónico ya está en uso.' },
      });
      return;
    }
    console.error('Register route error:', error);
    res.status(500).json({
      error: 'No pudimos completar el registro en este momento. Inténtalo de nuevo.',
    });
  }
});

authRouter.post('/login', requireCsrf, async (req: Request, res: Response): Promise<void> => {
  const validation = validateLoginInput(req.body);
  if (!validation.ok || !validation.data) {
    res.status(400).json({
      error: validation.error ?? 'Credenciales inválidas.',
      fieldErrors: validation.fieldErrors,
    });
    return;
  }

  const { email, password } = validation.data;

  try {
    const user = await findUserByEmail(email);
    if (!user) {
      verifyPassword(password, DUMMY_PASSWORD_HASH);
      res.status(401).json({
        error: 'Correo electrónico o contraseña incorrectos.',
      });
      return;
    }

    const validPassword = verifyPassword(password, user.passwordHash);
    if (!validPassword) {
      res.status(401).json({
        error: 'Correo electrónico o contraseña incorrectos.',
      });
      return;
    }

    const updated = (await updateLastLogin(user.id)) ?? user;
    const sessionToken = createSessionToken(updated.id);
    setSessionCookie(res, sessionToken);

    res.status(200).json({
      user: toPublicUser(updated),
    });
  } catch (error) {
    console.error('Login route error:', error);
    res.status(500).json({
      error: 'Ocurrió un problema al iniciar sesión. Inténtalo nuevamente.',
    });
  }
});

authRouter.post('/logout', requireCsrf, (_req: Request, res: Response): void => {
  clearSessionCookie(res);
  res.status(200).json({ ok: true });
});

authRouter.get('/me', async (req: Request, res: Response): Promise<void> => {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'No hay una sesión activa.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'La sesión expiró o no es válida.' });
    return;
  }

  try {
    const user = await findUserById(payload.sub);
    if (!user) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'La cuenta asociada ya no existe.' });
      return;
    }

    res.status(200).json({ user: toPublicUser(user) });
  } catch (error) {
    console.error('Session check route error:', error);
    res.status(500).json({ error: 'No se pudo comprobar la sesión en el servidor.' });
  }
});
