import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../../components/Button';
import { useToast } from '../../../components/toast-context';
import { useFather } from '../FatherProvider';
import { FatherScreen, fatherStyles as styles } from '../FatherScreen';
import { ChoosePin } from '../PinEntry';
import { useFatherAction } from '../useFatherAction';

export function ChangePinScreen() {
  const [pin, setPin] = useState<string | null>(null);
  return (
    <FatherScreen title="Change PIN">
      <section className={styles.card}>
        {pin === null ? (
          <ChoosePin prompt="Choose a new 4-digit PIN" onChosen={setPin} />
        ) : (
          <SavePin pin={pin} onChooseAgain={() => setPin(null)} />
        )}
      </section>
    </FatherScreen>
  );
}

/** Its own step, so a failed request does not cost him the PIN he has just entered twice. */
function SavePin({ pin, onChooseAgain }: { pin: string; onChooseAgain: () => void }) {
  const { call } = useFather();
  const toast = useToast();
  const navigate = useNavigate();
  const save = useFatherAction(
    () => call('/api/father/pin', { method: 'PUT', body: { pin } }),
    () => {
      toast.success('PIN changed');
      void navigate('/dad', { replace: true });
    },
  );

  return (
    <>
      <p>Both entries match. Save the new PIN?</p>
      <div className={styles.actions}>
        <Button variant="father" size="md" icon="🔑" loading={save.busy} onClick={save.start}>
          Save new PIN
        </Button>
        <Button variant="secondary" size="md" disabled={save.busy} onClick={onChooseAgain}>
          Choose another one
        </Button>
      </div>
    </>
  );
}
