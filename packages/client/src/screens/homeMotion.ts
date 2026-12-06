/**
 * When the moving picture behind Home (HomePlaneScene, HomeBackdrop, SpaceBattle, FractureScene) may draw frames. It stops, keeping its last frame:
 * - while the page is hidden (another tab in front, the window minimised);
 * - while a screen's code or another large file is loading (`whileLoading`), so the picture does not compete with it for the main thread;
 * - for good when its frames come too slowly (`FrameWatch`): the setting becomes `homePicture: 'slow'` and the picture is drawn still, until the
 *   player turns it back on in Settings.
 * The setting `homePicture` ('auto' | 'on' | 'off' | 'slow', settings.ts) is the Settings switch "Moving home picture".
 */
import { settingsStore, type HomePictureMode } from '../settings/settings';

/** Frames before this are not timed: the first ones also build the scene and compile shaders. */
export const WARMUP_MS = 1000;
/** How long frames are timed before deciding. */
export const WATCH_MS = 3000;
/** A typical frame interval above this (under 20 frames a second) is too slow: the picture then costs more than it shows. */
export const SLOW_FRAME_MS = 50;

let loading = 0;
const listeners = new Set<() => void>();
let visibilityHooked = false;

function notify(): void {
  for (const fn of [...listeners]) fn();
}

function pageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

/** True while the home picture should not draw new frames (page hidden, or something loading). */
export function homeMotionPaused(): boolean {
  return loading > 0 || pageHidden();
}

/** Calls `fn` whenever `homeMotionPaused()` may have changed; returns the unsubscribe. */
export function subscribeHomeMotion(fn: () => void): () => void {
  if (!visibilityHooked && typeof document !== 'undefined') {
    visibilityHooked = true;
    document.addEventListener('visibilitychange', notify);
  }
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Pauses the home picture until `p` settles; returns `p`. */
export function whileLoading<T>(p: Promise<T>): Promise<T> {
  loading++;
  notify();
  const done = () => {
    loading--;
    notify();
  };
  p.then(done, done);
  return p;
}

/** The picture is drawn still (one frame, no loop). */
export function homePictureStill(mode: HomePictureMode): boolean {
  return mode === 'off' || mode === 'slow';
}

/** Records that the picture drew too slowly, unless the player chose "on" themselves. */
export function reportSlowHomePicture(): void {
  const store = settingsStore();
  if (store.get().homePicture === 'auto') store.update({ homePicture: 'slow' });
}

/**
 * Times the picture's frames: after `WARMUP_MS`, the intervals over `WATCH_MS` of moving (pauses not counted); when their median is above
 * `SLOW_FRAME_MS` it calls `onSlow` once. It decides once per picture.
 */
export class FrameWatch {
  private started = -1;
  private last = -1;
  private readonly gaps: number[] = [];
  private decided = false;

  constructor(private readonly onSlow: () => void) {}

  /** A frame was drawn at `now` (ms, requestAnimationFrame's time). */
  frame(now: number): void {
    if (this.decided) return;
    if (this.started < 0) this.started = now;
    if (this.last >= 0 && now - this.started > WARMUP_MS) this.gaps.push(now - this.last);
    this.last = now;
    const timed = this.gaps.reduce((a, b) => a + b, 0);
    if (timed < WATCH_MS) return;
    this.decided = true;
    const sorted = [...this.gaps].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    if (median > SLOW_FRAME_MS) this.onSlow();
  }

  /** The loop paused: the gap across the pause is not a frame. */
  pause(): void {
    this.last = -1;
  }
}

/**
 * Runs `draw(now, dt)` on every animation frame while the picture is not paused (dt in seconds since the previous drawn frame, 0 on the first one
 * after a start or a pause), and times the frames when `watch`. Returns a function that stops it.
 */
export function startHomeLoop(draw: (now: number, dt: number) => void, watch: boolean): () => void {
  if (typeof requestAnimationFrame !== 'function') return () => {};
  const frames = watch ? new FrameWatch(reportSlowHomePicture) : null;
  let frame = 0;
  let last = 0;
  let stopped = false;
  const tick = (now: number) => {
    frame = 0;
    if (stopped || homeMotionPaused()) return;
    frame = requestAnimationFrame(tick);
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    frames?.frame(now);
    draw(now, dt);
  };
  const sync = () => {
    if (stopped) return;
    if (homeMotionPaused()) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      frames?.pause();
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  };
  const unsubscribe = subscribeHomeMotion(sync);
  sync();
  return () => {
    stopped = true;
    unsubscribe();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}
