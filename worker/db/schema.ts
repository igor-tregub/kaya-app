import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const families = sqliteTable('families', {
  id: text('id').primaryKey(),
  pinHash: text('pin_hash'),
  pinSalt: text('pin_salt'),
  failedPinCount: integer('failed_pin_count').notNull().default(0),
  lockedUntil: integer('locked_until'), // epoch ms
});

export const children = sqliteTable('children', {
  id: text('id').primaryKey(),
  familyId: text('family_id').notNull(),
  name: text('name').notNull().default(''),
  characterJson: text('character_json').notNull(),
  treeJson: text('tree_json').notNull(),
  spentPoints: integer('spent_points').notNull().default(0),
  lastDailyQuizDate: text('last_daily_quiz_date'),
});

export const activityTypes = sqliteTable('activity_types', {
  id: text('id').primaryKey(),
  familyId: text('family_id').notNull(),
  key: text('key').notNull(), // 'english' | 'climbing'
  name: text('name').notNull(),
  kind: text('kind').notNull(), // 'flat' | 'routes'
  emoji: text('emoji').notNull(),
  points: integer('points'), // flat only
  sort: integer('sort').notNull(),
});

export const routeTypes = sqliteTable('route_types', {
  id: text('id').primaryKey(),
  familyId: text('family_id').notNull(),
  activityTypeId: text('activity_type_id').notNull(),
  name: text('name').notNull(),
  points: integer('points').notNull(),
  perRoutes: integer('per_routes').notNull(),
  sort: integer('sort').notNull(),
  archived: integer('archived').notNull().default(0),
});

export const activities = sqliteTable(
  'activities',
  {
    id: text('id').primaryKey(),
    familyId: text('family_id').notNull(),
    childId: text('child_id').notNull(),
    clientId: text('client_id').notNull(),
    activityTypeId: text('activity_type_id').notNull(),
    date: text('date').notNull(), // YYYY-MM-DD
    points: integer('points').notNull(),
    detailsJson: text('details_json').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('activities_child_client_unique').on(t.childId, t.clientId),
    index('activities_child_date_idx').on(t.childId, sql`${t.date} desc`, sql`${t.createdAt} desc`),
  ],
);

// Only the active goal exists; redeeming deletes it.
export const goals = sqliteTable(
  'goals',
  {
    id: text('id').primaryKey(),
    familyId: text('family_id').notNull(),
    childId: text('child_id').notNull(),
    name: text('name').notNull(),
    cost: integer('cost').notNull(),
  },
  (t) => [uniqueIndex('goals_child_unique').on(t.childId)],
);

export const fatherSessions = sqliteTable('father_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  familyId: text('family_id').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export const wordProgress = sqliteTable(
  'word_progress',
  {
    familyId: text('family_id').notNull(),
    childId: text('child_id').notNull(),
    wordId: text('word_id').notNull(),
    streak: integer('streak').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    wrongCount: integer('wrong_count').notNull().default(0),
    masteredAt: integer('mastered_at'),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.childId, t.wordId] })],
);
