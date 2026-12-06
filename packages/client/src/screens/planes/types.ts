/**
 * The five Magic color planes (White, Blue, Black, Red, Green) for the 3D Home screen backdrop: metadata, deterministic PRNG, 3D math utilities,
 * and a persistent localStorage store for the active plane and auto-cycle mode.
 */
import { useSyncExternalStore } from 'react';

export type ManaPlaneId = 'W' | 'U' | 'B' | 'R' | 'G';
export const MANA_PLANE_IDS: readonly ManaPlaneId[] = ['W', 'U', 'B', 'R', 'G'];

export interface PlaneInfo {
  id: ManaPlaneId;
  colorName: string;
  title: string;
  subtitle: string;
  swatch: string;
  glow: string;
}

export const PLANE_INFO: Readonly<Record<ManaPlaneId, PlaneInfo>> = {
  W: {
    id: 'W',
    colorName: 'White',
    title: 'Sunlit Plains',
    subtitle: 'Alabaster citadels & seraphs',
    swatch: '#f5d98e',
    glow: '#fff5cc',
  },
  U: {
    id: 'U',
    colorName: 'Blue',
    title: 'Sapphire Isles',
    subtitle: 'Sky archipelagos & leviathans',
    swatch: '#4aa8ff',
    glow: '#b8ecff',
  },
  B: {
    id: 'B',
    colorName: 'Black',
    title: 'Eclipsed Mire',
    subtitle: 'Obsidian spires & abyssal drakes',
    swatch: '#a35cff',
    glow: '#e0c2ff',
  },
  R: {
    id: 'R',
    colorName: 'Red',
    title: 'Volcanic Peaks',
    subtitle: 'Sky-forges & soaring hellkites',
    swatch: '#ff5733',
    glow: '#ffd180',
  },
  G: {
    id: 'G',
    colorName: 'Green',
    title: 'Ancient Canopy',
    subtitle: 'World-trees & forest titans',
    swatch: '#35d073',
    glow: '#b8ffd0',
  },
};

export type Vec3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];

export function seeded(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let z = Math.imul(state ^ (state >>> 15), 1 | state);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

export function v3(x: number, y: number, z: number): Vec3 {
  return [x, y, z];
}

export function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function len3(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function norm3(a: Vec3): Vec3 {
  const l = len3(a);
  return l > 1e-7 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
}

export function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function hexRgb(hex: string): RGB {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  if (!Number.isFinite(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** Column-major 4x4 perspective matrix. */
export function perspective(fovYRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovYRad * 0.5);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / Math.max(0.1, aspect);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

/** Column-major 4x4 lookAt view matrix plus orthonormal camera basis vectors. */
export function lookAtBasis(eye: Vec3, target: Vec3, worldUp: Vec3 = [0, 1, 0]): { view: Float32Array; forward: Vec3; right: Vec3; up: Vec3 } {
  const forward = norm3(sub3(target, eye));
  const right = norm3(cross3(forward, worldUp));
  const up = norm3(cross3(right, forward));
  const view = new Float32Array(16);
  view[0] = right[0];
  view[4] = right[1];
  view[8] = right[2];
  view[12] = -dot3(right, eye);

  view[1] = up[0];
  view[5] = up[1];
  view[9] = up[2];
  view[13] = -dot3(up, eye);

  view[2] = -forward[0];
  view[6] = -forward[1];
  view[10] = -forward[2];
  view[14] = dot3(forward, eye);

  view[15] = 1;
  return { view, forward, right, up };
}

export function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4]!;
    const b1 = b[col * 4 + 1]!;
    const b2 = b[col * 4 + 2]!;
    const b3 = b[col * 4 + 3]!;
    out[col * 4] = a[0]! * b0 + a[4]! * b1 + a[8]! * b2 + a[12]! * b3;
    out[col * 4 + 1] = a[1]! * b0 + a[5]! * b1 + a[9]! * b2 + a[13]! * b3;
    out[col * 4 + 2] = a[2]! * b0 + a[6]! * b1 + a[10]! * b2 + a[14]! * b3;
    out[col * 4 + 3] = a[3]! * b0 + a[7]! * b1 + a[11]! * b2 + a[15]! * b3;
  }
  return out;
}

export function nextManaPlane(current: ManaPlaneId, step = 1): ManaPlaneId {
  const idx = MANA_PLANE_IDS.indexOf(current);
  const next = (((idx < 0 ? 0 : idx) + step) % MANA_PLANE_IDS.length + MANA_PLANE_IDS.length) % MANA_PLANE_IDS.length;
  return MANA_PLANE_IDS[next]!;
}

export const HOME_PLANE_STORAGE_KEY = 'openmtg.homePlane.v1';

export interface HomePlaneState {
  plane: ManaPlaneId;
  cycle: boolean;
  overrideTemplate: boolean;
}

export const DEFAULT_HOME_PLANE_STATE: HomePlaneState = {
  plane: 'W',
  cycle: true,
  overrideTemplate: false,
};

export function sanitizeHomePlaneState(raw: unknown): HomePlaneState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_HOME_PLANE_STATE };
  const r = raw as Record<string, unknown>;
  const plane = MANA_PLANE_IDS.includes(r.plane as ManaPlaneId) ? (r.plane as ManaPlaneId) : DEFAULT_HOME_PLANE_STATE.plane;
  const cycle = typeof r.cycle === 'boolean' ? r.cycle : DEFAULT_HOME_PLANE_STATE.cycle;
  const overrideTemplate = typeof r.overrideTemplate === 'boolean' ? r.overrideTemplate : DEFAULT_HOME_PLANE_STATE.overrideTemplate;
  return { plane, cycle, overrideTemplate };
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadHomePlaneState(storage: Storage | null = browserStorage()): HomePlaneState {
  try {
    const text = storage?.getItem(HOME_PLANE_STORAGE_KEY);
    return sanitizeHomePlaneState(text ? JSON.parse(text) : null);
  } catch {
    return { ...DEFAULT_HOME_PLANE_STATE };
  }
}

export function saveHomePlaneState(state: HomePlaneState, storage: Storage | null = browserStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(HOME_PLANE_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Reactive store for the Home screen's active color plane and cycling state. */
export class HomePlaneStore {
  private current: HomePlaneState;
  private readonly listeners = new Set<() => void>();
  persisted = true;

  constructor(private readonly storage: Storage | null = browserStorage()) {
    this.current = loadHomePlaneState(storage);
  }

  readonly get = (): HomePlaneState => this.current;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private commit(next: HomePlaneState): void {
    this.current = sanitizeHomePlaneState(next);
    this.persisted = saveHomePlaneState(this.current, this.storage);
    for (const l of [...this.listeners]) l();
  }

  readonly selectPlane = (id: ManaPlaneId): void => {
    this.commit({ plane: id, cycle: false, overrideTemplate: true });
  };

  readonly setCycle = (on: boolean): void => {
    this.commit({
      ...this.current,
      cycle: on,
      overrideTemplate: on ? true : this.current.overrideTemplate,
    });
  };

  readonly advancePlane = (): void => {
    this.commit({
      ...this.current,
      plane: nextManaPlane(this.current.plane),
    });
  };

  readonly resetToTheme = (): void => {
    this.commit({
      ...this.current,
      overrideTemplate: false,
      cycle: false,
    });
  };
}

let shared: HomePlaneStore | null = null;

export function homePlaneStore(): HomePlaneStore {
  shared ??= new HomePlaneStore();
  return shared;
}

export function resetHomePlaneStoreForTests(store: HomePlaneStore | null = null): void {
  shared = store;
}

export function useHomePlane(store: HomePlaneStore = homePlaneStore()): HomePlaneState {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
