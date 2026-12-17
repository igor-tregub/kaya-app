import { sql } from 'drizzle-orm';
import { activities } from '../db/schema';
import { CHILD_ID } from './context';

/** All points of her activities, as part of a bigger statement. The balance is this minus `children.spentPoints`. */
export const earnedPoints = (familyId: string) =>
  sql`(select coalesce(sum(${activities.points}), 0) from ${activities} where ${activities.familyId} = ${familyId} and ${activities.childId} = ${CHILD_ID})`;
