/**
 * The camera of the Sanctum's round room: it stands inside the colonnade, looks across the casting circle and travels slowly round it, so the room
 * turns past it. Its framing matches the still picture behind the menus (`background: center / cover` of a 16:9 render).
 */
import { SANCTUM_CYCLE_DURATION } from '../planes/convergenceRenderer';
import type { RoomHead, Vec3 } from './roomData';

/** The angle from one color's bay to the next. */
const BAY = (Math.PI * 2) / 5;
/** The middle of the cycle's open-portal time, in seconds into the cycle. */
const PORTAL_MIDDLE = 36;

/** Seconds for the room to turn all the way round: one bay each cycle. */
export const TURN_SECONDS = SANCTUM_CYCLE_DURATION * 5;

/**
 * Radians the camera has travelled round the room at `seconds` of the Sanctum's cycle. The turn keeps step with the cycle so that, each time the
 * portals open, the view is looking between two bays: their gates stand to either side of the menu, clear of the title and the buttons.
 */
export function turnAt(seconds: number): number {
  const turn = BAY / 2 + ((seconds - PORTAL_MIDDLE) / SANCTUM_CYCLE_DURATION) * BAY;
  const full = Math.PI * 2;
  return ((turn % full) + full) % full;
}

export interface CameraFrame {
  eye: Vec3;
  right: Vec3;
  forward: Vec3;
  /** Tangents of half the horizontal and vertical view angles. */
  tan: [number, number];
  /** How far the picture is shifted up, in clip units (a lens shift, so upright lines stay upright). */
  shift: number;
}

const BASE_ASPECT = 16 / 9;

export function cameraAt(camera: RoomHead['camera'], turn: number, width: number, height: number): CameraFrame {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const aspect = Math.max(0.1, width / Math.max(1, height));
  const baseH = 18 / camera.lens;
  const baseV = baseH / BASE_ASPECT;
  const wide = aspect >= BASE_ASPECT;
  const tan: [number, number] = wide ? [baseH, baseH / aspect] : [baseV * aspect, baseV];
  const shift = -camera.shift * 2 * BASE_ASPECT * (wide ? aspect / BASE_ASPECT : 1);
  return {
    eye: [-s * camera.radius, -c * camera.radius, camera.height],
    right: [c, -s, 0],
    forward: [s, c, 0],
    tan,
    shift,
  };
}

/** Where a point of the room lands, in 0..1 across and down the view; null when it is behind the camera. */
export function project(frame: CameraFrame, point: Vec3): { x: number; y: number; depth: number } | null {
  const dx = point[0] - frame.eye[0];
  const dy = point[1] - frame.eye[1];
  const dz = point[2] - frame.eye[2];
  const depth = dx * frame.forward[0] + dy * frame.forward[1] + dz * frame.forward[2];
  if (depth <= 0.01) return null;
  const cx = (dx * frame.right[0] + dy * frame.right[1] + dz * frame.right[2]) / (depth * frame.tan[0]);
  const cy = dz / (depth * frame.tan[1]) + frame.shift;
  return { x: (cx + 1) / 2, y: (1 - cy) / 2, depth };
}
