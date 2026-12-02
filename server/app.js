import 'dotenv/config';
import express from 'express';
import apiRouter from './routes/api';
import { dbService } from './db';
import { realtimeBroker } from './realtime';
import { supabaseMirror } from './services/supabaseMirror';
export function createExpressApp() {
    const app = express();
    app.use(express.json({ limit: '5mb' }));
    // Health check (safe diagnostics, never exposes secrets)
    app.get('/api/health', (_req, res) => {
        const sbStatus = supabaseMirror.getStatus();
        const sqliteStatus = dbService.getSqliteStatus();
        const isHealthy = !(sbStatus.serverless && !sbStatus.configured);
        res.status(isHealthy ? 200 : 503).json({
            status: isHealthy ? 'ok' : 'degraded',
            runtime: sbStatus.serverless ? 'vercel-serverless' : 'node-server',
            realtimeClients: realtimeBroker.getConnectedCount(),
            database: {
                sqlite: sqliteStatus.connected ? 'connected' : 'disabled-in-serverless',
                supabaseConfigured: sbStatus.configured,
                missingEnvVars: sbStatus.missingEnvVars,
                mode: sbStatus.mode,
            },
            timestamp: new Date().toISOString(),
        });
    });
    // Mount API router
    app.use('/api', apiRouter);
    // Guaranteed JSON 404 for unknown /api/* endpoints (never return HTML/plain text for API calls)
    app.use('/api', (req, res) => {
        res.status(404).json({
            success: false,
            code: 'API_ROUTE_NOT_FOUND',
            message: `Endpoint API "${req.method} ${req.originalUrl || req.url}" tidak ditemukan.`,
        });
    });
    // Global JSON error handler for /api/* (handles malformed JSON bodies or unhandled Express errors cleanly)
    app.use((err, req, res, next) => {
        if (req.path.startsWith('/api') || req.originalUrl?.startsWith('/api')) {
            const status = typeof err?.status === 'number' && err.status >= 400 ? err.status : 500;
            const isSyntaxErr = err instanceof SyntaxError && 'body' in err;
            console.error('[API Error Handler]:', err?.message || err);
            return res.status(isSyntaxErr ? 400 : status).json({
                success: false,
                code: isSyntaxErr ? 'INVALID_JSON_BODY' : 'INTERNAL_SERVER_ERROR',
                message: isSyntaxErr
                    ? 'Format body permintaan JSON tidak valid.'
                    : err?.message || 'Terjadi kesalahan internal pada server API.',
            });
        }
        next(err);
    });
    return app;
}
