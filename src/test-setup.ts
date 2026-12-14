import '@testing-library/jest-dom/vitest';

// Node has its own global `localStorage` (undefined without a flag), which keeps Vitest from installing jsdom's.
const { jsdom } = globalThis as unknown as { jsdom: { window: Window } };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: jsdom.window.localStorage });
Object.defineProperty(globalThis, 'Storage', {
  configurable: true,
  value: (jsdom.window as unknown as { Storage: typeof Storage }).Storage,
});
