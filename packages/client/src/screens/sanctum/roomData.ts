/**
 * The Arcane Sanctum's round room as the app draws it: public/sanctum/room.bin, written by scripts/art/sanctum_room.py. A short JSON head (materials,
 * camera, where the fires and gates are), then the vertices (position, material, normal and the light baked into each, 16 bytes) and the triangles.
 * Units are metres, Z up; bay k (white, blue, black, red, green) is centred k * 72 degrees clockwise from +Y.
 */
export type Vec3 = [number, number, number];

export interface RoomMaterial {
  /** The surface kind the shader draws (the constants of sanctum_room.py, repeated in roomShaders.ts). */
  kind: number;
  color: Vec3;
  rough: number;
  metal: number;
  emit: Vec3;
  /** The color of magic this surface glows with (0..4), or -1: the one of the bay it stands in. */
  sector: number;
}

export interface RoomHead {
  version: number;
  vertices: number;
  indices: number;
  stride: number;
  /** A position of 32767 is this many metres. */
  unit: number;
  materials: RoomMaterial[];
  camera: { radius: number; height: number; lens: number; shift: number };
  portal: { radius: number; half: number; spring: number; apex: number; base: number };
  rose: { radius: number; z: number; r: number };
  wall: number;
  pillar: number;
  braziers: [number, number, number, number][];
  candles: Vec3[];
  lanterns: Vec3[];
  tomes: Vec3[];
}

export interface RoomData {
  head: RoomHead;
  vertices: Uint8Array;
  indices: Uint32Array;
}

export const ROOM_URL = '/sanctum/room.bin';

/** Reads a room.bin, or throws when the bytes are not one. */
export function parseRoom(buffer: ArrayBuffer): RoomData {
  const view = new DataView(buffer);
  if (buffer.byteLength < 8 || String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== 'SNCT') throw new Error('not a Sanctum room');
  const textLength = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, textLength))) as RoomHead;
  if (head.version !== 1 || head.stride !== 16) throw new Error('a Sanctum room of another version');
  const start = 8 + textLength;
  const vertexBytes = head.vertices * head.stride;
  if (start + vertexBytes + head.indices * 4 > buffer.byteLength) throw new Error('a cut-off Sanctum room');
  return {
    head,
    vertices: new Uint8Array(buffer, start, vertexBytes),
    indices: new Uint32Array(buffer, start + vertexBytes, head.indices),
  };
}

let loading: Promise<RoomData> | null = null;

/** The room, fetched once per page; a failed fetch is tried again the next time. */
export function loadRoom(): Promise<RoomData> {
  loading ??= fetch(ROOM_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`the Sanctum room could not be loaded (${r.status})`);
      return r.arrayBuffer();
    })
    .then(parseRoom)
    .catch((e: unknown) => {
      loading = null;
      throw e;
    });
  return loading;
}
