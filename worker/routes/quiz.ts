import { and, eq, isNull, lt, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { utcDayOffset } from '../../shared/dates';
import { applyAnswer, type WordProgress } from '../../shared/quiz';
import { dailyCompleteSchema, quizAnswerSchema } from '../../shared/schemas';
import words from '../../shared/words.json';
import { getDb } from '../db/client';
import { children, wordProgress } from '../db/schema';
import type { AppEnv, Env } from '../env';
import { parseBody } from '../lib/body';
import { CHILD_ID } from '../services/context';

export const quizRoute = new Hono<AppEnv>();

const wordIds = new Set(words.map((w) => w.id));

const progressColumns = {
  wordId: wordProgress.wordId,
  streak: wordProgress.streak,
  correctCount: wordProgress.correctCount,
  wrongCount: wordProgress.wrongCount,
  masteredAt: wordProgress.masteredAt,
};
const ownProgress = (env: Env) => and(eq(wordProgress.familyId, env.FAMILY_ID), eq(wordProgress.childId, CHILD_ID));

quizRoute.get('/progress', async (c) =>
  c.json<WordProgress[]>(await getDb(c.env).select(progressColumns).from(wordProgress).where(ownProgress(c.env))),
);

quizRoute.post('/answers', async (c) => {
  const body = await parseBody(c, quizAnswerSchema);
  if (!body.ok) return body.response;
  const { wordId, correct, at } = body.data;
  if (!wordIds.has(wordId)) return c.json({ error: 'unknown_word' }, 400);

  const db = getDb(c.env);
  const now = c.get('now')();
  // An answer that waited on the device counts at the time she gave it, never later than now.
  const time = at === undefined ? now : Math.min(at, now);
  const [stored] = await db
    .select({ ...progressColumns, updatedAt: wordProgress.updatedAt })
    .from(wordProgress)
    .where(and(ownProgress(c.env), eq(wordProgress.wordId, wordId)));
  const before = stored && { wordId: stored.wordId, streak: stored.streak, correctCount: stored.correctCount, wrongCount: stored.wrongCount, masteredAt: stored.masteredAt };
  // Sent again after its reply was lost: it is in already.
  if (before && at !== undefined && stored.updatedAt === time) return c.json(before);
  const after = applyAnswer(before, wordId, correct, time);
  const row = { ...after, updatedAt: time };
  await db
    .insert(wordProgress)
    .values({ familyId: c.env.FAMILY_ID, childId: CHILD_ID, ...row })
    .onConflictDoUpdate({ target: [wordProgress.childId, wordProgress.wordId], set: row });
  return c.json(after);
});

quizRoute.post('/daily-complete', async (c) => {
  const body = await parseBody(c, dailyCompleteSchema);
  if (!body.ok) return body.response;
  const { date } = body.data;
  // The same window as GET /api/state: the client's today, whatever its time zone.
  const offset = utcDayOffset(date, new Date(c.get('now')()));
  if (offset === null || offset < -1 || offset > 1) return c.json({ error: 'invalid_date' }, 400);

  // Only forward: yesterday's message, sent late, must not reopen today's quiz.
  await getDb(c.env)
    .update(children)
    .set({ lastDailyQuizDate: date })
    .where(
      and(
        eq(children.id, CHILD_ID),
        eq(children.familyId, c.env.FAMILY_ID),
        or(isNull(children.lastDailyQuizDate), lt(children.lastDailyQuizDate, date)),
      ),
    );
  return c.body(null, 204);
});
