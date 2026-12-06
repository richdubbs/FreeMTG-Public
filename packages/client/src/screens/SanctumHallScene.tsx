/**
 * Home's background for the Arcane Sanctum: the round five-bay room (screens/sanctum), turning slowly so all of it passes by. It follows the
 * Sanctum's cycle (calm, awakening, surge, portal, subsiding): each color's bay stirs, a tear forms in its sealed gate, and a portal to its plane of
 * magic opens behind the pillars; the music is told how strong the moment is. It takes no notice of the pointer. Until the room has loaded, or where
 * it cannot be drawn, the still picture of the room behind the canvas shows (theme/sanctum-scene.css). With backgrounds still or reduced motion it
 * paints one moment with the portals open. It draws only while homeMotion.ts allows.
 */
import { useEffect, useRef } from 'react';
import { sanctumMusic } from '../audio/sanctumMusic';
import { startHomeLoop } from './homeMotion';
import { evaluateSanctumCycle, focusTargetFor } from './planes/convergenceRenderer';
import type { ManaPlaneId } from './planes/types';
import { turnAt } from './sanctum/roomCamera';
import { loadRoom } from './sanctum/roomData';
import { createRoomRenderer, type RoomRenderer } from './sanctum/roomRenderer';

const MAX_DPR = 1.25;
const MAX_STEP = 0.05;
const CYCLE_INTERVAL_MS = 15_000;
/** Where in the cycle watching begins: the Sanctum is already waking, so the first portals open within a few breaths. */
export const START_SECONDS = 17;
/** The moment painted when the background is still: every portal open. */
export const STILL_SECONDS = 36;

function reducedMotion(): MediaQueryList | null {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  } catch {
    return null;
  }
}

/** A development aid: `?sanctum=<seconds>,<turn in degrees>` in a dev server's address holds one moment of the room. */
function heldMoment(): { seconds: number; turn: number } | null {
  if (!import.meta.env.DEV) return null;
  const found = /[?&]sanctum=([\d.]+),([\d.]+)/.exec(window.location.search);
  return found ? { seconds: Number(found[1]), turn: (Number(found[2]) * Math.PI) / 180 } : null;
}

export interface SanctumHallSceneProps {
  plane: ManaPlaneId;
  cycle?: boolean;
  still?: boolean;
  /** Time the frames and make the picture still for good when they are too slow (Settings "Moving home picture" left on its own). */
  watch?: boolean;
  onCyclePlane?: () => void;
}

export function SanctumHallScene({ plane, cycle = true, still = false, watch = false, onCyclePlane }: SanctumHallSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const planeRef = useRef(plane);
  const cycleRef = useRef(cycle);
  const cycleCbRef = useRef(onCyclePlane);
  const refreshRef = useRef<(() => void) | null>(null);
  planeRef.current = plane;
  cycleRef.current = cycle;
  cycleCbRef.current = onCyclePlane;

  useEffect(() => {
    const canvas = canvasRef.current;
    // Without WebGL 2 (tests, very old graphics) there is nothing to load.
    if (!canvas || typeof WebGL2RenderingContext === 'undefined') return;
    let gone = false;
    let renderer: RoomRenderer | null = null;
    let stopLoop: (() => void) | null = null;
    const mql = reducedMotion();
    const held = heldMoment();
    let frozen = still || Boolean(mql?.matches) || held !== null;
    let watched = 0;
    const focus = [...focusTargetFor(planeRef.current, cycleRef.current)] as number[];

    const draw = () => {
      if (!renderer) return;
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      const width = Math.max(1, Math.round((canvas.clientWidth || window.innerWidth) * dpr));
      const height = Math.max(1, Math.round((canvas.clientHeight || window.innerHeight) * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const seconds = held ? held.seconds : frozen ? STILL_SECONDS : START_SECONDS + watched;
      const state = evaluateSanctumCycle(seconds);
      sanctumMusic().setIntensity(state.energy, state.surge, state.portal);
      renderer.render({ width, height, time: seconds, turn: held ? held.turn : turnAt(seconds), cycle: state, focus });
    };

    // A held picture is painted on a frame of its own, and once more after the fade-in: a single paint made between frames can be lost.
    let frameAsked = 0;
    let again: ReturnType<typeof setTimeout> | null = null;
    const paintHeld = () => {
      cancelAnimationFrame(frameAsked);
      frameAsked = requestAnimationFrame(draw);
      if (again !== null) clearTimeout(again);
      again = setTimeout(() => {
        frameAsked = requestAnimationFrame(draw);
      }, 1000);
    };

    const step = (_now: number, rawDt: number) => {
      if (frozen) return;
      const dt = Math.min(MAX_STEP, Math.max(0.001, rawDt || 1 / 60));
      watched += dt;
      const target = focusTargetFor(planeRef.current, cycleRef.current);
      const ease = 1 - Math.exp(-dt * 3);
      for (let i = 0; i < 5; i++) focus[i] = focus[i]! + (target[i]! - focus[i]!) * ease;
      draw();
    };
    const start = () => {
      if (!stopLoop && !frozen && renderer) stopLoop = startHomeLoop(step, watch);
    };
    const stop = () => {
      stopLoop?.();
      stopLoop = null;
    };
    const onMotion = () => {
      frozen = still || Boolean(mql?.matches) || held !== null;
      if (frozen) {
        stop();
        paintHeld();
      } else start();
    };
    const onResize = () => {
      if (frozen) paintHeld();
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      stop();
      renderer = null;
      canvas.classList.remove('is-live');
    };
    refreshRef.current = () => {
      if (!frozen) return;
      const target = focusTargetFor(planeRef.current, cycleRef.current);
      for (let i = 0; i < 5; i++) focus[i] = target[i]!;
      paintHeld();
    };

    window.addEventListener('resize', onResize, { passive: true });
    canvas.addEventListener('webglcontextlost', onLost);
    mql?.addEventListener?.('change', onMotion);

    loadRoom()
      .then((room) => (gone ? null : createRoomRenderer(canvas, room, () => !gone)))
      .then((made) => {
        if (gone) {
          made?.dispose();
          return;
        }
        renderer = made;
        if (!renderer) return;
        draw();
        canvas.classList.add('is-live');
        if (frozen) paintHeld();
        else start();
      })
      .catch((e: unknown) => console.warn('[sanctum] the room could not be loaded', e));

    return () => {
      gone = true;
      refreshRef.current = null;
      stop();
      cancelAnimationFrame(frameAsked);
      if (again !== null) clearTimeout(again);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      mql?.removeEventListener?.('change', onMotion);
      canvas.classList.remove('is-live');
      renderer?.dispose();
      renderer = null;
    };
  }, [still, watch]);

  useEffect(() => {
    refreshRef.current?.();
  }, [plane, cycle]);

  useEffect(() => {
    if (!cycle || still || reducedMotion()?.matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) cycleCbRef.current?.();
    }, CYCLE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [cycle, still]);

  return <canvas ref={canvasRef} className="home-plane-scene sanctum-scene sanctum-hall-scene" aria-hidden="true" />;
}
