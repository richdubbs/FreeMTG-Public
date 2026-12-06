/**
 * The Arcane Sanctum template's background canvas behind the Home screen (profiles/sanctum.ts): decorative only (hidden from screen readers, no pointer
 * events). The five-color mana astrolabe centers itself on `.home-emblem`, measured periodically without layout thrashing. Static stone and carved
 * leylines are painted once per size and palette into an offscreen layer; each animation frame draws the turning rings, orbiting mana gems, leyline
 * surges and rising spellfire embers at ~40 fps. With backgrounds still or system reduced motion, it advances to a poised moment, paints once and stops.
 */
import { useEffect, useRef } from 'react';
import { createSanctum, drawSanctum, paintVault, resizeSanctum, stepSanctum, type Pt, type SanctumColors, type SanctumSceneState } from './sanctum';

const MAX_STEP = 0.05;
const FRAME_MS = 24;
const MAX_DPR = 1.25;

function mediaReducedMotion(): MediaQueryList | null {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  } catch {
    return null;
  }
}

function logoCenter(canvas: HTMLCanvasElement): Pt {
  const fallback = { x: 0.5, y: 0.33 };
  try {
    const logo = document.querySelector('.home-emblem');
    const box = canvas.getBoundingClientRect();
    if (!logo || box.width < 1 || box.height < 1) return fallback;
    const r = logo.getBoundingClientRect();
    const x = (r.left + r.width / 2 - box.left) / box.width;
    const y = (r.top + r.height / 2 - box.top) / box.height;
    return Number.isFinite(x) && Number.isFinite(y) && x > 0 && x < 1 && y > 0 && y < 1
      ? { x: Math.round(x * 200) / 200, y: Math.round(y * 200) / 200 }
      : fallback;
  } catch {
    return fallback;
  }
}

export function SanctumScene({ colors, still = false }: { colors: SanctumColors; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { gilt, ember, aether, stone } = colors;
  useEffect(() => {
    const canvas = ref.current;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas?.getContext('2d') ?? null;
    } catch {
      ctx = null;
    }
    if (!canvas || !ctx) return;
    const paint = ctx;
    const palette: SanctumColors = { gilt, ember, aether, stone };
    const mql = mediaReducedMotion();
    let frozen = still || Boolean(mql?.matches);
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    let scene: SanctumSceneState | null = null;
    let vault: HTMLCanvasElement | null = null;

    const makeVaultLayer = (s: SanctumSceneState): HTMLCanvasElement | null => {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const g = c.getContext('2d');
      if (!g) return null;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintVault(g, s, palette);
      return c;
    };

    let measured = -Infinity;
    const fit = (now = performance.now()) => {
      const w = Math.max(1, Math.round(canvas.clientWidth));
      const h = Math.max(1, Math.round(canvas.clientHeight));
      let center = scene?.center ?? logoCenter(canvas);
      if (scene && now - measured > 700) {
        measured = now;
        const found = logoCenter(canvas);
        if (Math.abs(found.x - center.x) > 0.015 || Math.abs(found.y - center.y) > 0.015) center = found;
      }
      if (scene && scene.w === w && scene.h === h && scene.center === center) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      paint.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (scene) resizeSanctum(scene, w, h, center);
      else scene = createSanctum(w, h, 2026, center);
      vault = makeVaultLayer(scene);
    };

    fit();
    if (frozen) {
      for (let i = 0; i < 300; i++) stepSanctum(scene!, 1 / 60);
      drawSanctum(paint, scene!, palette, vault);
    }

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (frozen) return;
      frame = requestAnimationFrame(tick);
      if (last && now - last < FRAME_MS) return;
      const dt = last ? Math.min(MAX_STEP, (now - last) / 1000) : 0;
      last = now;
      fit(now);
      stepSanctum(scene!, dt);
      drawSanctum(paint, scene!, palette, vault);
    };
    if (!frozen) frame = requestAnimationFrame(tick);

    const onMotionChange = () => {
      const nextFrozen = still || Boolean(mql?.matches);
      if (nextFrozen === frozen) return;
      frozen = nextFrozen;
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (frozen) {
        if (scene) drawSanctum(paint, scene, palette, vault);
      } else {
        frame = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      measured = -Infinity;
      fit();
      if (frozen) drawSanctum(paint, scene!, palette, vault);
    };
    const onPointer = (e: PointerEvent) => {
      if (!scene || frozen) return;
      scene.pointer.x = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1));
      scene.pointer.y = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    mql?.addEventListener?.('change', onMotionChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      mql?.removeEventListener?.('change', onMotionChange);
    };
  }, [still, gilt, ember, aether, stone]);
  return <canvas ref={ref} className="sanctum-scene" aria-hidden="true" />;
}
