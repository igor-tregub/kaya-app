import type { ActivityDto } from '../../../shared/types';

/** "English", or "Climbing: 2× Frog, 1× 4b" (route types she did not climb are left out). */
export function describeActivity(a: ActivityDto): string {
  if (a.details.kind === 'flat') return a.name;
  const routes = a.details.routes.filter((r) => r.count > 0).map((r) => `${r.count}× ${r.name}`);
  return routes.length > 0 ? `${a.name}: ${routes.join(', ')}` : a.name;
}
