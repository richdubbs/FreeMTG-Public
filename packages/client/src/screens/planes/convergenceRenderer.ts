/**
 * Pure-GPU WebGL renderer for the Multi-State Living Obsidian Sanctum Home background (WebGL2 & WebGL1 / ANGLE D3D11 compatible).
 * Uses two lightweight GLSL ES 1.00 programs with zero per-frame CPU geometry work:
 * 1. A single fullscreen triangle rendering a dark carved-basalt & wet-obsidian sanctum chamber that shifts smoothly through
 *    multiple living states:
 *    - Calm (dormant baseline): slow orbital pan, gently breathing 5-color carved floor runes, subtle arcane ring, dark monolith pillars.
 *    - Awakening (powering up): latent runes and energy conduits across the outer floor, flanking pillars, and vaulted ceiling ribs
 *      trace alive outward from each color's rune and climb vertically up the fluted obsidian monoliths.
 *    - Surging (resonance): each color's sector pulsates with glowing stone seams, blazing pillar runes, crackling inter-pillar
 *      archway filaments, and a nascent dimensional rift forming behind the pillars.
 *    - Planar Portal Open: towering pointed-arch portals tear open behind each color's pair of flanking monolith pillars (with true 3D
 *      pillar occlusion and parallax), revealing that color's animated Plane of Magic (White Sunlit Plains, Blue Sapphire Isles,
 *      Black Eclipsed Mire, Red Volcanic Peaks, Green Ancient Canopy) while pouring colored light across the wet obsidian floor and
 *      rim-lighting the silhouetted pillars.
 *    - Subsiding: portals spiral shut and arcane energy recedes smoothly back into the calm sanctum.
 * 2. A static GPU point-sprite buffer of 240 fine 3D-projected embers/spores lifting off the five runes and erupting from the
 *    energized pillars and open portals.
 */
import { openPlaneContext } from './renderer';
import type { ManaPlaneId } from './types';

type GL = WebGLRenderingContext | WebGL2RenderingContext;

export const CONVERGENCE_PARTICLE_COUNT = 240;
const FLOATS_PER_MOTE = 5;

const PLANE_INDEX: Readonly<Record<ManaPlaneId, number>> = { W: 0, U: 1, B: 2, R: 3, G: 4 };

/** Total duration (seconds) of one full Calm -> Awakening -> Surging -> Portal -> Subsiding cycle. */
export const SANCTUM_CYCLE_DURATION = 52.0;

/** Per-side phase staggers (seconds) so the five color sides awaken and open in an organic harmonic wave. */
const SIDE_STAGGERS: readonly [number, number, number, number, number] = [0.0, 0.7, 1.4, 2.1, 2.8];

export type SanctumStateId = 'calm' | 'awakening' | 'surging' | 'portal' | 'subsiding';

export interface SanctumSideState {
  /** 0..1 overall arcane energy level on this color's side (floor conduits, pillar runes, ceiling web). */
  energy: number;
  /** 0..1 resonance/surge intensity (pulsing stone seams, archway arcs, rift spark). */
  surge: number;
  /** 0..1 portal open progress (0 = closed, 1 = wide open showing this color's plane of magic). */
  portal: number;
  /** 0..1 spatial reach of energy travelling from floor rune -> outer floor -> up pillars -> ceiling. */
  reach: number;
}

export interface SanctumCycleState {
  state: SanctumStateId;
  /** 0..1 normalized global cycle phase. */
  phase: number;
  /** Aggregate global levels for atmosphere, ceiling dome, and motes. */
  energy: number;
  surge: number;
  portal: number;
  reach: number;
  /** Per-side [W, U, B, R, G] state channels. */
  sides: readonly [SanctumSideState, SanctumSideState, SanctumSideState, SanctumSideState, SanctumSideState];
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function evalSideAt(localTime: number): SanctumSideState {
  const lt = ((localTime % SANCTUM_CYCLE_DURATION) + SANCTUM_CYCLE_DURATION) % SANCTUM_CYCLE_DURATION;

  // 0.0 .. 7.5s & 49.0 .. 52.0s: Calmest baseline (all latent energy & portals strictly dormant)
  // 7.5 .. 19.0s: Awakening (floor conduits trace outward, pillar runes climb upward)
  // 19.0 .. 28.0s: Surging (each side pulsates strongly, seams glow, archway filaments arc)
  // 27.0 .. 45.0s: Planar Portal tears open (27..31), holds wide open (31..41.5), closes (41.5..45)
  // 43.5 .. 49.0s: Subsiding back into Calm
  const wakeUp = smoothstep(7.5, 19.0, lt);
  const boostUp = smoothstep(18.0, 26.5, lt);
  const coolDown = 1.0 - smoothstep(43.5, 49.0, lt);
  const energy = clamp01((wakeUp * 0.65 + boostUp * 0.35) * coolDown);

  const reachUp = smoothstep(7.5, 20.5, lt);
  const reachDown = 1.0 - smoothstep(44.0, 49.0, lt);
  const reach = clamp01(reachUp * reachDown);

  const surgeUp = smoothstep(17.5, 26.5, lt);
  const surgeDown = 1.0 - smoothstep(42.5, 47.5, lt);
  const surge = clamp01(surgeUp * surgeDown);

  const portalUp = smoothstep(26.8, 31.2, lt);
  const portalDown = 1.0 - smoothstep(41.2, 45.0, lt);
  const portal = clamp01(portalUp * portalDown);

  return { energy, surge, portal, reach };
}

/** Deterministically evaluates the sanctum's multi-state progression for any timestamp `time` (seconds). */
export function evaluateSanctumCycle(time: number): SanctumCycleState {
  const wrapped = ((time % SANCTUM_CYCLE_DURATION) + SANCTUM_CYCLE_DURATION) % SANCTUM_CYCLE_DURATION;
  const phase = wrapped / SANCTUM_CYCLE_DURATION;

  const s0 = evalSideAt(time - SIDE_STAGGERS[0]);
  const s1 = evalSideAt(time - SIDE_STAGGERS[1]);
  const s2 = evalSideAt(time - SIDE_STAGGERS[2]);
  const s3 = evalSideAt(time - SIDE_STAGGERS[3]);
  const s4 = evalSideAt(time - SIDE_STAGGERS[4]);
  const sides = [s0, s1, s2, s3, s4] as const;

  const energy = (s0.energy + s1.energy + s2.energy + s3.energy + s4.energy) * 0.2;
  const surge = (s0.surge + s1.surge + s2.surge + s3.surge + s4.surge) * 0.2;
  const portal = (s0.portal + s1.portal + s2.portal + s3.portal + s4.portal) * 0.2;
  const reach = (s0.reach + s1.reach + s2.reach + s3.reach + s4.reach) * 0.2;

  let state: SanctumStateId;
  if (energy < 0.01 && portal < 0.01) {
    state = 'calm';
  } else if (portal >= 0.12) {
    state = 'portal';
  } else if (wrapped > 42.5) {
    state = 'subsiding';
  } else if (surge >= 0.15) {
    state = 'surging';
  } else {
    state = 'awakening';
  }

  return { state, phase, energy, surge, portal, reach, sides };
}

export const CONVERGENCE_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/** Noise shared with the Sanctum's room shaders (screens/sanctum/roomShaders.ts), in parts: the room reads its value noise from a texture. */
export const HASH_GLSL = `float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

`;

const VALUE_NOISE_GLSL = `float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

`;

export const FBM_GLSL = `float fbm2(vec2 p) {
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  float v = 0.55 * vnoise(p);
  p = rot * p * 2.04 + vec2(1.7, 9.2);
  v += 0.35 * vnoise(p);
  return v;
}

float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

`;

export const NOISE_GLSL = HASH_GLSL + VALUE_NOISE_GLSL + FBM_GLSL;

export const SEGMENT_GLSL = `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

`;

/** The five carved mana runes as distance fields (they use `segDist`). */
export const RUNE_GLSL = `// 1. WHITE RUNE: Ancient Solar Diamond & Eight-Ray Crown Sigil
float sdfRuneW(vec2 p) {
  float d = abs(abs(p.x) + abs(p.y) - 0.17);
  d = min(d, segDist(p, vec2(0.0, -0.34), vec2(0.0, 0.34)));
  d = min(d, segDist(p, vec2(-0.34, 0.0), vec2(0.34, 0.0)));
  vec2 ap = abs(p);
  d = min(d, segDist(ap, vec2(0.11, 0.11), vec2(0.27, 0.27)));
  float r = length(p);
  float a = atan(p.y, p.x);
  float arc = abs(r - 0.38) + smoothstep(0.15, 0.55, abs(sin(a * 2.0))) * 0.12;
  return min(d, arc);
}

// 2. BLUE RUNE: Arcane Tide-Spire & Twin-Crescent Sigil
float sdfRuneU(vec2 p) {
  float d = segDist(p, vec2(0.0, -0.34), vec2(0.0, 0.35));
  vec2 ap = vec2(abs(p.x), p.y);
  d = min(d, segDist(ap, vec2(0.0, 0.35), vec2(0.19, -0.02)));
  d = min(d, segDist(ap, vec2(0.19, -0.02), vec2(0.0, -0.24)));
  float c1 = abs(length(p - vec2(0.0, -0.08)) - 0.27) + smoothstep(-0.02, 0.18, p.y) * 0.14;
  float c2 = abs(length(p - vec2(0.0, 0.02)) - 0.36) + smoothstep(-0.08, 0.14, -p.y) * 0.14;
  return min(d, min(c1, c2));
}

// 3. BLACK RUNE: Abyssal Obsidian Trident & Fractured Eclipse Sigil
float sdfRuneB(vec2 p) {
  float r = length(p);
  float ring = abs(r - 0.19) + smoothstep(0.08, 0.22, p.y) * 0.12;
  vec2 ap = vec2(abs(p.x), p.y);
  float d = segDist(p, vec2(0.0, -0.37), vec2(0.0, -0.18));
  d = min(d, segDist(ap, vec2(0.16, 0.05), vec2(0.28, 0.34)));
  d = min(d, segDist(ap, vec2(0.28, 0.34), vec2(0.08, 0.20)));
  d = min(d, segDist(ap, vec2(0.06, -0.28), vec2(0.24, -0.16)));
  return min(d, ring);
}

// 4. RED RUNE: Volcanic Forge-Chevron & Elder Flame-Brand Sigil
float sdfRuneR(vec2 p) {
  vec2 ap = vec2(abs(p.x), p.y);
  float d = segDist(ap, vec2(0.0, 0.36), vec2(0.27, -0.12));
  d = min(d, segDist(ap, vec2(0.27, -0.12), vec2(0.11, -0.34)));
  d = min(d, segDist(ap, vec2(0.0, 0.16), vec2(0.15, -0.14)));
  d = min(d, segDist(p, vec2(0.0, -0.34), vec2(0.0, 0.18)));
  d = min(d, segDist(p, vec2(-0.22, -0.04), vec2(0.22, -0.04)));
  return d;
}

// 5. GREEN RUNE: Ancient World-Tree & Intertwined Branching Sigil
float sdfRuneG(vec2 p) {
  vec2 ap = vec2(abs(p.x), p.y);
  float d = segDist(p, vec2(0.0, -0.34), vec2(0.0, 0.34));
  d = min(d, segDist(ap, vec2(0.0, -0.18), vec2(0.24, -0.33)));
  d = min(d, segDist(ap, vec2(0.0, 0.02), vec2(0.26, 0.24)));
  d = min(d, segDist(ap, vec2(0.0, 0.16), vec2(0.16, 0.32)));
  d = min(d, segDist(ap, vec2(0.0, 0.34), vec2(0.28, 0.02)));
  d = min(d, segDist(ap, vec2(0.28, 0.02), vec2(0.0, -0.26)));
  return d;
}

`;

export const CONVERGENCE_FS = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform vec4 uFocus0;
uniform float uFocusG;
uniform vec4 uState;        // x=energy, y=surge, z=portal, w=reach
uniform vec4 uSideEnergy0;  // W, U, B, R energy
uniform float uSideEnergyG; // G energy
uniform vec4 uSideSurge0;   // W, U, B, R surge
uniform float uSideSurgeG;  // G surge
uniform vec4 uSidePortal0;  // W, U, B, R portal
uniform float uSidePortalG; // G portal
uniform vec4 uSideReach0;   // W, U, B, R reach
uniform float uSideReachG;  // G reach

const float PI = 3.14159265;
const float TAU = 6.28318530;

// Symmetric pentagonal rune positions on the obsidian sanctum floor (R = 2.85, W-U-B-R-G order)
const float RING_R = 2.85;
const float PILLAR_R = 6.75;
const float PORTAL_R = 8.35;
const vec2 POS_W = vec2( 0.0000,  2.8500);
const vec2 POS_U = vec2( 2.7105,  0.8807);
const vec2 POS_B = vec2( 1.6752, -2.3057);
const vec2 POS_R = vec2(-1.6752, -2.3057);
const vec2 POS_G = vec2(-2.7105,  0.8807);

${NOISE_GLSL}${SEGMENT_GLSL}// Smooth angular wrap distance in [0, PI]
float angDist(float a, float b) {
  return abs(mod(a - b + PI, TAU) - PI);
}

// Signed shortest angular difference in [-PI, PI]
float angDiff(float a, float b) {
  return mod(a - b + PI + TAU, TAU) - PI;
}

// Map an azimuth atan(x, z) to its color sector index 0..4 (W, U, B, R, G)
int sectorOfAngle(float theta) {
  float na = mod(theta + PI * 0.2 + TAU, TAU);
  int sec = int(floor(na / (TAU * 0.2)));
  if (sec > 4) sec = 0;
  return sec;
}

float sectorCenterAngle(int sec) {
  return float(sec) * (TAU * 0.2);
}

vec3 sideColor(int sec) {
  if (sec == 0) return vec3(0.92, 0.94, 1.00);
  if (sec == 1) return vec3(0.14, 0.58, 0.98);
  if (sec == 2) return vec3(0.62, 0.18, 0.96);
  if (sec == 3) return vec3(0.98, 0.24, 0.06);
  return vec3(0.10, 0.78, 0.36);
}

vec3 sideBrightColor(int sec) {
  if (sec == 0) return vec3(1.00, 0.97, 0.86);
  if (sec == 1) return vec3(0.48, 0.92, 1.00);
  if (sec == 2) return vec3(0.88, 0.48, 1.00);
  if (sec == 3) return vec3(1.00, 0.66, 0.20);
  return vec3(0.48, 0.98, 0.58);
}

float sideEnergy(int sec) {
  if (sec == 0) return uSideEnergy0.x;
  if (sec == 1) return uSideEnergy0.y;
  if (sec == 2) return uSideEnergy0.z;
  if (sec == 3) return uSideEnergy0.w;
  return uSideEnergyG;
}

float sideSurge(int sec) {
  if (sec == 0) return uSideSurge0.x;
  if (sec == 1) return uSideSurge0.y;
  if (sec == 2) return uSideSurge0.z;
  if (sec == 3) return uSideSurge0.w;
  return uSideSurgeG;
}

float sidePortal(int sec) {
  if (sec == 0) return uSidePortal0.x;
  if (sec == 1) return uSidePortal0.y;
  if (sec == 2) return uSidePortal0.z;
  if (sec == 3) return uSidePortal0.w;
  return uSidePortalG;
}

float sideReach(int sec) {
  if (sec == 0) return uSideReach0.x;
  if (sec == 1) return uSideReach0.y;
  if (sec == 2) return uSideReach0.z;
  if (sec == 3) return uSideReach0.w;
  return uSideReachG;
}

// Independent, asynchronous organic pulsations per side (intensifies as each side powers up)
float sidePulse(int sec, float t) {
  float en = sideEnergy(sec);
  float sg = sideSurge(sec);
  float baseP;
  if (sec == 0) {
    baseP = 0.48 + 0.42 * pow(0.5 + 0.5 * sin(t * 0.73 + 0.4), 2.4) + 0.45 * pow(0.5 + 0.5 * sin(t * 0.29 + 1.1), 8.0);
  } else if (sec == 1) {
    baseP = 0.46 + 0.44 * pow(0.5 + 0.5 * sin(t * 0.97 + 2.1), 2.2) + 0.48 * pow(0.5 + 0.5 * sin(t * 0.37 + 3.4), 7.0);
  } else if (sec == 2) {
    baseP = 0.44 + 0.46 * pow(0.5 + 0.5 * sin(t * 0.61 + 4.3), 2.6) + 0.52 * pow(0.5 + 0.5 * sin(t * 0.23 + 0.8), 9.0);
  } else if (sec == 3) {
    baseP = 0.46 + 0.46 * pow(0.5 + 0.5 * sin(t * 1.19 + 1.5), 2.0) + 0.55 * pow(0.5 + 0.5 * sin(t * 0.43 + 2.7), 6.0);
  } else {
    baseP = 0.48 + 0.44 * pow(0.5 + 0.5 * sin(t * 0.83 + 5.2), 2.3) + 0.46 * pow(0.5 + 0.5 * sin(t * 0.31 + 4.9), 8.0);
  }
  // Faster energetic heartbeat ripple during awakening & surge
  float fastBeat = 0.5 + 0.5 * sin(t * (2.2 + float(sec) * 0.27) + float(sec) * 1.9);
  return baseP * (1.0 + en * 0.32) + sg * (0.28 + 0.46 * pow(fastBeat, 2.5));
}

// Rotate local rune coordinates so each carved glyph faces radially outward from the sanctum center
vec2 runeLocal(vec2 xz, vec2 center) {
  vec2 d = xz - center;
  vec2 dir = normalize(center);
  vec2 perp = vec2(-dir.y, dir.x);
  return vec2(dot(d, perp), dot(d, dir));
}

${RUNE_GLSL}float evalSideRuneSdf(int sec, vec2 p) {
  if (sec == 0) return sdfRuneW(p);
  if (sec == 1) return sdfRuneU(p);
  if (sec == 2) return sdfRuneB(p);
  if (sec == 3) return sdfRuneR(p);
  return sdfRuneG(p);
}

// Secondary ancient arcane glyph etched onto outer sanctum stones & pillar bands
float sdfMinorGlyph(vec2 p, float variant) {
  vec2 ap = abs(p);
  float d = abs(ap.x + ap.y - 0.14);
  d = min(d, segDist(p, vec2(0.0, -0.26), vec2(0.0, 0.26)));
  if (variant > 0.5) {
    d = min(d, segDist(ap, vec2(0.0, 0.18), vec2(0.16, 0.04)));
  } else {
    d = min(d, segDist(ap, vec2(0.06, -0.20), vec2(0.18, -0.08)));
  }
  return d;
}

// Evaluate carved rune glow with rocky stone-chip breakup + internal arcane shimmer
float evalRune(float sdf, vec2 lp, float t, float seed, float pulse) {
  float chip = smoothstep(0.18, 0.82, fbm2(lp * 13.0 + vec2(seed * 4.1, -seed * 2.7)));
  float shimmer = 0.72 + 0.28 * fbm2(lp * 8.0 + vec2(t * 0.45 + seed, -t * 0.35));
  float core = exp(-sdf * 56.0) * (0.65 + 0.35 * chip);
  float halo = exp(-sdf * 15.0) * 0.36 * shimmer * (0.60 + 0.40 * chip);
  return (core * 1.25 + halo) * pulse;
}

// Fast lightweight floor height for finite-difference normals (avoids redundant 3-octave fbm calls!)
float floorHeightFast(vec2 xz, float minRuneSdf, float outerCircuitSdf) {
  float r = length(xz);
  float ang = atan(xz.y, xz.x);

  float ringScale = 0.78;
  float ringIdx = floor(r * ringScale);
  float ringF = fract(r * ringScale);
  float sectors = max(8.0, floor(6.0 + ringIdx * 6.0));
  float secCoord = (ang + PI) / TAU * sectors + mod(ringIdx, 2.0) * 0.5;
  float secIdx = floor(secCoord);
  float secF = fract(secCoord);

  float id = hash21(vec2(ringIdx, secIdx));
  float seamR = smoothstep(0.0, 0.038, ringF) * smoothstep(0.0, 0.038, 1.0 - ringF);
  float seamAWidth = 0.032 / max(r * 0.34, 0.42);
  float seamA = smoothstep(0.0, seamAWidth, secF) * smoothstep(0.0, seamAWidth, 1.0 - secF);
  float seamMask = seamR * seamA;

  float grain = vnoise(xz * 2.2 + vec2(id * 7.0, id * 3.0)) * 0.055 + vnoise(xz * 18.0) * 0.018;

  float ringGroove = smoothstep(0.075, 0.018, abs(r - RING_R));
  float innerRing = smoothstep(0.042, 0.010, abs(r - 1.62)) * 0.65;
  float outerRingGroove = smoothstep(0.055, 0.014, abs(r - 4.95)) * 0.55;
  float latentCarve = smoothstep(0.050, 0.012, outerCircuitSdf) * 0.65;
  float grooveMask = clamp(ringGroove + innerRing + outerRingGroove + latentCarve, 0.0, 1.0);
  float runeCarve = smoothstep(0.045, 0.008, minRuneSdf);

  return seamMask * (0.08 + (id - 0.5) * 0.022 + grain) - grooveMask * 0.060 - runeCarve * 0.075;
}

// Carved basalt & obsidian floor heightfield (ashlar tiles + fractures + recessed rings + latent outer conduits + rune grooves)
float floorHeight(vec2 xz, float minRuneSdf, float outerCircuitSdf, out float slabTone, out float slabRough, out float seamMask, out float grooveMask, out float crackMask) {
  float r = length(xz);
  float ang = atan(xz.y, xz.x);

  float ringScale = 0.78;
  float ringIdx = floor(r * ringScale);
  float ringF = fract(r * ringScale);
  float sectors = max(8.0, floor(6.0 + ringIdx * 6.0));
  float secCoord = (ang + PI) / TAU * sectors + mod(ringIdx, 2.0) * 0.5;
  float secIdx = floor(secCoord);
  float secF = fract(secCoord);

  float id = hash21(vec2(ringIdx, secIdx));
  slabTone = 0.68 + 0.48 * id;

  // Wet-obsidian vs matte-basalt roughness contrast (fast 2-octave fbm)
  float wetPatch = smoothstep(0.30, 0.75, fbm2(xz * 0.92 + vec2(3.1, 7.4)));
  slabRough = mix(0.62, 0.10, wetPatch * (0.65 + 0.35 * id));

  float seamR = smoothstep(0.0, 0.038, ringF) * smoothstep(0.0, 0.038, 1.0 - ringF);
  float seamAWidth = 0.032 / max(r * 0.34, 0.42);
  float seamA = smoothstep(0.0, seamAWidth, secF) * smoothstep(0.0, seamAWidth, 1.0 - secF);
  seamMask = seamR * seamA;

  float macroGrain = fbm2(xz * 2.1 + vec2(id * 7.0, id * 3.0));
  crackMask = 1.0 - smoothstep(0.0, 0.07, abs(fbm2(xz * 4.8 + vec2(11.3, 2.7)) - 0.5));
  float microGrain = vnoise(xz * 18.0) * 0.28 + vnoise(xz * 37.0) * 0.14;

  // Recessed connecting ring channel + subtle inner ring + pentagonal ley grooves + latent outer conduits
  float ringGroove = smoothstep(0.075, 0.018, abs(r - RING_R));
  float innerRing = smoothstep(0.042, 0.010, abs(r - 1.62)) * 0.65;
  float outerRingGroove = smoothstep(0.055, 0.014, abs(r - 4.95)) * 0.55;
  float dEdge = min(
    min(segDist(xz, POS_W, POS_U), segDist(xz, POS_U, POS_B)),
    min(min(segDist(xz, POS_B, POS_R), segDist(xz, POS_R, POS_G)), segDist(xz, POS_G, POS_W))
  );
  float chGroove = smoothstep(0.045, 0.012, dEdge);
  float latentCarve = smoothstep(0.050, 0.012, outerCircuitSdf) * 0.72;
  float runeCarve = smoothstep(0.045, 0.008, minRuneSdf);

  grooveMask = clamp(ringGroove + innerRing + outerRingGroove + chGroove + latentCarve * 0.65, 0.0, 1.0);

  float h = seamMask * (0.08 + (id - 0.5) * 0.022 + macroGrain * 0.055 + microGrain * 0.022 - crackMask * 0.028);
  h -= grooveMask * 0.060;
  h -= runeCarve * 0.075;
  return h;
}

// Physically-inspired point light casting wet-obsidian Fresnel specular & localized diffuse bounce
vec3 sanctumLight(vec3 wp, vec3 N, vec3 V, vec3 lPos3, vec3 lCol, float intensity, float rough) {
  vec3 Lvec = lPos3 - wp;
  float dist2 = dot(Lvec, Lvec);
  float dist = sqrt(dist2);
  vec3 L = Lvec / max(dist, 0.001);

  float attenDiff = intensity / (1.0 + dist2 * 1.15 + dist2 * dist2 * 0.10);
  float attenSpec = intensity / (1.0 + dist2 * 0.36 + dist2 * dist2 * 0.020);

  float ndl = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.2);

  float specPow = mix(128.0, 12.0, rough);
  float spec = pow(ndh, specPow) * fresnel * mix(2.7, 0.38, rough);

  return lCol * (attenDiff * ndl * 0.28 + attenSpec * spec * 1.28);
}

// Broad area light spilling from an open planar portal onto the wet obsidian floor & pillars
vec3 portalAreaLight(vec3 wp, vec3 N, vec3 V, vec3 pPos, vec3 pCol, float intensity, float rough) {
  vec3 Lvec = pPos - wp;
  float dist2 = dot(Lvec, Lvec);
  float dist = sqrt(dist2);
  vec3 L = Lvec / max(dist, 0.001);

  float atten = intensity / (1.0 + dist2 * 0.10 + dist2 * dist2 * 0.0022);
  float ndl = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float fresnel = 0.06 + 0.94 * pow(1.0 - ndv, 3.6);
  float specPow = mix(64.0, 8.0, rough);
  float spec = pow(ndh, specPow) * fresnel * mix(2.2, 0.35, rough);
  return pCol * atten * (ndl * 0.32 + spec * 1.35);
}

// Analytic ray-cylinder intersection for real 3D fluted obsidian monolith pillars
float hitPillar(vec3 ro, vec3 rd, vec2 centerXZ, float rad, out vec3 hitPos, out vec3 hitNorm) {
  vec2 oc = ro.xz - centerXZ;
  float a = dot(rd.xz, rd.xz);
  float b = dot(oc, rd.xz);
  float c = dot(oc, oc) - rad * rad;
  float disc = b * b - a * c;
  if (disc < 0.0) return 1e9;
  float t = (-b - sqrt(disc)) / max(a, 0.0001);
  if (t <= 0.2) return 1e9;
  hitPos = ro + rd * t;
  if (hitPos.y < -0.02 || hitPos.y > 8.5) return 1e9;
  vec2 nXZ = normalize(hitPos.xz - centerXZ);
  float ang = atan(nXZ.y, nXZ.x);
  float fluteDeriv = sin(ang * 12.0) * 0.18;
  vec2 tangent = vec2(-nXZ.y, nXZ.x);
  float bandDeriv = sin(hitPos.y * 6.5) * 0.04;
  hitNorm = normalize(vec3(nXZ.x + tangent.x * fluteDeriv, bandDeriv, nXZ.y + tangent.y * fluteDeriv));
  return t;
}

// =================================================================================================
// THE FIVE PLANES OF MAGIC — Procedural 3D-parallax landscapes rendered inside the open portals
// =================================================================================================

vec3 renderPlaneWhite(vec2 wuv, vec2 q, float t) {
  // 1. WHITE — Sunlit Plains: luminous celestial sky, golden god-rays, floating sun-halo rings, ivory basilicas & golden plains
  float hLine = -0.10;
  vec3 skyZen = vec3(0.14, 0.38, 0.72);
  vec3 skyMid = vec3(0.42, 0.66, 0.88);
  vec3 skyHor = vec3(0.98, 0.80, 0.46);
  vec3 sky = mix(skyHor, skyMid, smoothstep(hLine, 0.38, wuv.y));
  sky = mix(sky, skyZen, smoothstep(0.32, 0.95, wuv.y));

  vec2 sunPos = vec2(0.08 + sin(t * 0.12) * 0.05, 0.44);
  float dSun = length(wuv - sunPos);
  float sunDisc = smoothstep(0.13, 0.05, dSun);
  float sunGlow = exp(-dSun * 3.4) * 0.75 + exp(-dSun * 1.1) * 0.28;
  // Diagonal sunlit god-rays
  float rayCoord = (wuv.x - sunPos.x) * 8.5 - (wuv.y - sunPos.y) * 4.2 + t * 0.18;
  float rays = pow(0.5 + 0.5 * sin(rayCoord), 4.0) * exp(-dSun * 1.5) * smoothstep(hLine - 0.1, 0.55, wuv.y) * 0.24;
  vec3 col = sky + vec3(1.00, 0.94, 0.74) * (sunDisc * 1.15 + sunGlow + rays);

  // Rotating golden celestial halo rings behind the sunlit arch
  vec2 hc = wuv - vec2(0.0, 0.24);
  float hr1 = length(vec2(hc.x * 0.85, hc.y * 1.25));
  float hr2 = length(vec2(hc.x * 1.18, hc.y * 0.92));
  float halo1 = exp(-abs(hr1 - 0.34) * 52.0) * (0.55 + 0.45 * sin(atan(hc.y, hc.x) * 6.0 + t * 0.9));
  float halo2 = exp(-abs(hr2 - 0.46) * 58.0) * 0.55;
  col += vec3(1.00, 0.88, 0.55) * (halo1 + halo2) * 0.72;

  // Soft sunlit clouds
  float cl = smoothstep(0.45, 0.78, fbm2(vec2(wuv.x * 2.6 + t * 0.04, wuv.y * 4.2)));
  col = mix(col, vec3(1.00, 0.96, 0.86), cl * smoothstep(0.04, 0.35, wuv.y) * 0.32);

  // Distant sunlit ivory basilica domes & classical triumphal arches
  float sx = wuv.x + q.x * 0.12;
  float hills = hLine + 0.04 + 0.045 * sin(sx * 3.8 + 0.6) + 0.025 * cos(sx * 7.2);
  float dome1 = hLine + 0.06 + sqrt(max(0.0, 0.015 - pow(sx + 0.36, 2.0))) * 1.55;
  float dome2 = hLine + 0.06 + sqrt(max(0.0, 0.017 - pow(sx - 0.38, 2.0))) * 1.65;
  float tower1 = (abs(sx + 0.36) < 0.12) ? hLine + 0.16 : -1.0;
  float tower2 = (abs(sx - 0.38) < 0.13) ? hLine + 0.17 : -1.0;
  float spire = (abs(sx) < 0.045) ? hLine + 0.24 - abs(sx) * 2.5 : -1.0;
  float archR = length(vec2(sx * 1.0, (wuv.y - (hLine + 0.08)) * 1.3));
  float skyArch = smoothstep(0.028, 0.008, abs(archR - 0.28)) * step(hLine + 0.06, wuv.y);
  col = mix(col, vec3(0.95, 0.89, 0.76), skyArch * 0.85);

  float citH = max(hills, max(max(dome1, dome2), max(max(tower1, tower2), spire)));
  if (wuv.y < citH) {
    float k = smoothstep(hLine - 0.35, citH, wuv.y);
    vec3 ivory = mix(vec3(0.58, 0.44, 0.24), vec3(0.96, 0.88, 0.68), k);
    // Shimmering central marble reflection canal
    float canalW = mix(0.03, 0.24, smoothstep(hLine, -0.58, wuv.y));
    float inCanal = smoothstep(canalW + 0.02, canalW - 0.01, abs(sx));
    float ripple = 0.85 + 0.15 * sin(wuv.y * 65.0 - t * 2.8 + sx * 12.0);
    vec3 water = mix(vec3(0.22, 0.48, 0.74), vec3(0.98, 0.85, 0.56), smoothstep(0.2, 0.0, abs(sx - 0.04)) * 0.7) * ripple;
    col = mix(ivory, water, inCanal * step(wuv.y, hLine + 0.02));
  }
  return col;
}

vec3 renderPlaneBlue(vec2 wuv, vec2 q, float t) {
  // 2. BLUE — Sapphire Isles: twilight aurora sky, twin pale moons, floating crystalline islands, waterfalls & sapphire ocean
  float hLine = -0.14;
  vec3 skyZen = vec3(0.02, 0.07, 0.19);
  vec3 skyMid = vec3(0.06, 0.22, 0.44);
  vec3 skyHor = vec3(0.16, 0.56, 0.78);
  vec3 col = mix(skyHor, skyMid, smoothstep(hLine, 0.36, wuv.y));
  col = mix(col, skyZen, smoothstep(0.28, 0.90, wuv.y));

  // Shimmering cyan-teal aurora curtains
  float aurWave = sin(wuv.x * 5.2 + t * 0.45 + sin(wuv.y * 4.0 - t * 0.25) * 1.4);
  float aurWave2 = sin(wuv.x * 8.4 - t * 0.32 + wuv.y * 3.0);
  float aurBand = smoothstep(0.02, 0.36, wuv.y) * smoothstep(0.88, 0.42, wuv.y);
  float aurora = pow(0.5 + 0.5 * aurWave, 3.0) * aurBand * 0.55 + pow(0.5 + 0.5 * aurWave2, 4.0) * aurBand * 0.30;
  col += mix(vec3(0.12, 0.84, 0.96), vec3(0.32, 0.55, 1.00), 0.5 + 0.5 * aurWave2) * aurora;

  // Twin pale moons
  vec2 m1 = vec2(-0.24, 0.48);
  vec2 m2 = vec2(0.22, 0.34);
  col += vec3(0.75, 0.94, 1.00) * (smoothstep(0.095, 0.065, length(wuv - m1)) * 0.95 + exp(-length(wuv - m1) * 5.0) * 0.38);
  col += vec3(0.58, 0.86, 1.00) * (smoothstep(0.055, 0.032, length(wuv - m2)) * 0.75 + exp(-length(wuv - m2) * 8.0) * 0.25);

  // Rippling moonlit sapphire ocean below horizon
  float sx = wuv.x + q.x * 0.14;
  if (wuv.y < hLine) {
    float depth = clamp((hLine - wuv.y) / 0.55, 0.0, 1.0);
    float wave = sin(sx * 18.0 / (depth + 0.15) + t * 1.8) * cos(wuv.y * 48.0 - t * 2.2);
    vec3 sea = mix(vec3(0.10, 0.42, 0.68), vec3(0.02, 0.10, 0.24), depth);
    float glint = exp(-abs(sx + 0.10) * 4.5) * (0.45 + 0.55 * smoothstep(0.2, 0.9, wave));
    col = sea + vec3(0.45, 0.90, 1.00) * glint * 0.55;
  }

  // Two floating basalt & marble sky-islands with cyan under-crystals & glowing cascades
  for (int k = 0; k < 2; k++) {
    float bob = sin(t * 0.75 + float(k) * 2.4) * 0.022;
    vec2 ic = (k == 0) ? vec2(-0.30, 0.11 + bob) : vec2(0.32, 0.19 - bob);
    float iw = (k == 0) ? 0.26 : 0.23;
    vec2 d = vec2(sx - ic.x, wuv.y - ic.y);
    // Flat deck + tapered craggy rocky underside
    float topMask = step(d.y, 0.03) * step(-0.24, d.y);
    float underW = iw * clamp(1.0 + d.y * 3.8 + 0.12 * sin(d.y * 34.0 + float(k)), 0.0, 1.0);
    if (topMask > 0.5 && abs(d.x) < underW) {
      float underGlow = smoothstep(-0.04, -0.22, d.y);
      vec3 rock = mix(vec3(0.14, 0.26, 0.44), vec3(0.06, 0.11, 0.22), clamp(-d.y * 4.5, 0.0, 1.0));
      col = mix(rock, vec3(0.42, 0.94, 1.00), underGlow * 0.75);
    }
    // Delicate Tolarian observatory spire atop island
    float spireH = 0.15 - abs(d.x) * 2.6;
    if (d.y >= 0.02 && d.y < spireH && abs(d.x) < 0.06) {
      col = mix(vec3(0.46, 0.74, 0.94), vec3(0.75, 0.96, 1.00), smoothstep(0.02, 0.14, d.y));
    }
    // Glowing waterfall cascading from island edge down to ocean
    float wfX = ic.x + (k == 0 ? 0.12 : -0.11);
    float wfMask = exp(-abs(sx - wfX + sin(wuv.y * 22.0 - t * 4.5) * 0.008) * 95.0) * step(hLine, wuv.y) * step(wuv.y, ic.y + 0.01);
    col += vec3(0.55, 0.95, 1.00) * wfMask * (0.65 + 0.25 * sin(wuv.y * 42.0 + t * 6.5));
  }
  return col;
}

vec3 renderPlaneBlack(vec2 wuv, vec2 q, float t) {
  // 3. BLACK — Eclipsed Mire: total solar eclipse with violet-silver corona, gothic cathedral spires & ghostly bog mist
  float hLine = -0.14;
  vec3 skyZen = vec3(0.03, 0.01, 0.07);
  vec3 skyMid = vec3(0.13, 0.05, 0.24);
  vec3 skyHor = vec3(0.30, 0.13, 0.46);
  vec3 col = mix(skyHor, skyMid, smoothstep(hLine, 0.36, wuv.y));
  col = mix(col, skyZen, smoothstep(0.30, 0.92, wuv.y));

  // Total Solar Eclipse centerpiece
  vec2 ecPos = vec2(0.02, 0.36);
  vec2 ed = wuv - ecPos;
  float rEc = length(ed);
  float ecAng = atan(ed.y, ed.x);
  float coronaNoise = 0.72 + 0.28 * fbm2(vec2(ecAng * 4.0 + t * 0.25, rEc * 8.0 - t * 0.4));
  float corona = exp(-abs(rEc - 0.15) * 26.0) * 1.15 * coronaNoise + exp(-max(rEc - 0.14, 0.0) * 5.2) * 0.55;
  col += mix(vec3(0.76, 0.36, 1.00), vec3(0.96, 0.88, 1.00), exp(-abs(rEc - 0.15) * 42.0)) * corona;
  // Pitch-black eclipsed moon disc
  float disc = smoothstep(0.152, 0.136, rEc);
  col = mix(col, vec3(0.012, 0.006, 0.024), disc);

  // Mirror-dark obsidian bog below horizon reflecting eclipse column
  float sx = wuv.x + q.x * 0.14;
  if (wuv.y < hLine) {
    float depth = clamp((hLine - wuv.y) / 0.55, 0.0, 1.0);
    vec3 bog = mix(vec3(0.09, 0.06, 0.18), vec3(0.02, 0.02, 0.06), depth);
    float refl = exp(-abs(sx - 0.02) * 5.5) * (0.55 + 0.45 * sin(wuv.y * 55.0 - t * 1.8));
    col = bog + vec3(0.68, 0.34, 0.96) * refl * 0.45;
  }

  // Gothic obsidian cathedral spires flanking the eclipse
  float sp1 = hLine + max(0.0, 0.42 - abs(sx + 0.40) * 3.4);
  float sp2 = hLine + max(0.0, 0.30 - abs(sx + 0.24) * 4.0);
  float sp3 = hLine + max(0.0, 0.44 - abs(sx - 0.41) * 3.3);
  float sp4 = hLine + max(0.0, 0.28 - abs(sx - 0.25) * 4.2);
  float spireH = max(max(sp1, sp2), max(sp3, sp4));
  if (wuv.y < spireH && spireH > hLine + 0.01) {
    col = vec3(0.04, 0.025, 0.075);
    // Glowing violet lancet windows inside the dark cathedral spires
    float win1 = exp(-abs(sx + 0.40) * 65.0) * smoothstep(hLine + 0.04, hLine + 0.16, wuv.y) * smoothstep(hLine + 0.26, hLine + 0.16, wuv.y);
    float win2 = exp(-abs(sx - 0.41) * 65.0) * smoothstep(hLine + 0.04, hLine + 0.17, wuv.y) * smoothstep(hLine + 0.28, hLine + 0.17, wuv.y);
    col += vec3(0.84, 0.42, 1.00) * (win1 + win2) * 1.1;
  }

  // Eerie swirling ghostly teal & violet bog mist hugging the mire
  float mistF = fbm2(vec2(sx * 3.4 - t * 0.16, wuv.y * 5.5 + t * 0.06));
  float mistBand = exp(-pow((wuv.y - (hLine + 0.02)) * 5.2, 2.0)) * smoothstep(0.25, 0.80, mistF);
  col += mix(vec3(0.24, 0.82, 0.72), vec3(0.66, 0.28, 0.96), 0.5 + 0.5 * sin(sx * 4.0 + t * 0.3)) * mistBand * 0.42;
  return col;
}

vec3 renderPlaneRed(vec2 wuv, vec2 q, float t) {
  // 4. RED — Volcanic Peaks: smoldering ash sky, jagged obsidian caldera peaks, glowing molten lava rivers & fiery plumes
  float hLine = -0.15;
  vec3 skyZen = vec3(0.11, 0.03, 0.03);
  vec3 skyMid = vec3(0.38, 0.08, 0.05);
  vec3 skyHor = vec3(0.92, 0.32, 0.08);
  vec3 col = mix(skyHor, skyMid, smoothstep(hLine, 0.38, wuv.y));
  col = mix(col, skyZen, smoothstep(0.32, 0.92, wuv.y));

  // Turbulent glowing volcanic ash clouds lit fiercely from below
  float ash = fbm2(vec2(wuv.x * 2.8 + t * 0.08, wuv.y * 3.6 - t * 0.12));
  float ashLit = smoothstep(0.32, 0.78, ash) * smoothstep(0.85, -0.05, wuv.y);
  col += vec3(1.00, 0.42, 0.12) * ashLit * 0.34;
  // Caldera glow rising from behind the central volcano
  float calGlow = exp(-length(vec2(wuv.x * 1.2, (wuv.y - 0.12) * 1.6)) * 2.4);
  col += vec3(1.00, 0.54, 0.14) * calGlow * 0.65;

  // Jagged obsidian mountain range + central smoking caldera peak
  float sx = wuv.x + q.x * 0.14;
  float jag = fbm2(vec2(sx * 9.0, 2.3)) * 0.08;
  float peakC = hLine + 0.40 - abs(sx) * 0.92 - smoothstep(0.06, 0.0, abs(sx)) * 0.07; // crater dip at summit
  float peakL = hLine + 0.35 - abs(sx + 0.46) * 0.95;
  float peakR = hLine + 0.37 - abs(sx - 0.48) * 0.90;
  float mtnH = max(peakC, max(peakL, peakR)) + jag;

  if (wuv.y < mtnH) {
    float slopeShade = smoothstep(hLine - 0.35, mtnH, wuv.y);
    vec3 basalt = mix(vec3(0.16, 0.04, 0.03), vec3(0.05, 0.02, 0.02), slopeShade);
    // Incandescent animated molten magma rivers snaking down the caldera slopes
    float lava1 = exp(-abs(sx + sin(wuv.y * 14.0 - t * 0.9) * 0.045) * 42.0);
    float lava2 = exp(-abs(sx - 0.24 + cos(wuv.y * 11.0 + t * 0.7) * 0.05) * 48.0);
    float lava3 = exp(-abs(sx + 0.28 + sin(wuv.y * 12.0 + t * 0.8) * 0.04) * 52.0);
    float lavaFlow = clamp(lava1 + lava2 * 0.75 + lava3 * 0.7, 0.0, 1.0);
    float pulse = 0.82 + 0.18 * sin(wuv.y * 28.0 + t * 3.4);
    vec3 magma = mix(vec3(0.98, 0.24, 0.04), vec3(1.00, 0.86, 0.34), pow(lavaFlow, 1.8)) * pulse;
    // Lower molten lava lake glowing at base
    float lake = smoothstep(hLine - 0.06, hLine - 0.28, wuv.y);
    float crust = smoothstep(0.35, 0.72, fbm2(vec2(sx * 8.0, wuv.y * 14.0 - t * 0.4)));
    vec3 lakeCol = mix(vec3(0.18, 0.04, 0.02), vec3(1.00, 0.48, 0.10), crust);
    col = mix(basalt, magma * 1.25, lavaFlow * smoothstep(mtnH + 0.02, mtnH - 0.08, wuv.y));
    col = mix(col, lakeCol, lake * 0.85);
    // Fiery rim on peak edges
    col += vec3(1.00, 0.44, 0.12) * exp(-(mtnH - wuv.y) * 32.0) * 0.55;
  }
  return col;
}

vec3 renderPlaneGreen(vec2 wuv, vec2 q, float t) {
  // 5. GREEN — Ancient Canopy: sunlit emerald sky, diagonal forest sunbeams, colossal World-Trees & glowing forest mist
  float hLine = -0.14;
  vec3 skyZen = vec3(0.03, 0.15, 0.11);
  vec3 skyMid = vec3(0.09, 0.34, 0.22);
  vec3 skyHor = vec3(0.44, 0.76, 0.42);
  vec3 col = mix(skyHor, skyMid, smoothstep(hLine, 0.40, wuv.y));
  col = mix(col, skyZen, smoothstep(0.34, 0.94, wuv.y));

  // Warm sunlit canopy glow + diagonal golden-emerald sunbeams
  vec2 sunPos = vec2(0.14, 0.56);
  float dSun = length(wuv - sunPos);
  float shaft = pow(0.5 + 0.5 * sin(wuv.x * 11.0 + wuv.y * 5.2 + t * 0.16), 4.0) * smoothstep(-0.35, 0.58, wuv.y);
  col += vec3(0.86, 0.98, 0.62) * (exp(-dSun * 2.2) * 0.48 + shaft * 0.24);

  // Layered misty emerald forest ridges & distant glowing glade stream
  float sx = wuv.x + q.x * 0.13;
  float farRidge = hLine + 0.16 + 0.06 * sin(sx * 4.5 + 1.1) + 0.04 * fbm2(vec2(sx * 10.0, 1.2));
  float nearRidge = hLine + 0.04 + 0.05 * cos(sx * 5.2 - 0.7) + 0.03 * sin(sx * 14.0);
  if (wuv.y < farRidge) {
    col = mix(vec3(0.08, 0.30, 0.19), vec3(0.22, 0.56, 0.32), smoothstep(hLine - 0.1, farRidge, wuv.y));
  }
  if (wuv.y < nearRidge) {
    vec3 moss = mix(vec3(0.03, 0.14, 0.08), vec3(0.09, 0.32, 0.16), smoothstep(-0.55, nearRidge, wuv.y));
    float stream = exp(-abs(sx + sin(wuv.y * 10.0) * 0.08) * 18.0) * smoothstep(nearRidge, -0.45, wuv.y);
    col = mix(moss, vec3(0.36, 0.92, 0.68), stream * 0.65);
  }

  // Colossal World-Tree trunks & arching canopy boughs framing the portal
  float trunkL = -0.48 + sin(wuv.y * 3.5) * 0.03;
  float trunkR =  0.48 + cos(wuv.y * 3.2) * 0.03;
  float inTrunkL = step(sx, trunkL + 0.12 - wuv.y * 0.05);
  float inTrunkR = step(trunkR - 0.12 + wuv.y * 0.05, sx);
  float canopyArch = 0.56 - 0.26 * cos(sx * 2.8) + 0.07 * fbm2(vec2(sx * 9.0 + t * 0.03, wuv.y * 6.0));
  float inCanopy = step(canopyArch, wuv.y);
  float treeMask = clamp(inTrunkL + inTrunkR + inCanopy, 0.0, 1.0);
  if (treeMask > 0.5) {
    vec3 bark = mix(vec3(0.03, 0.09, 0.05), vec3(0.08, 0.24, 0.12), smoothstep(-0.3, 0.6, wuv.y));
    // Glowing emerald spirit-veins along the ancient world-tree bark
    float vein = exp(-abs(sin(wuv.y * 16.0 + sx * 12.0 - t * 0.7)) * 18.0) * 0.35;
    col = bark + vec3(0.32, 0.96, 0.54) * vein;
  }

  // Drifting golden-emerald forest bokeh spores inside the canopy (smooth circular motes)
  vec2 spCoord = vec2(sx * 9.5, (wuv.y - t * 0.06) * 9.5);
  vec2 spCell = floor(spCoord);
  vec2 spFrac = fract(spCoord) - 0.5;
  float spHash = hash21(spCell);
  float spR2 = dot(spFrac, spFrac);
  float spore = step(0.76, spHash) * exp(-spR2 * 38.0) * (0.5 + 0.5 * sin(t * 3.2 + spHash * 40.0));
  col += vec3(0.72, 1.00, 0.60) * spore * 0.95;
  return col;
}

vec3 renderPlaneWorld(int sec, vec2 wuv, vec2 q, float t) {
  if (sec == 0) return renderPlaneWhite(wuv, q, t);
  if (sec == 1) return renderPlaneBlue(wuv, q, t);
  if (sec == 2) return renderPlaneBlack(wuv, q, t);
  if (sec == 3) return renderPlaneRed(wuv, q, t);
  return renderPlaneGreen(wuv, q, t);
}

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 uv = (vUv * 2.0 - 1.0);
  uv.x *= aspect;
  float t = uTime;

  float gEnergy = uState.x;
  float gSurge = uState.y;
  float gPortal = uState.z;

  // Slow, regal orbital camera pan around the Obsidian Sanctum so every mana color glides through the foreground
  float camAngle = t * 0.085 + uPointer.x * 0.26;
  float camDist = 5.35;
  vec3 ro = vec3(sin(camAngle) * camDist, 1.86 + uPointer.y * 0.14 + sin(t * 0.17) * 0.05, cos(camAngle) * camDist);
  vec3 ta = vec3(0.0, 0.14, 0.0);
  vec3 camFwd = normalize(ta - ro);
  vec3 camRight = normalize(cross(camFwd, vec3(0.0, 1.0, 0.0)));
  vec3 camUp = cross(camRight, camFwd);
  vec3 rd = normalize(camRight * uv.x + camUp * uv.y + camFwd * 1.38);

  // Jewel-toned MTG 5-color palettes
  vec3 colW = sideColor(0);
  vec3 colU = sideColor(1);
  vec3 colB = sideColor(2);
  vec3 colR = sideColor(3);
  vec3 colG = sideColor(4);

  // Per-side organic pulsations (calm baseline -> intensifies during power-up & surge)
  float pulseW = sidePulse(0, t);
  float pulseU = sidePulse(1, t);
  float pulseB = sidePulse(2, t);
  float pulseR = sidePulse(3, t);
  float pulseG = sidePulse(4, t);

  // Deep obsidian vaulted chamber backdrop
  vec3 col = mix(vec3(0.005, 0.006, 0.009), vec3(0.013, 0.015, 0.021), smoothstep(0.55, -0.18, rd.y));

  // === ANALYTIC 3D INTERSECTIONS: FLOOR, 10 MONOLITH PILLARS, OUTER PORTAL CYLINDER ===
  float tBest = 1e9;
  int hitKind = 0; // 0 = vaulted void/portal wall, 1 = floor, 2 = pillar
  vec3 bestPos = vec3(0.0);
  vec3 bestNorm = vec3(0.0, 1.0, 0.0);
  int bestPillarIdx = 0;
  vec2 bestPillarXZ = vec2(0.0);

  if (rd.y < -0.002) {
    float tf = -ro.y / rd.y;
    if (tf > 0.1 && tf < tBest) {
      tBest = tf;
      hitKind = 1;
      bestPos = ro + rd * tf;
    }
  }

  // 10 monumental fluted obsidian columns ringing the sanctum at R = 6.75 (2 flanking pillars per color bay!)
  vec3 hp, hn;
  for (int i = 0; i < 10; i++) {
    float pa = float(i) * (TAU / 10.0) + 0.314159;
    vec2 pXZ = vec2(sin(pa), cos(pa)) * PILLAR_R;
    float tp = hitPillar(ro, rd, pXZ, 0.62, hp, hn);
    if (tp < tBest) {
      tBest = tp;
      hitKind = 2;
      bestPos = hp;
      bestNorm = hn;
      bestPillarIdx = i;
      bestPillarXZ = pXZ;
    }
  }

  // Analytic ray intersection with the recessed outer sanctum wall / portal cylinder behind the pillars (R = 8.35)
  float tPortal = 1e9;
  vec3 portalPos = vec3(0.0);
  {
    float aC = dot(rd.xz, rd.xz);
    if (aC > 0.0001) {
      float bC = dot(ro.xz, rd.xz);
      float cC = dot(ro.xz, ro.xz) - PORTAL_R * PORTAL_R;
      float discC = bC * bC - aC * cC;
      if (discC >= 0.0) {
        tPortal = (-bC + sqrt(discC)) / aC;
        portalPos = ro + rd * tPortal;
      }
    }
  }

  vec3 V = -rd;
  vec3 atmosAdd = vec3(0.0);

  if (hitKind == 1) {
    // === CARVED OBSIDIAN & BASALT SANCTUM FLOOR ===
    vec2 xz = bestPos.xz;
    float fog = exp(-tBest * tBest * 0.0068);

    float rCenter = length(xz);
    float ringTheta = atan(xz.x, xz.y); // 0 at POS_W, increasing clockwise through U, B, R, G
    int sec = sectorOfAngle(ringTheta);
    float secAng = sectorCenterAngle(sec);
    float localA = angDiff(ringTheta, secAng);
    vec2 secP = vec2(sin(localA), cos(localA)) * rCenter;

    float sEnergy = sideEnergy(sec);
    float sSurge = sideSurge(sec);
    float sPortal = sidePortal(sec);
    float sReach = sideReach(sec);
    float sPulse = sidePulse(sec, t);
    vec3 sCol = sideColor(sec);
    vec3 sBright = sideBrightColor(sec);

    // 5-fold symmetric latent floor conduits (spine from rune -> portal + twin forks to flanking pillars + pillar base rings)
    vec2 pilL = vec2(-2.0859, 6.4196);
    vec2 pilR = vec2( 2.0859, 6.4196);
    float dSpine = segDist(secP, vec2(0.0, 3.22), vec2(0.0, 8.35));
    float dForkL = segDist(secP, vec2(0.0, 3.12), pilL);
    float dForkR = segDist(secP, vec2(0.0, 3.12), pilR);
    float dPilRing = min(abs(length(secP - pilL) - 0.86), abs(length(secP - pilR) - 0.86));
    float dOuterCircuit = min(min(dSpine, min(dForkL, dForkR)), dPilRing);

    // Single-sector primary rune SDF (each rune has radius < 0.65, strictly inside its own 72-degree sector!)
    vec2 lpMain = vec2(secP.x, secP.y - RING_R);
    float sMain = length(lpMain) < 0.65 ? evalSideRuneSdf(sec, lpMain) : 1.0;

    // Latent outer floor rune on each color's radial approach (R = 4.95) & flanking micro-glyphs
    vec2 outerRuneP = (secP - vec2(0.0, 4.95)) * 1.18;
    float sOuterRune = length(outerRuneP) < 0.58 ? evalSideRuneSdf(sec, outerRuneP) : 1.0;
    vec2 flankRuneP = (vec2(abs(secP.x), secP.y) - vec2(1.42, 4.78)) * 1.35;
    float sFlankRune = length(flankRuneP) < 0.45 ? sdfMinorGlyph(flankRuneP, mod(float(sec), 2.0)) : 1.0;

    float minRuneSdf = min(sMain, min(sOuterRune, sFlankRune));

    float slabTone, slabRough, seamMask, grooveMask, crackMask;
    float h0 = floorHeight(xz, minRuneSdf, dOuterCircuit, slabTone, slabRough, seamMask, grooveMask, crackMask);
    float hx = floorHeightFast(xz + vec2(0.016, 0.0), minRuneSdf, dOuterCircuit);
    float hz = floorHeightFast(xz + vec2(0.0, 0.016), minRuneSdf, dOuterCircuit);
    vec3 N = normalize(vec3((h0 - hx) * 2.85, 1.0, (h0 - hz) * 2.85));

    float ndv = max(dot(N, V), 0.0);
    float ambFresnel = pow(1.0 - ndv, 3.2);
    vec3 floorCol = vec3(0.014, 0.015, 0.020) * slabTone * (0.42 + 0.58 * seamMask);
    floorCol += vec3(0.032, 0.037, 0.050) * ambFresnel * (1.0 - slabRough * 0.72) * seamMask;
    floorCol *= (1.0 - grooveMask * 0.55);

    // === LIVING ARCANE CONNECTING RING ===
    float ringFrac = fract(ringTheta / TAU);
    vec3 ringPalette =
      ringFrac < 0.2 ? mix(colW, colU, ringFrac * 5.0) :
      ringFrac < 0.4 ? mix(colU, colB, (ringFrac - 0.2) * 5.0) :
      ringFrac < 0.6 ? mix(colB, colR, (ringFrac - 0.4) * 5.0) :
      ringFrac < 0.8 ? mix(colR, colG, (ringFrac - 0.6) * 5.0) :
                       mix(colG, colW, (ringFrac - 0.8) * 5.0);

    float warpA = fbm2(vec2(ringTheta * 4.5 - t * 0.65, rCenter * 2.4 + t * 0.35)) - 0.5;
    float warpB = fbm2(vec2(ringTheta * 8.0 + t * 0.90, rCenter * 3.8 - t * 0.40)) - 0.5;
    float dRing1 = abs(rCenter - RING_R + warpA * 0.14);
    float dRing2 = abs(rCenter - RING_R - warpB * 0.11);
    float filament1 = exp(-dRing1 * 42.0);
    float filament2 = exp(-dRing2 * 64.0) * 0.85;
    float baseChannel = exp(-abs(rCenter - RING_R) * 30.0);

    float surge1 = exp(-angDist(ringTheta, t * (0.78 + gEnergy * 0.22)) * 3.8);
    float surge2 = exp(-angDist(ringTheta, t * (0.78 + gEnergy * 0.22) + PI * 1.15) * 4.2);
    float surge3 = exp(-angDist(ringTheta, -t * (0.56 + gEnergy * 0.18) + 2.2) * 3.4);
    float ringEnergy = (0.24 + surge1 * 1.35 + surge2 * 1.10 + surge3 * 0.95) * (1.0 + gEnergy * 0.42 + gSurge * 0.35);

    vec3 ringGlow = ringPalette * (filament1 * 0.55 + filament2 * 0.65 + baseChannel * 0.20) * ringEnergy;
    float sparkTip = (pow(surge1, 4.0) + pow(surge2, 4.0) * 0.8 + pow(surge3, 4.0) * 0.7) * exp(-abs(rCenter - RING_R) * 34.0);
    ringGlow += mix(ringPalette, vec3(1.0), 0.55) * sparkTip * (1.1 + gSurge * 0.6);
    float ringBleed = exp(-abs(rCenter - RING_R) * 4.8) * (surge1 + surge2 * 0.85 + surge3 * 0.75) * (0.35 + 0.65 * (1.0 - slabRough));
    ringGlow += ringPalette * ringBleed * (0.16 + gSurge * 0.12);

    // Subtle pentagonal ley-chords pulsing between adjacent runes
    float dWU = segDist(xz, POS_W, POS_U);
    float dUB = segDist(xz, POS_U, POS_B);
    float dBR = segDist(xz, POS_B, POS_R);
    float dRG = segDist(xz, POS_R, POS_G);
    float dGW = segDist(xz, POS_G, POS_W);

    float chordPulse = (0.22 + 0.55 * pow(0.5 + 0.5 * sin(rCenter * 3.2 - t * 1.45 + warpA * 3.5), 4.0)) * (1.0 + gEnergy * 0.65);
    vec3 chordGlow =
      mix(colW, colU, 0.5) * exp(-dWU * 48.0) * (pulseW + pulseU) * 0.14 +
      mix(colU, colB, 0.5) * exp(-dUB * 48.0) * (pulseU + pulseB) * 0.14 +
      mix(colB, colR, 0.5) * exp(-dBR * 48.0) * (pulseB + pulseR) * 0.14 +
      mix(colR, colG, 0.5) * exp(-dRG * 48.0) * (pulseR + pulseG) * 0.14 +
      mix(colG, colW, 0.5) * exp(-dGW * 48.0) * (pulseG + pulseW) * 0.14;
    chordGlow *= chordPulse;

    // Inner sanctum stone ring whisper (brightens gently during power-up)
    float innerGlow = exp(-abs(rCenter - 1.62) * 52.0) * (0.06 + 0.08 * sin(ringTheta * 5.0 - t * 1.1) + gEnergy * 0.24);
    ringGlow += ringPalette * innerGlow;

    // === LATENT OUTER FLOOR ENERGY LINES, OUTER RUNES & GLOWING STONE SEAMS (dormant in Calm!) ===
    vec3 latentFloorGlow = vec3(0.0);
    if (sEnergy > 0.005) {
      float floorFront = 2.85 + sReach * 5.85;
      float reachMask = smoothstep(floorFront + 0.45, floorFront - 0.55, rCenter) * smoothstep(0.01, 0.14, sEnergy);
      // Bright leading wave front as energy crawls outward across the floor
      float frontTip = exp(-abs(rCenter - floorFront) * 3.2) * smoothstep(0.02, 0.18, sReach) * (1.0 - smoothstep(0.82, 0.99, sReach));

      float flowWave = 0.52 + 0.48 * pow(0.5 + 0.5 * sin(rCenter * 2.6 - t * 3.2 + float(sec) * 1.5), 3.0);
      float cWarp = warpB * 0.045;
      float circuitLine = exp(-abs(dOuterCircuit + cWarp) * 44.0) * 0.85 + exp(-dOuterCircuit * 18.0) * 0.26;
      float outerRingLine = exp(-abs(rCenter - 4.95 + warpA * 0.07) * 42.0) * 0.72 + exp(-abs(rCenter - 6.75) * 38.0) * 0.42;

      latentFloorGlow += mix(sCol, sBright, 0.35) * (circuitLine * (flowWave + frontTip * 1.6) + outerRingLine * flowWave) * reachMask * (0.62 + sSurge * 0.65);

      // Latent outer floor runes & flanking micro-glyphs awaken when the floor energy wave reaches R=4.95
      if (sOuterRune < 0.5) {
        latentFloorGlow += mix(sCol, sBright, 0.42) * evalRune(sOuterRune, outerRuneP, t, float(sec) * 2.3 + 7.1, sPulse) * reachMask * (0.78 + sSurge * 0.55);
      }
      if (sFlankRune < 0.42) {
        latentFloorGlow += mix(sCol, sBright, 0.38) * evalRune(sFlankRune, flankRuneP, t, float(sec) * 3.1 + 3.4, sPulse) * reachMask * (0.62 + sSurge * 0.50);
      }

      // During Surge / Portal, natural stone cracks & ashlar seams in each color's sector seep with glowing mana!
      if (sSurge > 0.01 && rCenter > 2.2 && rCenter < 8.4) {
        float seamPower = (1.0 - seamMask) * 0.55 + crackMask * 0.85;
        float veinPulse = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(rCenter * 1.9 - t * 2.2 + warpA * 4.0), 2.5);
        float sectorFade = smoothstep(0.62, 0.16, abs(localA)) * smoothstep(2.2, 3.6, rCenter);
        latentFloorGlow += sCol * seamPower * veinPulse * sectorFade * sSurge * 0.24;
      }
    }

    // Live 3D point lights from all 5 independently pulsating floor runes
    vec3 lit = vec3(0.0);
    lit += sanctumLight(bestPos, N, V, vec3(POS_W.x, 0.25, POS_W.y), colW, 1.05 * pulseW, slabRough);
    lit += sanctumLight(bestPos, N, V, vec3(POS_U.x, 0.25, POS_U.y), colU, 1.25 * pulseU, slabRough);
    lit += sanctumLight(bestPos, N, V, vec3(POS_B.x, 0.25, POS_B.y), colB, 1.32 * pulseB, slabRough);
    lit += sanctumLight(bestPos, N, V, vec3(POS_R.x, 0.25, POS_R.y), colR, 1.32 * pulseR, slabRough);
    lit += sanctumLight(bestPos, N, V, vec3(POS_G.x, 0.25, POS_G.y), colG, 1.22 * pulseG, slabRough);

    // Open portals cast dramatic colored specular reflection trails across the wet obsidian floor
    if (sPortal > 0.01) {
      vec3 portLightPos = vec3(sin(secAng) * 8.1, 2.15, cos(secAng) * 8.1);
      lit += portalAreaLight(bestPos, N, V, portLightPos, mix(sCol, sBright, 0.35), 2.65 * sPortal, slabRough);
    }
    int oppSec = sectorOfAngle(camAngle + PI);
    if (oppSec != sec) {
      float oppPortal = sidePortal(oppSec);
      if (oppPortal > 0.01) {
        float oppAng = sectorCenterAngle(oppSec);
        vec3 oppPos = vec3(sin(oppAng) * 8.1, 2.15, cos(oppAng) * 8.1);
        lit += portalAreaLight(bestPos, N, V, oppPos, mix(sideColor(oppSec), sideBrightColor(oppSec), 0.35), 2.1 * oppPortal, slabRough);
      }
    }

    // Evaluate active sector's primary carved floor rune
    vec3 runeCol = vec3(0.0);
    if (sMain < 0.5) {
      float rGlow = evalRune(sMain, lpMain, t, float(sec) * 1.35, sPulse);
      if (sec == 2) {
        float voidEye = smoothstep(0.14, 0.03, length(lpMain));
        rGlow *= (1.0 - voidEye * 0.88);
        floorCol = mix(floorCol, vec3(0.002, 0.001, 0.006), voidEye * 0.85);
      }
      runeCol += mix(sCol, sBright, 0.36) * rGlow;
    }

    floorCol += lit + ringGlow + chordGlow + latentFloorGlow + runeCol;
    col = mix(col, floorCol, fog);
  } else if (hitKind == 2) {
    // === REAL 3D FLUTED OBSIDIAN MONOLITH PILLARS WITH LATENT CARVED RUNES & ENERGY VEINS ===
    float fog = exp(-tBest * tBest * 0.0085);
    float pTex = fbm2(vec2(atan(bestNorm.z, bestNorm.x) * 3.5, bestPos.y * 2.2));
    float pCrack = 1.0 - smoothstep(0.0, 0.08, abs(fbm2(vec2(bestPos.x * 2.4, bestPos.y * 3.1)) - 0.5));
    float pRough = mix(0.22, 0.56, pTex);

    // Determine which color bay this pillar flanks (2 pillars per color!)
    int pSide = 0;
    if (bestPillarIdx == 1 || bestPillarIdx == 2) pSide = 1;
    else if (bestPillarIdx == 3 || bestPillarIdx == 4) pSide = 2;
    else if (bestPillarIdx == 5 || bestPillarIdx == 6) pSide = 3;
    else if (bestPillarIdx == 7 || bestPillarIdx == 8) pSide = 4;

    vec3 pSideCol = sideColor(pSide);
    vec3 pSideBright = sideBrightColor(pSide);
    float pEnergy = sideEnergy(pSide);
    float pSurge = sideSurge(pSide);
    float pPortal = sidePortal(pSide);
    float pReach = sideReach(pSide);
    float pPulse = sidePulse(pSide, t);

    // Local pillar coordinates facing inward toward the sanctum center
    vec2 inwardDir = normalize(-bestPillarXZ);
    vec2 pPerp = vec2(-inwardDir.y, inwardDir.x);
    vec2 pRadial = normalize(bestPos.xz - bestPillarXZ);
    float pFaceAng = atan(dot(pRadial, pPerp), dot(pRadial, inwardDir));

    // Carved pillar rune totem coordinates (6 stacked runes up the inner face of each monolith)
    float cellH = 0.88;
    float runeBandMask = smoothstep(0.35, 0.55, bestPos.y) * smoothstep(5.95, 5.45, bestPos.y) * smoothstep(0.85, 0.55, abs(pFaceAng));
    vec2 prUV = vec2(pFaceAng * 0.62, (fract((bestPos.y - 0.35) / cellH) - 0.5) * 0.88);
    float pRuneSdf = runeBandMask > 0.01 ? evalSideRuneSdf(pSide, prUV) : 1.0;

    // Subtle physical carving relief visible even in Calm
    float pRuneCarve = smoothstep(0.045, 0.010, pRuneSdf) * runeBandMask;
    float cornice = smoothstep(0.08, 0.02, abs(fract(bestPos.y * 0.45) - 0.5));
    vec3 pCol = vec3(0.011, 0.012, 0.017) * (0.72 + 0.48 * pTex) * (1.0 - pCrack * 0.35 + cornice * 0.25 - pRuneCarve * 0.45);

    float fresnel = pow(1.0 - max(dot(bestNorm, V), 0.0), 3.1);
    pCol += vec3(0.036, 0.042, 0.060) * fresnel * smoothstep(5.8, 0.2, bestPos.y);

    // Columns breathe dynamically with the independently pulsating floor runes
    pCol += sanctumLight(bestPos, bestNorm, V, vec3(POS_W.x, 0.25, POS_W.y), colW, 1.45 * pulseW, pRough);
    pCol += sanctumLight(bestPos, bestNorm, V, vec3(POS_U.x, 0.25, POS_U.y), colU, 1.75 * pulseU, pRough);
    pCol += sanctumLight(bestPos, bestNorm, V, vec3(POS_B.x, 0.25, POS_B.y), colB, 1.85 * pulseB, pRough);
    pCol += sanctumLight(bestPos, bestNorm, V, vec3(POS_R.x, 0.25, POS_R.y), colR, 1.85 * pulseR, pRough);
    pCol += sanctumLight(bestPos, bestNorm, V, vec3(POS_G.x, 0.25, POS_G.y), colG, 1.70 * pulseG, pRough);

    // === LATENT PILLAR RUNES, VERTICAL ENERGY VEINS & COLLAR BANDS (dormant in Calm, climb upward on power-up!) ===
    float pillarClimb = smoothstep(0.32, 0.96, pReach);
    if (pEnergy > 0.005 && pillarClimb > 0.005) {
      float climbY = pillarClimb * 6.8;
      float heightMask = smoothstep(climbY + 0.55, climbY - 0.65, bestPos.y);
      float climbHead = exp(-abs(bestPos.y - climbY) * 2.4) * smoothstep(0.05, 0.25, pillarClimb) * (1.0 - smoothstep(0.84, 0.99, pillarClimb));
      float upPulse = 0.52 + 0.48 * pow(0.5 + 0.5 * sin(bestPos.y * 2.1 - t * 3.1 + float(bestPillarIdx) * 1.1), 3.0);

      // Vertical glowing energy channels nestled inside the fluted grooves
      float fluteAng = atan(pRadial.y, pRadial.x);
      float fluteVein = pow(max(0.0, cos(fluteAng * 6.0)), 14.0);
      float spiralVein = exp(-abs(sin(fluteAng * 2.0 + bestPos.y * 1.15 - t * 0.55)) * 18.0) * 0.55;
      float bandGlow = cornice * (0.55 + 0.45 * sin(bestPos.y * 1.8 - t * 2.4));

      vec3 pMagic = mix(pSideCol, pSideBright, 0.35) * (fluteVein * 0.55 + spiralVein * 0.42 + bandGlow * 0.55) * (upPulse + climbHead * 1.4);

      // Carved pillar runes blazing up the inner shaft!
      if (pRuneSdf < 0.42) {
        float cellIdx = floor((bestPos.y - 0.35) / cellH);
        float runeWave = 0.65 + 0.35 * sin(t * 2.8 - cellIdx * 0.9 + float(pSide) * 1.5);
        float rGlow = evalRune(pRuneSdf, prUV, t, float(bestPillarIdx) * 1.7 + cellIdx, pPulse * runeWave);
        pMagic += mix(pSideCol, pSideBright, 0.46) * rGlow * 1.18 * runeBandMask;
      }

      // Glowing obsidian cracks on the pillar during Surge
      pMagic += pSideCol * pCrack * pSurge * upPulse * 0.45;

      pCol += pMagic * heightMask * pEnergy * (0.68 + pSurge * 0.58);
    }

    // === INTENSE PORTAL BACKLIGHT & RIM GLOW ON SILHOUETTED PILLARS ===
    if (pPortal > 0.01) {
      float bayAng = sectorCenterAngle(pSide);
      vec3 portPos3 = vec3(sin(bayAng) * 8.15, 2.55, cos(bayAng) * 8.15);
      pCol += portalAreaLight(bestPos, bestNorm, V, portPos3, mix(pSideCol, pSideBright, 0.4), 3.4 * pPortal, pRough);
      // Strong glowing edge rim where the portal's light wraps around the pillar silhouette!
      float rimWrap = pow(1.0 - max(dot(bestNorm, V), 0.0), 2.4) * smoothstep(6.2, 0.3, bestPos.y);
      pCol += mix(pSideCol, pSideBright, 0.45) * rimWrap * pPortal * 0.78;
    }

    float baseAO = smoothstep(0.0, 0.45, bestPos.y);
    pCol *= (0.45 + 0.55 * baseAO);
    col = mix(col, pCol, fog);
  }

  // === 3D VAULTED GOTHIC CEILING RIBS, LATENT ARCH RUNES & PLANAR PORTALS BEHIND THE PILLARS ===
  // Evaluates strictly when the ray clears the 10 monolith pillars and inner floor (tPortal < tBest),
  // guaranteeing exact 3D pillar & foreground-floor occlusion with full camera-orbit parallax!
  if (tPortal < tBest) {
    float wallAng = atan(portalPos.x, portalPos.z);
    int baySec = sectorOfAngle(wallAng);
    float bayCenter = sectorCenterAngle(baySec);
    float dAng = angDiff(wallAng, bayCenter);
    vec3 bCol = sideColor(baySec);
    vec3 bBright = sideBrightColor(baySec);
    float bEnergy = sideEnergy(baySec);
    float bSurge = sideSurge(baySec);
    float bPortal = sidePortal(baySec);
    float bReach = sideReach(baySec);
    float bPulse = sidePulse(baySec, t);

    // 3D Vaulted ceiling ribs rising from all 10 pillars toward the vaulted crown
    float ribPhase = abs(sin((wallAng - 0.314159) * 5.0)); // 0 right above every pillar
    float vaultRib = exp(-ribPhase * 28.0) * smoothstep(2.4, 5.8, portalPos.y);
    float crownRing = exp(-abs(portalPos.y - 5.95) * 8.0) + exp(-abs(portalPos.y - 7.35) * 6.5) * 0.7;
    col += vec3(0.017, 0.020, 0.029) * (vaultRib * 0.9 + crownRing * 0.45);

    // Latent ceiling arcane energy web & vaulted rune bands (invisible in Calm, illuminates as sanctum powers up!)
    float ceilClimb = smoothstep(0.45, 0.98, bReach) * bEnergy;
    if (ceilClimb > 0.005) {
      float ribPulse = 0.55 + 0.45 * sin(portalPos.y * 2.2 - t * 2.4 + float(baySec) * 1.4);
      float ceilVeins = (vaultRib * 0.85 + crownRing * 0.65) * ribPulse;
      // Subtle etched glyph frieze along the upper vault band
      vec2 friezeUV = vec2(fract(wallAng * 10.0 / TAU + 0.5) - 0.5, (portalPos.y - 5.95) * 0.75);
      float friezeRune = exp(-sdfMinorGlyph(friezeUV, mod(float(baySec), 2.0)) * 42.0) * smoothstep(0.6, 0.1, abs(portalPos.y - 5.95));
      col += mix(bCol, bBright, 0.35) * (ceilVeins * 0.38 + friezeRune * 0.65) * ceilClimb * (0.65 + 0.35 * bPulse);
    }

    // Subtle background gothic dome ribs overhead for very high pitch rays
    float archR1 = length(vec2(uv.x * 0.54, uv.y + 0.18));
    float archR2 = length(vec2(uv.x * 0.72, uv.y + 0.25));
    float archRib = (exp(-abs(archR1 - 1.02) * 32.0) + exp(-abs(archR2 - 0.92) * 38.0) * 0.65) * smoothstep(0.14, 0.38, rd.y);
    col += (vec3(0.016, 0.019, 0.028) + bCol * ceilClimb * 0.075) * archRib;

    // === PLANAR PORTAL BAY BEHIND THE PILLARS ===
    if (portalPos.y > 0.02 && portalPos.y < 5.6) {
      // Normalized gothic pointed-arch portal coordinates (framed cleanly below top nav & wide behind pillars!)
      vec2 q = vec2(dAng / 0.285, (portalPos.y - 2.15) / 2.12);
      vec2 qa = vec2(abs(q.x), q.y);
      // Pointed cathedral-arch / dimensional rift distance
      float archShape = length(vec2(qa.x * (1.0 + max(qa.y, 0.0) * 0.30), qa.y * 0.94));
      archShape = max(archShape, -q.y - 0.96);

      // Latent stone arch carvings & outer wall runes framing the portal bay (wake up during Awakening & Surge)
      float archFrameDist = abs(archShape - 1.02);
      float wallRuneMask = smoothstep(0.22, 0.95, bReach) * bEnergy;
      if (wallRuneMask > 0.005) {
        float warpW = (fbm2(vec2(dAng * 12.0, portalPos.y * 2.2 - t * 0.8)) - 0.5) * 0.06;
        float frameLine = exp(-abs(archFrameDist + warpW) * 36.0);
        float outerArc = exp(-abs(archShape - 1.18) * 44.0) * 0.6;
        float frameTravel = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(atan(q.y, q.x) * 4.0 - t * 2.8 + float(baySec)), 3.0);
        col += mix(bCol, bBright, 0.3) * (frameLine * 0.65 + outerArc * 0.35) * frameTravel * wallRuneMask * (0.55 + 0.45 * bSurge);
      }

      // Nascent swirling rift spark & vertical energy tear during Surge (before portal widens)
      float riftCharge = bSurge * (1.0 - smoothstep(0.15, 0.65, bPortal));
      if (riftCharge > 0.01) {
        float slitWarp = (fbm2(vec2(q.y * 4.5 - t * 1.6, float(baySec) * 3.1)) - 0.5) * 0.07;
        float slit = exp(-abs(q.x + slitWarp) * (28.0 - riftCharge * 12.0)) * smoothstep(0.85, 0.1, abs(q.y));
        float seedGlow = exp(-length(q * vec2(1.4, 0.8)) * 4.2);
        col += mix(bCol, bBright, 0.62) * (slit * 1.15 + seedGlow * 0.65) * riftCharge * (0.7 + 0.3 * sin(t * 7.5 + float(baySec) * 2.0));
      }

      // === OPEN DIMENSIONAL PORTAL SHOWING THIS COLOR'S PLANE OF MAGIC ===
      if (bPortal > 0.008) {
        // Portal slices open vertically first, then widens into a full cathedral-arch gateway
        float openH = smoothstep(0.0, 0.42, bPortal);
        float openW = smoothstep(0.06, 0.90, bPortal);
        vec2 oq = vec2(qa.x / max(openW, 0.035), qa.y / max(openH, 0.06));
        float oArch = length(vec2(oq.x * (1.0 + max(oq.y, 0.0) * 0.30), oq.y * 0.94));
        oArch = max(oArch, -q.y / max(openH, 0.06) - 0.96);

        // Domain-warped living plasma rim around the portal tear
        float rimAng = atan(q.y, q.x);
        float rimTurb = fbm2(vec2(rimAng * 4.2 - t * 1.15 + float(baySec) * 1.7, oArch * 5.0 - t * 0.85)) - 0.5;
        float rimTurb2 = fbm2(vec2(rimAng * 8.5 + t * 1.65, oArch * 7.0 + t * 0.6)) - 0.5;
        float warpedArch = oArch + rimTurb * 0.088 + rimTurb2 * 0.040;

        // Inside the portal window: render that color's animated Plane of Magic with true 3D ray parallax!
        float insideMask = smoothstep(1.01, 0.90, warpedArch);
        if (insideMask > 0.005) {
          vec3 bayFwd = vec3(sin(bayCenter), 0.0, cos(bayCenter));
          vec3 bayRight = vec3(cos(bayCenter), 0.0, -sin(bayCenter));
          float denom = max(dot(rd, bayFwd), 0.28);
          float px = dot(rd, bayRight) / denom;
          float py = rd.y / denom;
          // True 3D ray-direction parallax blended cleanly with portal frame so sky, monuments & terrain always read crisply!
          float edgeDist = max(0.0, 1.0 - warpedArch);
          vec2 shimmer = vec2(rimTurb, rimTurb2) * exp(-edgeDist * 7.5) * 0.055;
          vec2 wuv = vec2(px * 1.75 + q.x * 0.28, q.y * 0.66 + (py - 0.02) * 1.05) + shimmer;

          vec3 planeCol = renderPlaneWorld(baySec, wuv, q, t) * 1.18;
          // Subtle dimensional veil & inner aura tint blending the world smoothly into the obsidian sanctum
          float edgeTint = exp(-edgeDist * 5.5);
          planeCol = mix(planeCol, mix(bCol, bBright, 0.45) * 1.18, edgeTint * 0.42);
          float reveal = smoothstep(0.0, 0.35, bPortal);
          col = mix(col, planeCol * reveal, insideMask);
        }

        // Blazing event-horizon rim & crackling arcane tendrils framing the portal
        float rimCore = exp(-abs(warpedArch - 0.98) * 32.0);
        float rimOuter = exp(-abs(warpedArch - 1.03) * 9.5) * 0.58;
        float rimSpark = pow(0.5 + 0.5 * sin(rimAng * 7.0 - t * 3.8 + rimTurb * 6.0), 4.0) * rimCore;
        float breachFlare = 1.0 + 0.65 * sin(bPortal * PI);
        vec3 rimColor = mix(bCol, bBright, 0.45) * (rimCore * 1.15 + rimOuter) + mix(bBright, vec3(1.0), 0.5) * rimSpark * 1.1;
        col += rimColor * breachFlare * smoothstep(0.0, 0.18, bPortal);

        // Orbiting arcane sigil ring framing the open portal
        float sigilR = exp(-abs(oArch - 1.09) * 52.0) * (0.4 + 0.6 * smoothstep(0.25, 0.8, sin(rimAng * 18.0 + t * 1.4)));
        col += bBright * sigilR * 0.48 * bPortal;
      }
    }

    // Subtle archway plasma arcs leaping between the two flanking pillars during Surge / Portal
    if (bSurge > 0.02 && portalPos.y > 0.35 && portalPos.y < 5.6 && abs(dAng) < 0.34) {
      float arcNoise = fbm2(vec2(dAng * 14.0 + t * 2.2, portalPos.y * 2.6 - t * 1.4)) - 0.5;
      float arc1 = exp(-abs(portalPos.y - (1.85 + arcNoise * 0.55)) * 22.0);
      float arc2 = exp(-abs(portalPos.y - (3.95 - arcNoise * 0.62)) * 20.0);
      float arcSpan = smoothstep(0.32, 0.14, abs(dAng));
      float flicker = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(t * 6.4 + float(baySec) * 2.3 + portalPos.y * 1.7), 3.0);
      float arcWeight = bSurge * (1.0 - bPortal * 0.55);
      atmosAdd += mix(bCol, bBright, 0.52) * (arc1 + arc2 * 0.85) * arcSpan * flicker * arcWeight * 0.42;
    }
  }

  // Add subtle inter-pillar energy arcs
  col += atmosAdd;

  // Whisper-thin low sanctum mist drifting across the horizon — catches subtle portal color scatter when portals open!
  float mistBand = exp(-pow((rd.y + 0.035) * 6.0, 2.0));
  if (mistBand > 0.004) {
    float m1 = fbm2(vec2(uv.x * 1.5 + t * 0.035 + camAngle * 0.8, uv.y * 2.3 - t * 0.015));
    float m2 = fbm2(vec2(uv.x * 2.5 - t * 0.028 + 3.7, uv.y * 3.0 + t * 0.012));
    float mist = mistBand * smoothstep(0.30, 0.85, m1 * 0.62 + m2 * 0.45);

    float lookAng = atan(rd.x, rd.z);
    int lookSec = sectorOfAngle(lookAng);
    vec3 mistTint = vec3(0.016, 0.019, 0.028) + sideColor(lookSec) * (sideEnergy(lookSec) * 0.018 + sidePortal(lookSec) * 0.055);
    col += mistTint * mist;
  }

  // Quiet outer vignette framing the sanctum
  float vig = smoothstep(1.80, 0.35, length(vUv * 2.0 - 1.0));
  col *= mix(0.58, 1.0, vig);

  // Filmic ACES tone-map tuned for deep obsidian contrast & vivid glowing portals
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.96));

  // Fine dithering grain to eliminate 8-bit dark banding
  float grain = (hash21(gl_FragCoord.xy + fract(t) * 13.7) - 0.5) / 150.0;
  col = clamp(col + grain, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
}
`;

export const MOTE_VS = `
attribute float aSeed;
attribute float aColorIdx;
attribute float aRadius;
attribute float aSize;
attribute float aSpeed;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform vec4 uFocus0;
uniform float uFocusG;
uniform vec4 uState;
uniform vec4 uSideEnergy0;
uniform float uSideEnergyG;
uniform vec4 uSidePortal0;
uniform float uSidePortalG;

varying float vColorIdx;
varying float vAlpha;

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  float idx = floor(aColorIdx + 0.5);
  float t = uTime;

  // Exact same symmetric pentagonal rune anchors, bay angles & state channels as CONVERGENCE_FS
  vec2 anchorXZ;
  float bayAngle;
  float pulse = 1.0;
  float sEnergy = 0.0;
  float sPortal = 0.0;

  if (idx < 0.5) {
    anchorXZ = vec2( 0.0000,  2.8500);
    bayAngle = 0.0;
    pulse = 0.48 + 0.42 * pow(0.5 + 0.5 * sin(t * 0.73 + 0.4), 2.4) + 0.45 * pow(0.5 + 0.5 * sin(t * 0.29 + 1.1), 8.0);
    sEnergy = uSideEnergy0.x;
    sPortal = uSidePortal0.x;
  } else if (idx < 1.5) {
    anchorXZ = vec2( 2.7105,  0.8807);
    bayAngle = 1.256637;
    pulse = 0.46 + 0.44 * pow(0.5 + 0.5 * sin(t * 0.97 + 2.1), 2.2) + 0.48 * pow(0.5 + 0.5 * sin(t * 0.37 + 3.4), 7.0);
    sEnergy = uSideEnergy0.y;
    sPortal = uSidePortal0.y;
  } else if (idx < 2.5) {
    anchorXZ = vec2( 1.6752, -2.3057);
    bayAngle = 2.513274;
    pulse = 0.44 + 0.46 * pow(0.5 + 0.5 * sin(t * 0.61 + 4.3), 2.6) + 0.52 * pow(0.5 + 0.5 * sin(t * 0.23 + 0.8), 9.0);
    sEnergy = uSideEnergy0.z;
    sPortal = uSidePortal0.z;
  } else if (idx < 3.5) {
    anchorXZ = vec2(-1.6752, -2.3057);
    bayAngle = 3.769911;
    pulse = 0.46 + 0.46 * pow(0.5 + 0.5 * sin(t * 1.19 + 1.5), 2.0) + 0.55 * pow(0.5 + 0.5 * sin(t * 0.43 + 2.7), 6.0);
    sEnergy = uSideEnergy0.w;
    sPortal = uSidePortal0.w;
  } else {
    anchorXZ = vec2(-2.7105,  0.8807);
    bayAngle = 5.026548;
    pulse = 0.48 + 0.44 * pow(0.5 + 0.5 * sin(t * 0.83 + 5.2), 2.3) + 0.46 * pow(0.5 + 0.5 * sin(t * 0.31 + 4.9), 8.0);
    sEnergy = uSideEnergyG;
    sPortal = uSidePortalG;
  }

  // First 2/3 of motes (aSeed < 0.67) rise gently from the 5 floor runes (visible even in Calm);
  // Outer 1/3 (aSeed >= 0.67) awaken around the pillars & stream inward from the open portals!
  float isPortalSpark = step(0.67, aSeed);
  float phase = aSeed * 6.2831853;
  float speedMult = 1.0 + sEnergy * 0.55 + sPortal * 0.35;
  float life = fract(aSeed * 3.71 + t * aSpeed * 0.085 * speedMult);
  float ang = phase + t * (0.35 + aSpeed * 0.25 + sEnergy * 0.30);

  vec3 wp;
  float stateAlpha;
  if (isPortalSpark < 0.5) {
    float spread = aRadius * (0.16 + (0.52 + sEnergy * 0.25) * life);
    wp = vec3(
      anchorXZ.x + cos(ang) * spread,
      0.04 + life * (1.95 + sEnergy * 1.45),
      anchorXZ.y + sin(ang) * spread
    );
    stateAlpha = 0.62 * clamp(pulse + sEnergy * 0.35, 0.45, 1.55);
  } else {
    // Sparks streaming out of the portal bay & rising up the flanking pillars
    float baySpread = (fract(aSeed * 19.3) - 0.5) * 0.44;
    float pAng = bayAngle + baySpread;
    float radialPos = mix(7.9, 4.4, life * (0.45 + 0.55 * sPortal));
    float yStart = 0.4 + fract(aSeed * 7.7) * 3.6;
    wp = vec3(
      sin(pAng) * radialPos + cos(ang) * 0.24,
      yStart + life * 1.85 + sin(t * 1.4 + phase) * 0.18,
      cos(pAng) * radialPos + sin(ang) * 0.24
    );
    stateAlpha = (sEnergy * 0.48 + sPortal * 0.62);
  }

  // Exact same orbital camera projection as CONVERGENCE_FS
  float camAngle = t * 0.085 + uPointer.x * 0.26;
  float camDist = 5.35;
  vec3 ro = vec3(sin(camAngle) * camDist, 1.86 + uPointer.y * 0.14 + sin(t * 0.17) * 0.05, cos(camAngle) * camDist);
  vec3 ta = vec3(0.0, 0.14, 0.0);
  vec3 camFwd = normalize(ta - ro);
  vec3 camRight = normalize(cross(camFwd, vec3(0.0, 1.0, 0.0)));
  vec3 camUp = cross(camRight, camFwd);

  vec3 rel = wp - ro;
  float cz = dot(rel, camFwd);
  float cx = dot(rel, camRight);
  float cy = dot(rel, camUp);

  vec2 ndc = vec2((cx / max(cz, 0.1)) * (1.38 / max(aspect, 0.01)), (cy / max(cz, 0.1)) * 1.38);

  float fade = sin(life * 3.1415926);
  float twinkle = 0.52 + 0.48 * sin(t * (2.0 + aSpeed * 1.8) + phase * 3.0);
  vColorIdx = idx;
  vAlpha = (cz > 0.4 ? 1.0 : 0.0) * fade * twinkle * stateAlpha;

  gl_Position = vec4(ndc, 0.0, 1.0);
  float perspScale = clamp(4.4 / max(cz, 0.8), 0.45, 1.45);
  float dprScale = clamp(uRes.y / 900.0, 0.65, 1.5);
  gl_PointSize = aSize * (1.0 + sPortal * 0.25) * perspScale * dprScale;
}
`;

export const MOTE_FS = `
precision highp float;
varying float vColorIdx;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;

  vec3 col;
  if (vColorIdx < 0.5) {
    col = vec3(0.94, 0.96, 1.00);
  } else if (vColorIdx < 1.5) {
    col = vec3(0.32, 0.78, 1.00);
  } else if (vColorIdx < 2.5) {
    col = vec3(0.78, 0.36, 1.00);
  } else if (vColorIdx < 3.5) {
    col = mix(vec3(0.98, 0.28, 0.08), vec3(1.00, 0.74, 0.28), exp(-r2 * 5.0));
  } else {
    col = vec3(0.30, 0.92, 0.48);
  }

  float shape = exp(-r2 * 6.2);
  float a = clamp(shape * vAlpha, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}
`;

export interface ConvergenceFrame {
  width: number;
  height: number;
  time: number;
  pointerX: number;
  pointerY: number;
  /** Smoothly interpolated focus weights for [W, U, B, R, G]. */
  focus: readonly [number, number, number, number, number];
}

export interface ConvergenceRenderer {
  render(frame: ConvergenceFrame): void;
  dispose(): void;
}

/** Deterministic static particle attributes for all 5 floor runes & portal bays (48 fine embers each), uploaded once to the GPU. */
export function buildConvergenceMotes(count = CONVERGENCE_PARTICLE_COUNT): Float32Array {
  const data = new Float32Array(count * FLOATS_PER_MOTE);
  let s = 20261119;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  for (let i = 0; i < count; i++) {
    const o = i * FLOATS_PER_MOTE;
    data[o] = rand(); // aSeed
    data[o + 1] = i % 5; // aColorIdx (0=W, 1=U, 2=B, 3=R, 4=G)
    data[o + 2] = 0.22 + rand() * 0.56; // aRadius
    data[o + 3] = 2.2 + rand() * 3.6; // aSize (px)
    data[o + 4] = 0.40 + rand() * 0.85; // aSpeed
  }
  return data;
}

/** Compute target 5-color focus weights (kept balanced since all 5 runes pulsate independently). */
export function focusTargetFor(plane: ManaPlaneId, cycle: boolean): [number, number, number, number, number] {
  const weights: [number, number, number, number, number] = cycle ? [1.0, 1.0, 1.0, 1.0, 1.0] : [0.92, 0.92, 0.92, 0.92, 0.92];
  weights[PLANE_INDEX[plane]] = cycle ? 1.08 : 1.38;
  return weights;
}

function compileShader(gl: GL, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('createShader failed');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'shader compile error';
    gl.deleteShader(sh);
    throw new Error(log);
  }
  return sh;
}

function linkProgram(gl: GL, vsSrc: string, fsSrc: string): { program: WebGLProgram; shaders: [WebGLShader, WebGLShader] } {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  if (!program) throw new Error('createProgram failed');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || 'program link error';
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error(log);
  }
  return { program, shaders: [vs, fs] };
}

export function createConvergenceRenderer(canvas: HTMLCanvasElement): ConvergenceRenderer | null {
  const gl = openPlaneContext(canvas);
  if (!gl) return null;

  let bgLink: ReturnType<typeof linkProgram>;
  let moteLink: ReturnType<typeof linkProgram>;
  try {
    bgLink = linkProgram(gl, CONVERGENCE_VS, CONVERGENCE_FS);
    moteLink = linkProgram(gl, MOTE_VS, MOTE_FS);
  } catch {
    return null;
  }

  const triVbo = gl.createBuffer();
  const moteVbo = gl.createBuffer();
  if (!triVbo || !moteVbo) return null;

  // Single fullscreen triangle (3 vertices) — faster than a 2-triangle quad and zero diagonal seam
  gl.bindBuffer(gl.ARRAY_BUFFER, triVbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const motes = buildConvergenceMotes();
  gl.bindBuffer(gl.ARRAY_BUFFER, moteVbo);
  gl.bufferData(gl.ARRAY_BUFFER, motes, gl.STATIC_DRAW);

  const bgLoc = {
    aPos: gl.getAttribLocation(bgLink.program, 'aPos'),
    uRes: gl.getUniformLocation(bgLink.program, 'uRes'),
    uTime: gl.getUniformLocation(bgLink.program, 'uTime'),
    uPointer: gl.getUniformLocation(bgLink.program, 'uPointer'),
    uFocus0: gl.getUniformLocation(bgLink.program, 'uFocus0'),
    uFocusG: gl.getUniformLocation(bgLink.program, 'uFocusG'),
    uState: gl.getUniformLocation(bgLink.program, 'uState'),
    uSideEnergy0: gl.getUniformLocation(bgLink.program, 'uSideEnergy0'),
    uSideEnergyG: gl.getUniformLocation(bgLink.program, 'uSideEnergyG'),
    uSideSurge0: gl.getUniformLocation(bgLink.program, 'uSideSurge0'),
    uSideSurgeG: gl.getUniformLocation(bgLink.program, 'uSideSurgeG'),
    uSidePortal0: gl.getUniformLocation(bgLink.program, 'uSidePortal0'),
    uSidePortalG: gl.getUniformLocation(bgLink.program, 'uSidePortalG'),
    uSideReach0: gl.getUniformLocation(bgLink.program, 'uSideReach0'),
    uSideReachG: gl.getUniformLocation(bgLink.program, 'uSideReachG'),
  };

  const moteLoc = {
    aSeed: gl.getAttribLocation(moteLink.program, 'aSeed'),
    aColorIdx: gl.getAttribLocation(moteLink.program, 'aColorIdx'),
    aRadius: gl.getAttribLocation(moteLink.program, 'aRadius'),
    aSize: gl.getAttribLocation(moteLink.program, 'aSize'),
    aSpeed: gl.getAttribLocation(moteLink.program, 'aSpeed'),
    uRes: gl.getUniformLocation(moteLink.program, 'uRes'),
    uTime: gl.getUniformLocation(moteLink.program, 'uTime'),
    uPointer: gl.getUniformLocation(moteLink.program, 'uPointer'),
    uFocus0: gl.getUniformLocation(moteLink.program, 'uFocus0'),
    uFocusG: gl.getUniformLocation(moteLink.program, 'uFocusG'),
    uState: gl.getUniformLocation(moteLink.program, 'uState'),
    uSideEnergy0: gl.getUniformLocation(moteLink.program, 'uSideEnergy0'),
    uSideEnergyG: gl.getUniformLocation(moteLink.program, 'uSideEnergyG'),
    uSidePortal0: gl.getUniformLocation(moteLink.program, 'uSidePortal0'),
    uSidePortalG: gl.getUniformLocation(moteLink.program, 'uSidePortalG'),
  };

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);

  const stride = FLOATS_PER_MOTE * 4;

  return {
    render(f) {
      const cyc = evaluateSanctumCycle(f.time);
      const [sW, sU, sB, sR, sG] = cyc.sides;

      gl.viewport(0, 0, f.width, f.height);

      // Pass 1: Multi-State Living Obsidian Sanctum fragment shader
      gl.disable(gl.BLEND);
      gl.useProgram(bgLink.program);
      gl.uniform2f(bgLoc.uRes, f.width, f.height);
      gl.uniform1f(bgLoc.uTime, f.time);
      gl.uniform2f(bgLoc.uPointer, f.pointerX, f.pointerY);
      gl.uniform4f(bgLoc.uFocus0, f.focus[0], f.focus[1], f.focus[2], f.focus[3]);
      gl.uniform1f(bgLoc.uFocusG, f.focus[4]);
      gl.uniform4f(bgLoc.uState, cyc.energy, cyc.surge, cyc.portal, cyc.reach);
      gl.uniform4f(bgLoc.uSideEnergy0, sW.energy, sU.energy, sB.energy, sR.energy);
      gl.uniform1f(bgLoc.uSideEnergyG, sG.energy);
      gl.uniform4f(bgLoc.uSideSurge0, sW.surge, sU.surge, sB.surge, sR.surge);
      gl.uniform1f(bgLoc.uSideSurgeG, sG.surge);
      gl.uniform4f(bgLoc.uSidePortal0, sW.portal, sU.portal, sB.portal, sR.portal);
      gl.uniform1f(bgLoc.uSidePortalG, sG.portal);
      gl.uniform4f(bgLoc.uSideReach0, sW.reach, sU.reach, sB.reach, sR.reach);
      gl.uniform1f(bgLoc.uSideReachG, sG.reach);
      gl.bindBuffer(gl.ARRAY_BUFFER, triVbo);
      gl.enableVertexAttribArray(bgLoc.aPos);
      gl.vertexAttribPointer(bgLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(bgLoc.aPos);

      // Pass 2: 3D-projected rising arcane embers & portal sparks
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(moteLink.program);
      gl.uniform2f(moteLoc.uRes, f.width, f.height);
      gl.uniform1f(moteLoc.uTime, f.time);
      gl.uniform2f(moteLoc.uPointer, f.pointerX, f.pointerY);
      gl.uniform4f(moteLoc.uFocus0, f.focus[0], f.focus[1], f.focus[2], f.focus[3]);
      gl.uniform1f(moteLoc.uFocusG, f.focus[4]);
      gl.uniform4f(moteLoc.uState, cyc.energy, cyc.surge, cyc.portal, cyc.reach);
      gl.uniform4f(moteLoc.uSideEnergy0, sW.energy, sU.energy, sB.energy, sR.energy);
      gl.uniform1f(moteLoc.uSideEnergyG, sG.energy);
      gl.uniform4f(moteLoc.uSidePortal0, sW.portal, sU.portal, sB.portal, sR.portal);
      gl.uniform1f(moteLoc.uSidePortalG, sG.portal);
      gl.bindBuffer(gl.ARRAY_BUFFER, moteVbo);
      if (moteLoc.aSeed >= 0) {
        gl.enableVertexAttribArray(moteLoc.aSeed);
        gl.vertexAttribPointer(moteLoc.aSeed, 1, gl.FLOAT, false, stride, 0);
      }
      if (moteLoc.aColorIdx >= 0) {
        gl.enableVertexAttribArray(moteLoc.aColorIdx);
        gl.vertexAttribPointer(moteLoc.aColorIdx, 1, gl.FLOAT, false, stride, 4);
      }
      if (moteLoc.aRadius >= 0) {
        gl.enableVertexAttribArray(moteLoc.aRadius);
        gl.vertexAttribPointer(moteLoc.aRadius, 1, gl.FLOAT, false, stride, 8);
      }
      if (moteLoc.aSize >= 0) {
        gl.enableVertexAttribArray(moteLoc.aSize);
        gl.vertexAttribPointer(moteLoc.aSize, 1, gl.FLOAT, false, stride, 12);
      }
      if (moteLoc.aSpeed >= 0) {
        gl.enableVertexAttribArray(moteLoc.aSpeed);
        gl.vertexAttribPointer(moteLoc.aSpeed, 1, gl.FLOAT, false, stride, 16);
      }
      gl.drawArrays(gl.POINTS, 0, CONVERGENCE_PARTICLE_COUNT);
      if (moteLoc.aSeed >= 0) gl.disableVertexAttribArray(moteLoc.aSeed);
      if (moteLoc.aColorIdx >= 0) gl.disableVertexAttribArray(moteLoc.aColorIdx);
      if (moteLoc.aRadius >= 0) gl.disableVertexAttribArray(moteLoc.aRadius);
      if (moteLoc.aSize >= 0) gl.disableVertexAttribArray(moteLoc.aSize);
      if (moteLoc.aSpeed >= 0) gl.disableVertexAttribArray(moteLoc.aSpeed);
      gl.disable(gl.BLEND);
    },

    dispose() {
      gl.deleteBuffer(triVbo);
      gl.deleteBuffer(moteVbo);
      for (const link of [bgLink, moteLink]) {
        gl.deleteProgram(link.program);
        gl.deleteShader(link.shaders[0]);
        gl.deleteShader(link.shaders[1]);
      }
    },
  };
}
