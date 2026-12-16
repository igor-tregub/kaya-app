import { ornamentPalette } from '../../../design-system/tokens/tokens';
import { colors } from '../../../shared/catalog';

it('stores paints in the order of the design palette', () => {
  expect(colors).toEqual(ornamentPalette.map((c) => c.id));
});
