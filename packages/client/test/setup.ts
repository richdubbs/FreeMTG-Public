/** Client test setup (jsdom): unmount rendered trees after each test (Vitest runs without globals, so Testing Library cannot do it by itself). */
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node 25 and later define their own `localStorage` and `sessionStorage` globals, which stay empty objects without `--localstorage-file`
// and hide jsdom's: put jsdom's storage back so the page code and the tests share one working store.
const dom = (globalThis as { jsdom?: { window: Window } }).jsdom;
for (const key of ['localStorage', 'sessionStorage'] as const) {
  const current = (globalThis as Record<string, unknown>)[key] as Storage | undefined;
  if (dom !== undefined && typeof current?.clear !== 'function') {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
  }
}

afterEach(() => {
  cleanup();
  // The app keeps the screen in the address (app/nav.tsx): the next test starts at Home.
  if (typeof window !== 'undefined' && window.location.hash !== '') window.history.replaceState(null, '', window.location.pathname + window.location.search);
});
