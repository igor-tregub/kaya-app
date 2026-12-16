import { ornamentPalette } from '../../../design-system/tokens/tokens';
import { labelOf, type ColorId } from '../../../shared/catalog';
import type { Bubble, Ornament } from '../../../shared/tree';
import { colorsIn } from './painting';

export const colorName = (id: ColorId): string => ornamentPalette.find((c) => c.id === id)!.name;

const names = new Map<string, string>();

/** "small stripes bubble, red and white", "large candy cane". */
export function describeItem(item: Bubble | Ornament): string {
  if (item.kind === 'ornament') return `${item.size} ${labelOf(item.ornament)}`;
  const key = `${item.pattern} ${item.paint}`;
  let colors = names.get(key);
  if (!colors) {
    const list = colorsIn(item.pattern, item.paint).slice(0, 3).map(colorName);
    colors = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]!;
    if (names.size > 200) names.clear();
    names.set(key, colors);
  }
  return `${item.size} ${item.pattern} bubble, ${colors}`;
}
