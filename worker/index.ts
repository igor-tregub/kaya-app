import { Hono } from 'hono';
import type { AppEnv } from './env';
import { clockMiddleware } from './lib/clock';
import { accessMiddleware } from './middleware/access';
import { activitiesRoute } from './routes/activities';
import { characterRoute } from './routes/character';
import { fatherActivities } from './routes/father-activities';
import { fatherSession } from './routes/father-session';
import { goalRoute } from './routes/goal';
import { pointsRoute } from './routes/points';
import { quizRoute } from './routes/quiz';
import { activityTypesRoute, routeTypesRoute } from './routes/rules';
import { stateRoute } from './routes/state';
import { treeRoute } from './routes/tree';

export const app = new Hono<AppEnv>();

app.use('*', clockMiddleware);

// Order matters: Hono runs handlers in registration order. Health is the only
// open route, so it comes first; the access check then guards every other
// /api path, including ones no route handles. Register all routes after it.
app.get('/api/health', (c) => c.json({ ok: true }));
app.use('/api/*', accessMiddleware());

// A full-page visit makes Cloudflare Access show its login, then lands on the app.
app.get('/api/signin', (c) => c.redirect('/', 302));

app.route('/api/state', stateRoute);
app.route('/api/activities', activitiesRoute);
app.route('/api/quiz', quizRoute);
app.route('/api/tree', treeRoute);
app.route('/api/character', characterRoute);
app.route('/api/father', fatherSession);
app.route('/api/father/activities', fatherActivities);
app.route('/api/father/goal', goalRoute);
app.route('/api/father/points', pointsRoute);
app.route('/api/father/activity-types', activityTypesRoute);
app.route('/api/father/route-types', routeTypesRoute);

export default app;
