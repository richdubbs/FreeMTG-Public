/**
 * Deterministic simulation and 3D articulated geometry builders for each plane's creatures and 3D particles.
 * Creatures glide along one-way aerial passages, drift on mire and canopy breezes, or stand and perch in grazing and sentinel poses,
 * while 3D particles emit as camera-aligned billboard quads.
 */
import { MAT_SCULPTED, MeshBuilder } from './mesh';
import { add3, cross3, hexRgb, mixRgb, norm3, scale3, seeded, sub3, type ManaPlaneId, type RGB, type Vec3 } from './types';

export const FLOATS_PER_PARTICLE_VERT = 9;

interface Basis {
  fwd: Vec3;
  right: Vec3;
  up: Vec3;
}

function basisFromVelocity(vel: Vec3, bankAngle = 0): Basis {
  const fwd = norm3(vel);
  let right = cross3(fwd, [0, 1, 0]);
  if (Math.hypot(right[0], right[1], right[2]) < 1e-4) right = cross3(fwd, [1, 0, 0]);
  right = norm3(right);
  let up = norm3(cross3(right, fwd));
  if (bankAngle !== 0) {
    const c = Math.cos(bankAngle);
    const s = Math.sin(bankAngle);
    const r2 = add3(scale3(right, c), scale3(up, s));
    const u2 = sub3(scale3(up, c), scale3(right, s));
    right = norm3(r2);
    up = norm3(u2);
  }
  return { fwd, right, up };
}

function basisYaw(yaw: number, pitch = 0): Basis {
  const fwd = norm3([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]);
  const right = norm3(cross3(fwd, [0, 1, 0]));
  const up = norm3(cross3(right, fwd));
  return { fwd, right, up };
}

/** Rotates an entity's basis locally for smooth head-turning and grazing/looking poses. */
function neckBasis(b: Basis, headYaw: number, neckPitch: number): Basis {
  const cy = Math.cos(headYaw);
  const sy = Math.sin(headYaw);
  const f1 = norm3(add3(scale3(b.fwd, cy), scale3(b.right, sy)));
  const r1 = norm3(cross3(f1, b.up));
  const u1 = norm3(cross3(r1, f1));
  const cp = Math.cos(neckPitch);
  const sp = Math.sin(neckPitch);
  const fwd = norm3(add3(scale3(f1, cp), scale3(u1, sp)));
  const up = norm3(cross3(r1, fwd));
  return { fwd, right: r1, up };
}

function lp(origin: Vec3, b: Basis, lx: number, ly: number, lz: number): Vec3 {
  return [
    origin[0] + b.right[0] * lx + b.up[0] * ly + b.fwd[0] * lz,
    origin[1] + b.right[1] * lx + b.up[1] * ly + b.fwd[1] * lz,
    origin[2] + b.right[2] * lx + b.up[2] * ly + b.fwd[2] * lz,
  ];
}

// =========================================================================================================================================
// Natural Motion Helpers — One-Way Passages, Glide-Flap Cadence & Grazing/Look Cycles
// =========================================================================================================================================

function smooth01(x: number): number {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

function evalCubicBezierRaw(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, u: number): { pos: Vec3; vel: Vec3; bank: number } {
  const s = 1 - u;
  const s2 = s * s;
  const u2 = u * u;
  const b0 = s2 * s;
  const b1 = 3 * s2 * u;
  const b2 = 3 * s * u2;
  const b3 = u2 * u;

  const pos: Vec3 = [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
    b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2],
  ];

  const v0 = 3 * s2;
  const v1 = 6 * s * u;
  const v2 = 3 * u2;
  const vel: Vec3 = [
    v0 * (p1[0] - p0[0]) + v1 * (p2[0] - p1[0]) + v2 * (p3[0] - p2[0]),
    v0 * (p1[1] - p0[1]) + v1 * (p2[1] - p1[1]) + v2 * (p3[1] - p2[1]),
    v0 * (p1[2] - p0[2]) + v1 * (p2[2] - p1[2]) + v2 * (p3[2] - p2[2]),
  ];

  const ax = 6 * s * (p2[0] - 2 * p1[0] + p0[0]) + 6 * u * (p3[0] - 2 * p2[0] + p1[0]);
  const az = 6 * s * (p2[2] - 2 * p1[2] + p0[2]) + 6 * u * (p3[2] - 2 * p2[2] + p1[2]);
  const xzSq = vel[0] * vel[0] + vel[2] * vel[2];
  const turn = (vel[0] * az - vel[2] * ax) / (xzSq + 25);
  const bank = Math.max(-0.28, Math.min(0.28, -turn * 0.65));

  return { pos, vel, bank };
}

/** Evaluates a cubic Bezier at any `u`, smoothly extending tangents past `0` or `1` so trailing spine segments never bunch up. */
function evalCubicBezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, u: number): { pos: Vec3; vel: Vec3; bank: number } {
  if (u < 0) {
    const start = evalCubicBezierRaw(p0, p1, p2, p3, 0);
    return { pos: add3(start.pos, scale3(start.vel, u)), vel: start.vel, bank: start.bank };
  }
  if (u > 1) {
    const end = evalCubicBezierRaw(p0, p1, p2, p3, 1);
    return { pos: add3(end.pos, scale3(end.vel, u - 1)), vel: end.vel, bank: end.bank };
  }
  return evalCubicBezierRaw(p0, p1, p2, p3, u);
}

/** Normalized progress and horizon scale along an open one-way passage. */
function passageProgress(
  t: number,
  period: number,
  offset: number,
  fadeStart: boolean,
  fadeEnd: boolean,
  minScale = 0.26,
): { u: number; scale: number } | null {
  const u = ((((t + offset) % period) + period) % period) / period;
  if (fadeStart && u < 0.02) return null;
  if (fadeEnd && u > 0.98) return null;

  let scale = 1;
  if (fadeStart && u < 0.14) {
    scale = Math.min(scale, minScale + (1 - minScale) * smooth01((u - 0.02) / 0.12));
  }
  if (fadeEnd && u > 0.86) {
    scale = Math.min(scale, minScale + (1 - minScale) * smooth01((0.98 - u) / 0.12));
  }
  return { u, scale };
}

/** Two slow, gentle wingbeats followed by a calm outstretched thermal glide. */
function glideFlap(t: number, phase: number, cycleSec = 7.5, amp = 0.42): { inner: number; outer: number } {
  const localU = ((((t + phase) % cycleSec) + cycleSec) % cycleSec) / cycleSec;
  if (localU < 0.36) {
    const w = localU / 0.36;
    const envelope = Math.sin(Math.PI * w);
    return {
      inner: 0.12 + Math.sin(w * Math.PI * 4) * envelope * amp,
      outer: -0.06 + Math.sin(w * Math.PI * 4 - 0.65) * envelope * amp * 1.15,
    };
  }
  return {
    inner: 0.12 + Math.sin((localU - 0.36) * Math.PI * 2) * 0.03,
    outer: -0.06,
  };
}

/** Peaceful standing look -> bow -> graze -> lift cycle for grounded Plains-Harts and Forest Behemoths. */
function grazeLookPose(t: number, phase: number, period = 22): { neckPitch: number; headYaw: number; breath: number } {
  const u = ((((t + phase) % period) + period) % period) / period;
  let neckPitch = 0.04;
  let headYaw = 0;

  if (u < 0.3) {
    headYaw = Math.sin((u / 0.3) * Math.PI) * 0.22;
  } else if (u < 0.42) {
    const k = smooth01((u - 0.3) / 0.12);
    neckPitch = 0.04 + (-0.52 - 0.04) * k;
    headYaw = 0.06 * k;
  } else if (u < 0.72) {
    neckPitch = -0.52 + Math.sin((u - 0.42) * 20) * 0.035;
    headYaw = 0.06;
  } else if (u < 0.84) {
    const k = smooth01((u - 0.72) / 0.12);
    neckPitch = -0.52 + (0.05 + 0.52) * k;
    headYaw = 0.06 * (1 - k);
  } else {
    const k = (u - 0.84) / 0.16;
    neckPitch = 0.05 - 0.01 * smooth01(k);
    headYaw = -Math.sin(k * Math.PI) * 0.2;
  }

  return { neckPitch, headYaw, breath: Math.sin(t * 0.85 + phase) * 0.035 };
}

// =========================================================================================================================================
// Shared Articulated Geometry Builders
// =========================================================================================================================================

/** Articulated multi-panel wing with elbow joint, pinion fingers, and optional leading spar rim highlight. */
function addWing(
  m: MeshBuilder,
  origin: Vec3,
  b: Basis,
  shoulder: readonly [number, number, number],
  side: -1 | 1,
  spanInner: number,
  spanOuter: number,
  chordRoot: number,
  flapInner: number,
  flapOuter: number,
  innerCol: RGB,
  tipCol: RGB,
  emissive = 0,
  batMembrane = false,
  sparCol?: RGB,
): void {
  const [sx, sy, sz] = shoulder;
  const rLead = lp(origin, b, sx, sy, sz + chordRoot * 0.5);
  const rTrail = lp(origin, b, sx, sy, sz - chordRoot * 0.55);

  const elbowX = sx + side * Math.cos(flapInner) * spanInner;
  const elbowY = sy + Math.sin(flapInner) * spanInner;
  const eLead = lp(origin, b, elbowX, elbowY, sz + chordRoot * 0.36);
  const eTrail = lp(origin, b, elbowX, elbowY, sz - chordRoot * (batMembrane ? 0.34 : 0.45));

  const tipAngle = flapInner + flapOuter;
  const tipX = elbowX + side * Math.cos(tipAngle) * spanOuter;
  const tipY = elbowY + Math.sin(tipAngle) * spanOuter;
  const tipPt = lp(origin, b, tipX, tipY, sz - chordRoot * 0.38);
  const midPinion = lp(origin, b, (elbowX + tipX) * 0.52, (elbowY + tipY) * 0.52 - 0.08, sz - chordRoot * 0.72);

  if (side > 0) {
    m.quad(rLead, eLead, eTrail, rTrail, innerCol, emissive, 0.04, MAT_SCULPTED);
    m.tri(eLead, tipPt, midPinion, tipCol, emissive, -0.04, MAT_SCULPTED);
    m.tri(eLead, midPinion, eTrail, tipCol, emissive, 0.02, MAT_SCULPTED);
  } else {
    m.quad(eLead, rLead, rTrail, eTrail, innerCol, emissive, 0.04, MAT_SCULPTED);
    m.tri(tipPt, eLead, midPinion, tipCol, emissive, -0.04, MAT_SCULPTED);
    m.tri(midPinion, eLead, eTrail, tipCol, emissive, 0.02, MAT_SCULPTED);
  }

  if (batMembrane) {
    const spur = lp(origin, b, (sx + elbowX) * 0.5, (sy + elbowY) * 0.5 - 0.1, sz - chordRoot * 0.88);
    if (side > 0) m.tri(rTrail, eTrail, spur, tipCol, emissive, 0, MAT_SCULPTED);
    else m.tri(eTrail, rTrail, spur, tipCol, emissive, 0, MAT_SCULPTED);
  }

  if (sparCol) {
    m.addSpineTube([rLead, eLead, tipPt], [0.09, 0.075, 0.03], 4, () => ({ color: sparCol, emissive: 0.45 }));
  }
}

/** Two-segment articulated leg for quadrupeds (plains-harts & forest behemoths). */
function addLeg(
  m: MeshBuilder,
  origin: Vec3,
  b: Basis,
  hip: readonly [number, number, number],
  upperLen: number,
  lowerLen: number,
  stridePhase: number,
  strideAmp: number,
  radius: number,
  col: RGB,
  hoofCol: RGB,
): void {
  const swing = Math.sin(stridePhase) * strideAmp;
  const kneeBend = Math.max(0, Math.cos(stridePhase)) * strideAmp * 0.7;
  const hipPt = lp(origin, b, hip[0], hip[1], hip[2]);
  const kneeZ = hip[2] + Math.sin(swing) * upperLen;
  const kneeY = hip[1] - Math.cos(swing) * upperLen;
  const kneePt = lp(origin, b, hip[0], kneeY, kneeZ);

  const lowerAngle = swing - kneeBend;
  const footZ = kneeZ + Math.sin(lowerAngle) * lowerLen;
  const footY = kneeY - Math.cos(lowerAngle) * lowerLen;
  const footPt = lp(origin, b, hip[0], footY, footZ);

  m.addSpineTube([hipPt, kneePt, footPt], [radius, radius * 0.78, radius * 0.62], 5, (seg) => ({
    color: seg === 0 ? col : hoofCol,
    emissive: 0,
  }));
}

function addDiamondBody(
  m: MeshBuilder,
  origin: Vec3,
  b: Basis,
  length: number,
  width: number,
  height: number,
  col: RGB,
  emissive = 0,
): void {
  const nose = lp(origin, b, 0, 0, length * 0.55);
  const tail = lp(origin, b, 0, 0, -length * 0.55);
  const top = lp(origin, b, 0, height * 0.55, 0);
  const bot = lp(origin, b, 0, -height * 0.45, 0);
  const right = lp(origin, b, width * 0.5, 0, 0);
  const left = lp(origin, b, -width * 0.5, 0, 0);

  m.tri(nose, right, top, col, emissive, 0.05);
  m.tri(nose, top, left, col, emissive, 0.03);
  m.tri(nose, bot, right, col, emissive, -0.04);
  m.tri(nose, left, bot, col, emissive, -0.05);
  m.tri(tail, top, right, col, emissive, 0.02);
  m.tri(tail, left, top, col, emissive, 0.02);
  m.tri(tail, right, bot, col, emissive, -0.05);
  m.tri(tail, bot, left, col, emissive, -0.04);
}

// =========================================================================================================================================
// 1. WHITE CREATURES — Grounded Grazing Plains-Harts + Poised Temple-Plaza Sentinels + One-Way Soaring Seraphs
// =========================================================================================================================================

function addSeraphMesh(
  m: MeshBuilder,
  pos: Vec3,
  b: Basis,
  sc: number,
  t: number,
  phase: number,
  flapInner: number,
  flapOuter: number,
  tailFreq: number,
  ivory: RGB,
  gold: RGB,
  radiant: RGB,
  wingTip: RGB,
): void {
  addDiamondBody(m, pos, b, 2.3 * sc, 0.9 * sc, 0.78 * sc, ivory, 0.24);
  const headPos = lp(pos, b, 0, 0.28 * sc, 1.35 * sc);
  m.addOctahedron({ center: headPos, rx: 0.32 * sc, ry: 0.4 * sc, rz: 0.38 * sc, color: gold, emissive: 0.75 });
  m.addRing3D({
    center: lp(pos, b, 0, 0.75 * sc, 1.25 * sc),
    radius: 0.65 * sc,
    tubeWidth: 0.1 * sc,
    tubeDepth: 0.1 * sc,
    segments: 16,
    color: radiant,
    emissive: 1.25,
  });
  const tailPts: Vec3[] = [
    lp(pos, b, 0, 0, -1.0 * sc),
    lp(pos, b, Math.sin(t * tailFreq + phase) * 0.16 * sc, Math.cos(t * (tailFreq * 0.85) + phase) * 0.14 * sc, -2.2 * sc),
    lp(pos, b, Math.sin(t * tailFreq + phase - 0.8) * 0.3 * sc, Math.cos(t * (tailFreq * 0.85) + phase - 0.8) * 0.22 * sc, -3.5 * sc),
  ];
  m.addSpineTube(tailPts, [0.22 * sc, 0.14 * sc, 0.04 * sc], 4, () => ({ color: gold, emissive: 0.65 }));

  const loInner = flapInner * 0.75 - 0.22;
  const loOuter = flapOuter * 0.78;
  for (const side of [-1, 1] as const) {
    addWing(m, pos, b, [side * 0.34 * sc, 0.15 * sc, 0.3 * sc], side, 1.85 * sc, 2.0 * sc, 1.15 * sc, flapInner, flapOuter, ivory, wingTip, 0.38, false, gold);
    addWing(m, pos, b, [side * 0.26 * sc, -0.06 * sc, -0.32 * sc], side, 1.25 * sc, 1.38 * sc, 0.85 * sc, loInner, loOuter, gold, radiant, 0.48);
  }
}

function emitWhiteCreatures(m: MeshBuilder, t: number): void {
  const ivory = hexRgb('#fcf5e8');
  const gold = hexRgb('#f7c85c');
  const radiant = hexRgb('#fff7d6');
  const wingTip = hexRgb('#ffefc2');

  // 2 Poised Choir Sentinel Seraphs hovering serenely above the flanking temple plazas
  const sentinels: readonly { pos: Vec3; yaw: number; phase: number; speed: number }[] = [
    { pos: [-19.5, 5.9, -24.5], yaw: 0.52, phase: 0, speed: 0.72 },
    { pos: [20.5, 6.2, -26.5], yaw: -0.55, phase: 2.1, speed: 0.68 },
  ];
  for (let i = 0; i < sentinels.length; i++) {
    const s = sentinels[i]!;
    const hoverY = s.pos[1] + Math.sin(t * s.speed + s.phase) * 0.2;
    const pos: Vec3 = [s.pos[0], hoverY, s.pos[2]];
    const b = basisYaw(s.yaw, 0.06);
    const flapInner = 0.22 + Math.sin(t * 0.85 + i) * 0.14;
    const flapOuter = -0.1 + Math.sin(t * 0.85 + i - 0.5) * 0.12;
    addSeraphMesh(m, pos, b, 1.28, t, s.phase, flapInner, flapOuter, 1.1, ivory, gold, radiant, wingTip);
  }

  // 2 One-Way Soaring Passage Seraphs gliding cleanly across open high sky lanes
  const passages: readonly {
    p0: Vec3;
    p1: Vec3;
    p2: Vec3;
    p3: Vec3;
    period: number;
    offset: number;
    fadeStart: boolean;
    fadeEnd: boolean;
  }[] = [
    {
      p0: [-6, 15.2, -116],
      p1: [-14, 11.2, -72],
      p2: [-18, 8.6, -36],
      p3: [-60, 9.4, -16],
      period: 35,
      offset: 8,
      fadeStart: true,
      fadeEnd: false,
    },
    {
      p0: [60, 9.8, -18],
      p1: [20, 8.8, -38],
      p2: [15, 11.4, -74],
      p3: [7, 15.6, -118],
      period: 38,
      offset: 15,
      fadeStart: false,
      fadeEnd: true,
    },
  ];
  for (let i = 0; i < passages.length; i++) {
    const p = passages[i]!;
    const prog = passageProgress(t, p.period, p.offset, p.fadeStart, p.fadeEnd);
    if (!prog) continue;
    const ev = evalCubicBezier(p.p0, p.p1, p.p2, p.p3, prog.u);
    const b = basisFromVelocity(ev.vel, ev.bank);
    const flap = glideFlap(t, i * 2.4, 7.5, 0.42);
    addSeraphMesh(m, ev.pos, b, 1.42 * prog.scale, t, i * 1.9, flap.inner, flap.outer, 1.2, ivory, gold, radiant, wingTip);
  }

  // 2 Grounded Alabaster Plains-Harts standing calmly in open terrace bays, breathing & lowering to graze/look
  const harts: readonly { pos: Vec3; yaw: number; period: number; phase: number }[] = [
    { pos: [-12.8, -4.4 + 2.35 * 1.22, -20.5], yaw: 0.98, period: 22, phase: 2.5 },
    { pos: [13.2, -4.4 + 2.35 * 1.22, -21.2], yaw: -1.05, period: 25, phase: 13.0 },
  ];
  for (const h of harts) {
    const pose = grazeLookPose(t, h.phase, h.period);
    const b = basisYaw(h.yaw);
    const nb = neckBasis(b, pose.headYaw, pose.neckPitch);
    const sc = 1.22;
    const pos: Vec3 = [h.pos[0], h.pos[1] + pose.breath, h.pos[2]];

    addDiamondBody(m, pos, b, 2.35 * sc, 0.85 * sc, 0.88 * sc, ivory, 0.12);
    const neckBase = lp(pos, b, 0, 0.22 * sc, 0.88 * sc);
    const headPt = lp(neckBase, nb, 0, 0.93 * sc, 0.57 * sc);
    const snoutPt = lp(neckBase, nb, 0, 0.83 * sc, 1.14 * sc);
    m.addSpineTube([neckBase, headPt, snoutPt], [0.34 * sc, 0.22 * sc, 0.12 * sc], 5, () => ({
      color: ivory,
      emissive: 0.12,
    }));

    for (const side of [-1, 1] as const) {
      m.addSpineTube(
        [headPt, lp(neckBase, nb, side * 0.35 * sc, 1.53 * sc, 0.17 * sc), lp(neckBase, nb, side * 0.55 * sc, 1.93 * sc, -0.43 * sc)],
        [0.09 * sc, 0.065 * sc, 0.03 * sc],
        4,
        () => ({ color: gold, emissive: 0.72 }),
      );
      addLeg(m, pos, b, [side * 0.34 * sc, -0.2 * sc, 0.65 * sc], 0.95 * sc, 0.95 * sc, side > 0 ? 0.35 : -0.35, 0.08, 0.14 * sc, ivory, gold);
      addLeg(m, pos, b, [side * 0.34 * sc, -0.2 * sc, -0.65 * sc], 0.95 * sc, 0.95 * sc, side > 0 ? -0.35 : 0.35, 0.08, 0.14 * sc, ivory, gold);
    }
  }
}

// =========================================================================================================================================
// 2. BLUE CREATURES — Long One-Way Sky-Leviathan Currents + Calm Paired Gliding Manta-Drakes
// =========================================================================================================================================

function emitBlueCreatures(m: MeshBuilder, t: number): void {
  const leviBack = hexRgb('#42a8f5');
  const leviBelly = hexRgb('#c7fbff');
  const eyeGlow = hexRgb('#ffffff');
  const mantaCore = hexRgb('#2a84db');
  const mantaTip = hexRgb('#9ef7ff');

  // 2 Colossal Aether Sky-Leviathans drifting smoothly along open one-way sky-ocean currents
  const currents: readonly {
    p0: Vec3;
    p1: Vec3;
    p2: Vec3;
    p3: Vec3;
    period: number;
    offset: number;
    fadeStart: boolean;
    fadeEnd: boolean;
  }[] = [
    {
      p0: [-26, 12.2, -118],
      p1: [-14, 9.6, -74],
      p2: [-13.5, 8.4, -36],
      p3: [-62, 7.8, -16],
      period: 40,
      offset: 11,
      fadeStart: true,
      fadeEnd: false,
    },
    {
      p0: [62, 8.6, -20],
      p1: [20, 8.5, -40],
      p2: [15, 10.4, -78],
      p3: [24, 12.8, -120],
      period: 44,
      offset: 18,
      fadeStart: false,
      fadeEnd: true,
    },
  ];
  for (let l = 0; l < currents.length; l++) {
    const cur = currents[l]!;
    const prog = passageProgress(t, cur.period, cur.offset, cur.fadeStart, cur.fadeEnd);
    if (!prog) continue;
    const sc = prog.scale;

    const segCount = 16;
    const pts: Vec3[] = [];
    const radii: number[] = [];
    for (let s = 0; s < segCount; s++) {
      const uSeg = s / (segCount - 1);
      const ev = evalCubicBezier(cur.p0, cur.p1, cur.p2, cur.p3, prog.u - s * 0.011);
      const sb = basisFromVelocity(ev.vel, 0);
      const sway = Math.sin(t * 1.1 - s * 0.4 + l) * (0.06 + uSeg * 0.25) * sc;
      pts.push(add3(ev.pos, scale3(sb.right, sway)));
      const girth = s < 3 ? 0.72 + s * 0.34 : 1.42 * (1 - (uSeg - 0.14) * 0.86);
      radii.push(Math.max(0.18, girth) * sc);
    }
    m.addSpineTube(pts, radii, 8, (seg) => {
      const u = seg / (segCount - 2);
      return {
        color: mixRgb(leviBelly, leviBack, u * 0.75),
        emissive: 0.42 - u * 0.16,
      };
    });

    const head = pts[0]!;
    const headNext = pts[1]!;
    const headEv = evalCubicBezier(cur.p0, cur.p1, cur.p2, cur.p3, prog.u);
    const hb = basisFromVelocity(sub3(head, headNext), headEv.bank);
    m.addOctahedron({ center: lp(head, hb, 0, 0.3 * sc, 0.85 * sc), rx: 1.0 * sc, ry: 0.7 * sc, rz: 1.75 * sc, color: leviBelly, emissive: 0.45 });
    for (const side of [-1, 1] as const) {
      m.addOctahedron({ center: lp(head, hb, side * 0.8 * sc, 0.2 * sc, 0.8 * sc), rx: 0.26 * sc, ry: 0.2 * sc, rz: 0.35 * sc, color: eyeGlow, emissive: 1.65 });
      const pFin = Math.sin(t * 0.9 + l) * 0.2;
      addWing(m, pts[2]!, hb, [side * 1.0 * sc, -0.08 * sc, 0], side, 2.7 * sc, 2.8 * sc, 1.9 * sc, pFin, pFin * 0.65, leviBack, leviBelly, 0.5);
      addWing(m, pts[6]!, hb, [side * 0.75 * sc, -0.08 * sc, 0], side, 1.6 * sc, 1.7 * sc, 1.1 * sc, -pFin * 0.7, -pFin * 0.5, leviBack, leviBelly, 0.4);
    }

    const tail = pts[pts.length - 1]!;
    const tb = basisFromVelocity(sub3(pts[pts.length - 2]!, tail), 0);
    for (const side of [-1, 1] as const) {
      addWing(m, tail, tb, [side * 0.15 * sc, 0, 0], side, 1.4 * sc, 1.6 * sc, 1.1 * sc, Math.sin(t * 1.1 + l) * 0.18, 0.2, leviBelly, eyeGlow, 0.55);
    }
  }

  // 4 Pelagic Manta-Drakes gliding one-way in staggered pairs
  const mantaRoutes: readonly {
    p0: Vec3;
    p1: Vec3;
    p2: Vec3;
    p3: Vec3;
    period: number;
    offset: number;
    fadeStart: boolean;
    fadeEnd: boolean;
    wingOffset: Vec3;
  }[] = [
    {
      p0: [-58, 3.8, -22],
      p1: [-15, 4.8, -42],
      p2: [-14, 6.2, -78],
      p3: [-20, 7.6, -115],
      period: 33,
      offset: 8,
      fadeStart: false,
      fadeEnd: true,
      wingOffset: [-2.2, -0.55, -2.6],
    },
    {
      p0: [20, 7.8, -115],
      p1: [15, 6.0, -76],
      p2: [15.5, 4.6, -40],
      p3: [58, 3.6, -20],
      period: 36,
      offset: 14,
      fadeStart: true,
      fadeEnd: false,
      wingOffset: [2.3, 0.5, -2.4],
    },
  ];
  for (let pIdx = 0; pIdx < mantaRoutes.length; pIdx++) {
    const rt = mantaRoutes[pIdx]!;
    for (let w = 0; w < 2; w++) {
      const mIdx = pIdx * 2 + w;
      const prog = passageProgress(t, rt.period, rt.offset - w * 0.9, rt.fadeStart, rt.fadeEnd);
      if (!prog) continue;
      const ev = evalCubicBezier(rt.p0, rt.p1, rt.p2, rt.p3, prog.u);
      const b = basisFromVelocity(ev.vel, ev.bank);
      const sc = prog.scale * (w === 0 ? 1 : 0.88);
      const pos: Vec3 = w === 0 ? ev.pos : add3(ev.pos, scale3(rt.wingOffset, prog.scale));
      addDiamondBody(m, pos, b, 1.75 * sc, 0.75 * sc, 0.4 * sc, mantaCore, 0.42);
      const flap = glideFlap(t, mIdx * 1.7, 8.0, 0.3);
      for (const side of [-1, 1] as const) {
        addWing(m, pos, b, [side * 0.24 * sc, 0, 0.15 * sc], side, 1.2 * sc, 1.32 * sc, 0.95 * sc, flap.inner, flap.outer, mantaCore, mantaTip, 0.65);
      }
    }
  }
}

// =========================================================================================================================================
// 3. BLACK CREATURES — Perched Gargoyle Sentinels + One-Way Gliding Drakes, Drifting Soul-Wraiths & Dusk-Ravens
// =========================================================================================================================================

function addGargoyleDrakeMesh(
  m: MeshBuilder,
  pos: Vec3,
  b: Basis,
  hb: Basis,
  sc: number,
  t: number,
  phase: number,
  flapInner: number,
  flapOuter: number,
  tailFreq: number,
  tailPitchBias: number,
  obsidian: RGB,
  boneTrim: RGB,
  wingViolet: RGB,
  eyeViolet: RGB,
): void {
  addDiamondBody(m, pos, b, 2.6 * sc, 0.95 * sc, 0.82 * sc, obsidian, 0.18);
  const neckAnchor = lp(pos, b, 0, 0.18 * sc, 1.15 * sc);
  const head = lp(neckAnchor, hb, 0, 0.06 * sc, 0.4 * sc);
  m.addOctahedron({ center: head, rx: 0.38 * sc, ry: 0.34 * sc, rz: 0.62 * sc, color: boneTrim, emissive: 0.25 });
  for (const side of [-1, 1] as const) {
    m.addOctahedron({ center: lp(neckAnchor, hb, side * 0.24 * sc, 0.1 * sc, 0.57 * sc), rx: 0.11 * sc, ry: 0.11 * sc, rz: 0.14 * sc, color: eyeViolet, emissive: 1.65 });
    m.addSpineTube([head, lp(neckAnchor, hb, side * 0.45 * sc, 0.67 * sc, 0.07 * sc)], [0.1 * sc, 0.03 * sc], 4, () => ({
      color: boneTrim,
      emissive: 0.28,
    }));
  }

  const tailPts: Vec3[] = [];
  const tailRad: number[] = [];
  for (let s = 0; s < 6; s++) {
    tailPts.push(
      lp(pos, b, Math.sin(t * tailFreq - s * 0.5 + phase) * 0.14 * s * sc, (-0.08 + tailPitchBias) * s * sc, (-1.2 - s * 0.62) * sc),
    );
    tailRad.push(Math.max(0.06, (0.24 - s * 0.036) * sc));
  }
  m.addSpineTube(tailPts, tailRad, 5, () => ({ color: obsidian, emissive: 0.18 }));

  for (const side of [-1, 1] as const) {
    addWing(m, pos, b, [side * 0.38 * sc, 0.1 * sc, 0.34 * sc], side, 2.05 * sc, 2.35 * sc, 1.45 * sc, flapInner, flapOuter, obsidian, wingViolet, 0.52, true, boneTrim);
  }
}

function emitBlackCreatures(m: MeshBuilder, t: number): void {
  const obsidian = hexRgb('#2a1d3d');
  const boneTrim = hexRgb('#b8a8cf');
  const wingViolet = hexRgb('#8749db');
  const eyeViolet = hexRgb('#e6b8ff');
  const wraithIndigo = hexRgb('#553d8c');
  const wraithTeal = hexRgb('#44b8ad');
  const ravenCol = hexRgb('#564773');

  // 2 Perched Sentinel Gargoyle-Drakes brooding atop low outer obsidian mire crags
  const perches: readonly { pos: Vec3; yaw: number; phase: number }[] = [
    { pos: [-14.6, -4.8, -21.5], yaw: 0.68, phase: 0.4 },
    { pos: [15.0, -4.8, -23.5], yaw: -0.72, phase: 2.8 },
  ];
  for (let i = 0; i < perches.length; i++) {
    const p = perches[i]!;
    m.addBox({ center: [p.pos[0], -5.65, p.pos[2]], size: [2.9, 1.3, 2.9], topScale: [0.76, 0.76], color: obsidian });
    const breath = Math.sin(t * 0.8 + i * 2) * 0.04;
    const bodyPos: Vec3 = [p.pos[0], p.pos[1] + breath, p.pos[2]];
    const b = basisYaw(p.yaw, 0.36);
    const hb = neckBasis(b, Math.sin(t * 0.32 + i * 2.4) * 0.22, -0.18);
    const flapInner = 0.42 + Math.sin(t * 0.7 + i * 2) * 0.06;
    addGargoyleDrakeMesh(m, bodyPos, b, hb, 1.32, t, p.phase, flapInner, -0.78, 0.7, -0.14, obsidian, boneTrim, wingViolet, eyeViolet);
  }

  // 2 One-Way Soaring Gargoyle-Drakes crossing open upper twilight lanes
  const drakePassages: readonly {
    p0: Vec3;
    p1: Vec3;
    p2: Vec3;
    p3: Vec3;
    period: number;
    offset: number;
    fadeStart: boolean;
    fadeEnd: boolean;
  }[] = [
    {
      p0: [-58, 9.0, -22],
      p1: [-18, 8.2, -36],
      p2: [-12, 10.2, -74],
      p3: [-5, 12.0, -118],
      period: 34,
      offset: 7,
      fadeStart: false,
      fadeEnd: true,
    },
    {
      p0: [7, 12.4, -118],
      p1: [15, 10.0, -72],
      p2: [19, 8.2, -36],
      p3: [58, 8.8, -20],
      period: 37,
      offset: 14,
      fadeStart: true,
      fadeEnd: false,
    },
  ];
  for (let i = 0; i < drakePassages.length; i++) {
    const dp = drakePassages[i]!;
    const prog = passageProgress(t, dp.period, dp.offset, dp.fadeStart, dp.fadeEnd);
    if (!prog) continue;
    const ev = evalCubicBezier(dp.p0, dp.p1, dp.p2, dp.p3, prog.u);
    const b = basisFromVelocity(ev.vel, ev.bank);
    const flap = glideFlap(t, i * 2.2, 7.6, 0.42);
    addGargoyleDrakeMesh(m, ev.pos, b, b, 1.4 * prog.scale, t, i * 1.6, flap.inner, flap.outer, 1.3, 0, obsidian, boneTrim, wingViolet, eyeViolet);
  }

  // 4 One-Way Drifting Marsh Soul-Wraiths rising smoothly along the misty outer flanks deeper into the bog
  const wraithOffsets = [3, 10, 17, 24] as const;
  for (let i = 0; i < 4; i++) {
    const prog = passageProgress(t, 28, wraithOffsets[i]!, true, true, 0.3);
    if (!prog) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const baseX = side * (15.5 + (i >= 2 ? 3.0 : 0));
    const sc = Math.max(0.3, prog.scale);
    const wraithPos = (u: number): Vec3 => [
      baseX + Math.sin(u * Math.PI * 2 + i * 0.8) * 1.2 * side,
      -3.6 + u * 2.2,
      -24 - u * 40,
    ];
    const headPos = wraithPos(prog.u);
    const tailPts: Vec3[] = [];
    const tailRad: number[] = [];
    for (let s = 0; s < 7; s++) {
      tailPts.push(wraithPos(prog.u - s * 0.02));
      tailRad.push(Math.max(0.05, (0.46 - s * 0.06) * sc));
    }
    const prevPt = tailPts[1]!;
    const driftYaw = Math.atan2(headPos[0] - prevPt[0], headPos[2] - prevPt[2]);
    const wCol = i % 2 === 0 ? wraithIndigo : wraithTeal;
    m.addPyramid({
      base: [headPos[0], headPos[1] - 0.85 * sc, headPos[2]],
      height: 1.7 * sc,
      radius: 0.56 * sc,
      sides: 6,
      yaw: driftYaw,
      color: wCol,
      emissive: 0.56,
    });
    m.addSpineTube(tailPts, tailRad, 5, (seg) => ({
      color: mixRgb(wCol, obsidian, seg / 6),
      emissive: Math.max(0.15, 0.6 - seg * 0.08),
    }));
  }

  // 5 Distant One-Way Dusk-Ravens crossing calmly in silhouette past the eclipse
  const ravenOffsets = [8, 9.6, 11.4, 23, 25.2] as const;
  for (let i = 0; i < 5; i++) {
    const prog = passageProgress(t, 34, ravenOffsets[i]!, false, true);
    if (!prog) continue;
    const ev = evalCubicBezier(
      [-58, 12.2 + (i % 3) * 0.9, -56 - i * 2],
      [-14, 10.4 + (i % 2) * 0.8, -62],
      [12, 10.0, -78],
      [36, 11.2, -116],
      prog.u,
    );
    const b = basisFromVelocity(ev.vel, ev.bank);
    const sc = prog.scale;
    addDiamondBody(m, ev.pos, b, 1.05 * sc, 0.34 * sc, 0.28 * sc, ravenCol, 0.18);
    const flap = glideFlap(t, i * 1.4, 6.5, 0.34);
    for (const side of [-1, 1] as const) {
      addWing(m, ev.pos, b, [side * 0.12 * sc, 0, 0.1 * sc], side, 0.78 * sc, 0.82 * sc, 0.45 * sc, flap.inner, flap.outer, ravenCol, eyeViolet, 0.28);
    }
  }
}

// =========================================================================================================================================
// 4. RED CREATURES — Perched Cliff Alpha Hellkite + One-Way Soaring Canyon Hellkites & Thermal Phoenixes
// =========================================================================================================================================

function addHellkiteMesh(
  m: MeshBuilder,
  pos: Vec3,
  b: Basis,
  hb: Basis,
  sc: number,
  t: number,
  phase: number,
  flapInner: number,
  flapOuter: number,
  tailFreq: number,
  tailDropBias: number,
  crimson: RGB,
  obsidian: RGB,
  fireWing: RGB,
  mawGold: RGB,
): void {
  addDiamondBody(m, pos, b, 2.9 * sc, 1.1 * sc, 0.95 * sc, crimson, 0.24);
  const neckAnchor = lp(pos, b, 0, 0.1 * sc, 1.0 * sc);
  const neck = lp(neckAnchor, hb, 0, 0.24 * sc, 0.55 * sc);
  const skull = lp(neckAnchor, hb, 0, 0.52 * sc, 1.35 * sc);
  m.addSpineTube([neckAnchor, neck, skull], [0.42 * sc, 0.32 * sc, 0.28 * sc], 5, () => ({
    color: obsidian,
    emissive: 0.12,
  }));
  m.addOctahedron({ center: lp(neckAnchor, hb, 0, 0.44 * sc, 1.75 * sc), rx: 0.28 * sc, ry: 0.22 * sc, rz: 0.5 * sc, color: mawGold, emissive: 1.65 });
  for (const side of [-1, 1] as const) {
    m.addSpineTube([skull, lp(neckAnchor, hb, side * 0.52 * sc, 1.08 * sc, 0.8 * sc)], [0.11 * sc, 0.03 * sc], 4, () => ({
      color: mawGold,
      emissive: 0.42,
    }));
  }

  const tPts: Vec3[] = [];
  const tRad: number[] = [];
  for (let s = 0; s < 8; s++) {
    tPts.push(
      lp(pos, b, Math.sin(t * tailFreq - s * 0.48 + phase) * 0.14 * s * sc, (-0.06 + tailDropBias) * s * sc, (-1.2 - s * 0.58) * sc),
    );
    tRad.push(Math.max(0.06, (0.3 - s * 0.032) * sc));
  }
  m.addSpineTube(tPts, tRad, 5, (seg) => ({ color: mixRgb(crimson, obsidian, (seg / 6) * 0.78), emissive: 0.22 - (seg / 6) * 0.14 }));
  m.addOctahedron({ center: tPts[7]!, rx: 0.44 * sc, ry: 0.15 * sc, rz: 0.56 * sc, color: fireWing, emissive: 0.9 });

  for (const side of [-1, 1] as const) {
    addWing(m, pos, b, [side * 0.42 * sc, 0.16 * sc, 0.38 * sc], side, 2.25 * sc, 2.45 * sc, 1.55 * sc, flapInner, flapOuter, crimson, fireWing, 0.6, true, obsidian);
  }
}

function emitRedCreatures(m: MeshBuilder, t: number): void {
  const crimson = hexRgb('#cf261b');
  const obsidian = hexRgb('#2e1516');
  const fireWing = hexRgb('#ff8826');
  const mawGold = hexRgb('#ffe875');
  const phoenixGold = hexRgb('#ffd147');

  // 1 Perched Alpha Hellkite Dragon roosting proudly atop the left Sky-Forge bastion parapet
  {
    const breath = Math.sin(t * 0.8) * 0.05;
    const pos: Vec3 = [-18.2, 4.85 + breath, -25.2];
    const b = basisYaw(0.78, 0.22);
    const hb = neckBasis(b, Math.sin(t * 0.35) * 0.2, 0.04);
    const flapInner = 0.34 + Math.sin(t * 0.75) * 0.05;
    addHellkiteMesh(m, pos, b, hb, 1.38, t, 0.4, flapInner, -0.52, 0.9, -0.18, crimson, obsidian, fireWing, mawGold);
  }

  // 3 One-Way Soaring Canyon Hellkites riding mountain thermals across the gorge
  const dragonPassages: readonly {
    p0: Vec3;
    p1: Vec3;
    p2: Vec3;
    p3: Vec3;
    period: number;
    offset: number;
    fadeStart: boolean;
    fadeEnd: boolean;
  }[] = [
    {
      p0: [26, 14.5, -118],
      p1: [19, 10.6, -70],
      p2: [17.5, 8.6, -35],
      p3: [60, 9.4, -18],
      period: 34,
      offset: 9,
      fadeStart: true,
      fadeEnd: false,
    },
    {
      p0: [-60, 9.6, -20],
      p1: [-19, 8.8, -38],
      p2: [-15, 11.4, -74],
      p3: [-22, 15.0, -120],
      period: 38,
      offset: 15,
      fadeStart: false,
      fadeEnd: true,
    },
    {
      p0: [-62, 14.2, -56],
      p1: [-16, 13.4, -76],
      p2: [18, 13.8, -82],
      p3: [62, 15.0, -60],
      period: 42,
      offset: 28,
      fadeStart: false,
      fadeEnd: false,
    },
  ];
  for (let i = 0; i < dragonPassages.length; i++) {
    const dp = dragonPassages[i]!;
    const prog = passageProgress(t, dp.period, dp.offset, dp.fadeStart, dp.fadeEnd);
    if (!prog) continue;
    const ev = evalCubicBezier(dp.p0, dp.p1, dp.p2, dp.p3, prog.u);
    const b = basisFromVelocity(ev.vel, ev.bank);
    const flap = glideFlap(t, i * 2.3, 8.2, 0.38);
    addHellkiteMesh(m, ev.pos, b, b, 1.42 * prog.scale, t, i * 1.7, flap.inner, flap.outer, 1.4, 0, crimson, obsidian, fireWing, mawGold);
  }

  // 2 Blazing Phoenixes ascending up distant canyon thermals
  const phoenixThermals: readonly { p0: Vec3; p1: Vec3; p2: Vec3; p3: Vec3; period: number; offset: number }[] = [
    { p0: [-10, -2.5, -112], p1: [-12, 4.5, -76], p2: [-22, 10.8, -46], p3: [-58, 15.2, -26], period: 31, offset: 7 },
    { p0: [11, -2.0, -114], p1: [14, 5.0, -78], p2: [24, 11.2, -48], p3: [58, 15.6, -28], period: 35, offset: 22 },
  ];
  for (let i = 0; i < phoenixThermals.length; i++) {
    const pt = phoenixThermals[i]!;
    const prog = passageProgress(t, pt.period, pt.offset, true, false);
    if (!prog) continue;
    const ev = evalCubicBezier(pt.p0, pt.p1, pt.p2, pt.p3, prog.u);
    const b = basisFromVelocity(ev.vel, ev.bank);
    const sc = prog.scale;
    addDiamondBody(m, ev.pos, b, 1.65 * sc, 0.62 * sc, 0.52 * sc, phoenixGold, 1.25);
    const flap = glideFlap(t, i * 2.1, 6.8, 0.38);
    for (const side of [-1, 1] as const) {
      addWing(m, ev.pos, b, [side * 0.24 * sc, 0.1 * sc, 0.2 * sc], side, 1.3 * sc, 1.45 * sc, 0.9 * sc, flap.inner, flap.outer, fireWing, phoenixGold, 1.2);
    }
    const tailPts: Vec3[] = [
      lp(ev.pos, b, 0, 0, -0.75 * sc),
      lp(ev.pos, b, Math.sin(t * 1.6 + i) * 0.16 * sc, -0.18 * sc, -1.8 * sc),
      lp(ev.pos, b, Math.sin(t * 1.6 + i - 0.8) * 0.3 * sc, -0.36 * sc, -2.9 * sc),
    ];
    m.addSpineTube(tailPts, [0.2 * sc, 0.13 * sc, 0.04 * sc], 4, () => ({ color: phoenixGold, emissive: 1.4 }));
  }
}

// =========================================================================================================================================
// 5. GREEN CREATURES — Calm Grazing Forest Behemoths + One-Way Breeze-Drifting Canopy Sylphs
// =========================================================================================================================================

function emitGreenCreatures(m: MeshBuilder, t: number): void {
  const mossLit = hexRgb('#4da852');
  const mossDeep = hexRgb('#2a6333');
  const bark = hexRgb('#5c3d28');
  const jadeCrystal = hexRgb('#52e092');
  const sylphCol = hexRgb('#d4ff70');
  const wingTranslucent = hexRgb('#8cffda');

  // 2 Towering Elder Forest Behemoths standing serenely in sunlit meadow clearings, gently breathing and bowing to graze
  const behemoths: readonly { pos: Vec3; yaw: number; period: number; phase: number }[] = [
    { pos: [-14.2, -4.2 + 3.15 * 1.3, -20.5], yaw: 1.02, period: 24, phase: 3.5 },
    { pos: [14.5, -4.2 + 3.15 * 1.3, -21.2], yaw: -1.04, period: 27, phase: 16.0 },
  ];
  for (const bm of behemoths) {
    const pose = grazeLookPose(t, bm.phase, bm.period);
    const b = basisYaw(bm.yaw);
    const nb = neckBasis(b, pose.headYaw * 0.8, pose.neckPitch * 0.72);
    const sc = 1.3;
    const pos: Vec3 = [bm.pos[0], bm.pos[1] + pose.breath * 1.4, bm.pos[2]];

    m.addSpineTube(
      [lp(pos, b, 0, -0.15 * sc, -2.0 * sc), lp(pos, b, 0, 0.38 * sc, -0.3 * sc), lp(pos, b, 0, 0.55 * sc, 1.45 * sc)],
      [0.95 * sc, 1.35 * sc, 1.25 * sc],
      8,
      (seg) => ({ color: seg === 1 ? mossLit : mossDeep, emissive: 0.08 }),
    );
    for (let c = 0; c < 3; c++) {
      const cz = (-0.75 + c * 0.88) * sc;
      m.addPyramid({
        base: lp(pos, b, (c % 2 === 0 ? 1 : -1) * 0.18 * sc, (1.28 + (c === 1 ? 0.25 : 0)) * sc, cz),
        height: 1.05 * sc,
        radius: 0.34 * sc,
        sides: 5,
        pitch: -0.15 + c * 0.15,
        color: jadeCrystal,
        emissive: 0.65,
      });
    }

    const headBase = lp(pos, b, 0, 0.52 * sc, 1.55 * sc);
    const skull = lp(headBase, nb, 0, 0.33 * sc, 1.0 * sc);
    const snout = lp(headBase, nb, 0, 0.06 * sc, 1.7 * sc);
    m.addSpineTube([headBase, skull, snout], [0.85 * sc, 0.65 * sc, 0.34 * sc], 7, () => ({ color: bark, emissive: 0.05 }));
    for (const side of [-1, 1] as const) {
      m.addSpineTube(
        [skull, lp(headBase, nb, side * 0.75 * sc, 1.33 * sc, 0.7 * sc), lp(headBase, nb, side * 1.35 * sc, 2.03 * sc, 0.2 * sc)],
        [0.18 * sc, 0.12 * sc, 0.045 * sc],
        5,
        () => ({ color: mixRgb(bark, jadeCrystal, 0.38), emissive: 0.2 }),
      );
      addLeg(m, pos, b, [side * 0.78 * sc, -0.35 * sc, 1.15 * sc], 1.42 * sc, 1.38 * sc, side > 0 ? 0.28 : -0.28, 0.07, 0.36 * sc, bark, mossLit);
      addLeg(m, pos, b, [side * 0.78 * sc, -0.35 * sc, -1.15 * sc], 1.42 * sc, 1.38 * sc, side > 0 ? -0.28 : 0.28, 0.07, 0.36 * sc, bark, mossLit);
    }
  }

  // 5 One-Way Breeze-Drifting Canopy Sylphs gliding along alternating glade currents
  const sylphPeriods = [30, 32, 34, 35.5, 37] as const;
  const sylphOffsets = [4, 10, 16, 22, 28] as const;
  for (let i = 0; i < 5; i++) {
    const fromGlade = i % 2 === 1;
    const prog = passageProgress(t, sylphPeriods[i]!, sylphOffsets[i]!, fromGlade, !fromGlade);
    if (!prog) continue;
    const yLift = (i % 3) * 0.45;
    const ev = fromGlade
      ? evalCubicBezier(
          [16, 6.8 + yLift, -114],
          [13, 5.8 + yLift, -70],
          [18, 6.0 + yLift, -34],
          [54, 5.0 + yLift, -18],
          prog.u,
        )
      : evalCubicBezier(
          [-54, 5.2 + yLift, -20 - i * 1.5],
          [-18, 6.2 + yLift, -36],
          [-12, 5.8 + yLift, -72],
          [-16, 6.8 + yLift, -114],
          prog.u,
        );
    const b = basisFromVelocity(ev.vel, ev.bank);
    const sc = prog.scale;
    addDiamondBody(m, ev.pos, b, 1.35 * sc, 0.38 * sc, 0.34 * sc, sylphCol, 1.15);
    const flap1 = glideFlap(t, i * 1.3, 5.5, 0.38);
    const flap2 = glideFlap(t, i * 1.3 - 0.18, 5.5, 0.32);
    for (const side of [-1, 1] as const) {
      addWing(m, ev.pos, b, [side * 0.13 * sc, 0.08 * sc, 0.24 * sc], side, 0.85 * sc, 0.92 * sc, 0.54 * sc, flap1.inner, flap1.outer, wingTranslucent, sylphCol, 0.9);
      addWing(m, ev.pos, b, [side * 0.13 * sc, 0.04 * sc, -0.16 * sc], side, 0.68 * sc, 0.72 * sc, 0.45 * sc, flap2.inner, flap2.outer, wingTranslucent, sylphCol, 0.8);
    }
  }
}

// =========================================================================================================================================
// Particle Pool & Simulation State
// =========================================================================================================================================

export interface PlaneParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  phase: number;
  alpha: number;
  color: RGB;
}

export interface PlaneSim {
  plane: ManaPlaneId;
  t: number;
  particles: PlaneParticle[];
}

function particlePalette(plane: ManaPlaneId): readonly [RGB, RGB, number, number] {
  switch (plane) {
    case 'W':
      return [hexRgb('#ffe89e'), hexRgb('#f7c354'), 0.45, 140];
    case 'U':
      return [hexRgb('#9ef4ff'), hexRgb('#42beff'), 0.65, 150];
    case 'B':
      return [hexRgb('#c67aff'), hexRgb('#4effd0'), 0.48, 140];
    case 'R':
      return [hexRgb('#ffc947'), hexRgb('#ff4f1a'), 1.35, 170];
    case 'G':
      return [hexRgb('#b0ff80'), hexRgb('#ffe875'), 0.38, 150];
  }
}

export function createPlaneSim(plane: ManaPlaneId, seed = 2026): PlaneSim {
  const rand = seeded(seed + plane.charCodeAt(0) * 19);
  const [colA, colB, baseVy, count] = particlePalette(plane);
  const maxY = plane === 'W' ? 10.5 : 23;
  const particles: PlaneParticle[] = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: (rand() - 0.5) * 62,
      y: -8.5 + rand() * (maxY + 8.5),
      z: 4 - rand() * 92,
      vx: (rand() - 0.5) * (plane === 'R' ? 1.4 : 0.65),
      vy: baseVy * (0.55 + rand() * 0.9),
      vz: (rand() - 0.5) * 0.6,
      size: plane === 'R' ? 0.16 + rand() * 0.19 : 0.17 + rand() * 0.22,
      phase: rand() * Math.PI * 2,
      alpha: plane === 'W' ? 0.34 + rand() * 0.38 : 0.4 + rand() * 0.48,
      color: rand() < 0.62 ? colA : colB,
    });
  }
  return { plane, t: 0, particles };
}

export function stepPlaneSim(sim: PlaneSim, dt: number): void {
  const step = Math.max(0, Math.min(0.08, dt));
  sim.t += step;
  const maxY = sim.plane === 'W' ? 10.5 : 24;
  const swayAmp = sim.plane === 'G' ? 1.15 : sim.plane === 'R' ? 0.85 : 0.55;
  for (const p of sim.particles) {
    p.x += (p.vx + Math.sin(sim.t * 0.5 + p.phase) * (swayAmp * 0.45)) * step;
    p.y += p.vy * step;
    p.z += p.vz * step;
    if (p.y > maxY) p.y = -8.5;
    if (p.x > 34) p.x = -34;
    else if (p.x < -34) p.x = 34;
    if (p.z > 8) p.z = -86;
    else if (p.z < -88) p.z = 6;
  }
}

export function emitCreatures(mesh: MeshBuilder, sim: PlaneSim): void {
  switch (sim.plane) {
    case 'W':
      emitWhiteCreatures(mesh, sim.t);
      break;
    case 'U':
      emitBlueCreatures(mesh, sim.t);
      break;
    case 'B':
      emitBlackCreatures(mesh, sim.t);
      break;
    case 'R':
      emitRedCreatures(mesh, sim.t);
      break;
    case 'G':
      emitGreenCreatures(mesh, sim.t);
      break;
  }
}

/** Emits camera-facing 3D particle billboard quads (6 vertices * 9 floats per particle) into `out`. */
export function emitParticles(out: Float32Array, sim: PlaneSim, camRight: Vec3, camUp: Vec3): number {
  const maxParticles = Math.min(sim.particles.length, Math.floor(out.length / (6 * FLOATS_PER_PARTICLE_VERT)));
  let o = 0;
  for (let i = 0; i < maxParticles; i++) {
    const p = sim.particles[i]!;
    const pulse = 0.6 + 0.4 * Math.sin(sim.t * (sim.plane === 'G' ? 2.2 : 1.6) + p.phase);
    const a = p.alpha * pulse;
    const s = p.size * (0.85 + 0.25 * pulse);
    const rx = camRight[0] * s;
    const ry = camRight[1] * s;
    const rz = camRight[2] * s;
    const ux = camUp[0] * s;
    const uy = camUp[1] * s;
    const uz = camUp[2] * s;
    const [r, g, b] = p.color;

    const write = (sx: number, sy: number) => {
      out[o++] = p.x + rx * sx + ux * sy;
      out[o++] = p.y + ry * sx + uy * sy;
      out[o++] = p.z + rz * sx + uz * sy;
      out[o++] = sx;
      out[o++] = sy;
      out[o++] = r;
      out[o++] = g;
      out[o++] = b;
      out[o++] = a;
    };

    write(-1, -1);
    write(1, -1);
    write(1, 1);
    write(-1, -1);
    write(1, 1);
    write(-1, 1);
  }
  return maxParticles * 6;
}
