/**
 * Sculptural 3D triangle mesh builder for the planar scenes. Packs position, normal, RGB color, emissive weight, barycentric coordinates,
 * and surface material mode into a flat Float32Array (14 floats per vertex):
 * - mat 0: smooth organic rock, terrain, and foliage
 * - mat 1: sculpted architecture, crystals, metal, and creatures (crisp beveled facet highlights)
 * - mat 2: animated reflective water (smooth normals, shader wave ripples & sky Fresnel reflections)
 * - mat 3: flowing molten magma (smooth normals, animated cooling crust & glowing fissures)
 */
import { add3, cross3, mixRgb, norm3, scale3, seeded, sub3, v3, type RGB, type Vec3 } from './types';

export const FLOATS_PER_VERT = 14;
export const MAT_ORGANIC = 0;
export const MAT_SCULPTED = 1;
export const MAT_WATER = 2;
export const MAT_MAGMA = 3;

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Rotates local point `p` by Euler angles (roll Z, pitch X, yaw Y) and translates by `origin`. */
export function xform(p: Vec3, origin: Vec3, yaw = 0, pitch = 0, roll = 0): Vec3 {
  let x = p[0];
  let y = p[1];
  let z = p[2];
  if (roll !== 0) {
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const nx = x * cr - y * sr;
    const ny = x * sr + y * cr;
    x = nx;
    y = ny;
  }
  if (pitch !== 0) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const ny = y * cp - z * sp;
    const nz = y * sp + z * cp;
    y = ny;
    z = nz;
  }
  if (yaw !== 0) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const nx = x * cy + z * sy;
    const nz = -x * sy + z * cy;
    x = nx;
    z = nz;
  }
  return [x + origin[0], y + origin[1], z + origin[2]];
}

export class MeshBuilder {
  private buf: Float32Array;
  vertexCount = 0;

  constructor(initialVertices = 16384) {
    this.buf = new Float32Array(initialVertices * FLOATS_PER_VERT);
  }

  reset(): void {
    this.vertexCount = 0;
  }

  slice(): Float32Array {
    return this.buf.subarray(0, this.vertexCount * FLOATS_PER_VERT);
  }

  private ensure(extraVerts: number): void {
    const need = (this.vertexCount + extraVerts) * FLOATS_PER_VERT;
    if (need <= this.buf.length) return;
    let nextLen = this.buf.length;
    while (nextLen < need) nextLen *= 2;
    const next = new Float32Array(nextLen);
    next.set(this.buf.subarray(0, this.vertexCount * FLOATS_PER_VERT));
    this.buf = next;
  }

  private pushVert(p: Vec3, n: Vec3, rgb: RGB, em: number, bx: number, by: number, bz: number, mat: number): void {
    let o = this.vertexCount * FLOATS_PER_VERT;
    const d = this.buf;
    d[o++] = p[0];
    d[o++] = p[1];
    d[o++] = p[2];
    d[o++] = n[0];
    d[o++] = n[1];
    d[o++] = n[2];
    d[o++] = clamp01(rgb[0]);
    d[o++] = clamp01(rgb[1]);
    d[o++] = clamp01(rgb[2]);
    d[o++] = em;
    d[o++] = bx;
    d[o++] = by;
    d[o++] = bz;
    d[o++] = mat;
    this.vertexCount += 1;
  }

  tri(a: Vec3, b: Vec3, c: Vec3, rgb: RGB, emissive = 0, shadeJitter = 0, mat = MAT_SCULPTED): void {
    const e1 = sub3(b, a);
    const e2 = sub3(c, a);
    const cr = cross3(e1, e2);
    const len = Math.hypot(cr[0], cr[1], cr[2]);
    if (len < 1e-7 || !Number.isFinite(len)) return;
    const n: Vec3 = [cr[0] / len, cr[1] / len, cr[2] / len];
    const j = 1 + shadeJitter;
    const col: RGB = [rgb[0] * j, rgb[1] * j, rgb[2] * j];
    this.ensure(3);
    this.pushVert(a, n, col, emissive, 1, 0, 0, mat);
    this.pushVert(b, n, col, emissive, 0, 1, 0, mat);
    this.pushVert(c, n, col, emissive, 0, 0, 1, mat);
  }

  triSmooth(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    na: Vec3,
    nb: Vec3,
    nc: Vec3,
    rgbA: RGB,
    rgbB: RGB,
    rgbC: RGB,
    emA: number,
    emB: number,
    emC: number,
    mat = MAT_ORGANIC,
  ): void {
    const cr = cross3(sub3(b, a), sub3(c, a));
    const len = Math.hypot(cr[0], cr[1], cr[2]);
    if (len < 1e-7 || !Number.isFinite(len)) return;
    this.ensure(3);
    this.pushVert(a, na, rgbA, emA, 1, 0, 0, mat);
    this.pushVert(b, nb, rgbB, emB, 0, 1, 0, mat);
    this.pushVert(c, nc, rgbC, emC, 0, 0, 1, mat);
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, rgb: RGB, emissive = 0, shadeJitter = 0, mat = MAT_SCULPTED): void {
    this.tri(a, b, c, rgb, emissive, shadeJitter, mat);
    this.tri(a, c, d, rgb, emissive, shadeJitter * 0.7, mat);
  }

  /** Axis-aligned or oriented box with optional top taper for plinths, obelisks, and buttresses. */
  addBox(opts: {
    center: Vec3;
    size: Vec3;
    topScale?: readonly [number, number];
    yaw?: number;
    pitch?: number;
    roll?: number;
    color: RGB;
    topColor?: RGB;
    bottomColor?: RGB;
    emissive?: number;
    mat?: number;
  }): void {
    const { center, size, color, yaw = 0, pitch = 0, roll = 0, emissive = 0, mat = MAT_SCULPTED } = opts;
    const [tsx, tsz] = opts.topScale ?? [1, 1];
    const hx = size[0] * 0.5;
    const hy = size[1] * 0.5;
    const hz = size[2] * 0.5;

    const p = (lx: number, ly: number, lz: number) => xform([lx, ly, lz], center, yaw, pitch, roll);
    const b0 = p(-hx, -hy, hz);
    const b1 = p(hx, -hy, hz);
    const b2 = p(hx, -hy, -hz);
    const b3 = p(-hx, -hy, -hz);
    const t0 = p(-hx * tsx, hy, hz * tsz);
    const t1 = p(hx * tsx, hy, hz * tsz);
    const t2 = p(hx * tsx, hy, -hz * tsz);
    const t3 = p(-hx * tsx, hy, -hz * tsz);

    this.quad(b0, b1, t1, t0, color, emissive, 0.02, mat);
    this.quad(b1, b2, t2, t1, color, emissive, -0.04, mat);
    this.quad(b2, b3, t3, t2, color, emissive, 0.01, mat);
    this.quad(b3, b0, t0, t3, color, emissive, -0.02, mat);
    this.quad(t0, t1, t2, t3, opts.topColor ?? color, emissive, 0.04, mat);
    this.quad(b3, b2, b1, b0, opts.bottomColor ?? color, emissive, -0.05, mat);
  }

  /** N-sided tapered/twisted prism sitting on `base` extending along +Y in its local frame. */
  addPrism(opts: {
    base: Vec3;
    height: number;
    radiusBottom: number;
    radiusTop?: number;
    sides: number;
    twist?: number;
    yaw?: number;
    pitch?: number;
    roll?: number;
    color: RGB;
    capColor?: RGB;
    emissive?: number;
    fluted?: boolean;
    mat?: number;
  }): void {
    const { base, height, radiusBottom, sides, color, twist = 0, yaw = 0, pitch = 0, roll = 0, emissive = 0, fluted = false, mat = MAT_SCULPTED } = opts;
    const radiusTop = opts.radiusTop ?? radiusBottom;
    const count = Math.max(3, Math.round(sides));
    const bot: Vec3[] = [];
    const top: Vec3[] = [];
    for (let i = 0; i < count; i++) {
      const a0 = (i / count) * Math.PI * 2;
      const a1 = a0 + twist;
      const flute = fluted ? (i % 2 === 0 ? 1.07 : 0.91) : 1;
      bot.push(xform([Math.cos(a0) * radiusBottom * flute, 0, Math.sin(a0) * radiusBottom * flute], base, yaw, pitch, roll));
      top.push(xform([Math.cos(a1) * radiusTop * flute, height, Math.sin(a1) * radiusTop * flute], base, yaw, pitch, roll));
    }
    const cBot = xform([0, 0, 0], base, yaw, pitch, roll);
    const cTop = xform([0, height, 0], base, yaw, pitch, roll);
    const capCol = opts.capColor ?? color;
    for (let i = 0; i < count; i++) {
      const n = (i + 1) % count;
      const jitter = fluted ? (i % 2 === 0 ? 0.06 : -0.07) : ((i % 3) - 1) * 0.025;
      this.quad(bot[i]!, bot[n]!, top[n]!, top[i]!, color, emissive, jitter, mat);
      this.tri(cTop, top[i]!, top[n]!, capCol, emissive, 0.03, mat);
      this.tri(cBot, bot[n]!, bot[i]!, capCol, emissive, -0.05, mat);
    }
  }

  /** Multi-tiered faceted cathedral or observatory dome rising from `base` along +Y. */
  addDome(opts: {
    base: Vec3;
    radius: number;
    height: number;
    sides?: number;
    rings?: number;
    yaw?: number;
    color: RGB;
    trimColor?: RGB;
    emissive?: number;
    mat?: number;
  }): void {
    const { base, radius, height, sides = 12, rings = 5, yaw = 0, color, emissive = 0, mat = MAT_SCULPTED } = opts;
    const count = Math.max(6, sides);
    const rSteps = Math.max(2, rings);
    const ringPts: Vec3[][] = [];
    for (let r = 0; r <= rSteps; r++) {
      const phi = (r / rSteps) * (Math.PI * 0.5);
      const rad = Math.cos(phi) * radius;
      const y = Math.sin(phi) * height;
      const row: Vec3[] = [];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        row.push(xform([Math.cos(a) * rad, y, Math.sin(a) * rad], base, yaw, 0, 0));
      }
      ringPts.push(row);
    }
    for (let r = 0; r < rSteps; r++) {
      const r0 = ringPts[r]!;
      const r1 = ringPts[r + 1]!;
      const col = opts.trimColor ? mixRgb(color, opts.trimColor, r / rSteps) : color;
      for (let i = 0; i < count; i++) {
        const n = (i + 1) % count;
        if (r === rSteps - 1) this.tri(r0[i]!, r0[n]!, r1[0]!, col, emissive, 0.03, mat);
        else this.quad(r0[i]!, r0[n]!, r1[n]!, r1[i]!, col, emissive, ((i % 2) - 0.5) * 0.04, mat);
      }
    }
  }

  /** Organic smooth-shaded billowing foliage dome cluster (for tree canopies and mossy mounds). */
  addFoliageCluster(opts: {
    center: Vec3;
    rx: number;
    ry: number;
    rz: number;
    topColor: RGB;
    bottomColor: RGB;
    seed: number;
  }): void {
    const { center, rx, ry, rz, topColor, bottomColor, seed } = opts;
    const rand = seeded(seed);
    const latSteps = 5;
    const lonSteps = 10;
    const gridPts: Vec3[][] = [];
    const gridNorms: Vec3[][] = [];
    const gridCols: RGB[][] = [];

    for (let ilat = 0; ilat <= latSteps; ilat++) {
      const v = ilat / latSteps;
      const phi = -Math.PI * 0.48 + v * Math.PI * 0.96;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const rowP: Vec3[] = [];
      const rowN: Vec3[] = [];
      const rowC: RGB[] = [];
      for (let ilon = 0; ilon <= lonSteps; ilon++) {
        const u = ilon / lonSteps;
        const theta = u * Math.PI * 2;
        const wobble = ilat === 0 || ilat === latSteps ? 1 : 0.88 + 0.24 * Math.sin(theta * 3 + seed) * Math.cos(phi * 2) + (rand() - 0.5) * 0.08;
        const px = Math.cos(theta) * cp * rx * wobble;
        const py = sp * ry * (sp < 0 ? 0.68 : 1.0);
        const pz = Math.sin(theta) * cp * rz * wobble;
        rowP.push([center[0] + px, center[1] + py, center[2] + pz]);
        rowN.push(norm3([px / Math.max(0.1, rx), py / Math.max(0.1, ry), pz / Math.max(0.1, rz)]));
        rowC.push(mixRgb(bottomColor, topColor, clamp01(sp * 0.55 + 0.52)));
      }
      gridPts.push(rowP);
      gridNorms.push(rowN);
      gridCols.push(rowC);
    }

    for (let ilat = 0; ilat < latSteps; ilat++) {
      for (let ilon = 0; ilon < lonSteps; ilon++) {
        const p00 = gridPts[ilat]![ilon]!;
        const p10 = gridPts[ilat]![ilon + 1]!;
        const p01 = gridPts[ilat + 1]![ilon]!;
        const p11 = gridPts[ilat + 1]![ilon + 1]!;
        const n00 = gridNorms[ilat]![ilon]!;
        const n10 = gridNorms[ilat]![ilon + 1]!;
        const n01 = gridNorms[ilat + 1]![ilon]!;
        const n11 = gridNorms[ilat + 1]![ilon + 1]!;
        const c00 = gridCols[ilat]![ilon]!;
        const c10 = gridCols[ilat]![ilon + 1]!;
        const c01 = gridCols[ilat + 1]![ilon]!;
        const c11 = gridCols[ilat + 1]![ilon + 1]!;
        this.triSmooth(p00, p10, p11, n00, n10, n11, c00, c10, c11, 0, 0, 0, MAT_ORGANIC);
        this.triSmooth(p00, p11, p01, n00, n11, n01, c00, c11, c01, 0, 0, 0, MAT_ORGANIC);
      }
    }
  }

  /** N-sided pyramid/spire rising from `base` along local +Y. */
  addPyramid(opts: {
    base: Vec3;
    height: number;
    radius: number;
    sides?: number;
    yaw?: number;
    pitch?: number;
    roll?: number;
    color: RGB;
    emissive?: number;
    mat?: number;
  }): void {
    const { base, height, radius, sides = 4, yaw = 0, pitch = 0, roll = 0, color, emissive = 0, mat = MAT_SCULPTED } = opts;
    const count = Math.max(3, Math.round(sides));
    const apex = xform([0, height, 0], base, yaw, pitch, roll);
    const center = xform([0, 0, 0], base, yaw, pitch, roll);
    const ring: Vec3[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.PI / count;
      ring.push(xform([Math.cos(a) * radius, 0, Math.sin(a) * radius], base, yaw, pitch, roll));
    }
    for (let i = 0; i < count; i++) {
      const n = (i + 1) % count;
      this.tri(ring[i]!, ring[n]!, apex, color, emissive, ((i % 2) - 0.5) * 0.06, mat);
      this.tri(center, ring[n]!, ring[i]!, color, emissive, -0.05, mat);
    }
  }

  /** Faceted octahedron (crystals, cores, diamond shards). */
  addOctahedron(opts: {
    center: Vec3;
    rx: number;
    ry: number;
    rz: number;
    yaw?: number;
    pitch?: number;
    roll?: number;
    color: RGB;
    emissive?: number;
    mat?: number;
  }): void {
    const { center, rx, ry, rz, yaw = 0, pitch = 0, roll = 0, color, emissive = 0, mat = MAT_SCULPTED } = opts;
    const p = (x: number, y: number, z: number) => xform([x, y, z], center, yaw, pitch, roll);
    const top = p(0, ry, 0);
    const bot = p(0, -ry, 0);
    const eq: Vec3[] = [p(rx, 0, 0), p(0, 0, rz), p(-rx, 0, 0), p(0, 0, -rz)];
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      this.tri(eq[i]!, eq[n]!, top, color, emissive, i % 2 === 0 ? 0.05 : -0.04, mat);
      this.tri(eq[n]!, eq[i]!, bot, color, emissive, i % 2 === 0 ? -0.05 : 0.02, mat);
    }
  }

  /** Extruded 3D curved or pointed Gothic arch centered horizontally at `center` along local X, rising in +Y. */
  addArch(opts: {
    center: Vec3;
    span: number;
    height: number;
    thickness: number;
    depth: number;
    segments?: number;
    pointed?: boolean;
    yaw?: number;
    pitch?: number;
    roll?: number;
    color: RGB;
    innerColor?: RGB;
    emissive?: number;
    mat?: number;
  }): void {
    const {
      center,
      span,
      height,
      thickness,
      depth,
      segments = 20,
      pointed = false,
      yaw = 0,
      pitch = 0,
      roll = 0,
      color,
      emissive = 0,
      mat = MAT_SCULPTED,
    } = opts;
    const innerCol = opts.innerColor ?? color;
    const halfSpan = span * 0.5;
    const halfDepth = depth * 0.5;
    const steps = Math.max(6, segments);

    const ptOnArch = (t: number, radOffset: number): [number, number] => {
      if (!pointed) {
        const a = Math.PI * (1 - t);
        return [Math.cos(a) * (halfSpan + radOffset), Math.sin(a) * (height + radOffset)];
      }
      const s = t <= 0.5 ? t * 2 : (1 - t) * 2;
      const side = t <= 0.5 ? -1 : 1;
      const arc = s * (Math.PI * 0.44);
      const x = side * halfSpan * (1 - Math.sin(arc)) + side * radOffset * Math.cos(arc);
      const y = height * Math.sin(arc * 1.13) + radOffset * Math.sin(arc);
      return [x, y];
    };

    let prevInF: Vec3 | null = null;
    let prevInB: Vec3 | null = null;
    let prevOutF: Vec3 | null = null;
    let prevOutB: Vec3 | null = null;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [ix, iy] = ptOnArch(t, 0);
      const [ox, oy] = ptOnArch(t, thickness);
      const inF = xform([ix, iy, halfDepth], center, yaw, pitch, roll);
      const inB = xform([ix, iy, -halfDepth], center, yaw, pitch, roll);
      const outF = xform([ox, oy, halfDepth], center, yaw, pitch, roll);
      const outB = xform([ox, oy, -halfDepth], center, yaw, pitch, roll);

      if (prevInF && prevInB && prevOutF && prevOutB) {
        const jitter = ((i % 2) - 0.5) * 0.03;
        this.quad(prevInF, inF, outF, prevOutF, color, emissive, jitter, mat);
        this.quad(inB, prevInB, prevOutB, outB, color, emissive, -jitter, mat);
        this.quad(prevOutF, outF, outB, prevOutB, color, emissive, 0.03, mat);
        this.quad(prevInB, inB, inF, prevInF, innerCol, emissive, -0.04, mat);
      } else {
        this.quad(inB, inF, outF, outB, color, emissive, -0.03, mat);
      }
      if (i === steps) {
        this.quad(inF, inB, outB, outF, color, emissive, -0.03, mat);
      }
      prevInF = inF;
      prevInB = inB;
      prevOutF = outF;
      prevOutB = outB;
    }
  }

  /** Sculptural 3D bevelled ring/halo/gear in the local XZ plane around `center`. */
  addRing3D(opts: {
    center: Vec3;
    radius: number;
    tubeWidth: number;
    tubeDepth: number;
    segments?: number;
    yaw?: number;
    pitch?: number;
    roll?: number;
    color: RGB;
    emissive?: number;
    teeth?: number;
    toothHeight?: number;
    mat?: number;
  }): void {
    const {
      center,
      radius,
      tubeWidth,
      tubeDepth,
      segments = 32,
      yaw = 0,
      pitch = 0,
      roll = 0,
      color,
      emissive = 0,
      teeth = 0,
      toothHeight = 0,
      mat = MAT_SCULPTED,
    } = opts;
    const count = Math.max(8, segments);
    const hw = tubeWidth * 0.5;
    const hd = tubeDepth * 0.5;
    const rIn = Math.max(0.1, radius - hw);
    const rOut = radius + hw;

    const ringPts: [Vec3, Vec3, Vec3, Vec3][] = [];
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ringPts.push([
        xform([ca * rIn, hd, sa * rIn], center, yaw, pitch, roll),
        xform([ca * rOut, hd, sa * rOut], center, yaw, pitch, roll),
        xform([ca * rOut, -hd, sa * rOut], center, yaw, pitch, roll),
        xform([ca * rIn, -hd, sa * rIn], center, yaw, pitch, roll),
      ]);
    }
    for (let i = 0; i < count; i++) {
      const a = ringPts[i]!;
      const b = ringPts[i + 1]!;
      const j = ((i % 2) - 0.5) * 0.03;
      this.quad(a[0], a[1], b[1], b[0], color, emissive, j, mat);
      this.quad(a[1], a[2], b[2], b[1], color, emissive, -j, mat);
      this.quad(a[2], a[3], b[3], b[2], color, emissive, j, mat);
      this.quad(a[3], a[0], b[0], b[3], color, emissive, -j, mat);
    }

    if (teeth > 0 && toothHeight > 0) {
      const toothWidth = (Math.PI * 2 * rOut) / (teeth * 2.2);
      for (let t = 0; t < teeth; t++) {
        const a = (t / teeth) * Math.PI * 2;
        const pos = xform([Math.cos(a) * (rOut + toothHeight * 0.45), 0, Math.sin(a) * (rOut + toothHeight * 0.45)], center, yaw, pitch, roll);
        this.addBox({
          center: pos,
          size: [toothHeight, tubeDepth * 0.9, toothWidth],
          topScale: [0.78, 0.78],
          yaw: yaw - a,
          pitch,
          roll,
          color,
          emissive,
          mat,
        });
      }
    }
  }

  /** Craggy floating sky-island: flat-terraced plateau deck with organic smooth-shaded rock underside and crystal cluster. */
  addFloatingIsland(opts: {
    center: Vec3;
    rx: number;
    rz: number;
    topHeight: number;
    undersideDepth: number;
    sides?: number;
    seed: number;
    topColor: RGB;
    rockColor: RGB;
    crystalColor?: RGB;
    emissiveCrystal?: number;
  }): void {
    const { center, rx, rz, topHeight, undersideDepth, sides = 12, seed, topColor, rockColor } = opts;
    const rand = seeded(seed);
    const n = Math.max(6, sides);
    const deckRing: Vec3[] = [];
    const rimRing: Vec3[] = [];
    const shelfRing: Vec3[] = [];
    const midRing: Vec3[] = [];

    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const jit = 0.78 + rand() * 0.44;
      const x = Math.cos(a) * rx * jit;
      const z = Math.sin(a) * rz * jit;
      deckRing.push([center[0] + x * 0.9, center[1] + topHeight, center[2] + z * 0.9]);
      rimRing.push([center[0] + x, center[1] + (rand() - 0.5) * 0.35, center[2] + z]);
      shelfRing.push([center[0] + x * (0.72 + rand() * 0.14), center[1] - undersideDepth * 0.2, center[2] + z * (0.72 + rand() * 0.14)]);
      midRing.push([
        center[0] + x * (0.42 + rand() * 0.2),
        center[1] - undersideDepth * (0.48 + rand() * 0.16),
        center[2] + z * (0.42 + rand() * 0.2),
      ]);
    }
    const topCenter = v3(center[0], center[1] + topHeight + 0.15, center[2]);
    const tip = v3(center[0] + (rand() - 0.5) * rx * 0.35, center[1] - undersideDepth, center[2] + (rand() - 0.5) * rz * 0.35);
    const rockLit = mixRgb(topColor, rockColor, 0.32);
    const rockDark = mixRgb(rockColor, [0.02, 0.04, 0.1], 0.44);

    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const j = (rand() - 0.5) * 0.07;
      this.tri(topCenter, deckRing[i]!, deckRing[k]!, topColor, 0, j, MAT_ORGANIC);
      this.quad(rimRing[i]!, rimRing[k]!, deckRing[k]!, deckRing[i]!, rockLit, 0, j, MAT_ORGANIC);
      this.quad(shelfRing[i]!, shelfRing[k]!, rimRing[k]!, rimRing[i]!, mixRgb(rockLit, rockColor, 0.55), 0, j, MAT_ORGANIC);
      this.quad(midRing[i]!, midRing[k]!, shelfRing[k]!, shelfRing[i]!, rockColor, 0, j, MAT_ORGANIC);
      this.tri(midRing[k]!, midRing[i]!, tip, rockDark, 0, j, MAT_ORGANIC);
    }

    // Secondary asymmetric rocky spire crag beneath one flank
    const spAngle = rand() * Math.PI * 2;
    this.addPyramid({
      base: [center[0] + Math.cos(spAngle) * rx * 0.34, center[1] - undersideDepth * 0.26, center[2] + Math.sin(spAngle) * rz * 0.34],
      height: undersideDepth * 0.55,
      radius: rx * 0.26,
      sides: 5,
      pitch: Math.PI,
      color: rockDark,
      mat: MAT_ORGANIC,
    });

    if (opts.crystalColor) {
      this.addOctahedron({
        center: [center[0] - Math.cos(spAngle) * rx * 0.22, center[1] - undersideDepth * 0.46, center[2] - Math.sin(spAngle) * rz * 0.22],
        rx: rx * 0.17,
        ry: undersideDepth * 0.36,
        rz: rz * 0.17,
        yaw: rand() * Math.PI,
        color: opts.crystalColor,
        emissive: opts.emissiveCrystal ?? 1.05,
        mat: MAT_SCULPTED,
      });
    }
  }

  /** Smoothly vertex-interpolated 3D terrain mesh with continuous finite-difference normals. */
  addTerrainGrid(opts: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    nx: number;
    nz: number;
    heightFn: (x: number, z: number) => number;
    colorFn: (x: number, z: number, h: number, slope: number) => { color: RGB; emissive: number };
    mat?: number;
  }): void {
    const { xMin, xMax, zMin, zMax, nx, nz, heightFn, colorFn, mat = MAT_ORGANIC } = opts;
    const dx = (xMax - xMin) / nx;
    const dz = (zMax - zMin) / nz;
    const pts: Vec3[][] = [];
    const norms: Vec3[][] = [];
    const cols: RGB[][] = [];
    const ems: number[][] = [];

    for (let iz = 0; iz <= nz; iz++) {
      const rowP: Vec3[] = [];
      const rowN: Vec3[] = [];
      const rowC: RGB[] = [];
      const rowE: number[] = [];
      const z = zMin + iz * dz;
      for (let ix = 0; ix <= nx; ix++) {
        const x = xMin + ix * dx;
        const h = heightFn(x, z);
        const hx = heightFn(x + dx * 0.5, z) - heightFn(x - dx * 0.5, z);
        const hz = heightFn(x, z + dz * 0.5) - heightFn(x, z - dz * 0.5);
        const sx = hx / dx;
        const sz = hz / dz;
        const n = norm3([-sx, 1, -sz]);
        const slope = Math.hypot(sx, sz);
        const { color, emissive } = colorFn(x, z, h, slope);
        rowP.push([x, h, z]);
        rowN.push(n);
        rowC.push(color);
        rowE.push(emissive);
      }
      pts.push(rowP);
      norms.push(rowN);
      cols.push(rowC);
      ems.push(rowE);
    }

    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const p00 = pts[iz]![ix]!;
        const p10 = pts[iz]![ix + 1]!;
        const p01 = pts[iz + 1]![ix]!;
        const p11 = pts[iz + 1]![ix + 1]!;
        const n00 = norms[iz]![ix]!;
        const n10 = norms[iz]![ix + 1]!;
        const n01 = norms[iz + 1]![ix]!;
        const n11 = norms[iz + 1]![ix + 1]!;
        const c00 = cols[iz]![ix]!;
        const c10 = cols[iz]![ix + 1]!;
        const c01 = cols[iz + 1]![ix]!;
        const c11 = cols[iz + 1]![ix + 1]!;
        const e00 = ems[iz]![ix]!;
        const e10 = ems[iz]![ix + 1]!;
        const e01 = ems[iz + 1]![ix]!;
        const e11 = ems[iz + 1]![ix + 1]!;
        this.triSmooth(p00, p10, p11, n00, n10, n11, c00, c10, c11, e00, e10, e11, mat);
        this.triSmooth(p00, p11, p01, n00, n11, n01, c00, c11, c01, e00, e11, e01, mat);
      }
    }
  }

  /** Continuous smooth horizontal liquid plane (`MAT_WATER` or `MAT_MAGMA`) with smooth per-vertex shading. */
  addLiquidSheet(opts: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    y: number;
    nx: number;
    nz: number;
    colorFn: (x: number, z: number) => { color: RGB; emissive: number };
    mat?: number;
  }): void {
    this.addTerrainGrid({
      xMin: opts.xMin,
      xMax: opts.xMax,
      zMin: opts.zMin,
      zMax: opts.zMax,
      nx: opts.nx,
      nz: opts.nz,
      heightFn: () => opts.y,
      colorFn: (x, z) => opts.colorFn(x, z),
      mat: opts.mat ?? MAT_WATER,
    });
  }

  /** Connected tapered 3D tube along an ordered polyline of spine points (creatures, trunks, roots, lightning, waterfalls). */
  addSpineTube(
    pts: readonly Vec3[],
    radii: readonly number[],
    sides: number,
    colorFn: (segIndex: number) => { color: RGB; emissive: number },
    upHint: Vec3 = [0, 1, 0],
    mat = MAT_SCULPTED,
  ): void {
    if (pts.length < 2) return;
    const count = Math.max(3, Math.round(sides));
    const rings: Vec3[][] = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const prev = pts[Math.max(0, i - 1)]!;
      const next = pts[Math.min(pts.length - 1, i + 1)]!;
      const fwd = norm3(sub3(next, prev));
      let side = cross3(fwd, upHint);
      if (Math.hypot(side[0], side[1], side[2]) < 1e-4) side = cross3(fwd, [1, 0, 0]);
      side = norm3(side);
      const up = norm3(cross3(side, fwd));
      const r = radii[i] ?? radii[radii.length - 1] ?? 0.2;
      const ring: Vec3[] = [];
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2;
        const offset = add3(scale3(side, Math.cos(a) * r), scale3(up, Math.sin(a) * r));
        ring.push(add3(p, offset));
      }
      rings.push(ring);
    }

    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i]!;
      const r1 = rings[i + 1]!;
      const { color, emissive } = colorFn(i);
      for (let k = 0; k < count; k++) {
        const n = (k + 1) % count;
        this.quad(r0[k]!, r0[n]!, r1[n]!, r1[k]!, color, emissive, ((k % 2) - 0.5) * 0.04, mat);
      }
    }

    const first = rings[0]!;
    const last = rings[rings.length - 1]!;
    const cStart = colorFn(0);
    const cEnd = colorFn(Math.max(0, rings.length - 2));
    for (let k = 1; k < count - 1; k++) {
      this.tri(first[0]!, first[k + 1]!, first[k]!, cStart.color, cStart.emissive, 0, mat);
      this.tri(last[0]!, last[k]!, last[k + 1]!, cEnd.color, cEnd.emissive, 0, mat);
    }
  }
}
