import { act, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { setupTestApp, tearDownTestApp } from '../features/father/testApp';
import { makeState } from '../test-fixtures';
import { createUpdates, type Updates } from './updates';

let app: ReturnType<typeof setupTestApp>;
let updates: Updates;
let arrive: () => void;
let update: ReturnType<typeof vi.fn<() => Promise<void>>>;
const takeOver = vi.fn(async () => {});

function open(path = '/', prepare?: Parameters<typeof setupTestApp>[0]) {
  app = setupTestApp(prepare);
  update = vi.fn(async () => {});
  updates = createUpdates({
    register: (options) => {
      arrive = () => act(() => options.onNeedRefresh!());
      options.onRegisteredSW!('/sw.js', { update } as unknown as ServiceWorkerRegistration);
      return takeOver;
    },
    page: { reload: () => {}, onTakenOver: () => {} },
  });
  app.open(path, { updates });
}
/** Away and back, as when the iPad's cover is closed: the time without a touch starts anew. */
function comeBack() {
  app.hide();
  app.hide(false);
}

beforeEach(() => takeOver.mockClear());
afterEach(tearDownTestApp);

it('starts a version that arrives on the home screen, once', async () => {
  open();
  await screen.findByRole('button', { name: /add activity/i });
  arrive();
  arrive();
  expect(takeOver).toHaveBeenCalledTimes(1);
});

it('looks for a new version when the app comes back', async () => {
  open();
  await screen.findByRole('button', { name: /add activity/i });
  comeBack();
  expect(update).toHaveBeenCalledTimes(1);
});

it('waits while she has the app in her hands, until it is opened again', async () => {
  open();
  await app.tap(/add activity/i);
  await app.tap('Close');
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
  comeBack();
  expect(takeOver).toHaveBeenCalledTimes(1);
});

it('waits for the record sheet to be closed', async () => {
  open();
  await app.tap(/add activity/i);
  comeBack();
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
  await app.tap('Close');
  expect(takeOver).not.toHaveBeenCalled();
  comeBack();
  expect(takeOver).toHaveBeenCalledTimes(1);
});

it.each(['/game/tree', '/game/character'])('waits in the game %s', async (path) => {
  open(path);
  await screen.findByRole('button', { name: /save/i });
  comeBack();
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
});

it('waits during the quiz', async () => {
  open('/', (server) => (server.needsDailyQuiz = true));
  await screen.findByText('Word time!');
  comeBack();
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
});

it("waits while the PinPad or Dad's menu is open", async () => {
  open();
  await app.tap('Dad');
  await app.dialog('Dad mode');
  // Not by going away and back: that closes both.
  updates.opened();
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
  await app.typePin('1234');
  await screen.findByRole('region', { name: 'Dad mode' });
  updates.opened();
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
});

it('"Start again" after a crash brings in the version that waits: it may mend it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // A state the screens can't render.
  open('/', (server) => (server.script['GET /api/state'] = [Response.json({ ...makeState(), activityTypes: null, recent: null })]));
  const again = await screen.findByRole('button', { name: /start again/i });
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
  await app.user.click(again);
  expect(takeOver).toHaveBeenCalledTimes(1);
});

it('waits while an activity is being sent', async () => {
  open('/', (server) => (server.script['POST /api/activities'] = ['hold']));
  await app.tap(/add activity/i);
  await app.tapIn('Add activity', 'English');
  await app.tap(/save/i);
  comeBack();
  arrive();
  expect(takeOver).not.toHaveBeenCalled();
});
