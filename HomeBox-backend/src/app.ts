import express from 'express';
import cors from 'cors';
import type { DatabaseSync } from 'node:sqlite';
import { authRoutes } from './auth.ts';
import { apartmentRoutes } from './apartment.ts';
import { itemRoutes } from './items.ts';
import { handleError, notFound } from './http.ts';
import { docsRoutes } from './docs.ts';
import { FileStorage } from './storage.ts';
import { fileURLToPath } from 'node:url';
import { documentRoutes } from './documents.ts';
import { dashboardRoutes } from './dashboard.ts';
import { resolve, extname } from 'node:path';

export function createApp(db: DatabaseSync, secret: string, origin = 'http://localhost:5173',
  storage = new FileStorage(fileURLToPath(new URL('../data/uploads', import.meta.url))),
  staticDirectory?: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin }));
  app.use(docsRoutes());
  app.use(express.json({ limit: '32kb' }));
  const api = express.Router();
  const { router: auth, requireUser } = authRoutes(db, secret);

  api.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  api.use(auth);
  // Всё ниже доступно только после проверки токена.
  api.use(requireUser, apartmentRoutes(db), itemRoutes(db, storage), documentRoutes(db, storage), dashboardRoutes(db));
  app.use('/api/v1', api);
  // В Docker готовый React-сайт и API обслуживаются одним Express-процессом.
  if (staticDirectory) {
    const directory = resolve(staticDirectory);
    app.use(express.static(directory, { index: false }));
    app.get('/{*path}', (req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/') || extname(req.path) || !req.accepts('html')) {
        next(); return;
      }
      res.sendFile(resolve(directory, 'index.html'));
    });
  }
  app.use(() => { throw notFound('Маршрут не найден'); });
  app.use(handleError);
  return app;
}
