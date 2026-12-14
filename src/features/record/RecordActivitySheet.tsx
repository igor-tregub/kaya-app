import { useEffect, useRef, useState } from 'react';
import { formatActivityDate, recentDateOptions } from '../../../shared/dates';
import { activityPoints } from '../../../shared/points';
import type { ActivityDto, ActivityTypeDto, RouteSnapshot } from '../../../shared/types';
import { Button } from '../../components/Button';
import { ChoiceChips } from '../../components/ChoiceChips';
import { IconTile } from '../../components/IconTile';
import { Sheet, SheetFooter } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { useToast } from '../../components/toast-context';
import { ApiError, OfflineError, SignInError } from '../../lib/api';
import { useNow } from '../../lib/useNow';
import { useRecordActivity } from '../../state/useAppState';
import styles from './RecordActivitySheet.module.css';

export interface RecordActivitySheetProps {
  open: boolean;
  /** The activity types and their route types from the app state; nothing is hard-coded here. */
  activityTypes: ActivityTypeDto[];
  /** The balance now, handed back to `onSaved` so the bonus quiz knows what it was before. */
  balance: number;
  onClose: () => void;
  onSaved: (activity: ActivityDto, balanceBefore: number) => void;
}

type Counts = Record<string, number>;
type CountedRoute = { routeTypeId: string; count: number };

const TRY_AGAIN = 'Try again 🔄';

/** Closed sheets render nothing, so every opening starts fresh with a new clientId. */
export function RecordActivitySheet(props: RecordActivitySheetProps) {
  if (!props.open) return null;
  return <OpenSheet {...props} />;
}

function OpenSheet({ activityTypes, balance, onClose, onSaved }: RecordActivitySheetProps) {
  const toast = useToast();
  const record = useRecordActivity();
  const now = useNow();

  const [typeId, setTypeId] = useState<string | null>(null);
  // The calendar date she picked. It never follows "Today" past midnight; only the chip labels do.
  const [date, setDate] = useState(() => recentDateOptions(new Date())[0].value);
  const [counts, setCounts] = useState<Counts>({});
  const [saving, setSaving] = useState(false);

  const type = activityTypes.find((t) => t.id === typeId) ?? null;
  const routeTypes = type?.routes.filter((r) => !r.archived) ?? [];

  const clientId = useRef(crypto.randomUUID());
  // What the last failed attempt sent, and whether the server definitely answered (so nothing was saved).
  const lastFailure = useRef<{ key: string; definite: boolean } | null>(null);
  // Once any attempt with this id ended without an answer, the server may hold it: the id never changes again.
  const idMayExist = useRef(false);
  const sending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const counted: CountedRoute[] = routeTypes
    .filter((r) => (counts[r.id] ?? 0) > 0)
    .map((r) => ({ routeTypeId: r.id, count: counts[r.id] }));
  const total = activityPoints({
    kind: 'routes',
    routes: routeTypes.map(
      (r): RouteSnapshot => ({
        routeTypeId: r.id,
        name: r.name,
        points: r.points,
        perRoutes: r.perRoutes,
        count: counts[r.id] ?? 0,
      }),
    ),
  });

  const dateOptions = recentDateOptions(now);
  if (!dateOptions.some((o) => o.value === date)) {
    // Chosen a week ago, and the window moved on at midnight: keep it selectable.
    dateOptions.push({ value: date, label: formatActivityDate(date, now) });
  }

  // Keyboard and screen-reader users land on the new step instead of a removed button.
  const stepRef = useRef<HTMLDivElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else stepRef.current?.focus();
  }, [typeId]);

  function choose(id: string) {
    if (id !== typeId) setCounts({});
    setTypeId(id);
  }

  async function save() {
    if (!type || sending.current) return;
    if (type.kind === 'routes' && counted.length === 0) return;
    const routes = type.kind === 'routes' ? counted : undefined;
    const key = JSON.stringify([type.id, date, routes ?? null]);
    const failed = lastFailure.current;
    // A new request body may reuse an id only if the old body could have been stored under it.
    if (failed && failed.key !== key && failed.definite && !idMayExist.current) {
      clientId.current = crypto.randomUUID();
    }

    sending.current = true;
    setSaving(true);
    try {
      const activity = await record.mutateAsync({
        clientId: clientId.current,
        activityTypeId: type.id,
        date,
        ...(routes ? { routes } : {}),
      });
      lastFailure.current = null;
      if (!sameAsSent(activity, type.id, date, routes)) {
        toast.attention('It was already saved. Ask Dad to change it.');
        if (mounted.current) onClose();
        return;
      }
      toast.success(activity.points > 0 ? `Saved! ⭐ +${activity.points}` : 'Saved! ⭐');
      if (mounted.current) onSaved(activity, balance);
    } catch (error) {
      const definite = error instanceof ApiError && error.status >= 400;
      lastFailure.current = { key, definite };
      if (!definite) idMayExist.current = true;
      // The sign-in screen replaces everything; a closed sheet has nobody to retry.
      if (mounted.current && !(error instanceof SignInError)) {
        toast.attention(error instanceof OfflineError ? 'No internet.' : 'Something went wrong.', {
          label: TRY_AGAIN,
          onClick: () => void saveRef.current(),
        });
      }
    } finally {
      sending.current = false;
      if (mounted.current) setSaving(false);
    }
  }
  // The toast's Try again must send what is on screen now, not what was there when it failed.
  const saveRef = useRef(save);
  saveRef.current = save;

  const canSave = type !== null && (type.kind === 'flat' || counted.length > 0);

  return (
    <Sheet open title={type ? `${type.emoji} ${type.name}` : 'Add activity'} onClose={onClose}>
      <div ref={stepRef} tabIndex={-1} className={styles.step}>
        {!type ? (
          <div className={styles.tiles}>
            {activityTypes.map((t) => (
              <IconTile key={t.id} emoji={t.emoji} label={t.name} onClick={() => choose(t.id)} />
            ))}
          </div>
        ) : (
          <>
            <div className={styles.back}>
              <Button variant="secondary" size="md" icon="←" onClick={() => setTypeId(null)}>
                Back
              </Button>
            </div>
            <ChoiceChips label="Which day?" options={dateOptions} value={date} onChange={setDate} />
            {type.kind === 'routes' && (
              <ul className={styles.routes}>
                {routeTypes.map((r) => (
                  <li key={r.id} className={styles.route}>
                    <div className={styles.routeName}>
                      <span className={styles.name} aria-hidden="true">
                        {r.name}
                      </span>
                      <span className={styles.value} aria-hidden="true">
                        {r.perRoutes} = {r.points} ⭐
                      </span>
                    </div>
                    <Stepper
                      label={`${r.name} routes`}
                      value={counts[r.id] ?? 0}
                      onChange={(count) => setCounts((c) => ({ ...c, [r.id]: count }))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      {canSave && (
        <SheetFooter>
          {type.kind === 'routes' ? (
            <p className={styles.total} data-testid="live-total">
              = {total} ⭐
            </p>
          ) : (
            <span />
          )}
          <Button icon="💾" loading={saving} onClick={() => void save()}>
            Save
          </Button>
        </SheetFooter>
      )}
    </Sheet>
  );
}

/** Whether the server's record is the one just sent (a replayed clientId returns the older record). */
function sameAsSent(activity: ActivityDto, typeId: string, date: string, routes: CountedRoute[] | undefined): boolean {
  if (activity.activityTypeId !== typeId || activity.date !== date) return false;
  if (!routes) return true;
  if (activity.details.kind !== 'routes') return false;
  const stored = activity.details.routes.filter((r) => r.count > 0);
  return (
    stored.length === routes.length &&
    routes.every((r) => stored.find((s) => s.routeTypeId === r.routeTypeId)?.count === r.count)
  );
}
