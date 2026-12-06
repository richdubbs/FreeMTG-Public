/**
 * The Arcane Sanctum's round room (public/sanctum/room.bin, screens/sanctum): the room file reads back whole, every color of magic gets the same
 * share of stained glass, and the camera's turn keeps step with the portals so that their gates stand clear of the menu when they open.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluateSanctumCycle, SANCTUM_CYCLE_DURATION } from '../src/screens/planes/convergenceRenderer';
import { cameraAt, project, turnAt, TURN_SECONDS } from '../src/screens/sanctum/roomCamera';
import { parseRoom, type Vec3 } from '../src/screens/sanctum/roomData';
import { buildSprites, SPRITE_BEAM, SPRITE_FLAME, SPRITE_FLOATS } from '../src/screens/sanctum/roomSprites';

const GLASS = 4;
const file = readFileSync(path.resolve(__dirname, '../public/sanctum/room.bin'));
const room = parseRoom(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const view = new DataView(room.vertices.buffer, room.vertices.byteOffset, room.vertices.byteLength);

const at = (v: number): Vec3 => {
  const metres = room.head.unit / 32767;
  return [view.getInt16(v * 16, true) * metres, view.getInt16(v * 16 + 2, true) * metres, view.getInt16(v * 16 + 4, true) * metres];
};
const materialOf = (v: number) => room.head.materials[view.getUint16(v * 16 + 6, true)]!;

describe('the room file', () => {
  it('reads back whole, every triangle naming vertices and materials that exist', () => {
    expect(room.head.vertices).toBeGreaterThan(50_000);
    expect(room.indices.length % 3).toBe(0);
    let highest = 0;
    for (const i of room.indices) if (i > highest) highest = i;
    expect(highest).toBeLessThan(room.head.vertices);
    for (let v = 0; v < room.head.vertices; v++) if (!materialOf(v)) throw new Error(`vertex ${v} has no material`);
    expect(room.head.braziers).toHaveLength(5);
  });

  it('is refused when it is not a room or is cut off', () => {
    expect(() => parseRoom(new TextEncoder().encode('not a room at all').buffer as ArrayBuffer)).toThrow(/not a Sanctum room/);
    expect(() => parseRoom(file.buffer.slice(file.byteOffset, file.byteOffset + 4000) as ArrayBuffer)).toThrow();
  });

  it('is round: no part of it lies far beyond the outer wall', () => {
    for (let v = 0; v < room.head.vertices; v += 7) {
      const [x, y] = at(v);
      // The flat gate frames tuck their outer corners just behind the curved wall.
      expect(Math.hypot(x, y)).toBeLessThan(room.head.wall + 0.8);
    }
  });

  it('gives each of the five colors of magic the same share of stained glass', () => {
    const area = [0, 0, 0, 0, 0];
    for (let t = 0; t < room.indices.length; t += 3) {
      const m = materialOf(room.indices[t]!);
      if (m.kind !== GLASS || m.sector < 0) continue;
      const [a, b, c] = [at(room.indices[t]!), at(room.indices[t + 1]!), at(room.indices[t + 2]!)];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
      const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
      area[m.sector]! += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    }
    const mean = area.reduce((s, a) => s + a, 0) / 5;
    expect(mean).toBeGreaterThan(10);
    for (const share of area) expect(Math.abs(share - mean) / mean).toBeLessThan(0.05);
  });

  it('places a living flame at every brazier and candle, and a beam of mana on every gem', () => {
    const sprites = buildSprites(room.head);
    const count = (kind: number) => sprites.filter((_, i) => i % SPRITE_FLOATS === 3 && sprites[i] === kind).length;
    expect(count(SPRITE_FLAME)).toBe(room.head.braziers.length * 3 + room.head.candles.length);
    expect(count(SPRITE_BEAM)).toBe(5);
  });
});

describe('the turning camera', () => {
  const gate = (k: number): Vec3 => {
    const a = (k * Math.PI * 2) / 5;
    return [Math.sin(a) * room.head.portal.radius, Math.cos(a) * room.head.portal.radius, 3.2];
  };

  it('goes all the way round the room, one color’s bay each cycle', () => {
    expect(TURN_SECONDS).toBeCloseTo(SANCTUM_CYCLE_DURATION * 5);
    expect(turnAt(20 + SANCTUM_CYCLE_DURATION) - turnAt(20)).toBeCloseTo((Math.PI * 2) / 5);
    expect(turnAt(20 + TURN_SECONDS)).toBeCloseTo(turnAt(20));
  });

  it('has two open portals standing to either side of the menu every time they open', () => {
    for (let c = 0; c < 5; c++) {
      for (let s = 31; s <= 41; s += 2) {
        const seconds = c * SANCTUM_CYCLE_DURATION + s;
        expect(evaluateSanctumCycle(seconds).portal).toBeGreaterThan(0.5);
        const camera = cameraAt(room.head.camera, turnAt(seconds), 1600, 900);
        const seen = [0, 1, 2, 3, 4].map((k) => project(camera, gate(k))).filter((p) => p !== null && p.x > 0.05 && p.x < 0.95);
        // The title and buttons fill the middle third; a gate's middle stands outside it on each side.
        expect(seen.some((p) => p!.x < 0.34), `left at ${seconds}s`).toBe(true);
        expect(seen.some((p) => p!.x > 0.66), `right at ${seconds}s`).toBe(true);
      }
    }
  });
});
