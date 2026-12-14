import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import pinStyles from './PinEntry.module.css';
import { bar, queryBar, setupTestApp, tearDownTestApp } from './testApp';
import { errorAnswer, offline } from './testServer';

afterEach(tearDownTestApp);

const SESSION = 'POST /api/father/session';
const key = (name: string) => within(screen.getByRole('dialog', { name: 'Dad mode' })).getByRole('button', { name });
const dots = () => screen.getByRole('img', { name: /of 4 digits/ });

async function openPad(prepare?: Parameters<typeof setupTestApp>[0]) {
  const app = setupTestApp(prepare);
  app.open('/');
  await app.tap('Dad');
  await app.dialog('Dad mode');
  const press = async (digits: string) => {
    for (const d of digits) await app.user.click(key(d));
  };
  return { ...app, press };
}

describe('entering the PIN', () => {
  it('works from the on-screen pad and never shows the digits', async () => {
    const { press, user } = await openPad();
    await press('129');
    await user.click(key('Delete'));
    expect(dots()).toHaveAccessibleName('2 of 4 digits');
    expect(dots()).toHaveTextContent(/^$/);
    await press('34');
    await user.click(key('OK'));
    await bar();
  });

  it('OK needs all 4 digits; a fifth is ignored', async () => {
    const { press, server, user } = await openPad();
    await press('123');
    expect(key('OK')).toBeDisabled();
    await user.keyboard('{Enter}');
    await press('45');
    await user.click(key('OK'));
    await bar();
    expect(server.callsTo(SESSION).map((c) => c.body)).toEqual([{ pin: '1234' }]);
  });

  it('works from a hardware keyboard, with Backspace', async () => {
    const { user } = await openPad();
    await user.keyboard('125{Backspace}34{Enter}');
    await bar();
  });

  it('a wrong PIN shakes the dots, clears them and says how many tries are left', async () => {
    const { typePin } = await openPad();
    await typePin('9999');
    expect(await screen.findByText(/3 tries left/)).toBeInTheDocument();
    expect(dots()).toHaveClass(pinStyles.shake!);
    expect(dots()).toHaveAccessibleName('0 of 4 digits');
    await typePin('1234');
    await bar();
  });

  it('says "1 try left"', async () => {
    const { typePin } = await openPad((s) => (s.script[SESSION] = [errorAnswer(401, 'wrong_pin', { attemptsLeft: 1 })]));
    await typePin('9999');
    expect(await screen.findByText(/1 try left/)).toBeInTheDocument();
  });

  it('423 locks the pad and counts down', async () => {
    const { typePin, server, user } = await openPad((s) => (s.script[SESSION] = [errorAnswer(423, 'locked', { retryAfterSec: 30 })]));
    await typePin('9999');
    expect(await screen.findByText('Wait 30 s')).toBeInTheDocument();
    expect(key('1')).toBeDisabled();
    await user.keyboard('1234{Enter}');
    expect(server.callsTo(SESSION)).toHaveLength(1);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByText(/^Wait (20|19) s$/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(20_500));
    expect(screen.queryByText(/^Wait/)).not.toBeInTheDocument();
    expect(key('1')).toBeEnabled();
    await typePin('1234');
    await bar();
  });

  it('takes no digits while the PIN is checked', async () => {
    const { typePin, server } = await openPad((s) => (s.script[SESSION] = ['hold']));
    await typePin('1234');
    expect(key('1')).toBeDisabled();
    await typePin('1234');
    expect(server.callsTo(SESSION)).toHaveLength(1);
    await act(async () => server.release());
    await bar();
  });

  it('offline: says so and lets him try again', async () => {
    const { typePin } = await openPad((s) => (s.script[SESSION] = [offline()]));
    await typePin('1234');
    expect(await screen.findByText(/No internet/)).toBeInTheDocument();
    await typePin('1234');
    await bar();
  });
});

describe('the first PIN', () => {
  const noPin: Parameters<typeof setupTestApp>[0] = (s) => {
    s.pin = null;
  };

  it('is chosen by entering it twice, then father mode opens', async () => {
    const { typePin, server } = await openPad(noPin);
    expect(screen.getByText('Choose a 4-digit PIN')).toBeInTheDocument();
    expect(screen.getByText("Remember this PIN. It can't be shown again.")).toBeInTheDocument();
    await typePin('4321');
    expect(await screen.findByText('Enter the PIN again')).toBeInTheDocument();
    expect(server.pin).toBeNull();
    await typePin('4321');
    await bar();
    expect(server.pin).toBe('4321');
  });

  it('two different entries start again with a clear text', async () => {
    const { typePin, server } = await openPad(noPin);
    await typePin('4321');
    await typePin('4322');
    expect(await screen.findByText('The two PINs were different. Start again.')).toBeInTheDocument();
    expect(screen.getByText('Choose a 4-digit PIN')).toBeInTheDocument();
    expect(server.callsTo('POST /api/father/pin/setup')).toHaveLength(0);
    await typePin('4321');
    await typePin('4321');
    await bar();
  });

  it('already set elsewhere (or a lost answer): asks for that PIN', async () => {
    const { typePin } = await openPad((s) => {
      s.pin = null;
      s.script['POST /api/father/pin/setup'] = ['lost answer'];
    });
    await typePin('4321');
    await typePin('4321');
    expect(await screen.findByText(/No internet/)).toBeInTheDocument();
    await typePin('4321');
    await typePin('4321');
    expect(await screen.findByText(/A PIN is already set/)).toBeInTheDocument();
    await typePin('4321');
    await bar();
  });

  it('closing the pad while the PIN is being set does not open father mode', async () => {
    const { typePin, tap, server } = await openPad((s) => {
      s.pin = null;
      s.script['POST /api/father/pin/setup'] = ['hold'];
    });
    await typePin('4321');
    await typePin('4321');
    await tap('Close');
    await act(async () => server.release());
    await waitFor(() => expect(server.pin).toBe('4321'));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(server.callsTo(SESSION)).toHaveLength(0);
    expect(queryBar()).not.toBeInTheDocument();
  });
});
