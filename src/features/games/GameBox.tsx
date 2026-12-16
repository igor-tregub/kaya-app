import { type CSSProperties, type ReactNode, useId } from 'react';
import { useRovingRadio } from '../../components/useRovingRadio';
import snow from '../home/snowcap.module.css';
import styles from './GameBox.module.css';

export interface BoxTab<Id extends string> {
  id: Id;
  label: string;
  /** A drawing, no emoji. */
  picture: ReactNode;
  /** A short word over the corner, like "Full"; it is read out, too. */
  note?: string;
}

export interface GameBoxProps<Id extends string> {
  label: string;
  tabsLabel: string;
  tabs: BoxTab<Id>[];
  tab: Id;
  onTab: (id: Id) => void;
  /** Changes the inside, where the things lie. */
  insideClass?: string;
  children: ReactNode;
}

/** The snow-capped wooden box with compartments, one open at a time. */
export function GameBox<Id extends string>({ label, tabsLabel, tabs, tab, onTab, insideClass = '', children }: GameBoxProps<Id>) {
  const panelId = useId();
  const open = tabs.findIndex((t) => t.id === tab);
  const roving = useRovingRadio(tabs.length, open, (index) => onTab(tabs[index]!.id));
  return (
    <section className={`${styles.box} ${snow.snowcap}`} aria-label={label}>
      <div className={styles.tabs} role="tablist" aria-label={tabsLabel} style={{ '--tabs': tabs.length } as CSSProperties}>
        {tabs.map(({ id, label: name, picture, note }, index) => (
          <button
            key={id}
            ref={roving.register(index)}
            type="button"
            role="tab"
            aria-selected={id === tab}
            aria-controls={panelId}
            aria-label={note ? `${name}, ${note.toLowerCase()}` : name}
            tabIndex={roving.tabIndex(index)}
            className={styles.tab}
            onClick={() => onTab(id)}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
          >
            {picture}
            <span className={styles.tabLabel}>{name}</span>
            {note && <span className={styles.note}>{note}</span>}
          </button>
        ))}
      </div>
      <div id={panelId} className={`${styles.inside} ${insideClass}`} role="tabpanel" aria-label={tabs[open]!.label}>
        {children}
      </div>
    </section>
  );
}
