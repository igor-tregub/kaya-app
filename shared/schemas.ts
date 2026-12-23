import { z } from 'zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const routes = z
  .array(z.object({ routeTypeId: z.string().min(1), count: z.number().int().min(0).max(30) }))
  .max(50)
  .refine((rs) => new Set(rs.map((r) => r.routeTypeId)).size === rs.length, {
    message: 'Each route type may be listed only once',
  });

export const createActivitySchema = z.object({
  clientId: z.uuid(),
  activityTypeId: z.string().min(1),
  date,
  routes: routes.optional(),
});

export const updateActivitySchema = z.object({
  date: date.optional(),
  routes: routes.optional(),
});

/** The most points a goal can cost and Dad can give. */
export const MAX_POINTS = 10_000;

/** Dad sets her points: from the number he was shown (it can be below zero) to a new one. */
export const setPointsSchema = z.object({
  from: z.number().int(),
  to: z.number().int().min(0).max(MAX_POINTS),
});

export const goalSchema = z.object({
  name: z.string().trim().min(1).max(60),
  cost: z.number().int().min(1).max(MAX_POINTS),
});

export const routeTypeSchema = z.object({
  name: z.string().trim().min(1).max(20),
  points: z.number().int().min(1).max(10),
  perRoutes: z.number().int().min(1).max(10),
});

export const flatPointsSchema = z.object({ points: z.number().int().min(0).max(20) });

export const pinSchema = z.object({ pin: z.string().regex(/^\d{4}$/) });

/** Body for creating or editing a route type; an edit may not move it to another activity type. */
export const routeTypeBodySchema = routeTypeSchema.extend({ activityTypeId: z.string().min(1) });

/** `at`: when she answered, for an answer that waited on the device. */
export const quizAnswerSchema = z.object({ wordId: z.string().min(1), correct: z.boolean(), at: z.number().int().min(0).optional() });

export const dailyCompleteSchema = z.object({ date: z.string() });
