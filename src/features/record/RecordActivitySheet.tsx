import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatActivityDate, recentDateOptions, toIsoDate } from '../../../shared/dates';
import { activityPoints } from '../../../shared/points';
import type { ActivityDto, ActivityTypeDto, RouteSnapshot } from '../../../shared/types';
import { Button } from '../../components/Button';
import { ChoiceChips } from '../../components/ChoiceChips';
import { IconTile } from '../../components/IconTile';
import { Sheet, SheetFooter } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { useToast } from '../../components/toast-context';
import { speak } from '../../lib/speech';
import { useNow } from '../../lib/useNow';
import styles from './RecordActivitySheet.module.css';
import { usePendingSave } from './PendingSaveProvider';
import { type ActivityEntry, type CountedRoute, TRY_AGAIN } from './pendingSave';
import { RoutePicture } from './RoutePicture';

export interface RecordActivitySheetProps {
  open: boolean;
  /** The activity types and their route types from the app state; nothing is hard-coded here. */
  activityTypes: ActivityTypeDto[];
  /** The balance now, handed back to `onSaved` so the bonus quiz knows what it was before. */
  balance: number;
  onClose: () => void;
  onSaved: (activity: ActivityDto, balanceBefore: number) => void;
}

interface Form {
  typeId: string | null;
  /** The calendar date she picked. It never follows "Today" past midnight; only the chip labels do. */
  date: string;
  counts: Record<string, number>;
}

const formOf = (entry: ActivityEntry): Form => ({
  typeId: entry.activityTypeId,
  date: entry.date,
  counts: Object.fromEntries((entry.routes ?? []).map((r) => [r.routeTypeId, r.count])),
});

/** A grade is read letter by letter: "4 A", not the word "a". */
const spoken = (name: string) => name.replace(/(\d)([a-z])\b/gi, (_, digit: string, letter: string) => `${digit} ${letter.toUpperCase()}`);

const ANOTHER_DAY = 'another-day';

/** Closed sheets render nothing, so every opening starts fresh, unless a save is still pending. */
export function RecordActivitySheet(props: RecordActivitySheetProps) {
  if (!props.open) return null;
  return <OpenSheet {...props} />;
}

function OpenSheet({ activityTypes, balance, onClose, onSaved }: RecordActivitySheetProps) {
  const toast = useToast();
  const now = useNow();
  const { pending, sending, store } = usePendingSave();

  const [form, setForm] = useState<Form>(() => ({ typeId: null, date: toIsoDate(new Date()), counts: {} }));
  const [moreDays, setMoreDays] = useState(false);
  // A pending save is shown instead of the form, locked: what may already be stored can not be edited.
  const locked = pending !== null;
  const { typeId, date, counts } = pending ? formOf(pending) : form;

  const type = activityTypes.find((t) => t.id === typeId) ?? null;
  const routeTypes = type?.routes.filter((r) => !r.archived || (locked && (counts[r.id] ?? 0) > 0)) ?? [];

  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  // A tap that lands between "saved" and the sheet disappearing must not start a second save.
  const done = useRef(false);

  useLayoutEffect(() => {
    const edit = (entry: ActivityEntry) => {
      setForm(formOf(entry));
      setMoreDays(false);
    };
    const refused = store.sheetOpened({
      onSaved(activity, balanceBefore) {
        done.current = true;
        onSavedRef.current(activity, balanceBefore);
      },
      onRefused: edit,
    });
    if (refused) edit(refused);
    return () => store.sheetClosed();
  }, [store]);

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

  // The "Another day" chip disappears when it opens the list; focus moves to the chosen day instead of nowhere.
  const daysRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (moreDays && document.activeElement === document.body) {
      daysRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    }
  }, [moreDays]);

  function choose(id: string) {
    toast.dismiss();
    setForm({ ...form, typeId: id, counts: {} });
  }

  function goBack() {
    // An error message belongs to this step.
    toast.dismiss();
    setMoreDays(false);
    setForm({ ...form, typeId: null });
  }

  function pickDate(value: string) {
    if (value === ANOTHER_DAY) setMoreDays(true);
    else setForm({ ...form, date: value });
  }

  function count(route: { id: string; name: string }, value: number) {
    if (locked) return;
    // Her first one of a kind: she hears which route she is counting.
    if (value === 1 && !counts[route.id]) speak(spoken(route.name));
    setForm((f) => ({ ...f, counts: { ...f.counts, [route.id]: value } }));
  }

  function save() {
    if (done.current || !type || !canSave) return;
    store.save({
      activityTypeId: type.id,
      date,
      ...(type.kind === 'routes' && { routes: counted }),
      balanceBefore: balance,
      title: `${type.emoji} ${type.name}`,
    });
  }

  const canSave = type !== null && (type.kind === 'flat' || counted.length > 0);
  // A route type that no longer exists has no points here; better no total than a wrong one.
  const totalKnown = type?.kind === 'routes' && (pending?.routes ?? []).every((r) => routeTypes.some((t) => t.id === r.routeTypeId));

  return (
    <Sheet
      open
      look="game"
      busy={sending}
      title={pending?.title ?? (type ? `${type.emoji} ${type.name}` : 'Add activity')}
      onBack={type || locked ? goBack : undefined}
      backDisabled={locked}
      onClose={onClose}
    >
      <fieldset ref={stepRef} tabIndex={-1} disabled={locked} className={styles.step}>
        {!type && !locked ? (
          <div className={styles.tiles}>
            {activityTypes.map((t) => (
              <IconTile key={t.id} large emoji={t.emoji} label={t.name} onClick={() => choose(t.id)} />
            ))}
          </div>
        ) : (
          <>
            <div ref={daysRef}>
              <ChoiceChips
                label="Which day?"
                options={moreDays ? dateOptions : [...dateOptions, anotherDay]}
                value={date}
                onChange={pickDate}
                onPress={(value) => value !== ANOTHER_DAY && setMoreDays(false)}
              />
            </div>
            {type?.kind === 'routes' && (
              <ul className={styles.routes}>
                {routeTypes.map((r, index) => (
                  <li key={r.id} className={styles.route}>
                    <button type="button" className={styles.routeName} aria-label={`Say ${r.name}`} onClick={() => speak(spoken(r.name))}>
                      <RoutePicture name={r.name} index={index} />
                      <span className={styles.name}>{r.name}</span>
                      <span className={styles.value}>
                        {r.perRoutes} = {r.points} ⭐
                      </span>
                    </button>
                    <Stepper
                      label={`${r.name} routes`}
                      value={counts[r.id] ?? 0}
                      onChange={(value) => count(r, value)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </fieldset>
      {/* There from the start, not with the first count: growing would push another route's + under her finger. */}
      {(type || locked) && (
        <SheetFooter>
          {totalKnown ? (
            <p className={styles.total} data-testid="live-total">
              = {total} ⭐
            </p>
          ) : (
            <span />
          )}
          <Button icon={locked ? undefined : '✔'} loading={sending} disabled={!canSave && !locked} onClick={locked ? store.retry : save}>
            {locked ? TRY_AGAIN : 'Save'}
          </Button>
        </SheetFooter>
      )}
    </Sheet>
  );
}
