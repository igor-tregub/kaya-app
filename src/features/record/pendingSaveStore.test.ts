import { beforeEach, vi } from 'vitest';
import { makeActivity } from '../../test-fixtures';
import { createPendingSaveStore, STORAGE_KEY } from './pendingSave';

const entry = { activityTypeId: 'at-english', date: '2026-12-11', balanceBefore: 5, title: '📚 English' };
const toast = { success: vi.fn(), attention: vi.fn(), dismiss: vi.fn() };
const refreshState = vi.fn();

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ clientId: 'mine', ...entry }));
});

it('an exception in onSaved does not turn a finished save into "Something went wrong."', async () => {
  const store = createPendingSaveStore({ send: () => Promise.resolve(makeActivity()), toast, refreshState });
  store.sheetOpened({
    onSaved() {
      throw new Error('boom');
    },
    onRefused: vi.fn(),
  });
  await expect(store.retry()).rejects.toThrow('boom');
  expect(toast.attention).not.toHaveBeenCalled();
  expect(toast.success).toHaveBeenCalledWith('Saved! ⭐ +2', { low: true });
  expect(store.getState()).toMatchObject({ pending: null, sending: false });
});

it('finishing its own save leaves a different stored entry alone', async () => {
  const other = JSON.stringify({ clientId: 'other-tab', ...entry });
  const store = createPendingSaveStore({
    send: () => {
      localStorage.setItem(STORAGE_KEY, other);
      return Promise.resolve(makeActivity());
    },
    toast,
    refreshState,
  });
  await store.retry();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(other);
});

it('finishing its own save removes its own entry', async () => {
  const store = createPendingSaveStore({ send: () => Promise.resolve(makeActivity()), toast, refreshState });
  await store.retry();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});
