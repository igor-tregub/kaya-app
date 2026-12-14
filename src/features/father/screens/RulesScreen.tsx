import { useRef, useState } from 'react';
import type { ActivityTypeDto, RouteTypeDto } from '../../../../shared/types';
import { Button } from '../../../components/Button';
import { Sheet, SheetFooter } from '../../../components/Sheet';
import { Stepper } from '../../../components/Stepper';
import { useToast } from '../../../components/toast-context';
import { fetchAppState } from '../../../state/useAppState';
import { ConfirmDialog } from '../ConfirmDialog';
import { useFather } from '../FatherProvider';
import { FatherScreen, fatherStyles as styles } from '../FatherScreen';
import { useFatherAction } from '../useFatherAction';

const GONE = { not_found: 'It is already gone.' };

const ruleText = ({ points, perRoutes }: { points: number; perRoutes: number }) =>
  `${perRoutes} ${perRoutes === 1 ? 'route' : 'routes'} = ${points} ⭐`;

export function RulesScreen({ activityTypes }: { activityTypes: ActivityTypeDto[] }) {
  return (
    <FatherScreen title="Point rules">
      <p>Changes count only for new activities.</p>
      {activityTypes.map((type) =>
        type.kind === 'flat' ? (
          // A new card for each stored value, so it starts from what is saved.
          <FlatRule key={`${type.id}/${type.points}`} type={type} />
        ) : (
          <RouteRules key={type.id} type={type} />
        ),
      )}
    </FatherScreen>
  );
}

const Title = ({ type }: { type: ActivityTypeDto }) => (
  <h2>
    <span aria-hidden="true">{type.emoji}</span> {type.name}
  </h2>
);

function FlatRule({ type }: { type: ActivityTypeDto }) {
  const { call } = useFather();
  const toast = useToast();
  const stored = type.points ?? 0;
  const [points, setPoints] = useState(stored);
  const save = useFatherAction(
    () => call(`/api/father/activity-types/${type.id}`, { method: 'PUT', body: { points } }),
    () => toast.success('Saved!'),
  );

  return (
    <section className={styles.card}>
      <Title type={type} />
      <div className={styles.line}>
        <p>Points for each activity</p>
        <Stepper label={`${type.name} points`} value={points} max={20} onChange={(value) => !save.busy && setPoints(value)} />
      </div>
      <Button variant="father" size="md" loading={save.busy} disabled={points === stored} onClick={save.start}>
        Save {type.name} points
      </Button>
    </section>
  );
}

function RouteRules({ type }: { type: ActivityTypeDto }) {
  const [editing, setEditing] = useState<RouteTypeDto | 'new' | null>(null);
  const [archiving, setArchiving] = useState<RouteTypeDto | null>(null);

  return (
    <section className={styles.card}>
      <Title type={type} />
      <ul className={styles.list} aria-label={`${type.name} route types`}>
        {type.routes.map((route) => (
          <li key={route.id} className={styles.line}>
            <div>
              <p className={styles.strong}>{route.name}</p>
              <p className={styles.secondary}>{ruleText(route)}</p>
            </div>
            <div className={styles.actions}>
              <button type="button" className={styles.smallButton} aria-label={`Edit ${route.name}`} onClick={() => setEditing(route)}>
                <span aria-hidden="true">✏️</span> Edit
              </button>
              <button type="button" className={styles.smallButton} aria-label={`Archive ${route.name}`} onClick={() => setArchiving(route)}>
                <span aria-hidden="true">📦</span> Archive
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="md" icon="➕" onClick={() => setEditing('new')}>
        Add route type
      </Button>
      {editing && <RouteTypeSheet type={type} route={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {archiving && <ArchiveRoute route={archiving} onClose={() => setArchiving(null)} />}
    </section>
  );
}

function ArchiveRoute({ route, onClose }: { route: RouteTypeDto; onClose: () => void }) {
  const { call } = useFather();
  const archive = useFatherAction(() => call(`/api/father/route-types/${route.id}`, { method: 'DELETE' }), onClose);
  return (
    <ConfirmDialog
      title={`Archive "${route.name}"?`}
      confirmLabel="Archive"
      variant="danger"
      busy={archive.busy}
      onConfirm={archive.start}
      onCancel={onClose}
    >
      It disappears from the list. Old activities keep their points.
    </ConfirmDialog>
  );
}

function RouteTypeSheet({ type, route, onClose }: { type: ActivityTypeDto; route: RouteTypeDto | null; onClose: () => void }) {
  const { call } = useFather();
  const toast = useToast();
  const [name, setName] = useState(route?.name ?? '');
  const [points, setPoints] = useState(route?.points ?? 1);
  const [perRoutes, setPerRoutes] = useState(route?.perRoutes ?? 1);
  const body = { activityTypeId: type.id, name: name.trim(), points, perRoutes };

  /** The route types from before the first try to add this one. */
  const before = useRef<Set<string> | null>(null);

  /** Adding is the one change that must not be repeated: first look whether an earlier try got through. */
  async function add() {
    if (before.current) {
      const now = await fetchAppState();
      const added = now.activityTypes
        .find((t) => t.id === type.id)
        ?.routes.some(
          (r) => !before.current!.has(r.id) && r.name === body.name && r.points === points && r.perRoutes === perRoutes,
        );
      if (added) return;
    }
    before.current ??= new Set(type.routes.map((r) => r.id));
    await call('/api/father/route-types', { method: 'POST', body });
  }

  const save = useFatherAction<unknown>(
    () => (route ? call(`/api/father/route-types/${route.id}`, { method: 'PUT', body }) : add()),
    () => {
      onClose();
      toast.success('Saved!');
    },
    GONE,
  );

  return (
    <Sheet open title={route ? `Edit ${route.name}` : 'New route type'} busy={save.busy} onClose={onClose}>
      <label className={styles.field}>
        Name
        <input type="text" value={name} maxLength={20} autoComplete="off" readOnly={save.busy} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className={styles.line}>
        <p className={styles.strong}>Routes</p>
        <Stepper label="Routes" value={perRoutes} min={1} max={10} onChange={(value) => !save.busy && setPerRoutes(value)} />
      </div>
      <div className={styles.line}>
        <p className={styles.strong}>Points</p>
        <Stepper label="Points" value={points} min={1} max={10} onChange={(value) => !save.busy && setPoints(value)} />
      </div>
      <SheetFooter>
        <p className={styles.strong}>{ruleText(body)}</p>
        <Button variant="father" size="md" loading={save.busy} disabled={body.name === ''} onClick={save.start}>
          Save
        </Button>
      </SheetFooter>
    </Sheet>
  );
}
