import { type FormEvent, useState } from 'react';
import { MAX_POINTS } from '../../../../shared/schemas';
import { Button } from '../../../components/Button';
import { useToast } from '../../../components/toast-context';
import { useFather } from '../FatherProvider';
import { FatherScreen, fatherStyles as styles } from '../FatherScreen';
import { useFatherAction } from '../useFatherAction';
import { usePatchState } from '../usePatchState';

/** Dad types how many points Kaya has. Her activities stay as they are. */
export function PointsScreen({ balance }: { balance: number }) {
  const { call } = useFather();
  const toast = useToast();
  const patchState = usePatchState();
  const [text, setText] = useState('');

  const to = Number(text);
  const valid = text !== '' && to <= MAX_POINTS && to !== balance;
  const more = to - balance;

  const save = useFatherAction(
    () => call<{ balance: number }>('/api/father/points', { method: 'PUT', body: { from: balance, to } }),
    (saved) => {
      patchState({ balance: saved.balance });
      setText('');
      toast.success('Saved!');
    },
    { points_changed: "Kaya's points have just changed." },
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid) save.start();
  }

  return (
    <FatherScreen title="Points">
      <form className={styles.card} onSubmit={submit}>
        <h2 className={styles.strong}>Kaya has {balance} ⭐</h2>
        {balance < 0 && <p className={styles.secondary}>Below zero, Kaya sees 0.</p>}
        <label className={styles.field}>
          New number of points
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={text}
            maxLength={5}
            autoComplete="off"
            readOnly={save.busy}
            aria-describedby="points-hint"
            onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <p id="points-hint" className={styles.secondary}>
          {valid ? `${Math.abs(more)} ${more > 0 ? 'more' : 'fewer'} than now` : `From 0 to ${MAX_POINTS} ⭐`}
        </p>
        <Button variant="father" size="md" type="submit" loading={save.busy} disabled={!valid}>
          Save
        </Button>
        <p className={styles.secondary}>The list of activities stays as it is.</p>
      </form>
    </FatherScreen>
  );
}
