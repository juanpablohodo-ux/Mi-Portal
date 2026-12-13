import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { authRouter } from './routes/authRoutes.ts';
import { portalRouter } from './routes/portalRoutes.ts';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  app.use('/api/auth', authRouter);
  app.use('/api/portal', portalRouter);

  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ruta de API no encontrada.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({
      error: 'Ocurrió un error interno en el servidor.',
    });
  });

  return app;
}
