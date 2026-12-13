import type { NextFunction, Request, Response } from 'express';
import {
  extractSessionToken,
  verifyCsrfProtection,
  verifySessionToken,
} from '../auth/session.ts';
import type { StoredUserRow } from '../data/db.ts';
import { findUserById } from '../data/usersRepository.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUserRow;
}

export function requireCsrf(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  if (!verifyCsrfProtection(req)) {
    res.status(403).json({
      error: 'Solicitud rechazada por verificación de origen de seguridad.',
    });
    return;
  }

  next();
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Debes iniciar sesión para acceder al panel privado.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Tu sesión ha expirado o no es válida. Inicia sesión nuevamente.' });
    return;
  }

  try {
    const user = await findUserById(payload.sub);
    if (!user) {
      res.status(401).json({ error: 'No se encontró la cuenta asociada a esta sesión.' });
      return;
    }

    req.authUser = user;
    next();
  } catch (error) {
    console.error('Auth middleware lookup failed:', error);
    res.status(500).json({ error: 'No se pudo verificar tu sesión en el servidor.' });
  }
}
