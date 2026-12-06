/**
 * The GLSL ES 3.00 programs of the Sanctum's round room (roomRenderer.ts). The room's soft light is baked into its vertices; the shaders add the
 * surfaces (ashlar, flagstones, gilding, stained glass and each color's own pillar stone), the glow of the Sanctum's cycle in each color's bay, the
 * light of the rose windows lying on the floor, the long shadows the pillars throw when a portal opens, light hanging in the dusty air, the portals
 * themselves (their planes are in portalWorlds.ts), the living flames and motes, and a soft bloom over it all.
 */
import { FBM_GLSL, HASH_GLSL, NOISE_GLSL, RUNE_GLSL, SEGMENT_GLSL } from '../planes/convergenceRenderer';
import { WORLD_COMMON, WORLDS } from './portalWorlds';

const HEAD = `#version 300 es
precision highp float;
precision highp int;
const float PI = 3.14159265;
const float TAU = 6.28318530;

// pow of a base that rounding may leave a hair below zero (which would give a broken pixel that the bloom smears wide).
float powz(float base, float exponent) {
  return pow(max(base, 0.0), exponent);
}
`;

/** The camera and the Sanctum's state, shared by every program that draws in the room. */
const CAMERA = `
uniform vec3 uEye;
uniform vec3 uRight;
uniform vec3 uForward;
uniform vec2 uTan;
uniform float uShift;
uniform float uMirror;   // 1 as the room is, -1 for its reflection in the floor
uniform float uTime;
uniform float uEnergy[5];
uniform float uSurge[5];
uniform float uPortal[5];
uniform float uReach[5];
uniform float uFocus[5];

vec4 toClip(vec3 world) {
  vec3 d = vec3(world.xy, world.z * uMirror) - uEye;
  float depth = dot(d, uForward);
  const float near = 0.25;
  const float far = 90.0;
  return vec4(
    dot(d, uRight) / uTan.x,
    d.z / uTan.y + uShift * depth,
    (depth * (far + near) - 2.0 * far * near) / (far - near),
    depth);
}

// The color of magic (0..4: white, blue, black, red, green) of the bay a point stands in.
int bayOf(vec2 p) {
  float a = atan(p.x, p.y);
  return int(mod(floor((a + PI * 0.2) / (PI * 0.4)) + 5.0, 5.0));
}

vec3 bayAhead(int k) {
  float a = float(k) * PI * 0.4;
  return vec3(sin(a), cos(a), 0.0);
}

vec3 bayAcross(int k) {
  float a = float(k) * PI * 0.4;
  return vec3(cos(a), -sin(a), 0.0);
}

vec3 sideColor(int sec) {
  if (sec == 0) return vec3(1.00, 0.84, 0.50);
  if (sec == 1) return vec3(0.12, 0.50, 1.00);
  if (sec == 2) return vec3(0.56, 0.16, 1.00);
  if (sec == 3) return vec3(1.00, 0.20, 0.035);
  return vec3(0.08, 0.84, 0.28);
}

// How much light each color's portal throws into the room: white light looks brightest, so it is held back a little.
float portalPower(int sec) {
  if (sec == 0) return 0.68;
  if (sec == 4) return 0.92;
  return 1.0;
}

vec3 sideBright(int sec) {
  if (sec == 0) return vec3(1.00, 0.97, 0.86);
  if (sec == 1) return vec3(0.45, 0.92, 1.00);
  if (sec == 2) return vec3(0.88, 0.48, 1.00);
  if (sec == 3) return vec3(1.00, 0.66, 0.18);
  return vec3(0.52, 1.00, 0.52);
}
`;

/** Where the colonnade stands (sanctum_room.py), and the shadows its pillars throw. */
const COLONNADE = `
const float PILLAR_R = 12.8;

// The angle of the pillar nearest an angle: ten stand 36 degrees apart, the first 18 degrees round.
float pillarAngle(float a) {
  return 0.1 * PI + floor((a - 0.1 * PI) / (0.2 * PI) + 0.5) * 0.2 * PI;
}

// How much of a light reaches a point past the four pillars about a bay's gate, seen from above.
float pillarShadow(vec2 from, vec2 to, int bay) {
  float open = 1.0;
  for (int j = -2; j <= 1; j++) {
    float a = float(bay) * PI * 0.4 + (float(j) + 0.5) * PI * 0.2;
    vec2 c = vec2(sin(a), cos(a)) * PILLAR_R;
    if (distance(from, c) < 1.2) continue;
    vec2 d = to - from;
    float s = clamp(dot(c - from, d) / max(dot(d, d), 0.001), 0.0, 1.0);
    if (s > 0.01 && s < 0.99) open *= mix(0.08, 1.0, smoothstep(0.5, 0.92, length(from + d * s - c)));
  }
  return open;
}
`;

/**
 * The room's noise: value noise read from a small texture of random values (roomRenderer.ts NOISE_SIZE). The room's shader calls it in a great many
 * places, and working each value out in the shader made the graphics driver take several times as long to compile it.
 */
const ROOM_NOISE = `${HASH_GLSL}
uniform sampler2D uNoise;
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r;
}
${FBM_GLSL}`;

export const ROOM_VS = `${HEAD}${CAMERA}${COLONNADE}
layout(location = 0) in vec3 aPos;
layout(location = 1) in uint aMat;
layout(location = 2) in vec4 aNormal;
layout(location = 3) in vec4 aLight;
layout(location = 4) in uint aParam;
uniform float uUnit;
out vec3 vPos;
out vec3 vNormal;
out vec3 vLight;
flat out int vMat;
flat out int vOrder;

vec3 turnAbout(vec3 v, vec3 axis, float a) {
  return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a));
}

void main() {
  vec3 p = aPos * (uUnit / 32767.0);
  vec3 n = aNormal.xyz;
  int motion = int(aParam) >> 5;
  int piece = int(aParam) & 31;
  if (motion > 0) {
    float a = pillarAngle(atan(p.x, p.y));
    float nth = floor((a - 0.1 * PI) / (0.2 * PI) + 0.5);
    vec2 away = vec2(sin(a), cos(a));
    vec3 axis = vec3(away * PILLAR_R, 0.0);
    vec3 relic = vec3(away * (PILLAR_R - 1.05), 6.35);
    if (motion == 1 || motion == 2 || motion == 3) {
      // The gem before each pillar turns inside its two rings.
      vec3 about = motion == 2 ? vec3(cos(a), -sin(a), 0.0) : vec3(0.0, 0.0, 1.0);
      float angle = motion == 1 ? uTime * 0.9 + nth : motion == 2 ? uTime * 1.35 + nth * 2.0 : -uTime * 0.7;
      p = relic + turnAbout(p - relic, about, angle);
      n = turnAbout(n, about, angle);
      if (motion == 3) p.z += 0.06 * sin(uTime * 1.4 + nth);
    } else if (motion == 4) {
      // The rubble on a gate's steps lifts into the air while its portal gathers.
      int k = bayOf(p.xy);
      float lift = smoothstep(0.0, 1.0, clamp(uSurge[k] * 0.4 + uPortal[k] * 1.25, 0.0, 1.0));
      p.z += lift * (0.65 + 0.31 * float(piece) + 0.14 * sin(uTime * 1.25 + float(piece) * 2.1));
      p.xy += bayAcross(k).xy * lift * 0.12 * sin(uTime * 0.8 + float(piece) * 4.0);
    } else if (motion == 5) {
      // Drops of water circle the blue pillars.
      float angle = uTime * 0.36;
      p = axis + turnAbout(p - axis, vec3(0.0, 0.0, 1.0), angle);
      n = turnAbout(n, vec3(0.0, 0.0, 1.0), angle);
      p.z += 0.2 * sin(uTime * 1.1 + float(piece) * 1.7);
    } else if (motion == 6) {
      // The white pillars' halos rise and fall.
      p.z += 0.5 * sin(uTime * 0.55 + nth * 1.3);
    }
  }
  vPos = p;
  vNormal = n;
  // The baked light is stored as three mantissas and one shared power of two.
  vLight = aLight.a > 0.0 ? aLight.rgb * 255.0 * exp2(aLight.a * 255.0 - 136.0) : vec3(0.0);
  vMat = int(aMat);
  vOrder = piece;
  gl_Position = toClip(p);
}
`;

export const ROOM_FS = `${HEAD}${CAMERA}${ROOM_NOISE}${SEGMENT_GLSL}${RUNE_GLSL}${WORLD_COMMON}${COLONNADE}
in vec3 vPos;
in vec3 vNormal;
in vec3 vLight;
flat in int vMat;
flat in int vOrder;
out vec4 outColor;
uniform sampler2D uMaterials;   // 3 texels a material: color+kind, glow+roughness, metal+color of magic
uniform sampler2D uReflection;
uniform vec2 uViewport;
uniform vec4 uLamps[10];        // xyz, strength: the fires and lanterns, for glints and flicker
uniform float uGate;            // the radius of the gates

float noise3(vec3 p) {
  return (vnoise(p.xy + p.z * 17.13) + vnoise(p.yz * 1.07 + 31.7) + vnoise(p.zx * 0.93 + 71.3)) / 3.0;
}

float mottle(vec3 p, float scale) {
  return noise3(p * scale) * 0.56 + noise3(p * scale * 2.7) * 0.29 + noise3(p * scale * 7.9) * 0.15;
}

float sdfRune(int sec, vec2 p) {
  if (sec == 0) return sdfRuneW(p);
  if (sec == 1) return sdfRuneU(p);
  if (sec == 2) return sdfRuneB(p);
  if (sec == 3) return sdfRuneR(p);
  return sdfRuneG(p);
}

// A small rune of strokes chosen by h, drawn in a cell of side 1.
float glyph(vec2 f, float h) {
  float bits = floor(h * 64.0);
  float d = mod(bits, 2.0) >= 1.0 ? segDist(f, vec2(0.0, -0.3), vec2(0.0, 0.3)) : segDist(f, vec2(-0.18, -0.28), vec2(-0.18, 0.28));
  if (mod(floor(bits / 2.0), 2.0) >= 1.0) d = min(d, segDist(f, vec2(-0.18, 0.05), vec2(0.18, 0.28)));
  if (mod(floor(bits / 4.0), 2.0) >= 1.0) d = min(d, segDist(f, vec2(-0.18, -0.28), vec2(0.18, 0.0)));
  if (mod(floor(bits / 8.0), 2.0) >= 1.0) d = min(d, segDist(f, vec2(0.18, -0.28), vec2(0.18, 0.28)));
  if (mod(floor(bits / 16.0), 2.0) >= 1.0) d = min(d, segDist(f, vec2(-0.18, 0.28), vec2(0.0, 0.05)));
  if (mod(floor(bits / 32.0), 2.0) >= 1.0) d = min(d, abs(length(f - vec2(0.0, 0.1)) - 0.13));
  return smoothstep(0.075, 0.025, d);
}

// The normal tipped by a height drawn across the surface (its slope taken from the neighbouring pixels).
vec3 roughen(vec3 N, vec3 P, float height, float strength) {
  vec3 dx = dFdx(P);
  vec3 dy = dFdy(P);
  vec3 r1 = cross(dy, N);
  vec3 r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 slope = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * N - slope * strength + N * 1e-9);
}

// Around and up on a pillar's shaft, or across and up on anything standing apart from the pillars (the obelisks).
vec2 shaftPlace(vec3 P) {
  float a = atan(P.x, P.y);
  float pa = pillarAngle(a);
  vec2 away = vec2(sin(pa), cos(pa));
  vec2 d = P.xy - away * PILLAR_R;
  if (dot(d, d) > 3.2) return vec2(dot(P.xy, vec2(cos(a), -sin(a))) * 1.7 + a * 9.0, P.z);
  vec2 inward = -away;
  vec2 side = vec2(inward.y, -inward.x);
  return vec2(atan(dot(d, side), dot(d, inward)) * 0.6, P.z);
}

// Each color's pillar stone, alive with its element. The power climbs from the floor as the color wakes.
void element(int k, vec2 uv, vec3 P, vec3 N, float energy, float climb, float focus, inout vec3 albedo, inout vec3 emit, inout float gloss, inout float shineAmount) {
  float t = uTime;
  float front = climb * 9.3;
  float woken = smoothstep(front + 0.35, front - 0.35, uv.y) * energy;
  float head = exp(-abs(uv.y - front) * 2.8) * energy * step(0.02, climb) * (1.0 - smoothstep(0.93, 1.0, climb));
  float breathe = 0.5 + 0.5 * sin(t * 0.8 + float(k) * 1.9 + uv.y * 0.7);
  float power = (0.3 + 0.18 * breathe + 1.1 * woken + 1.7 * head) * focus;
  vec3 hue = sideColor(k);
  vec3 bright = sideBright(k);
  if (k == 0) {
    // Pale marble veined with gold, laced with gilt tracery that light runs up.
    float vein = fbm2(uv * vec2(2.3, 0.9) + fbm2(uv * 3.1) * 1.9);
    float gold = powz(1.0 - abs(vein - 0.46) * 7.5, 3.0);
    float cloudy = smoothstep(0.24, 0.72, vein);
    albedo = mix(vec3(0.2, 0.215, 0.225), vec3(0.5, 0.5, 0.47), cloudy) + albedo * 0.35;
    albedo = mix(albedo, vec3(0.52, 0.31, 0.07), gold * 0.9);
    float lace = min(abs(sin(uv.x * 10.5 + sin(uv.y * 2.6) * 2.3)), abs(sin(uv.x * 10.5 - sin(uv.y * 2.6) * 2.3)));
    float line = smoothstep(0.16, 0.035, lace);
    float run = powz(0.5 + 0.5 * sin(uv.y * 2.4 - t * 2.1), 6.0);
    emit += vec3(1.0, 0.76, 0.36) * (gold * 0.2 + line * (0.07 + 0.85 * run)) * power * 0.62;
    gloss = 90.0;
    shineAmount = 0.5;
  } else if (k == 1) {
    // Sapphire stone sheathed in running water: streams climbing it against gravity, rings of ripples and bubbles of light.
    float sway = sin(uv.y * 2.1 - t * 0.9) * 0.16 + (fbm2(vec2(uv.x * 1.4, uv.y * 0.7 - t * 0.3)) - 0.5) * 0.62;
    float stream = fbm3(vec2((uv.x + sway) * 5.4, uv.y * 0.62 - t * 0.52));
    float glassy = smoothstep(0.42, 0.74, stream);
    float thread = powz(1.0 - abs(fbm2(vec2((uv.x + sway) * 9.5, uv.y * 1.15 - t * 0.95)) - 0.5) * 7.0, 3.0);
    float ripple = powz(0.5 + 0.5 * sin(uv.y * 10.5 - t * 2.5 + sin(uv.x * 7.0 + t) * 1.3 + stream * 6.0), 10.0) * glassy;
    albedo = albedo * 0.7 + vec3(0.004, 0.026, 0.085) * glassy;
    emit += (vec3(0.004, 0.05, 0.3) * glassy + hue * (thread * 0.5 + ripple * 0.34) + bright * thread * glassy * 0.55) * power;
    vec2 cell = vec2(uv.x * 7.0, uv.y * 3.4 - t * 1.25);
    vec2 inCell = fract(cell) - 0.5 - vec2(sin(t * 1.6 + floor(cell.y) * 2.4) * 0.18, 0.0);
    float bubble = step(0.84, hash21(floor(cell))) * (exp(-abs(length(inCell) - 0.2) * 24.0) + exp(-length(inCell - vec2(-0.08, 0.08)) * 22.0));
    emit += bright * bubble * 0.55 * power;
    gloss = 130.0;
    shineAmount = 1.0;
  } else if (k == 2) {
    // Obsidian, glassy and nearly black, with smoke coiling up it, a few violet fractures and stars caught in its depths.
    float coil = uv.x * 3.1 - uv.y * 1.25 + fbm2(uv * vec2(1.3, 0.8) + vec2(0.0, -t * 0.12)) * 3.4;
    float smoke = fbm3(vec2(coil * 0.9, uv.y * 0.75 - t * 0.26));
    float wisp = smoothstep(0.5, 0.82, smoke) * (0.35 + 0.65 * powz(0.5 + 0.5 * sin(coil * 2.2 + t * 0.5), 2.0));
    albedo *= 0.3 + 0.35 * smoke;
    vec2 warp = vec2(fbm2(uv * 1.7 + t * 0.02), fbm2(uv * 1.7 + 8.0 - t * 0.025));
    float where = smoothstep(0.47, 0.66, fbm2(uv * vec2(1.1, 0.55) + 4.0));
    float crack = smoothstep(0.05, 0.004, cellEdge(uv * vec2(1.5, 0.62) + warp * 1.9)) * where;
    float throb = 0.62 + 0.38 * sin(t * 1.7 + uv.y * 1.9);
    emit += mix(vec3(0.34, 0.03, 0.85), vec3(0.8, 0.42, 1.0), crack * crack) * crack * throb * power * 0.95;
    emit += vec3(0.2, 0.025, 0.42) * wisp * (0.12 + woken * 0.5) * focus;
    vec2 star = uv * 13.0;
    emit += vec3(0.75, 0.55, 1.0) * step(0.95, hash21(floor(star))) * exp(-dot(fract(star) - 0.5, fract(star) - 0.5) * 34.0)
      * (0.4 + 0.6 * sin(t * 1.3 + hash21(floor(star) + 3.0) * 30.0)) * (0.55 + woken);
    gloss = 190.0;
    shineAmount = 1.3;
  } else if (k == 3) {
    // Columns of cracked basalt: lava rises behind the crust, white-hot in a few seams and dull red or cold in the rest.
    vec2 warp = vec2(fbm2(uv * 2.1), fbm2(uv * 2.1 + 5.0));
    float edge = cellEdge(uv * vec2(2.7, 1.05) + warp * 1.15);
    float seam = smoothstep(0.11, 0.008, edge);
    float heat = fbm3(uv * vec2(1.35, 0.72) + vec2(0.0, -t * 0.22));
    float hot = smoothstep(0.34, 0.74, heat);
    float temp = seam * (0.1 + 1.05 * hot) * (0.55 + 0.3 * power);
    vec3 molten = mix(vec3(0.24, 0.006, 0.0), vec3(1.2, 0.13, 0.0), smoothstep(0.16, 0.62, temp));
    molten = mix(molten, vec3(2.6, 1.05, 0.14), smoothstep(0.7, 1.35, temp));
    albedo *= mix(0.72, 0.2, seam) * (0.7 + 0.6 * noise3(P * 9.0));
    // The crust glows dully where the heat gathers just under it.
    emit += vec3(0.19, 0.012, 0.0) * smoothstep(0.34, 0.0, edge) * hot * (0.25 + 0.4 * power);
    emit += molten * seam * (0.24 + 0.42 * power);
    gloss = 26.0;
    shineAmount = 0.18;
  } else {
    // Mossy stone with sap of light climbing in crossing roots.
    float moss = smoothstep(0.44, 0.68, fbm3(uv * vec2(3.0, 2.4)) + 0.22 * max(N.z, 0.0));
    albedo = mix(albedo, vec3(0.03, 0.115, 0.014) * (0.7 + 0.9 * noise3(P * 15.0)), moss);
    float one = uv.x * 5.2 + uv.y * 2.7 + fbm2(uv * 2.0) * 2.2;
    float two = -uv.x * 5.2 + uv.y * 2.1 + fbm2(uv * 2.3 + 4.0) * 2.2;
    float root = smoothstep(0.11, 0.014, min(abs(sin(one)), abs(sin(two))));
    float sap = powz(0.5 + 0.5 * sin(uv.y * 3.1 - t * 1.6), 4.0);
    emit += mix(hue, bright, sap) * root * (0.07 + sap * 0.62) * power;
    gloss = 14.0;
    shineAmount = 0.1;
  }
  emit += mix(hue, bright, 0.5) * head * 0.2;
}

// Glints of the fires and lanterns, and the flicker they add to the surfaces near them.
vec3 lamps(vec3 P, vec3 N, vec3 V, float gloss, out float flicker) {
  vec3 shine = vec3(0.0);
  flicker = 0.0;
  for (int i = 0; i < 10; i++) {
    vec3 L = uLamps[i].xyz - P;
    float d2 = dot(L, L);
    L *= inversesqrt(d2);
    float fall = uLamps[i].w / (1.0 + d2 * 0.2);
    vec3 H = normalize(L + V);
    shine += vec3(1.0, 0.52, 0.2) * pow(max(dot(N, H), 0.0), gloss) * fall;
    float beat = sin(uTime * 9.1 + float(i) * 2.3) * 0.55 + sin(uTime * 15.7 + float(i) * 4.1) * 0.3 + sin(uTime * 27.3 + float(i)) * 0.15;
    flicker += beat * max(dot(N, L), 0.0) / (1.0 + d2 * 0.42) * uLamps[i].w;
  }
  return shine;
}

// The light an open portal pours into the room, thrown past the pillars so their shadows stretch across the floor.
vec3 portalLight(vec3 P, vec3 N, vec3 V, vec3 albedo, float gloss, float metal) {
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 5; k++) {
    float open = uPortal[k];
    if (open < 0.01) continue;
    vec3 lp = bayAhead(k) * (uGate - 0.9) + vec3(0.0, 0.0, 3.1);
    vec3 L = lp - P;
    float d2 = dot(L, L);
    if (d2 > 520.0) continue;
    L *= inversesqrt(d2);
    float reach = pillarShadow(P.xy, lp.xy, k);
    vec3 tint = mix(sideColor(k), sideBright(k), 0.25) * open * reach * portalPower(k);
    // Stone right beside the gate takes no more than stone a few steps off, or its ledges would burn out white.
    float fall = 1.0 / (1.0 + max(d2, 16.0) * 0.07);
    sum += tint * albedo * max(dot(N, L), 0.0) * fall * 3.4 * (1.0 - metal);
    vec3 H = normalize(L + V);
    sum += tint * pow(max(dot(N, H), 0.0), gloss) * fall * mix(0.34, 2.2, metal);
    // The light wraps round the edges of whatever stands before the gate.
    sum += tint * powz(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(N, L) + 0.35, 0.0) * fall * 0.75;
  }
  return sum;
}

// The light through each bay's rose window, lying on the floor before its gate as a window of colored light.
vec3 windowPools(vec3 P) {
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 5; k++) {
    vec3 ahead = bayAhead(k);
    // Follow the ray from the floor back up toward the window it came through.
    float s = (16.45 - dot(P.xy, ahead.xy)) / 8.15;
    if (s < 0.0) continue;
    vec2 hit = vec2(dot(P.xy, bayAcross(k).xy), P.z + 8.85 * s - 8.85) / 1.8;
    float r = length(hit);
    if (r > 1.12) continue;
    float turn = (atan(hit.y, hit.x) / TAU + 0.5) * 16.0 + 0.5;
    float spoke = fract(turn);
    float lead = smoothstep(0.0, 0.13, min(spoke, 1.0 - spoke));
    lead *= smoothstep(0.012, 0.055, abs(r - 0.62)) * smoothstep(0.012, 0.05, abs(r - 0.29));
    float pane = 0.62 + 0.62 * hash21(vec2(floor(turn), step(0.62, r) + float(k) * 3.0));
    float ripple = 0.84 + 0.32 * vnoise(P.xy * 0.9 + vec2(uTime * 0.09, -uTime * 0.07));
    sum += mix(sideColor(k), sideBright(k), r < 0.29 ? 0.6 : 0.12) * pane * lead * ripple * smoothstep(1.1, 0.9, r)
      * (0.7 + 0.9 * uEnergy[k]) * (0.55 + 0.45 * uFocus[k]);
  }
  return sum;
}

void main() {
  if (uMirror < 0.0 && vPos.z < 0.17) discard;
  vec4 m0 = texelFetch(uMaterials, ivec2(0, vMat), 0);
  vec4 m1 = texelFetch(uMaterials, ivec2(1, vMat), 0);
  vec4 m2 = texelFetch(uMaterials, ivec2(2, vMat), 0);
  vec3 color = m0.rgb;
  int kind = int(m0.a + 0.5);
  vec3 glow = m1.rgb;
  float rough = m1.a;
  float metal = m2.r;
  int sec = m2.g < -0.5 ? bayOf(vPos.xy) : int(m2.g + 0.5);

  vec3 P = vPos;
  vec3 V = normalize(uEye - P);
  vec3 N = normalize(vNormal);
  if (dot(N, V) < 0.0) N = -N;

  float radius = length(P.xy);
  float azimuth = atan(P.x, P.y);
  vec3 albedo = color;
  vec3 emit = vec3(0.0);
  float gloss = mix(120.0, 8.0, clamp(rough, 0.0, 1.0));
  float shineAmount = 0.12;
  float polish = 0.0;
  float energy = uEnergy[sec];
  float surge = uSurge[sec];
  float focus = 0.55 + 0.45 * uFocus[sec];

  // The grain of the stone, which also tips the light across it.
  float grain = mottle(P, 2.1) + 0.35 * noise3(P * 13.0);
  vec3 tipped = roughen(N, P, grain, kind == 2 ? 0.006 : kind == 15 ? 0.02 : 0.032);
  if (kind == 0 || kind == 1 || kind == 2 || kind == 12 || kind == 13 || kind == 15 || kind == 18 || kind == 19) N = tipped;

  if (kind == 0 || kind == 13 || kind == 14) {
    // Carved stone and the dome.
    float tone = mottle(P, 1.5);
    albedo = color * mix(0.3, 1.22, smoothstep(0.28, 0.74, tone));
    if (kind == 0 && P.z < 0.2 && vNormal.z > 0.8) polish = 0.85;   // the casting dais
  } else if (kind == 1) {
    // Ashlar courses round the wall (rings of stone overhead).
    vec2 uv = abs(vNormal.z) > 0.7 ? vec2(azimuth * 15.0, radius) : vec2(azimuth * 16.6, P.z);
    float row = floor(uv.y / 0.62);
    float x = uv.x / 1.5 + mod(row, 2.0) * 0.5;
    vec2 cell = vec2(fract(x), fract(uv.y / 0.62));
    float mortar = 1.0 - smoothstep(0.0, 0.03, min(min(cell.x, 1.0 - cell.x) * 1.5, min(cell.y, 1.0 - cell.y) * 0.62));
    float shade = 0.72 + 0.5 * hash21(vec2(floor(x), row));
    albedo = color * mix(0.34, 1.2, smoothstep(0.28, 0.74, mottle(P, 1.1))) * shade * (1.0 - 0.72 * mortar);
  } else if (kind == 2) {
    // Polished flagstones laid in rings round the casting circle.
    float row = floor(radius / 1.35);
    float count = max(6.0, floor((row + 0.5) * 1.35 * TAU / 1.9));
    float x = (azimuth / TAU) * count + mod(row, 2.0) * 0.5;
    float across = (TAU * radius) / count;
    float mortar = 1.0 - smoothstep(0.0, 0.028, min(min(fract(x), 1.0 - fract(x)) * across, min(fract(radius / 1.35), 1.0 - fract(radius / 1.35)) * 1.35));
    float shade = 0.7 + 0.55 * hash21(vec2(floor(x), row + 7.0));
    albedo = color * mix(0.18, 0.92, smoothstep(0.3, 0.75, mottle(P, 0.95))) * shade * (1.0 - 0.6 * mortar);
    polish = (1.0 - mortar) * (0.75 + 0.35 * smoothstep(0.35, 0.65, noise3(P * 0.45)));
    gloss = 130.0;
    shineAmount = 0.5;
  } else if (kind == 3) {
    albedo = color * (0.82 + 0.36 * noise3(P * 9.0));
    gloss = 46.0;
  } else if (kind == 4) {
    // Stained glass: each pane keeps its own shade, a little uneven, with light moving behind it, and brightens as its color wakes.
    float ripple = 0.78 + 0.42 * noise3(P * 3.4) + 0.14 * noise3(P * 13.0);
    float cloud = 0.85 + 0.35 * vnoise(vec2(azimuth * 14.0 - uTime * 0.11, P.z * 0.9 + uTime * 0.05));
    emit = glow * ripple * cloud * (1.0 + energy * 0.9) * focus * 1.2;
    albedo = color * 0.12;
  } else if (kind == 5) {
    float weave = 0.85 + 0.15 * sin(P.z * 95.0) * sin(azimuth * 1300.0);
    albedo = color * weave * (0.75 + 0.45 * noise3(P * 2.2));
    emit = sideColor(sec) * color * energy * 0.4;
  } else if (kind == 6) {
    emit = glow * (1.0 + 0.4 * energy);
  } else if (kind == 7) {
    // Runes cut into the floor and walls, each taking the color of its bay as it wakes.
    albedo = color;
    vec3 tint = mix(vec3(1.0, 0.62, 0.24), sideColor(sec), clamp(energy * 1.4, 0.0, 1.0));
    emit = tint * max(glow.r, 0.25) * (0.45 + 1.5 * energy + 0.5 * surge * sin(uTime * 3.0 + radius * 2.0)) * focus;
  } else if (kind == 8) {
    float beat = 0.8 + 0.2 * sin(uTime * 1.6 + float(sec) * 1.26);
    emit = glow * beat * (1.0 + 1.9 * energy) * focus * (0.7 + 0.6 * powz(1.0 - max(dot(N, V), 0.0), 2.0));
    gloss = 90.0;
    shineAmount = 0.8;
  } else if (kind == 9) {
    albedo = color * (0.7 + 0.5 * noise3(P * 6.0));
  } else if (kind == 10) {
    albedo = color * (0.65 + 0.55 * vnoise(vec2(azimuth * 55.0 + vnoise(P.xz * 3.0) * 2.0, P.z * 3.0)));
  } else if (kind == 11) {
    emit = glow * (1.0 + 0.14 * sin(uTime * 7.0 + azimuth * 11.0));
  } else if (kind == 12) {
    // A sealed gate: dark stone carved with the bay's rune, which wakes before the portal tears it open.
    albedo = color * mix(0.4, 1.3, mottle(P, 1.7));
    vec2 local = vec2(dot(P.xy, bayAcross(sec).xy), P.z - 3.15);
    float cut = sdfRune(sec, local / 3.1) * 3.1;
    float ringCut = min(abs(length(local) - 1.65), abs(length(local) - 1.92));
    float carve = exp(-min(cut, ringCut) * 24.0);
    albedo *= 1.0 - 0.5 * carve;
    emit = mix(sideColor(sec), sideBright(sec), 0.3) * carve * (0.07 + 0.9 * energy + surge * (0.6 + 0.4 * sin(uTime * 5.0 + length(local) * 3.0))) * focus;
  } else if (kind == 15) {
    albedo = color * mix(0.45, 1.25, smoothstep(0.28, 0.74, mottle(P, 1.6)));
    element(sec, shaftPlace(P), P, N, energy, uReach[sec], focus, albedo, emit, gloss, shineAmount);
  } else if (kind == 16) {
    // Cut crystal, lit from within.
    float facet = powz(1.0 - abs(dot(N, V)), 2.0);
    float inner = noise3(P * 8.0 + vec3(0.0, 0.0, -uTime * 0.5));
    emit = glow * (0.28 + 1.2 * facet + 0.75 * inner * inner) * (1.0 + 1.5 * energy) * focus;
    albedo = color * 0.18;
    gloss = 150.0;
    shineAmount = 1.0;
  } else if (kind == 17) {
    // Living leaves, some of them holding light.
    albedo = color * (0.6 + 0.85 * noise3(P * 12.0));
    float lit = smoothstep(0.62, 0.78, noise3(P * 5.5 + vec3(0.0, 0.0, -uTime * 0.25)));
    emit = vec3(0.2, 1.0, 0.25) * lit * (0.05 + 0.55 * energy) * focus + albedo * (0.12 + 0.5 * energy) * sideColor(4);
  } else if (kind == 18 || kind == 19) {
    // The arch stones of a gate (lighting one by one from the ground to the keystone) and the rubble on its steps, each cut with runes.
    albedo = color * mix(0.35, 1.2, smoothstep(0.28, 0.74, mottle(P, 2.0)));
    float charge = clamp(surge * 1.02 + uPortal[sec] * 4.0, 0.0, 1.0);
    float order = float(vOrder) / 31.0;
    float lit = kind == 18 ? smoothstep(order - 0.04, order + 0.04, charge * 1.05) * step(0.002, charge) : charge;
    vec2 gate = vec2(dot(P.xy, bayAcross(sec).xy), P.z);
    // The rubble's runes are cut larger, to read while the stones hang in the air.
    vec2 cell = gate * (kind == 18 ? 3.3 : 2.9);
    float mark = glyph(fract(cell) - 0.5, hash21(floor(cell) + float(vOrder) * 7.0));
    float wave = 0.75 + 0.25 * sin(uTime * 4.0 - order * 14.0);
    emit = mix(sideColor(sec), sideBright(sec), 0.3) * mark * (0.1 + lit * 2.6 * wave) * focus + sideColor(sec) * lit * 0.06;
    // A lifted stone is wrapped in the power that holds it: its edges burn with its color.
    if (kind == 19) emit += sideColor(sec) * lit * (0.3 + 2.2 * powz(1.0 - max(dot(N, V), 0.0), 2.0)) * wave * focus;
    gloss = 28.0;
  }

  float flicker;
  vec3 shine = lamps(P, N, V, gloss, flicker);
  // A thin ambient that is warm from below and cool from above, so shadowed forms keep their shape.
  vec3 ambient = mix(vec3(0.038, 0.021, 0.013), vec3(0.014, 0.022, 0.05), N.z * 0.5 + 0.5);
  vec3 light = vLight * 1.14 * max(0.0, 1.0 + 0.6 * flicker) + ambient;
  vec3 col = albedo * light * (1.0 - metal);
  if (metal > 0.5) {
    // Gilding and iron: their own color in the baked light, bright where they catch a fire and along their edges.
    float edge = powz(1.0 - max(dot(N, V), 0.0), 2.5);
    vec3 bounce = reflect(-V, N);
    float sky = 0.5 + 0.5 * bounce.z;
    col = albedo * (light * 1.55 + 0.05 + vec3(0.36, 0.23, 0.11) * sky * sky) + albedo * shine * 1.35 + albedo * edge * (light * 2.4 + 0.08);
  } else {
    col += shine * (0.012 + 0.07 * shineAmount);
  }
  // The lamp high in the dome glints on whatever is polished beneath it.
  vec3 toLamp = vec3(0.0, 0.0, 15.0) - P;
  vec3 K = normalize(toLamp);
  col += vec3(1.0, 0.8, 0.55) * pow(max(dot(N, normalize(K + V)), 0.0), gloss) * smoothstep(0.78, 0.97, K.z) * (0.04 + 0.2 * shineAmount);
  // Cool moonlight catching the edges of whatever stands up from the floor.
  float rim = powz(1.0 - max(dot(N, V), 0.0), 3.5) * smoothstep(0.45, 2.5, P.z) * step(radius, 16.2);
  col += vec3(0.055, 0.085, 0.2) * rim * (albedo * 2.6 + 0.045);
  col += portalLight(P, N, V, max(albedo, vec3(0.045)), gloss, metal);
  col += emit;

  bool ground = (kind == 2 || (kind == 0 && polish > 0.0)) && vNormal.z > 0.8;
  if (ground) {
    col += windowPools(P) * (albedo * 2.4 + 0.022);
    // Each color's rune glows in the floor before its gate, and its power runs along a channel from the circle to the gate.
    int k = bayOf(P.xy);
    vec2 local = vec2(dot(P.xy, bayAcross(k).xy), dot(P.xy, bayAhead(k).xy));
    float breathe = 0.55 + 0.45 * sin(uTime * (0.9 + 0.13 * float(k)) + float(k) * 1.9);
    float rune = exp(-sdfRune(k, (local - vec2(0.0, 8.2)) / 2.1) * 2.1 * 34.0) * step(abs(local.y - 8.2), 0.95);
    col += mix(sideColor(k), sideBright(k), 0.2) * rune * (0.17 + 0.11 * breathe + 1.6 * uEnergy[k]) * (0.6 + 0.4 * uFocus[k]);
    float channel = exp(-abs(local.x) * 34.0) + exp(-abs(abs(local.x) - 0.2) * 60.0) * 0.45;
    float reached = 5.3 + uReach[k] * 10.4;
    float run = step(5.3, local.y) * step(local.y, min(reached, 15.4)) * (1.0 - step(abs(local.y - 8.2), 1.18));
    float pulse = 0.55 + 0.45 * powz(0.5 + 0.5 * sin(local.y * 2.4 - uTime * 3.6), 4.0);
    col += sideColor(k) * channel * run * pulse * uEnergy[k] * 1.6;
    // Light turning slowly in the grooves of the casting circle.
    if (radius < 4.8) {
      float swirl = azimuth * 5.0 + radius * 2.2 - uTime * 0.35;
      float groove = exp(-abs(radius - 2.45 - 0.12 * sin(swirl)) * 38.0) + exp(-abs(radius - 3.92 + 0.08 * sin(swirl * 2.0)) * 46.0);
      col += mix(vec3(1.0, 0.66, 0.28), sideColor(bayOf(P.xy)), 0.5) * groove * powz(0.5 + 0.5 * sin(swirl * 1.7), 5.0) * 0.42;
    }

    // The polished floor mirrors the room, sharp close by and softer where the stone is worn.
    if (uMirror > 0.0) {
      vec2 uv = gl_FragCoord.xy / uViewport;
      uv += (vec2(noise3(P * 2.3), noise3(P * 2.3 + 19.0)) - 0.5) * vec2(0.005, 0.012);
      float blur = 0.7 + 2.4 * smoothstep(0.3, 0.7, noise3(P * 0.7));
      vec3 mirrored = textureLod(uReflection, uv, blur).rgb * 0.64 + textureLod(uReflection, uv, blur + 1.6).rgb * 0.36;
      float fresnel = 0.075 + 0.925 * powz(1.0 - max(V.z, 0.0), 4.6);
      col += mirrored * fresnel * polish * 0.84;
    }
  }

  // A thin haze that deepens the far wall.
  float distant = length(P - uEye);
  float haze = 1.0 - exp(-max(distant - 13.0, 0.0) * 0.013);
  col = mix(col, vec3(0.016, 0.0105, 0.0135), haze * 0.5);
  outColor = vec4(col, 1.0);
}
`;

/** The portals: a gate-shaped sheet in each bay, behind the pillars, so the pillars cover it as they pass. */
export const PORTAL_VS = `${HEAD}${CAMERA}
uniform int uBay;
uniform vec4 uGateShape;   // radius, half width, bottom, top
out vec3 vPos;
out vec2 vLocal;           // metres across from the gate's middle, and up from the floor
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 0.5;
  float x = mix(-1.0, 1.0, corner.x) * (uGateShape.y + 1.5);
  float z = mix(uGateShape.z - 0.4, uGateShape.w + 2.0, corner.y);
  vec3 p = bayAhead(uBay) * (uGateShape.x - 0.44) + bayAcross(uBay) * x + vec3(0.0, 0.0, z);
  vPos = p;
  vLocal = vec2(x, z);
  gl_Position = toClip(p);
}
`;

const PORTAL_BODY = `
in vec3 vPos;
in vec2 vLocal;
out vec4 outColor;
uniform vec4 uGateShape;
uniform float uSpring;

// 1 on the outline of the gate (straight jambs under a pointed arch), less inside it.
float gateShape(vec2 p, float spring, float apex, float base, float half_) {
  float u = abs(p.x) / half_;
  float v = max(0.0, (p.y - spring) / (apex - spring));
  float s = pow(pow(u, 1.7) + pow(v, 1.39), 0.62);
  return max(s, 1.0 + (base - p.y) * 0.9);
}

// A line of the ritual circle: bright where d is nothing.
float stroke(float d, float width) {
  return smoothstep(width, width * 0.25, abs(d));
}

// The circle of runes that draws itself across the gate as the portal gathers: rings turning against each other, a five-pointed star and marks.
float ritual(vec2 c, float drawn, float t) {
  float r = length(c);
  if (r > 2.85) return 0.0;
  float turn = atan(c.x, c.y) / TAU + 0.5;
  float sweep = smoothstep(drawn + 0.015, drawn - 0.015, turn);
  float lines = stroke(r - 2.68, 0.032) + stroke(r - 2.5, 0.018) + stroke(r - 1.98, 0.022) + stroke(r - 0.62, 0.02);
  lines += stroke(r - 2.59, 0.07) * step(0.82, fract((turn + t * 0.02) * 90.0));
  // A band of runes between the rings.
  float slots = (turn - t * 0.017) * 26.0;
  vec2 cell = vec2((fract(slots) - 0.5) * TAU * 2.24 / 26.0, r - 2.24);
  float h = hash21(vec2(mod(floor(slots), 26.0), 4.0));
  float mark = segDist(cell, vec2(-0.08, -0.12), vec2(-0.08 + 0.16 * step(0.5, h), 0.12));
  mark = min(mark, segDist(cell, vec2(-0.09, (h - 0.5) * 0.12), vec2(0.09, (fract(h * 7.0) - 0.5) * 0.2)));
  mark = min(mark, abs(length(cell - vec2(0.03, -0.04)) - 0.055) + step(0.5, fract(h * 13.0)));
  lines += smoothstep(0.03, 0.008, mark);
  // The star of five.
  float spin = t * 0.22;
  for (int i = 0; i < 5; i++) {
    float a = float(i) * TAU / 5.0 + spin;
    float b = float(i + 2) * TAU / 5.0 + spin;
    vec2 one = vec2(sin(a), cos(a)) * 1.97;
    vec2 two = vec2(sin(b), cos(b)) * 1.97;
    lines += stroke(segDist(c, one, two), 0.022) * 0.85;
    lines += stroke(length(c - one) - 0.17, 0.02);
  }
  return lines * sweep;
}

void main() {
  int k = BAY;
  float open = uPortal[k];
  float surge = uSurge[k];
  float t = uTime;
  float half_ = uGateShape.y;
  float base = uGateShape.z;
  float apex = uGateShape.w;
  float middle = (base + apex) * 0.5;
  vec2 q = vec2(vLocal.x / half_, (vLocal.y - middle) / half_);
  vec2 centred = vec2(vLocal.x, vLocal.y - middle);
  vec3 bCol = sideColor(k);
  vec3 bBright = sideBright(k);
  float whole = gateShape(vLocal, uSpring, apex, base, half_);
  float angle = atan(centred.y, centred.x);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // While it gathers: the circle draws itself, and a tear of light forms behind it.
  float charge = surge * (1.0 - smoothstep(0.18, 0.7, open));
  if (charge > 0.01) {
    float grow = 1.0 + 0.3 * smoothstep(0.1, 0.7, open);
    float lines = ritual(centred / grow, clamp(surge * 1.35 - 0.06, 0.0, 1.02), t);
    col += mix(bCol, bBright, 0.35) * lines * charge * 1.9 * (0.85 + 0.15 * sin(t * 6.0 + length(centred) * 3.0));
    if (whole < 1.05) {
      float warp = (fbm2(vec2(q.y * 5.0 - t * 1.6, float(k) * 3.1)) - 0.5) * 0.11;
      float slit = exp(-abs(q.x + warp) * (30.0 - charge * 13.0)) * smoothstep(0.82, 0.1, abs(q.y));
      float seed = exp(-length(q * vec2(1.5, 0.9)) * 4.4);
      col += mix(bCol, bBright, 0.62) * (slit * 2.7 + seed * 1.35) * charge * (0.72 + 0.28 * sin(t * 7.5 + float(k) * 2.0));
    }
  }

  if (open > 0.008) {
    // It slices open from top to bottom, widens into a full gateway, and its world swirls and then settles.
    float openH = smoothstep(0.0, 0.42, open);
    float openW = smoothstep(0.06, 0.88, open);
    vec2 scaled = vec2(vLocal.x / max(openW, 0.035), middle + (vLocal.y - middle) / max(openH, 0.06));
    float shape = gateShape(scaled, uSpring, apex, base, half_);
    float churn = fbm2(vec2(angle * 4.2 - t * 1.15 + float(k) * 1.7, shape * 5.0 - t * 0.85)) - 0.5;
    float churn2 = fbm2(vec2(angle * 8.5 + t * 1.65, shape * 7.0 + t * 0.6)) - 0.5;
    float warped = shape + churn * 0.085 + churn2 * 0.04;
    float inside = smoothstep(1.01, 0.945, warped);
    if (inside > 0.005) {
      float settle = 1.0 - smoothstep(0.35, 0.97, open);
      float away = length(q);
      float twist = settle * settle * 5.0 * max(0.0, 1.0 - away * 0.85);
      vec2 seen = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * q;
      seen *= 1.0 + settle * 0.063 * sin(away * 11.0 - t * 5.0);
      // Rings of disturbance running in from the rim.
      float nearRim = smoothstep(0.66, 1.0, warped);
      seen += normalize(q + vec2(0.0001)) * sin(warped * 46.0 - t * 7.5) * 0.011 * nearRim;
      seen += vec2(churn, churn2) * nearRim * nearRim * 0.12;
      // The plane beyond stays where it is while the camera moves past the gate.
      float off = dot(uEye.xy, bayAcross(k).xy);
      vec2 par = vec2(off, uEye.z - middle) / half_ * vec2(0.21, 0.08);
      vec3 plane = world(seen, par, t) * (k == 0 ? 0.9 : 1.06);
      // The rim bleeds its color over the view.
      float edge = max(0.0, 1.0 - warped);
      plane = mix(plane, mix(bCol, bBright, 0.45) * 1.7, exp(-edge * 11.0) * 0.55);
      plane += mix(bCol, bBright, 0.6) * settle * exp(-away * 3.0) * 2.0 * smoothstep(0.0, 0.5, open);
      float reveal = smoothstep(0.0, 0.3, open);
      col = mix(col, plane * reveal, inside);
      alpha = inside * min(1.0, reveal * 1.4);
    }
    float grown = smoothstep(0.0, 0.18, open);
    float flare = 1.0 + 0.8 * sin(open * PI);
    // The blazing edge.
    float core = exp(-abs(warped - 0.992) * 42.0);
    float halo = exp(-abs(warped - 1.025) * 11.0) * 0.42;
    float spark = powz(0.5 + 0.5 * sin(angle * 9.0 - t * 4.2 + churn * 7.0), 5.0) * core;
    col += (mix(bCol, bBright, 0.42) * (core * 2.5 + halo) + mix(bBright, vec3(1.0), 0.5) * spark * 2.4) * flare * grown;
    // Threads of power licking outward from the edge over the arch stones.
    float outside = smoothstep(0.985, 1.03, warped) * smoothstep(1.34, 1.05, warped);
    float thread = 1.0 - abs(fbm2(vec2(angle * 6.5 + t * 0.7 + float(k), warped * 9.0 - t * 2.6)) - 0.46) * 6.0;
    col += mix(bCol, bBright, 0.3) * powz(thread, 4.0) * outside * 1.7 * grown * flare;
    // Lightning leaping along the rim.
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float beat = floor(t * 9.0 + n * 3.7);
      float live = step(0.52, hash21(vec2(beat, n + float(k) * 5.0)));
      float where = hash21(vec2(beat + 3.0, n)) * TAU - PI;
      float span = smoothstep(0.75, 0.2, abs(atan(sin(angle - where), cos(angle - where))));
      float path = 1.075 + (vnoise(vec2(angle * 13.0 + beat * 7.0, n * 9.0)) - 0.5) * 0.2 + (vnoise(vec2(angle * 41.0 - beat, n)) - 0.5) * 0.06;
      col += mix(bBright, vec3(1.0), 0.45) * exp(-abs(shape - path) * 95.0) * span * live * 2.6 * grown;
    }
    // A wave of force runs out as it comes fully open (and runs back in as it closes).
    float surgeOut = clamp((open - 0.72) / 0.28, 0.0, 1.0);
    col += bBright * exp(-abs(shape - (1.0 + surgeOut * 0.34)) * 24.0) * sin(surgeOut * PI) * 1.6;
    // Sigils circling the open gate.
    float sigil = exp(-abs(shape - 1.215) * 64.0) * (0.35 + 0.65 * smoothstep(0.25, 0.8, sin(angle * 30.0 + t * 1.5)));
    col += bBright * sigil * 1.15 * open;
  }
  // Fade the sheet out toward its own edges.
  float rim = max(smoothstep(1.46, 1.24, whole), charge > 0.01 ? smoothstep(2.86, 2.78, length(centred) / (1.0 + 0.3 * smoothstep(0.1, 0.7, open))) : 0.0);
  outColor = vec4(col * rim, alpha * rim);
}
`;

/** One program for each color's portal, so each compiles by itself. */
export const PORTAL_SHADERS: readonly string[] = WORLDS.map(
  (world, bay) => `${HEAD}${CAMERA}
#define BAY ${bay}
${NOISE_GLSL}${SEGMENT_GLSL}${WORLD_COMMON}${world}${PORTAL_BODY}`,
);

/**
 * Light hanging in the dusty air, drawn small and soft: the glow round each fire as far as the sight line reaches, the shaft from the dome onto the
 * casting circle, a blade of colored light from each rose window, and the haze before each open portal, cut into rays by its pillars.
 */
export const VOLUME_FS = `${HEAD}${CAMERA}${NOISE_GLSL}${COLONNADE}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uDepth;
uniform vec4 uLamps[10];
uniform float uGate;

// All the light a point lamp scatters toward the eye along a sight line of length 'far'.
float gathered(vec3 rd, vec3 lamp, float far, float soft) {
  vec3 q = lamp - uEye;
  float b = dot(q, rd);
  float h = sqrt(max(dot(q, q) - b * b, soft * soft));
  return (atan((far - b) / h) - atan(-b / h)) / h;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 dir = uForward + uRight * ndc.x * uTan.x + vec3(0.0, 0.0, 1.0) * ((ndc.y - uShift) * uTan.y);
  float stretch = length(dir);
  vec3 rd = dir / stretch;
  float window = texture(uDepth, vUv).r * 2.0 - 1.0;
  float depth = (2.0 * 0.25 * 90.0) / ((90.0 + 0.25) - window * (90.0 - 0.25));
  float solid = depth * stretch;

  vec3 sum = vec3(0.0);
  for (int i = 0; i < 10; i++) {
    float beat = 1.0 + 0.13 * sin(uTime * 9.0 + float(i) * 3.0) + 0.07 * sin(uTime * 17.0 + float(i));
    sum += vec3(1.0, 0.43, 0.12) * uLamps[i].w * gathered(rd, uLamps[i].xyz, solid, 0.45) * 0.0072 * beat;
  }

  float near = 4.0;
  float far = min(solid, 33.0);
  if (far > near) {
    float stride = (far - near) / 22.0;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float energy = (uEnergy[0] + uEnergy[1] + uEnergy[2] + uEnergy[3] + uEnergy[4]) * 0.2;
    for (int i = 0; i < 22; i++) {
      vec3 p = uEye + rd * (near + (float(i) + jitter) * stride);
      float dust = vnoise(p.xy * 0.75 + vec2(p.z * 0.9 + uTime * 0.06, -uTime * 0.035));
      dust = 0.3 + 1.45 * dust * dust;
      float radial = length(p.xy);
      // The shaft that falls from the dome onto the casting circle.
      float spread = mix(5.0, 1.0, clamp(p.z / 16.0, 0.0, 1.0));
      float shaft = smoothstep(spread, spread * 0.25, radial) * smoothstep(0.2, 3.5, p.z) * smoothstep(15.0, 7.0, p.z);
      sum += vec3(1.0, 0.76, 0.48) * shaft * dust * 0.0036 * (0.9 + 0.6 * energy) * stride;
      if (radial > 7.2) {
        // Only the window of this bay can send its light here.
        int k = bayOf(p.xy);
        vec3 from = bayAhead(k) * 16.15 + vec3(0.0, 0.0, 8.85);
        vec3 to = bayAhead(k) * 7.9 + vec3(0.0, 0.0, 0.1);
        vec3 line = to - from;
        float s = clamp(dot(p - from, line) / dot(line, line), 0.0, 1.0);
        vec3 aside = p - from - line * s;
        float thick = mix(1.45, 2.3, s);
        float away = length(aside);
        if (away < thick && s > 0.02) {
          float beam = smoothstep(thick, thick * 0.15, away) * (1.0 - 0.72 * s);
          float blades = 0.4 + 1.1 * powz(vnoise(vec2(atan(aside.z, dot(aside, bayAcross(k))) * 5.5, uTime * 0.13 + float(k) * 7.0)), 2.0);
          sum += mix(sideColor(k), sideBright(k), 0.1) * beam * blades * dust * 0.0135 * (0.65 + 1.0 * uEnergy[k]) * (0.55 + 0.45 * uFocus[k]) * stride;
        }
      }
      for (int k = 0; k < 5; k++) {
        if (uPortal[k] < 0.02) continue;
        vec3 lamp = bayAhead(k) * (uGate - 0.8) + vec3(0.0, 0.0, 3.2);
        vec3 toward = lamp - p;
        float d2 = dot(toward, toward);
        if (d2 > 120.0) continue;
        float through = pillarShadow(p.xy, lamp.xy, k) * smoothstep(120.0, 60.0, d2);
        sum += mix(sideColor(k), sideBright(k), 0.2) * uPortal[k] * portalPower(k) * through * dust * (0.0088 / (1.0 + d2 * 0.11)) * stride;
      }
    }
  }
  outColor = vec4(min(sum, vec3(6.0)), 1.0);
}
`;

/** Camera-facing lights: flames, glows, beams, sparks, motes, each pillar's own motes, and the lightning to the keystones. One quad each. */
export const SPRITE_VS = `${HEAD}${CAMERA}
layout(location = 0) in vec4 aPlace;    // xyz, kind
layout(location = 1) in vec4 aShape;    // width, height, seed, color of magic
uniform vec4 uGateShape;                // radius, half width, bottom, top
out vec2 vUv;
flat out int vKind;
flat out int vSec;
flat out float vSeed;
flat out float vLife;

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vKind = int(aPlace.w + 0.5);
  vSec = int(aShape.w + 0.5);
  vSeed = aShape.z;
  vLife = 0.0;
  vec3 p = aPlace.xyz;
  float width = aShape.x;
  float height = aShape.y;
  float seed = aShape.z;
  vUv = corner * 2.0 - 1.0;
  if (vKind == 3) {
    // Sparks rising from a brazier, again and again.
    float life = fract(uTime * (0.16 + 0.2 * fract(seed * 7.13)) + seed);
    p += vec3(sin(seed * 91.0 + life * 7.0) * 0.42 * life, cos(seed * 47.0 + life * 5.0) * 0.42 * life, life * (1.4 + 3.2 * fract(seed * 3.7)));
    width = height = aShape.x * (1.0 - life);
    vLife = life;
  } else if (vKind == 4) {
    // Motes of mana drifting round the hall.
    float turn = uTime * (0.008 + 0.02 * fract(seed * 5.3)) * (fract(seed * 11.0) > 0.5 ? 1.0 : -1.0);
    p = vec3(p.x * cos(turn) - p.y * sin(turn), p.x * sin(turn) + p.y * cos(turn), 0.4 + mod(p.z + uTime * (0.06 + 0.14 * fract(seed * 3.1)), 8.6));
    vSec = bayOf(p.xy);
  } else if (vKind == 5) {
    // A pillar of mana standing on a gem of the casting circle while its portal is open.
    height *= uPortal[vSec];
    p.z += height * 0.5;
  } else if (vKind == 6) {
    // Stardust spiralling into an open portal.
    float life = fract(uTime * (0.16 + 0.17 * fract(seed * 7.7)) + seed);
    float turn = seed * TAU * 13.0 + life * (4.5 + 2.5 * fract(seed * 3.3));
    float reach = mix(5.2, 0.2, pow(life, 1.4)) * (0.5 + 0.7 * fract(seed * 5.1));
    float middle = (uGateShape.z + uGateShape.w) * 0.5;
    p = bayAhead(vSec) * (uGateShape.x - 0.6 - (1.0 - life) * (2.4 + 2.4 * fract(seed * 9.9)))
      + bayAcross(vSec) * cos(turn) * reach + vec3(0.0, 0.0, max(0.15, middle + sin(turn) * reach * 0.8));
    width = height = aShape.x * (0.6 + life);
    vLife = life;
  } else if (vKind == 7) {
    // Each pillar's own motes: gilt light, bubbles, shadows, embers or fireflies.
    float s2 = fract(seed * 7.31);
    float s3 = fract(seed * 13.77);
    float around = seed * TAU * 9.0;
    float up = 0.5;
    float off = 0.9;
    float life = 0.5;
    if (vSec == 0) {
      life = fract(uTime * (0.045 + 0.03 * s2) + seed);
      around += uTime * 0.38 + life * 4.0;
      off = 0.86 + 0.3 * s3;
      up = 0.5 + life * 7.2;
    } else if (vSec == 1) {
      life = fract(uTime * (0.06 + 0.05 * s2) + seed);
      around += sin(uTime * 0.9 + seed * 9.0) * 0.35;
      off = 0.74 + 0.45 * s3;
      up = 0.3 + life * 6.8;
    } else if (vSec == 2) {
      life = fract(uTime * (0.05 + 0.03 * s2) + seed);
      around -= uTime * (0.3 + 0.5 * s3);
      off = 0.95 + 0.4 * sin(uTime * 0.7 + seed * 20.0) * s3;
      up = 0.35 + 5.4 * s2 + 0.9 * life;
      width = height = 0.3 + 0.26 * s3;
    } else if (vSec == 3) {
      life = fract(uTime * (0.17 + 0.2 * s2) + seed);
      around += sin(uTime * 2.3 + seed * 40.0) * 0.3;
      off = 0.72 + 0.5 * s3 + life * 0.35;
      up = 0.25 + life * life * 5.8;
    } else {
      life = fract(uTime * (0.04 + 0.02 * s2) + seed);
      around += sin(uTime * 0.6 + seed * 30.0) * 1.3;
      off = 0.95 + 0.55 * sin(uTime * 0.8 + seed * 13.0) * s3;
      up = 0.6 + 5.6 * s2 + 0.45 * sin(uTime * 1.1 + seed * 17.0);
    }
    p = vec3(aPlace.xy + vec2(sin(around), cos(around)) * off, up);
    vLife = life;
  }
  if (vKind == 8) {
    // Lightning from an obelisk's point to the keystone of its gate: a ribbon turned toward the eye.
    float side = seed < 0.5 ? -1.0 : 1.0;
    vec3 from = bayAhead(vSec) * (uGateShape.x - 1.2) + bayAcross(vSec) * side * (uGateShape.y + 0.16) + vec3(0.0, 0.0, 3.86);
    vec3 to = bayAhead(vSec) * (uGateShape.x - 0.62) + vec3(0.0, 0.0, uGateShape.w + 0.4);
    float along = vUv.x * 0.5 + 0.5;
    vec3 mid = mix(from, to, along) + vec3(0.0, 0.0, sin(along * PI) * 0.45);
    vec3 across = normalize(cross(to - from, mid - vec3(uEye.xy, uEye.z * uMirror)));
    p = mid + across * vUv.y * 0.55;
  } else {
    p += uRight * (vUv.x * width * 0.5) + vec3(0.0, 0.0, vUv.y * height * 0.5);
  }
  gl_Position = toClip(p);
}
`;

export const SPRITE_FS = `${HEAD}${CAMERA}${NOISE_GLSL}
in vec2 vUv;
flat in int vKind;
flat in int vSec;
flat in float vSeed;
flat in float vLife;
out vec4 outColor;
void main() {
  vec3 col = vec3(0.0);
  float d = length(vUv);
  if (vKind == 0) {
    // A flame: a teardrop pulled about by rising noise.
    vec2 p = vec2(vUv.x, vUv.y * 0.5 + 0.5);
    float rise = uTime * (2.1 + vSeed);
    float n = fbm2(vec2(p.x * 2.6 + vSeed * 17.0, p.y * 3.1 - rise)) - 0.45;
    float n2 = vnoise(vec2(p.x * 6.0 - vSeed * 9.0, p.y * 7.0 - rise * 2.1)) - 0.5;
    float x = p.x + (n * 0.75 + n2 * 0.22) * p.y;
    float width = 0.62 * pow(max(0.0, 1.0 - p.y), 0.72) * smoothstep(0.0, 0.2, p.y + 0.04);
    float body = smoothstep(width, width * 0.2, abs(x)) * smoothstep(1.0, 0.55, p.y + n * 0.55);
    float heart = smoothstep(width * 0.65, 0.0, abs(x)) * smoothstep(0.62, 0.05, p.y);
    col = vec3(1.0, 0.23, 0.015) * body * 2.2 + vec3(1.0, 0.52, 0.08) * body * body * 2.0 + vec3(1.0, 0.86, 0.45) * heart * body * 4.2;
    col += vec3(0.1, 0.22, 0.9) * body * smoothstep(0.2, 0.03, p.y) * 0.8;
  } else if (vKind == 1) {
    // The close warm halo round a candle, lantern or open tome.
    float beat = 0.86 + 0.09 * sin(uTime * 9.1 + vSeed * 31.0) + 0.05 * sin(uTime * 15.7 + vSeed * 7.0);
    col = vec3(1.0, 0.42, 0.1) * (exp(-d * d * 8.0) * 0.4 + exp(-d * d * 2.4) * 0.07) * beat * smoothstep(1.0, 0.7, d);
  } else if (vKind == 3) {
    col = vec3(1.0, 0.55, 0.16) * exp(-d * d * 5.0) * 3.2 * (1.0 - vLife);
  } else if (vKind == 4) {
    float twinkle = 0.5 + 0.5 * sin(uTime * (0.9 + fract(vSeed * 13.0)) + vSeed * 60.0);
    vec3 tint = mix(vec3(1.0, 0.76, 0.4), sideColor(vSec), step(0.45, fract(vSeed * 29.0)));
    col = tint * exp(-d * d * 6.0) * (0.3 + 1.0 * twinkle) * (0.55 + 0.75 * uEnergy[vSec]);
  } else if (vKind == 5) {
    float across = exp(-vUv.x * vUv.x * 7.0);
    float fade = powz(0.5 - vUv.y * 0.5, 1.4);
    float rings = 0.7 + 0.3 * sin(vUv.y * 24.0 - uTime * 7.0);
    float strands = 0.65 + 0.7 * vnoise(vec2(vUv.x * 7.0 + vSeed * 9.0, vUv.y * 3.0 - uTime * 2.4));
    col = mix(sideColor(vSec), sideBright(vSec), 0.35) * across * fade * rings * strands * uPortal[vSec] * 0.72;
  } else if (vKind == 6) {
    float show = uPortal[vSec] * smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.82, vLife);
    col = mix(sideColor(vSec), sideBright(vSec), 0.4 + 0.5 * vLife) * exp(-d * d * 5.5) * show * 2.6;
  } else if (vKind == 7) {
    float show = smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.85, vLife);
    float power = (0.4 + 1.1 * uEnergy[vSec]) * (0.55 + 0.45 * uFocus[vSec]);
    if (vSec == 0) {
      float star = exp(-d * d * 9.0) + exp(-abs(vUv.x) * 16.0 - abs(vUv.y) * 3.2) + exp(-abs(vUv.y) * 16.0 - abs(vUv.x) * 3.2);
      col = vec3(1.0, 0.84, 0.46) * star * (0.5 + 0.5 * sin(uTime * 3.0 + vSeed * 50.0)) * 1.1;
    } else if (vSec == 1) {
      col = vec3(0.3, 0.82, 1.0) * (exp(-abs(d - 0.62) * 13.0) * 0.75 + exp(-length(vUv - vec2(-0.25, 0.3)) * 9.0) * 1.4);
    } else if (vSec == 2) {
      float wisp = fbm2(vUv * 2.4 + vec2(vSeed * 17.0, -uTime * 0.6));
      col = vec3(0.4, 0.08, 0.72) * smoothstep(1.0, 0.15, d) * smoothstep(0.42, 0.75, wisp) * 0.72;
    } else if (vSec == 3) {
      col = mix(vec3(1.0, 0.6, 0.12), vec3(1.0, 0.14, 0.01), vLife) * exp(-d * d * 5.0) * 2.8;
    } else {
      float blink = powz(0.5 + 0.5 * sin(uTime * (2.0 + fract(vSeed * 5.0) * 2.0) + vSeed * 40.0), 3.0);
      col = vec3(0.55, 1.0, 0.25) * (exp(-d * d * 12.0) * 2.4 + exp(-d * d * 2.5) * 0.2) * (0.25 + 0.75 * blink);
    }
    col *= show * power;
  } else if (vKind == 8) {
    float along = vUv.x * 0.5 + 0.5;
    float across = vUv.y * 0.55;
    float bow = sin(along * PI);
    float beat = floor(uTime * 12.0 + vSeed * 5.0);
    float jag = (vnoise(vec2(along * 8.0 - uTime * 6.0, beat * 3.7 + vSeed * 13.0)) - 0.5) * 0.5 * bow
      + (vnoise(vec2(along * 27.0 + uTime * 11.0, beat + float(vSec))) - 0.5) * 0.14 * bow;
    float away = abs(across - jag);
    float strength = clamp(uSurge[vSec] * 1.25 - 0.15, 0.0, 1.0) * (1.0 - 0.72 * smoothstep(0.2, 0.9, uPortal[vSec])) + uPortal[vSec] * 0.18;
    float flicker = 0.65 + 0.35 * sin(uTime * 31.0 + vSeed * 50.0);
    col = (mix(sideColor(vSec), sideBright(vSec), 0.6) * exp(-away * 62.0) * 3.0 + sideColor(vSec) * exp(-away * 13.0) * 0.55)
      * strength * flicker * smoothstep(0.0, 0.05, along) * smoothstep(1.0, 0.95, along) * smoothstep(0.55, 0.4, abs(across));
  }
  outColor = vec4(col, 0.0);
}
`;

/** One triangle over the whole target. */
export const SCREEN_VS = `${HEAD}
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

/** Bloom, first half: each step down keeps what is bright and softens it. */
export const DOWN_FS = `${HEAD}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uThreshold;
void main() {
  vec3 sum = texture(uSource, vUv).rgb * 4.0;
  sum += texture(uSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  sum += texture(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  sum += texture(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  sum += texture(uSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  sum /= 8.0;
  if (any(isnan(sum)) || any(isinf(sum))) sum = vec3(0.0);
  if (uThreshold > 0.0) {
    float peak = max(sum.r, max(sum.g, sum.b));
    sum *= max(peak - uThreshold, 0.0) / max(peak, 0.0001);
  }
  outColor = vec4(min(sum, vec3(40.0)), 1.0);
}
`;

/** Bloom, second half: each step up spreads the smaller picture and adds it to the larger one. */
export const UP_FS = `${HEAD}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource;
uniform vec2 uTexel;
void main() {
  vec3 sum = texture(uSource, vUv).rgb * 4.0;
  sum += texture(uSource, vUv + uTexel * vec2(-1.0, 0.0)).rgb * 2.0;
  sum += texture(uSource, vUv + uTexel * vec2(1.0, 0.0)).rgb * 2.0;
  sum += texture(uSource, vUv + uTexel * vec2(0.0, -1.0)).rgb * 2.0;
  sum += texture(uSource, vUv + uTexel * vec2(0.0, 1.0)).rgb * 2.0;
  sum += texture(uSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  sum += texture(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  sum += texture(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  sum += texture(uSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  outColor = vec4(sum / 16.0, 1.0);
}
`;

/**
 * The finished picture: the light in the air and the bloom added, the bright range folded to the screen as the still render's film curve does, cool
 * shadows against warm highlights, and a soft vignette.
 */
export const COMPOSE_FS = `${HEAD}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uAir;
uniform vec2 uAirTexel;
uniform float uExposure;

vec3 filmCurve(vec3 x) {
  const mat3 into = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 back = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312639708, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  x = into * x;
  x = clamp(log2(max(x, vec3(1e-9))), -12.47393, 4.026069);
  x = (x + 12.47393) / 16.499999;
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  // A little more contrast and color than the plain curve.
  x = pow(max(x, vec3(0.0)), vec3(1.13));
  float grey = dot(x, vec3(0.2126, 0.7152, 0.0722));
  x = grey + (x - grey) * 1.2;
  return clamp(back * x, 0.0, 1.0);
}

void main() {
  vec3 air = vec3(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      air += texture(uAir, vUv + uAirTexel * vec2(float(x), float(y)) * 1.1).rgb * (x == 0 && y == 0 ? 0.25 : (x == 0 || y == 0 ? 0.125 : 0.0625));
    }
  }
  vec3 col = texture(uScene, vUv).rgb + air + texture(uBloom, vUv).rgb * 0.21;
  col = filmCurve(col * uExposure);
  // Shadows lean cool and lamplit highlights warm.
  float tone = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col += vec3(-0.003, 0.0005, 0.013) * (1.0 - smoothstep(0.0, 0.32, tone));
  col *= mix(vec3(1.0), vec3(1.04, 1.0, 0.95), smoothstep(0.28, 0.85, tone));
  float edge = length((vUv - 0.5) * vec2(1.22, 1.08));
  col *= mix(1.0, 0.66, smoothstep(0.36, 0.86, edge));
  // A breath of noise keeps the dark gradients from banding.
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}
`;
