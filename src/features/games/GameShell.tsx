import { type CSSProperties, type ReactNode, type Ref, useState } from 'react';
import { RoundButton } from '../home/RoundButton';
import snow from '../home/snowcap.module.css';
import { AskDialog } from './AskDialog';
import styles from './GameShell.module.css';
import type { GameSave } from './useGameSave';

export interface GameShellProps {
  title: string;
  game: GameSave;
  /** The picture; it fills the screen behind everything. */
  stage: ReactNode;
  /** More round buttons under Home. */
  tools?: ReactNode;
  /** The things to choose from. */
  box: ReactNode;
  boxRef?: Ref<HTMLDivElement>;
  /** Where the box begins in portrait, as a share of the height (`stageFit`). */
  boxTop: number;
  className?: string;
  /** Pop-ups. */
  children?: ReactNode;
}

/** What the games look like around their picture: Home, Save, the box, and the question on leaving. */
export function GameShell({ title, game, stage, tools, box, boxRef, boxTop, className = '', children }: GameShellProps) {
  const { changed, saving, save, leave } = game;
  const [asking, setAsking] = useState(false);
  return (
    <main className={`${styles.game} ${className}`} style={{ '--box-top': `${boxTop * 100}%` } as CSSProperties} inert={saving}>
      <h1 className={styles.title}>{title}</h1>
      {stage}

      <div className={styles.bar}>
        <div className={styles.tools}>
          <RoundButton variant="tool" emoji="🏠" label="Home" onClick={() => (changed ? setAsking(true) : leave())} />
          {tools}
        </div>
        <button type="button" className={`${styles.save} ${snow.snowcap}`} disabled={!changed} aria-busy={saving} onClick={save}>
          <span aria-hidden="true">{saving ? '❄️' : '✔'}</span> Save
        </button>
      </div>

      <div ref={boxRef} className={styles.box}>
        {box}
      </div>

      {children}
      {asking && (
        <AskDialog
          question="Keep your changes?"
          yes={{
            label: 'Save',
            icon: '✔',
            onClick: () => {
              setAsking(false);
              save();
            },
          }}
          no={{ label: "Don't save", onClick: leave }}
          onClose={() => setAsking(false)}
        />
      )}
    </main>
  );
}
