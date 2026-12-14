import type { ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Sheet, SheetFooter } from '../../components/Sheet';

export interface ConfirmDialogProps {
  /** The question. */
  title: string;
  /** What will happen. */
  children: ReactNode;
  confirmLabel: string;
  icon?: string;
  variant?: 'danger' | 'father';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, children, confirmLabel, icon, variant = 'father', busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Sheet open title={title} busy={busy} onClose={onCancel}>
      <p>{children}</p>
      <SheetFooter>
        <Button variant="secondary" size="md" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={variant} size="md" icon={icon} loading={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </SheetFooter>
    </Sheet>
  );
}
