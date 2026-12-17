import { ornamentPalette } from '../../../design-system/tokens/tokens';
import { routeAnimals } from '../../art/manifest';
import styles from './RecordActivitySheet.module.css';

const HOLD_COLOURS = ['orange', 'purple', 'teal', 'pink', 'blue', 'yellow'].map(
  (id) => ornamentPalette.find((colour) => colour.id === id)!.hex,
);

/** The animal of the route's name, or else a climbing hold; `index` gives neighbours different colours. Decorative. */
export function RoutePicture({ name, index, mini = false }: { name: string; index: number; mini?: boolean }) {
  const look = { className: mini ? styles.mini : styles.picture, 'data-testid': mini ? 'route-mini' : 'route-picture' };
  const animal = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .find((word) => Object.hasOwn(routeAnimals, word));
  if (animal) {
    return <img {...look} src={routeAnimals[animal]} alt="" draggable={false} />;
  }
  return (
    <svg {...look} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M9 5C14 1.5 22 2.5 26 7C30.5 12 30 19 27 24C24 29 15 31 9 28C3 25 1.5 19 3 14C4 10.5 5.5 7.5 9 5Z"
        fill={HOLD_COLOURS[index % HOLD_COLOURS.length]}
      />
      <path d="M27 24C24 29 15 31 9 28C5.5 26.3 3.5 23.5 2.8 20.5C8 25.5 20 26.5 28.5 20C28.2 21.5 27.7 22.8 27 24Z" opacity="0.18" />
      <path d="M8 11C9.5 8 12.5 6.3 16 6.2" fill="none" stroke="var(--color-surface)" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
      <circle cx="16.5" cy="15.5" r="3.6" opacity="0.3" />
      <circle cx="16.5" cy="15.5" r="1.9" opacity="0.5" />
    </svg>
  );
}
