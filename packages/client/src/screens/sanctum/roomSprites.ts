/**
 * The camera-facing lights of the Sanctum's round room (flames, halos, sparks, motes, beams, the stardust of the portals, each pillar's own motes and
 * the lightning to the keystones), placed once from the room's own data. Each is eight numbers: x, y, z, kind, width, height, seed, color of magic
 * (roomShaders.ts SPRITE_VS, which moves those that travel).
 */
import type { RoomHead } from './roomData';

export const SPRITE_FLAME = 0;
export const SPRITE_HALO = 1;
export const SPRITE_SPARK = 3;
export const SPRITE_MOTE = 4;
export const SPRITE_BEAM = 5;
export const SPRITE_SUCTION = 6;
export const SPRITE_ELEMENT = 7;
export const SPRITE_ARC = 8;

export const SPRITE_FLOATS = 8;
const SPARKS_PER_BRAZIER = 34;
const MOTES = 420;
const STARDUST_PER_GATE = 90;
const MOTES_PER_PILLAR = 22;

/** Random numbers from 0 to 1 that come out the same every time for the same seed. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSprites(head: RoomHead): Float32Array {
  const rand = seeded(2026);
  const out: number[] = [];
  const add = (x: number, y: number, z: number, kind: number, w: number, h: number, seed: number, color = 0) => out.push(x, y, z, kind, w, h, seed, color);

  for (const [x, y, z] of head.braziers) {
    // The great fire and two tongues leaning beside it (its glow hangs in the air: VOLUME_FS).
    add(x, y, z + 0.5, SPRITE_FLAME, 0.82, 1.28, rand());
    add(x - 0.14, y + 0.04, z + 0.3, SPRITE_FLAME, 0.46, 0.78, rand());
    add(x + 0.15, y - 0.05, z + 0.28, SPRITE_FLAME, 0.42, 0.7, rand());
    for (let i = 0; i < SPARKS_PER_BRAZIER; i++) add(x + (rand() - 0.5) * 0.4, y + (rand() - 0.5) * 0.4, z + 0.35, SPRITE_SPARK, 0.035 + rand() * 0.05, 0, rand());
  }
  for (const [x, y, z] of head.candles) {
    add(x, y, z + 0.035, SPRITE_FLAME, 0.065, 0.17, rand());
    add(x, y, z + 0.05, SPRITE_HALO, 0.38, 0.38, rand());
  }
  for (const [x, y, z] of head.lanterns) add(x, y, z, SPRITE_HALO, 2.1, 2.1, rand());
  for (const [x, y, z] of head.tomes) add(x, y, z, SPRITE_HALO, 1.15, 0.8, rand());

  for (let k = 0; k < 5; k++) {
    const bay = (k * Math.PI * 2) / 5;
    add(Math.sin(bay) * 3.3, Math.cos(bay) * 3.3, 0.22, SPRITE_BEAM, 0.62, 3.4, rand(), k);
    // Placed by the shader: before the bay's gate, and from its two obelisks to its keystone.
    for (let i = 0; i < STARDUST_PER_GATE; i++) {
      const size = 0.035 + rand() * 0.055;
      add(0, 0, 0, SPRITE_SUCTION, size, size, rand(), k);
    }
    for (const side of [0, 1]) add(0, 0, 0, SPRITE_ARC, 0, 0, side, k);
    // The two pillars either side of the bay's gate wear its color.
    for (const lean of [-Math.PI / 10, Math.PI / 10]) {
      const a = bay + lean;
      for (let i = 0; i < MOTES_PER_PILLAR; i++) {
        const size = 0.045 + rand() * 0.05;
        add(Math.sin(a) * head.pillar, Math.cos(a) * head.pillar, 0, SPRITE_ELEMENT, size, size, rand(), k);
      }
    }
  }

  for (let i = 0; i < MOTES; i++) {
    const radius = 2 + Math.sqrt(rand()) * (head.pillar - 2.6);
    const a = rand() * Math.PI * 2;
    const height = rand() * 8.6;
    const size = 0.025 + rand() * 0.045;
    add(Math.sin(a) * radius, Math.cos(a) * radius, height, SPRITE_MOTE, size, size, rand());
  }
  return Float32Array.from(out);
}
