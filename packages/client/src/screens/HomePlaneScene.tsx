/**
 * Full-screen GPU shader background behind the Home screen, rendering the five-color Mana Convergence (White, Blue, Black, Red, Green)
 * with domain-warped elemental currents, pentagonal ley-lines, a rotating astrolabe, and GPU-animated mana motes.
 * Supports smooth color attunement, pointer parallax, reduced motion, optional cycling, and automatic FPS protection via `startHomeLoop`.
 */
import { useEffect, useRef } from 'react';
import { sanctumMusic } from '../audio/sanctumMusic';
import { startHomeLoop } from './homeMotion';
import { createConvergenceRenderer, evaluateSanctumCycle, focusTargetFor } from './planes/convergenceRenderer';
import type { ManaPlaneId } from './planes/types';

const MAX_DPR = 1.25;
const MAX_STEP = 0.05;
const CYCLE_INTERVAL_MS = 15_000;
const STILL_TIME = 4.2;

function reducedMotion(): MediaQueryList | null {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  } catch {
    return null;
  }
}

export interface HomePlaneSceneProps {
  plane: ManaPlaneId;
  cycle?: boolean;
  still?: boolean;
  /** Time the frames and make the picture still for good when they are too slow (Settings "Moving home picture" left on its own). */
  watch?: boolean;
  sanctum?: boolean;
  onCyclePlane?: () => void;
}

export function HomePlaneScene({ plane, cycle = true, still = false, watch = false, sanctum = false, onCyclePlane }: HomePlaneSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desiredPlaneRef = useRef<ManaPlaneId>(plane);
  const cycleRef = useRef<boolean>(cycle);
  const cycleCbRef = useRef(onCyclePlane);
  const sanctumRef = useRef<boolean>(sanctum);
  const refreshFrozenRef = useRef<(() => void) | null>(null);
  desiredPlaneRef.current = plane;
  cycleRef.current = cycle;
  cycleCbRef.current = onCyclePlane;
  sanctumRef.current = sanctum;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = createConvergenceRenderer(canvas);
    if (!renderer) return;

    canvas.classList.add('is-live');
    const mql = reducedMotion();
    let frozen = still || Boolean(mql?.matches);

    let width = 1;
    let height = 1;
    const fit = () => {
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      const cw = Math.max(1, Math.round((canvas.clientWidth || window.innerWidth) * dpr));
      const ch = Math.max(1, Math.round((canvas.clientHeight || window.innerHeight) * dpr));
      if (cw === width && ch === height) return;
      width = cw;
      height = ch;
      canvas.width = width;
      canvas.height = height;
    };
    fit();

    let elapsed = STILL_TIME;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let ptrX = 0;
    let ptrY = 0;
    const focus: [number, number, number, number, number] = [...focusTargetFor(desiredPlaneRef.current, cycleRef.current)];

    const drawFrame = () => {
      fit();
      if (sanctumRef.current) {
        const cyc = evaluateSanctumCycle(elapsed);
        sanctumMusic().setIntensity(cyc.energy, cyc.surge, cyc.portal);
      }
      renderer.render({
        width,
        height,
        time: elapsed,
        pointerX: ptrX,
        pointerY: ptrY,
        focus,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      targetPtrX = (e.clientX / w - 0.5) * 2;
      targetPtrY = (e.clientY / h - 0.5) * 2;
    };
    const onPointerLeave = () => {
      targetPtrX = 0;
      targetPtrY = 0;
    };
    const onResize = () => {
      fit();
      if (frozen) drawFrame();
    };

    let stopLoop: (() => void) | null = null;
    const step = (_now: number, rawDt: number) => {
      if (frozen) return;
      const dt = Math.min(MAX_STEP, Math.max(0.001, rawDt || 1 / 60));
      elapsed += dt;

      const lerpPtr = 1 - Math.exp(-dt * 4.2);
      ptrX += (targetPtrX - ptrX) * lerpPtr;
      ptrY += (targetPtrY - ptrY) * lerpPtr;

      const targetFocus = focusTargetFor(desiredPlaneRef.current, cycleRef.current);
      const lerpFocus = 1 - Math.exp(-dt * 2.4);
      for (let i = 0; i < 5; i++) {
        focus[i] = focus[i]! + (targetFocus[i]! - focus[i]!) * lerpFocus;
      }

      drawFrame();
    };

    const startLoop = () => {
      if (stopLoop || frozen) return;
      stopLoop = startHomeLoop(step, watch);
    };

    const endLoop = () => {
      stopLoop?.();
      stopLoop = null;
    };

    const onMql = () => {
      frozen = still || Boolean(mql?.matches);
      if (frozen) {
        endLoop();
        drawFrame();
      } else {
        startLoop();
      }
    };

    refreshFrozenRef.current = () => {
      if (!frozen) return;
      const targetFocus = focusTargetFor(desiredPlaneRef.current, cycleRef.current);
      for (let i = 0; i < 5; i++) focus[i] = targetFocus[i]!;
      drawFrame();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    mql?.addEventListener?.('change', onMql);

    drawFrame();
    if (!frozen) startLoop();

    return () => {
      refreshFrozenRef.current = null;
      endLoop();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      mql?.removeEventListener?.('change', onMql);
      canvas.classList.remove('is-live');
      renderer.dispose();
    };
  }, [still, watch]);

  useEffect(() => {
    refreshFrozenRef.current?.();
  }, [plane, cycle]);

  useEffect(() => {
    if (!cycle || still) return;
    const mql = reducedMotion();
    if (mql?.matches) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      cycleCbRef.current?.();
    }, CYCLE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [cycle, still]);

  return <canvas ref={canvasRef} className={sanctum ? 'home-plane-scene sanctum-scene' : 'home-plane-scene'} aria-hidden="true" />;
}
