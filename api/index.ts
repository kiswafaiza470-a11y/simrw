import { createExpressApp } from '../server/app';

const app = createExpressApp();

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
  } catch (err) {
    console.warn('[Vercel API URL Normalize Warning]:', err);
  }

  return app(req, res);
}
