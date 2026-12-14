import type { ActivityDetails, RouteSnapshot } from './types';

/** Whole points for one route line; the remainder is dropped. */
export function routeLinePoints(r: RouteSnapshot): number {
  return Math.floor((r.count * r.points) / r.perRoutes);
}

export function activityPoints(details: ActivityDetails): number {
  if (details.kind === 'flat') return details.points;
  return details.routes.reduce((sum, r) => sum + routeLinePoints(r), 0);
}
