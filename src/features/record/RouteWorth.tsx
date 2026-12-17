import type { ReactNode } from 'react';
import type { RouteTypeDto } from '../../../shared/types';
import styles from './RecordActivitySheet.module.css';
import { RoutePicture } from './RoutePicture';

/** Up to this many she counts at a glance; above it the number is written. */
const COUNTABLE = 5;

function Amount({ count, picture }: { count: number; picture: ReactNode }) {
  return (
    <span className={styles.amount}>
      {count > COUNTABLE ? (
        <>
          {count} ×{picture}
        </>
      ) : (
        Array.from({ length: count }, (_, i) => <span key={i} className={styles.amount}>{picture}</span>)
      )}
    </span>
  );
}

/** What a route is worth, to be counted instead of read: three squirrels = one star. */
export function RouteWorth({ route, index }: { route: RouteTypeDto; index: number }) {
  return (
    <span className={styles.value} data-testid="route-worth">
      <Amount count={route.perRoutes} picture={<RoutePicture name={route.name} index={index} mini />} />
      =
      <Amount count={route.points} picture="⭐" />
    </span>
  );
}
