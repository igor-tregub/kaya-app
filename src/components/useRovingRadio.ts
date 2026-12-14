import { type KeyboardEvent, useRef } from 'react';

/**
 * Roving-tabindex radio behaviour shared by ChoiceChips and OptionGrid: one tab stop (the selected item, or the
 * first), arrows/Home/End move focus and select, wrapping at the ends.
 */
export function useRovingRadio(count: number, selectedIndex: number, select: (index: number) => void) {
  const items = useRef<(HTMLElement | null)[]>([]);
  const tabStop = selectedIndex === -1 ? 0 : selectedIndex;

  function move(to: number) {
    const index = (to + count) % count;
    select(index);
    items.current[index]?.focus();
  }

  return {
    register: (index: number) => (el: HTMLElement | null) => {
      items.current[index] = el;
    },
    tabIndex: (index: number) => (index === tabStop ? 0 : -1),
    onKeyDown: (event: KeyboardEvent, index: number) => {
      switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          move(index + 1);
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          move(index - 1);
          break;
        case 'Home':
          move(0);
          break;
        case 'End':
          move(count - 1);
          break;
        default:
          return;
      }
      event.preventDefault();
    },
  };
}
