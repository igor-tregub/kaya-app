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
import type { RecordDraftRef } from './useRecordDraft';

export interface RecordActivitySheetProps {
  open: boolean;
  /** The activity types and their route types from the app state; nothing is hard-coded here. */
  activityTypes: ActivityTypeDto[];
  /** The balance now, handed back to `onSaved` so the bonus quiz knows what it was before. */
  balance: number;
  /** Kept by the parent: what an unanswered save left behind (see useRecordDraft). */
  draft: RecordDraftRef;
  onClose: () => void;
  onSaved: (activity: ActivityDto, balanceBefore: number) => void;
}

type Counts = Record<string, number>;
type CountedRoute = { routeTypeId: string; count: number };

const TRY_AGAIN = 'Try again 🔄';
const ANOTHER_DAY = 'another-day';

/** Closed sheets render nothing, so every opening starts fresh with a new clientId. */
export function RecordActivitySheet(props: RecordActivitySheetProps) {
  if (!props.open) return null;
  return <OpenSheet {...props} />;
}

function OpenSheet({ activityTypes, balance, draft, onClose, onSaved }: RecordActivitySheetProps) {
  const toast = useToast();
  const record = useRecordActivity();
  const now = useNow();

  // A draft left by an unanswered save is picked up again: same content, same clientId.
  const [resumed] = useState(() => draft.current);
  const [typeId, setTypeId] = useState<string | null>(resumed?.typeId ?? null);
  // The calendar date she picked. It never follows "Today" past midnight; only the chip labels do.
  const [date, setDate] = useState(() => resumed?.date ?? recentDateOptions(new Date())[0].value);
  const [counts, setCounts] = useState<Counts>(resumed?.counts ?? {});
  const [moreDays, setMoreDays] = useState(false);
  const [saving, setSaving] = useState(false);

  const type = activityTypes.find((t) => t.id === typeId) ?? null;
  const routeTypes = type?.routes.filter((r) => !r.archived) ?? [];

  const clientId = useRef(resumed?.clientId ?? crypto.randomUUID());
  const balanceBefore = useRef<number | null>(resumed?.balanceBefore ?? null);
  // What the last failed attempt sent, and whether the server definitely refused it (4xx: nothing stored).
  const lastFailure = useRef<{ key: string; definite: boolean } | null>(null);
  // Once an attempt with this id ended without a definite answer the server may hold it: the id never changes.
  const idMayExist = useRef(resumed !== null);
  const sending = useRef(false);

  // A toast left over from before (its action belongs to an older sheet) goes away when the sheet opens.
  useEffect(() => {
    toast.dismiss();
  }, [toast]);

  // Edits after an unanswered save stay in the draft, so closing and reopening keeps them.
  useEffect(() => {
    const current = draft.current;
    if (current) {
      current.typeId = typeId;
      current.date = date;
      current.counts = counts;
    }
  }, [draft, typeId, date, counts]);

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

  // Today and Yesterday, the chosen day if it is older, and "Another day" for the rest.
  const week = recentDateOptions(now);
  const dateOptions = moreDays ? week : week.slice(0, 2);
  if (!dateOptions.some((o) => o.value === date)) {
    dateOptions.push({ value: date, label: formatActivityDate(date, now) });
  }
  const anotherDay = { value: ANOTHER_DAY, label: '📅 Another day' };

  // Keyboard and screen-reader users land on the new step instead of a removed button.
  const stepRef = useRef<HTMLFieldSetElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else stepRef.current?.focus();
  }, [typeId]);

  function choose(id: string) {
    if (saving) return;
    toast.dismiss();
    if (id !== typeId) setCounts({});
    setTypeId(id);
  }

  function goBack() {
    // The error toast's "Try again" belongs to this step.
    toast.dismiss();
    setMoreDays(false);
    setTypeId(null);
  }

  function pickDate(value: string) {
    if (saving) return;
    if (value === ANOTHER_DAY) {
      setMoreDays(true);
      return;
    }
    setDate(value);
    setMoreDays(false);
  }

  async function save() {
    if (!type || sending.current) return;
    if (type.kind === 'routes' && counted.length === 0) return;
    const routes = type.kind === 'routes' ? counted : undefined;
    const key = JSON.stringify([type.id, date, routes ?? null]);
    const failed = lastFailure.current;
    // A new request body may reuse an id only if the old body can not have been stored under it.
    if (failed && failed.key !== key && failed.definite && !idMayExist.current) {
      clientId.current = crypto.randomUUID();
    }
    balanceBefore.current ??= balance;

    sending.current = true;
    setSaving(true);
    toast.dismiss();
    try {
      for (let attempt = 0; ; attempt++) {
        const activity = await record.mutateAsync({
          clientId: clientId.current,
          activityTypeId: type.id,
          date,
          ...(routes ? { routes } : {}),
        });
        if (sameAsSent(activity, type.id, date, routes)) {
          draft.current = null;
          lastFailure.current = null;
          toast.success(activity.points > 0 ? `Saved! ⭐ +${activity.points}` : 'Saved! ⭐');
          onSaved(activity, balanceBefore.current);
          return;
        }
        // The id was already stored with other content. A different type or day is a separate activity that
        // is safely saved: send this one again under a new id. Anything else is the same activity, changed.
        if (attempt === 0 && (activity.activityTypeId !== type.id || activity.date !== date)) {
          clientId.current = crypto.randomUUID();
          idMayExist.current = false;
          draft.current = null;
          lastFailure.current = null;
          continue;
        }
        draft.current = null;
        lastFailure.current = null;
        onClose();
        toast.attention('It was already saved. Ask Dad to change it.');
        return;
      }
    } catch (error) {
      const definite = error instanceof ApiError && error.status >= 400 && error.status < 500;
      lastFailure.current = { key, definite };
      if (!definite) idMayExist.current = true;
      if (idMayExist.current) {
        draft.current = {
          clientId: clientId.current,
          typeId: type.id,
          date,
          counts,
          balanceBefore: balanceBefore.current,
        };
      }
      // The sign-in screen replaces everything.
      if (!(error instanceof SignInError)) {
        toast.attention(error instanceof OfflineError ? 'No internet.' : 'Something went wrong.', {
          label: TRY_AGAIN,
          onClick: () => void saveRef.current(),
        });
      }
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }
  // The toast's Try again must send what is on screen now, not what was there when it failed.
  const saveRef = useRef(save);
  saveRef.current = save;

  const canSave = type !== null && (type.kind === 'flat' || counted.length > 0);

  return (
    <Sheet
      open
      look="game"
      busy={saving}
      title={type ? `${type.emoji} ${type.name}` : 'Add activity'}
      onBack={type ? goBack : undefined}
      onClose={onClose}
    >
      <fieldset ref={stepRef} tabIndex={-1} disabled={saving} className={styles.step}>
        {!type ? (
          <div className={styles.tiles}>
            {activityTypes.map((t) => (
              <IconTile key={t.id} large emoji={t.emoji} label={t.name} onClick={() => choose(t.id)} />
            ))}
          </div>
        ) : (
          <>
            <ChoiceChips
              label="Which day?"
              options={moreDays ? dateOptions : [...dateOptions, anotherDay]}
              value={date}
              onChange={pickDate}
            />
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
                      onChange={(count) => !saving && setCounts((c) => ({ ...c, [r.id]: count }))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </fieldset>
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
