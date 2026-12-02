import { createExpressApp } from '../server/app.js';

let cachedApp: ReturnType<typeof createExpressApp> | null = null;

function getApp() {
  if (!cachedApp) {
    cachedApp = createExpressApp();
  }
  return cachedApp;
}

export default function handler(req: any, res: any) {
  try {
    const rawUrl = String(req.url || '/');
    const parsed = new URL(rawUrl, 'http://localhost');
    const pathParam = parsed.searchParams.get('__path');

    if (pathParam !== null) {
      parsed.searchParams.delete('__path');
      const normalizedPath = `/api/${pathParam.replace(/^\/+/, '')}`;
      const qs = parsed.searchParams.toString();
      req.url = qs ? `${normalizedPath}?${qs}` : normalizedPath;
    } else if (!parsed.pathname.startsWith('/api')) {
      const suffix = parsed.pathname.startsWith('/') ? parsed.pathname : `/${parsed.pathname}`;
      const qs = parsed.searchParams.toString();
      req.url = qs ? `/api${suffix}?${qs}` : `/api${suffix}`;
    }

    const app = getApp();
    return app(req, res);
  } catch (err: any) {
    console.error('[Vercel Serverless Fatal Error]:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          success: false,
          code: 'SERVERLESS_INIT_FAILED',
          message: err?.message || 'Gagal menginisialisasi server API serverless.',
        })
      );
    }
  }
}
