import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, StrictMode } from 'react';
import { vi } from 'vitest';
import { App } from '../../App';
import { resetSignInRequired } from '../../lib/api';
import { createTestServer, type TestServer } from './testServer';

/** The whole app against a fresh test server; the clock is faked and runs on its own. */
export function setupTestApp(prepare: (server: TestServer) => void = () => {}) {
  const server = createTestServer();
  prepare(server);
  vi.stubGlobal('fetch', server.fetch);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 11, 12, 0, 0));
  resetSignInRequired();
  localStorage.clear();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  const app = {
    server,
    user,
    open(path = '/', props: ComponentProps<typeof App> = {}) {
      window.history.pushState({}, '', path);
      render(<StrictMode><App {...props} /></StrictMode>);
    },
    tap: async (name: string | RegExp) => user.click(await screen.findByRole('button', { name })),
    follow: async (name: string | RegExp) => user.click(await screen.findByRole('link', { name })),
    dialog: (name: string | RegExp) => screen.findByRole('dialog', { name }),
    tapIn: async (dialogName: string | RegExp, button: string | RegExp) =>
      user.click(within(await screen.findByRole('dialog', { name: dialogName })).getByRole('button', { name: button })),
    /** On the hardware keyboard; waits for the PinPad first. */
    async typePin(pin: string) {
      await screen.findByRole('dialog', { name: 'Dad mode' });
      await user.keyboard(`${pin}{Enter}`);
    },
    /** Opens a father screen through the PIN. */
    async openAsFather(path = '/dad') {
      app.open(path);
      await app.typePin('1234');
      await bar();
    },
    hide(hidden = true) {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(hidden ? 'hidden' : 'visible');
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
    },
    toast: () => screen.getByRole('alert'),
    saved: (text: string | RegExp) => waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text)),
  };
  return app;
}

export const bar = () => screen.findByRole('region', { name: 'Dad mode' });
export const queryBar = () => screen.queryByRole('region', { name: 'Dad mode' });
export const path = () => window.location.pathname;

export function tearDownTestApp() {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
}
