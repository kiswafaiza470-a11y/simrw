import http from 'http';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRouter from './server/routes/api';
import { realtimeBroker } from './server/realtime';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Mount API router
  app.use('/api', apiRouter);

  // Health check
  app.get('/api/health', (req, res) => {
    const supabaseConfigured = Boolean(
      (process.env.SUPABASE_URL || '').trim() &&
        (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
    );
    res.json({
      status: 'ok',
      realtimeClients: realtimeBroker.getConnectedCount(),
      database: {
        sqlite: 'connected',
        supabaseConfigured,
        mode: supabaseConfigured ? 'sqlite+supabase-sync' : 'sqlite-local',
      },
      timestamp: new Date().toISOString(),
    });
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    // Mount Vite middlewares for development
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  realtimeBroker.attach(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SIM-RW Terpadu Server + WebSocket Realtime running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
