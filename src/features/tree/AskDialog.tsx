import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import styles from './AskDialog.module.css';

export interface AskDialogProps {
  question: string;
  yes: { label: string; icon: string; onClick: () => void };
  no: { label: string; icon?: string; onClick: () => void };
  /** ✕ and Escape: nothing is decided. */
  onClose: () => void;
}

/** A question for Kaya with two big answers. */
export function AskDialog({ question, yes, no, onClose }: AskDialogProps) {
  return (
    <Sheet open look="game" title={question} onClose={onClose}>
      <div className={styles.answers}>
        <Button variant="game" icon={yes.icon} onClick={yes.onClick}>
          {yes.label}
        </Button>
        <Button variant="secondary" icon={no.icon} onClick={no.onClick}>
          {no.label}
        </Button>
      </div>
    </Sheet>
  );
}
