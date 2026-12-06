/**
 * The moving home picture's switch (screens/homeMotion.ts): it stops while the page is hidden or something loads, goes still for good when its
 * frames are too slow, and the Settings switch "Moving home picture".
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { FrameWatch, homeMotionPaused, homePictureStill, reportSlowHomePicture, startHomeLoop, whileLoading } from '../src/screens/homeMotion';
import { DEFAULT_SETTINGS, resetSettingsStoreForTests, sanitizeSettings, SettingsStore } from '../src/settings/settings';
import { SettingsScreen } from '../src/settings/SettingsScreen';
import { memoryStorage } from './game-fixtures';

/** A hand-driven requestAnimationFrame. */
function fakeFrames() {
  let next = 1;
  const queue = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    queue.set(next, cb);
    return next++;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id));
  let now = 0;
  return {
    pending: () => queue.size,
    /** Runs the waiting frames `n` times, `gap` ms apart. */
    run(n: number, gap = 16) {
      for (let i = 0; i < n; i++) {
        now += gap;
        const due = [...queue.values()];
        queue.clear();
        for (const cb of due) cb(now);
      }
    },
  };
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}

let store: SettingsStore;
beforeEach(() => {
  store = new SettingsStore(memoryStorage());
  resetSettingsStoreForTests(store);
});
afterEach(() => {
  setHidden(false);
  resetSettingsStoreForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the setting', () => {
  it('moves by default, keeps what is stored and drops what is not understood', () => {
    expect(DEFAULT_SETTINGS.homePicture).toBe('auto');
    expect(sanitizeSettings({}).homePicture).toBe('auto');
    for (const m of ['auto', 'on', 'off', 'slow'] as const) expect(sanitizeSettings({ homePicture: m }).homePicture).toBe(m);
    expect(sanitizeSettings({ homePicture: 'sometimes' }).homePicture).toBe('auto');
    expect([homePictureStill('auto'), homePictureStill('on'), homePictureStill('off'), homePictureStill('slow')]).toEqual([false, false, true, true]);
  });

  it('a slow picture is made still only when the player left the switch alone', () => {
    reportSlowHomePicture();
    expect(store.get().homePicture).toBe('slow');
    store.update({ homePicture: 'on' });
    reportSlowHomePicture();
    expect(store.get().homePicture).toBe('on');
  });
});

describe('FrameWatch', () => {
  const feed = (w: FrameWatch, ms: number, gap: number, from = 0) => {
    for (let t = from; t <= from + ms; t += gap) w.frame(t);
  };

  it('60 or 30 frames a second is fine', () => {
    for (const gap of [16, 33]) {
      const slow = vi.fn();
      feed(new FrameWatch(slow), 10_000, gap);
      expect(slow).not.toHaveBeenCalled();
    }
  });

  it('under 20 frames a second is slow, decided once after the warm-up and about three seconds', () => {
    const slow = vi.fn();
    const w = new FrameWatch(slow);
    feed(w, 3500, 80);
    expect(slow).not.toHaveBeenCalled();
    feed(w, 1000, 80, 3600);
    expect(slow).toHaveBeenCalledTimes(1);
    feed(w, 5000, 80, 5000);
    expect(slow).toHaveBeenCalledTimes(1);
  });

  it('slow first frames and a few long stalls do not count', () => {
    const slow = vi.fn();
    const w = new FrameWatch(slow);
    feed(w, 900, 300);
    let t = 1000;
    for (let i = 0; i < 300; i++) {
      t += i % 20 === 0 ? 600 : 16;
      w.frame(t);
    }
    expect(slow).not.toHaveBeenCalled();
  });

  it('the time across a pause is not a frame', () => {
    const slow = vi.fn();
    const w = new FrameWatch(slow);
    feed(w, 2000, 16);
    w.pause();
    feed(w, 3000, 16, 60_000);
    expect(slow).not.toHaveBeenCalled();
  });
});

describe('startHomeLoop', () => {
  it('draws every frame, and not while the page is hidden or something loads', async () => {
    const frames = fakeFrames();
    const draw = vi.fn();
    const stop = startHomeLoop(draw, false);
    frames.run(3);
    expect(draw).toHaveBeenCalledTimes(3);
    expect(draw.mock.calls[0]![1]).toBe(0);
    expect(draw.mock.calls[1]![1]).toBeCloseTo(0.016);

    setHidden(true);
    expect(homeMotionPaused()).toBe(true);
    expect(frames.pending()).toBe(0);
    frames.run(5);
    expect(draw).toHaveBeenCalledTimes(3);
    setHidden(false);
    frames.run(1);
    expect(draw).toHaveBeenCalledTimes(4);
    expect(draw.mock.calls[3]![1]).toBe(0);

    let finish!: () => void;
    const loading = whileLoading(new Promise<void>((r) => (finish = r)));
    expect(homeMotionPaused()).toBe(true);
    frames.run(5);
    expect(draw).toHaveBeenCalledTimes(4);
    finish();
    await loading;
    await Promise.resolve();
    expect(homeMotionPaused()).toBe(false);
    frames.run(2);
    expect(draw).toHaveBeenCalledTimes(6);

    stop();
    frames.run(3);
    expect(draw).toHaveBeenCalledTimes(6);
    expect(frames.pending()).toBe(0);
  });

  it('a failed load resumes the picture too', async () => {
    const loading = whileLoading(Promise.reject(new Error('offline')));
    expect(homeMotionPaused()).toBe(true);
    await expect(loading).rejects.toThrow('offline');
    await Promise.resolve();
    expect(homeMotionPaused()).toBe(false);
  });

  it('with watching on, slow frames make the picture still in Settings', () => {
    const frames = fakeFrames();
    const stop = startHomeLoop(() => {}, true);
    frames.run(60, 100);
    expect(store.get().homePicture).toBe('slow');
    stop();
  });

  it('without watching, slow frames change nothing', () => {
    const frames = fakeFrames();
    const stop = startHomeLoop(() => {}, false);
    frames.run(60, 100);
    expect(store.get().homePicture).toBe('auto');
    stop();
  });
});

describe('Settings: Moving home picture', () => {
  const renderSettings = () =>
    render(
      <NavProvider initial={{ screen: 'settings' }}>
        <SettingsScreen store={store} />
      </NavProvider>,
    );
  const box = () => screen.getByRole('checkbox', { name: 'Moving home picture' }) as HTMLInputElement;

  it('turns the picture off and on', () => {
    renderSettings();
    expect(box().checked).toBe(true);
    fireEvent.click(box());
    expect(store.get().homePicture).toBe('off');
    expect(screen.getByText('The picture behind the Home screen stays still.')).toBeTruthy();
    fireEvent.click(box());
    expect(store.get().homePicture).toBe('on');
  });

  it('says when the picture was made still because it was slow, and ticking it makes it move again', () => {
    store.update({ homePicture: 'slow' });
    renderSettings();
    expect(box().checked).toBe(false);
    expect(screen.getByText(/made still because this computer drew it too slowly/)).toBeTruthy();
    fireEvent.click(box());
    expect(store.get().homePicture).toBe('on');
  });
});
