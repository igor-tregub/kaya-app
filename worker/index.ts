import { Hono } from 'hono';
import type { Env } from './env';
import { accessMiddleware } from './middleware/access';

export const app = new Hono<{ Bindings: Env }>();

// Order matters: Hono runs handlers in registration order. Health is the only
// open route, so it comes first; the access check then guards every other
// /api path, including ones no route handles. Register all routes after it.
app.get('/api/health', (c) => c.json({ ok: true }));
app.use('/api/*', accessMiddleware());

// A full-page visit makes Cloudflare Access show its login, then lands on the app.
app.get('/api/signin', (c) => c.redirect('/', 302));

export default app;
