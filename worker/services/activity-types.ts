import type { ActivityTypeDto, RouteTypeDto } from '../../shared/types';
import type { activityTypes, routeTypes } from '../db/schema';

export const toRouteTypeDto = (r: typeof routeTypes.$inferSelect): RouteTypeDto => ({
  id: r.id,
  name: r.name,
  points: r.points,
  perRoutes: r.perRoutes,
  archived: r.archived === 1,
});

/** `routes` must already be the ones to show (state passes the non-archived ones). */
export function toActivityTypeDto(
  t: typeof activityTypes.$inferSelect,
  routes: (typeof routeTypes.$inferSelect)[],
): ActivityTypeDto {
  return {
    id: t.id,
    key: t.key,
    name: t.name,
    emoji: t.emoji,
    kind: t.kind as 'flat' | 'routes',
    points: t.points,
    routes: routes.filter((r) => r.activityTypeId === t.id).map(toRouteTypeDto),
  };
}
