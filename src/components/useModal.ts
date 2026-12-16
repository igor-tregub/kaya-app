import { type RefObject, useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/** Open modals, topmost last: only the top one reacts to Escape and Tab. */
const stack: symbol[] = [];

export const isModalOpen = () => stack.length > 0;

let lockCount = 0;
let lockedScrollY = 0;

function lockScroll() {
  if (lockCount++ > 0) return;
  lockedScrollY = window.scrollY;
  const style = document.body.style;
  // overflow:hidden alone does not stop iPad Safari from scrolling the page behind.
  style.position = 'fixed';
  style.top = `-${lockedScrollY}px`;
  style.left = '0';
  style.right = '0';
  style.width = '100%';
}

function unlockScroll() {
  if (--lockCount > 0) return;
  const style = document.body.style;
  style.position = '';
  style.top = '';
  style.left = '';
  style.right = '';
  style.width = '';
  if (lockedScrollY !== 0) window.scrollTo(0, lockedScrollY);
}

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.hasAttribute('hidden'),
  );
}

/**
 * Behaviour shared by Sheet and Celebration: focus moves in on open and returns on close, Tab cycles inside
 * (and through toast actions, which sit above the modal), Escape closes the topmost modal, the page can't scroll.
 */
export function useModal(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  { focusFirst = false, reachToasts = false }: { focusFirst?: boolean; reachToasts?: boolean } = {},
) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const id = Symbol('modal');
    stack.push(id);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    lockScroll();
    const panel = panelRef.current;
    (focusFirst && panel ? (focusableIn(panel)[0] ?? panel) : panel)?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (stack[stack.length - 1] !== id) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      const panel = panelRef.current;
      if (event.key !== 'Tab' || !panel) return;
      // Toasts sit above sheets but below celebrations, so only sheets may Tab into them.
      const toastActions = reachToasts
        ? Array.from(document.querySelectorAll<HTMLElement>('[data-toast-viewport] button'))
        : [];
      const items = [...focusableIn(panel), ...toastActions];
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const index = items.indexOf(document.activeElement as HTMLElement);
      let next: number;
      if (index === -1) next = event.shiftKey ? items.length - 1 : 0;
      else next = (index + (event.shiftKey ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      items[next].focus();
    }
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const wasTop = stack[stack.length - 1] === id;
      stack.splice(stack.indexOf(id), 1);
      unlockScroll();
      // A modal closed from underneath another must not pull focus out of the one still on top.
      if (wasTop && previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open, panelRef, focusFirst, reachToasts]);
}
