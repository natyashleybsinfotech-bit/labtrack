import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { apiRouter } from './server/routes.js';
import { getDb } from './server/db.js';
import { ensureInitialSeed } from './server/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Initialize the configured database before accepting requests.
  const { initDatabase } = await import('./server/db.js');
  console.log('[LabTrack] Initializing database...');
  const dbStatus = await initDatabase();
  console.log(`[LabTrack] ${dbStatus.message}`);
  const seedResult = await ensureInitialSeed();
  console.log(`[LabTrack] Database ready. Seed status: ${seedResult.message}`);

  // Mount API Router
  app.use('/api', apiRouter);

  // Health check endpoint
  app.get('/health', (_req, res) => {
    res.json({ status: 'healthy', timestamp: new Date().toISOString() });
  });

  if (!isProd) {
    // Development mode with Vite middlewareMode
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {}
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[LabTrack] Server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[LabTrack] Fatal startup error:', err);
  process.exit(1);
});
