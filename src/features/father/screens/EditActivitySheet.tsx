import { useRef, useState } from 'react';
import { isRealDate, toIsoDate } from '../../../../shared/dates';
import { activityPoints } from '../../../../shared/points';
import type { ActivityDetails, ActivityDto, ActivityTypeDto, RouteSnapshot } from '../../../../shared/types';
import { Button } from '../../../components/Button';
import { Sheet, SheetFooter } from '../../../components/Sheet';
import { Stepper } from '../../../components/Stepper';
import { useToast } from '../../../components/toast-context';
import { useNow } from '../../../lib/useNow';
import { ConfirmDialog } from '../ConfirmDialog';
import { useFather } from '../FatherProvider';
import { fatherStyles as styles } from '../FatherScreen';
import { useFatherAction } from '../useFatherAction';

const GONE = { not_found: 'It is already gone.' };

/** The climbed routes with the rates of that day, then today's other route types at 0. The server counts the same way. */
function editableRoutes(details: ActivityDetails, type: ActivityTypeDto | null): RouteSnapshot[] {
  if (details.kind === 'flat') return [];
  const climbed = new Set(details.routes.map((r) => r.routeTypeId));
  const others = (type?.routes ?? [])
    .filter((r) => !climbed.has(r.id))
    .map((r) => ({ routeTypeId: r.id, name: r.name, points: r.points, perRoutes: r.perRoutes, count: 0 }));
  return [...details.routes, ...others];
}

export interface EditActivitySheetProps {
  activity: ActivityDto;
  /** Its activity type as it is now, for route types she had not climbed that day. */
  type: ActivityTypeDto | null;
  onClose: () => void;
}

export function EditActivitySheet({ activity, type, onClose }: EditActivitySheetProps) {
  const { call } = useFather();
  const toast = useToast();
  const today = toIsoDate(useNow());
  const path = `/api/father/activities/${activity.id}`;

  const [date, setDate] = useState(activity.date);
  // Taken once: a refetch behind the sheet must not change what he is editing.
  const [original] = useState(() => editableRoutes(activity.details, type));
  const [routes, setRoutes] = useState(original);
  const [deleting, setDeleting] = useState(false);
  // A try whose answer got lost may have changed the server: once sent, the counts go with every later try.
  const sentRoutes = useRef(false);

  const flat = activity.details.kind === 'flat';
  const routesChanged = routes.some((r, i) => r.count !== original[i]!.count);
  const points = routesChanged ? activityPoints({ kind: 'routes', routes }) : activity.points;
  const dateOk = isRealDate(date) && (date <= today || date === activity.date);
  const routesOk = flat || routes.some((r) => r.count > 0);

  const save = useFatherAction(
    () => {
      if (routesChanged) sentRoutes.current = true;
      return call(path, {
        method: 'PUT',
        body: {
          date,
          ...(sentRoutes.current && {
            routes: routes.filter((r) => r.count > 0).map((r) => ({ routeTypeId: r.routeTypeId, count: r.count })),
          }),
        },
      });
    },
    () => {
      onClose();
      toast.success('Saved!');
    },
    GONE,
  );
  const remove = useFatherAction(
    () => call(path, { method: 'DELETE' }),
    () => {
      onClose();
      toast.success('Deleted');
    },
  );

  const setCount = (index: number, count: number) => {
    if (!save.busy) setRoutes((all) => all.map((r, i) => (i === index ? { ...r, count } : r)));
  };

  return (
    <Sheet open title={`${activity.emoji} ${activity.name}`} busy={save.busy} onClose={onClose}>
      <label className={styles.field}>
        Day
        <input type="date" value={date} max={today} readOnly={save.busy} onChange={(e) => setDate(e.target.value)} />
      </label>
      {!dateOk && <p>Choose today or a day before.</p>}
      {routes.length > 0 && (
        <ul className={styles.list}>
          {routes.map((r, index) => (
            <li key={r.routeTypeId} className={styles.line}>
              <div>
                <p className={styles.strong}>{r.name}</p>
                <p className={styles.secondary}>
                  {r.perRoutes} = {r.points} ⭐
                </p>
              </div>
              <Stepper label={`${r.name} routes`} value={r.count} onChange={(count) => setCount(index, count)} />
            </li>
          ))}
        </ul>
      )}
      {!routesOk && <p>Add at least one route, or delete the activity.</p>}
      <SheetFooter>
        <p className={styles.total}>= {points} ⭐</p>
        <div className={styles.actions}>
          <Button variant="danger" size="md" icon="🗑️" disabled={save.busy} onClick={() => setDeleting(true)}>
            Delete
          </Button>
          <Button variant="father" size="md" loading={save.busy} disabled={!dateOk || !routesOk} onClick={save.start}>
            Save
          </Button>
        </div>
      </SheetFooter>
      {deleting && (
        <ConfirmDialog
          title="Delete this activity?"
          confirmLabel="Delete"
          variant="danger"
          busy={remove.busy}
          onConfirm={remove.start}
          onCancel={() => setDeleting(false)}
        >
          Kaya will lose {activity.points} ⭐.
        </ConfirmDialog>
      )}
    </Sheet>
  );
}
