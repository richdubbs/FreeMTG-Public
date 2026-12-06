/**
 * The five planes seen through the Sanctum's portals, one GLSL body for each color of magic (white, blue, black, red, green). Each defines
 * `vec3 world(vec2 q, vec2 par, float t)`: `q` is the point in the gate (x -1..1 across, y about -0.81..0.81 up, both in half widths), `par` how far
 * the camera stands off the gate's axis, and `t` the time. Every plane is built in layers at their own depths (`q - par * depth`: 0 at the gate, 1 at
 * the sky), so the land beyond shifts against the gate as the room turns, like a view through a window. Colors are in linear light and may exceed 1.
 */

/** Shapes the planes are drawn with (they come after the noise of NOISE_GLSL and `segDist` of SEGMENT_GLSL). */
export const WORLD_COMMON = `
float fbm5(vec2 p) {
  mat2 turn = mat2(0.80, 0.60, -0.60, 0.80);
  float sum = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    sum += amp * vnoise(p);
    p = turn * p * 2.03 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return sum * 1.04;
}

float fill(float d) {
  return smoothstep(0.004, -0.004, d);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// A limb from a to b, ra thick at a and rb at b.
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float oval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}

float triangle(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 d0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 d1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 d2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(d0, d0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(d1, d1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(d2, d2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}

// The height of a pointed tower or a dome at x, or far below where there is none.
float spire(float x, float centre, float width, float body, float roof) {
  float d = abs(x - centre);
  return d < width ? body + roof * pow(1.0 - d / width, 1.3) : -9.0;
}

float dome(float x, float centre, float radius, float base) {
  float d = x - centre;
  return abs(d) < radius ? base + sqrt(radius * radius - d * d) * 1.15 : -9.0;
}

// How near a point is to the border between two cells (0 on a border): cracks, scales, the crust of lava.
float cellEdge(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float first = 8.0;
  float second = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 r = o + vec2(hash21(i + o), hash21(i + o + 19.19)) - f;
      float d = dot(r, r);
      if (d < first) {
        second = first;
        first = d;
      } else if (d < second) {
        second = d;
      }
    }
  }
  return sqrt(second) - sqrt(first);
}
`;

/** White: a golden sky city above a sea of cloud, under a great turning wheel of light. */
const RADIANT_CITY = `
vec3 world(vec2 q, vec2 par, float t) {
  vec2 s = q - par;
  vec3 col = mix(vec3(1.30, 0.72, 0.34), vec3(0.74, 0.42, 0.44), smoothstep(-0.2, 0.22, s.y));
  col = mix(col, vec3(0.10, 0.22, 0.52), smoothstep(0.16, 0.86, s.y));

  vec2 sun = s - vec2(0.02, 0.27);
  float d = length(sun);
  float ang = atan(sun.y, sun.x);
  float rays = pow(vnoise(vec2(ang * 9.0, t * 0.12)), 3.0) + 0.6 * pow(vnoise(vec2(ang * 23.0 - t * 0.2, 3.0)), 4.0);
  col += vec3(1.45, 1.08, 0.62) * rays * exp(-d * 1.8) * 1.05;
  col += vec3(3.0, 2.35, 1.5) * smoothstep(0.1, 0.082, d) + vec3(1.35, 0.88, 0.42) * exp(-d * 5.5);
  // The wheel: rings of light turning against each other, set with eyes and blades.
  float teeth = step(0.55, fract((ang / TAU + t * 0.018) * 36.0));
  col += vec3(2.0, 1.5, 0.75) * (smoothstep(0.011, 0.002, abs(d - 0.19)) + smoothstep(0.026, 0.0, abs(d - 0.214)) * teeth * 0.65);
  col += vec3(1.5, 1.1, 0.6) * smoothstep(0.007, 0.001, abs(d - 0.318));
  float twelfth = (fract((ang / TAU - t * 0.011) * 12.0) - 0.5) * TAU / 12.0;
  vec2 stud = vec2(d - 0.318, twelfth * 0.318);
  col += vec3(2.4, 2.0, 1.2) * smoothstep(0.024, 0.012, length(stud * vec2(1.0, 0.72)));
  col = mix(col, vec3(0.2, 0.42, 0.9), smoothstep(0.008, 0.004, length(stud * vec2(1.4, 1.0))));
  float blade = smoothstep(-0.001, 0.004, 0.013 * (1.0 - smoothstep(0.33, 0.47, d)) - abs(twelfth * d)) * step(0.335, d) * step(d, 0.47);
  col += vec3(1.7, 1.2, 0.55) * blade;
  col += vec3(1.1, 0.85, 0.5) * smoothstep(0.004, 0.0, abs(d - 0.255 - 0.012 * sin(ang * 6.0 + t * 0.7)));

  // Banks of cloud, bright on the side that faces the sun.
  vec2 c = q - par * 0.82;
  float body = fbm5(vec2(c.x * 2.1 + t * 0.018, c.y * 4.4));
  float above = fbm5(vec2(c.x * 2.1 + t * 0.018, (c.y + 0.05) * 4.4));
  float bank = smoothstep(0.48, 0.7, body) * smoothstep(0.55, 0.0, c.y) * smoothstep(-0.38, -0.08, c.y);
  col = mix(col, mix(vec3(0.62, 0.34, 0.40), vec3(1.75, 1.36, 0.96), clamp((body - above) * 6.0 + 0.45, 0.0, 1.0)), bank * 0.92);

  // The city on the clouds: ivory towers, gilt domes and lit windows.
  vec2 k = q - par * 0.6;
  float top = -0.36 + 0.025 * vnoise(vec2(k.x * 14.0, 2.0));
  top = max(top, spire(k.x, -0.64, 0.035, -0.16, 0.2));
  top = max(top, dome(k.x, -0.5, 0.085, -0.27));
  top = max(top, spire(k.x, -0.4, 0.028, -0.1, 0.17));
  top = max(top, spire(k.x, -0.31, 0.05, -0.24, 0.1));
  top = max(top, dome(k.x, -0.2, 0.06, -0.3));
  top = max(top, spire(k.x, 0.02, 0.055, -0.16, 0.12));
  top = max(top, spire(k.x, 0.02, 0.014, -0.06, 0.15));
  top = max(top, dome(k.x, 0.26, 0.1, -0.28));
  top = max(top, spire(k.x, 0.26, 0.012, -0.16, 0.14));
  top = max(top, spire(k.x, 0.43, 0.032, -0.09, 0.21));
  top = max(top, spire(k.x, 0.53, 0.022, -0.2, 0.16));
  top = max(top, dome(k.x, 0.68, 0.07, -0.3));
  top = max(top, spire(k.x, 0.82, 0.03, -0.18, 0.15));
  top = max(top, spire(k.x, -0.82, 0.045, -0.22, 0.16));
  if (k.y < top) {
    vec3 ivory = mix(vec3(0.42, 0.24, 0.24), vec3(1.3, 0.96, 0.66), smoothstep(-0.42, top, k.y));
    ivory *= 0.78 + 0.34 * step(0.5, fract(k.x * 38.0));
    vec2 cell = vec2(k.x * 90.0, k.y * 46.0);
    ivory += vec3(2.6, 1.7, 0.55) * step(0.84, hash21(floor(cell))) * step(abs(fract(cell.x) - 0.5), 0.18) * step(abs(fract(cell.y) - 0.5), 0.34) * step(k.y, top - 0.02);
    col = ivory + vec3(2.1, 1.45, 0.7) * exp(-(top - k.y) * 90.0);
  }

  // The cloud sea rolling at its feet.
  vec2 m = q - par * 0.44;
  float swell = -0.3 + 0.1 * fbm5(vec2(m.x * 2.8 - t * 0.032, 1.3)) - 0.03;
  if (m.y < swell + 0.02) {
    float billow = fbm5(vec2(m.x * 4.2 - t * 0.032, m.y * 9.0 + t * 0.012));
    vec3 sea = mix(vec3(0.52, 0.30, 0.38), vec3(1.65, 1.22, 0.84), smoothstep(0.34, 0.74, billow));
    sea += vec3(1.7, 1.2, 0.62) * exp(-max(swell - m.y, 0.0) * 40.0) * 0.8;
    col = mix(col, sea, smoothstep(swell + 0.02, swell - 0.012, m.y));
  }

  // A marble stair climbing out of the gate toward the city.
  vec2 b = q - par * 0.18;
  float half_ = mix(0.34, 0.03, smoothstep(-0.86, -0.26, b.y));
  if (b.y < -0.27 && abs(b.x) < half_) {
    float tread = fract(pow(max(0.0, -0.25 - b.y), 0.62) * 19.0);
    vec3 marble = mix(vec3(1.6, 1.34, 1.0), vec3(0.66, 0.46, 0.34), smoothstep(0.05, 0.42, tread));
    marble += vec3(2.2, 1.55, 0.65) * smoothstep(0.022, 0.004, half_ - abs(b.x));
    col = marble * (0.9 + 0.2 * fbm2(vec2(b.x * 22.0, b.y * 22.0)));
  }

  // Feathers coming down.
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    vec2 at = vec2(sin(t * 0.33 + n * 2.4) * 0.17 + (n - 2.5) * 0.31, 0.95 - fract(t * 0.042 + n * 0.211) * 1.95);
    vec2 p = q - par * 0.06 - at;
    float a = sin(t * 0.9 + n * 1.7) * 0.9;
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    col = mix(col, vec3(2.3, 2.1, 1.75), fill(oval(p, vec2(0.052, 0.012 + 0.003 * sin(p.x * 230.0)))) * 0.9);
    col = mix(col, vec3(1.0, 0.7, 0.34), fill(limb(p, vec2(-0.07, 0.0), vec2(0.045, 0.0), 0.0015, 0.001)));
  }
  return col;
}
`;

/** Blue: a leviathan swimming through a night sky above an endless sea, between floating islands. */
const DROWNED_SKY = `
vec3 world(vec2 q, vec2 par, float t) {
  vec2 s = q - par;
  vec3 col = mix(vec3(0.05, 0.38, 0.60), vec3(0.012, 0.062, 0.21), smoothstep(-0.28, 0.34, s.y));
  col = mix(col, vec3(0.003, 0.01, 0.052), smoothstep(0.3, 0.86, s.y));
  vec2 g = s * 34.0;
  float hs = hash21(floor(g));
  col += vec3(0.8, 1.0, 1.35) * step(0.953, hs) * exp(-dot(fract(g) - 0.5, fract(g) - 0.5) * 26.0) * (0.7 + 0.7 * sin(t * 2.0 + hs * 50.0));

  // A ringed world low in the sky, and its small moon.
  vec2 pl = s - vec2(-0.47, 0.43);
  float pr = length(pl);
  vec2 tilted = mat2(0.94, 0.34, -0.34, 0.94) * pl;
  float orbit = length(tilted * vec2(1.0, 3.7));
  if (pr < 0.185) {
    float day = smoothstep(-0.16, 0.18, dot(pl, vec2(-0.62, 0.52)));
    float bands = fbm5(vec2(tilted.y * 28.0, tilted.x * 3.0));
    col = mix(vec3(0.012, 0.05, 0.14), vec3(0.28, 0.76, 1.2), day * (0.55 + 0.75 * bands));
  }
  col += vec3(0.32, 0.7, 1.15) * exp(-max(pr - 0.185, 0.0) * 22.0) * 0.32 * step(0.185, pr);
  float ringBand = smoothstep(0.08, 0.02, abs(orbit - 0.33)) * (0.55 + 0.45 * sin(orbit * 140.0));
  col = mix(col, vec3(0.7, 0.98, 1.35), ringBand * (1.0 - step(0.0, tilted.y) * step(pr, 0.185)) * 0.72);
  float moon = length(s - vec2(0.52, 0.5));
  col += vec3(1.7, 2.1, 2.4) * smoothstep(0.062, 0.05, moon) + vec3(0.28, 0.55, 0.85) * exp(-moon * 7.0);

  // Curtains of aurora.
  vec2 a = q - par * 0.86;
  float fold = a.x * 3.4 + sin(a.x * 2.2 + t * 0.2) * 1.3 + fbm5(vec2(a.x * 2.0, t * 0.05)) * 2.2;
  float curtain = pow(max(0.0, 0.5 + 0.5 * sin(fold * 3.0 + t * 0.35)), 3.0) * smoothstep(0.04, 0.27, a.y) * smoothstep(0.82, 0.3, a.y);
  col += mix(vec3(0.04, 0.95, 0.66), vec3(0.34, 0.36, 1.15), smoothstep(0.18, 0.6, a.y)) * curtain * (0.55 + 0.55 * vnoise(vec2(a.x * 48.0, a.y * 3.0 - t * 0.4))) * 0.95;

  // Floating islands, spired and wooded, pouring their waters down.
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 p = q - par * (0.55 - n * 0.1) - vec2(i == 0 ? -0.58 : 0.6, (i == 0 ? -0.02 : -0.07) + 0.022 * sin(t * 0.6 + n * 2.0));
    float width = i == 0 ? 0.28 : 0.23;
    float rock = fbm5(vec2(p.x * 14.0 + n * 7.0, 2.0));
    float under = -0.21 * pow(max(0.0, 1.0 - abs(p.x) / width), 1.3) * (0.55 + 0.9 * rock);
    float deck = 0.02 + 0.02 * vnoise(vec2(p.x * 30.0, n));
    float land = step(abs(p.x), width) * step(under, p.y) * step(p.y, deck);
    float crest = deck + 0.075 * pow(vnoise(vec2(p.x * 40.0 + n * 3.0, 5.0)), 2.0) * step(abs(p.x), width * 0.86);
    crest = max(crest, spire(p.x, -0.035, 0.024, 0.1, 0.09));
    crest = max(crest, spire(p.x, 0.045, 0.015, 0.06, 0.07));
    float woods = step(p.y, crest) * step(deck - 0.001, p.y) * step(abs(p.x), width);
    vec3 stone = mix(vec3(0.008, 0.03, 0.075), vec3(0.075, 0.2, 0.33), smoothstep(-0.15, 0.03, p.y));
    stone += vec3(0.2, 1.2, 1.7) * smoothstep(-0.07, -0.2, p.y) * pow(vnoise(vec2(p.x * 62.0, p.y * 40.0)), 3.0) * 1.9;
    col = mix(col, stone, land);
    col = mix(col, vec3(0.022, 0.1, 0.18) + vec3(0.6, 1.4, 1.8) * step(0.94, hash21(floor(p * 90.0))), woods);
    float fx = p.x - (i == 0 ? 0.13 : -0.11) - 0.006 * sin(p.y * 30.0 - t * 5.0);
    float cascade = exp(-fx * fx * 2400.0) * step(p.y, 0.012) * smoothstep(-0.66, -0.2, p.y);
    col += vec3(0.6, 1.4, 1.75) * cascade * (0.4 + 0.7 * vnoise(vec2(fx * 80.0, p.y * 24.0 + t * 4.5)));
  }

  // The leviathan, swimming slowly across the sky with its lights along its flank. It keeps the Sanctum's 52 second cycle, so that it crosses the
  // gate every time the portal stands open.
  vec2 w = q - par * 0.4;
  float along = (mod(t, 52.0) - 36.6) * 0.11;
  vec2 lp = (w - vec2(-along, 0.12 + 0.04 * sin(t * 0.45))) / 1.18;
  lp.y -= 0.04 * sin(lp.x * 6.5 + t * 1.5) * smoothstep(-0.06, 0.36, lp.x);
  float hull = limb(lp, vec2(-0.2, 0.0), vec2(0.02, 0.014), 0.074, 0.086);
  hull = smin(hull, limb(lp, vec2(0.02, 0.014), vec2(0.37, -0.004), 0.086, 0.011), 0.03);
  hull = smin(hull, limb(lp, vec2(-0.2, 0.0), vec2(-0.31, -0.014), 0.074, 0.034), 0.03);
  float tail = min(triangle(lp, vec2(0.34, 0.0), vec2(0.49, 0.092), vec2(0.405, 0.002)), triangle(lp, vec2(0.34, 0.0), vec2(0.48, -0.075), vec2(0.405, -0.002)));
  float stroke = 0.045 * sin(t * 1.25);
  float fin = triangle(lp, vec2(-0.12, -0.035), vec2(0.075, -0.2 + stroke), vec2(-0.015, -0.028));
  float ridge = triangle(lp, vec2(0.06, 0.07), vec2(0.17, 0.115), vec2(0.15, 0.052));
  float whale = min(min(smin(hull, tail, 0.022), fin), ridge);
  vec3 hide = mix(vec3(0.006, 0.028, 0.072), vec3(0.055, 0.22, 0.42), smoothstep(-0.05, 0.085, lp.y));
  hide += vec3(0.1, 0.4, 0.6) * step(lp.y, -0.022) * pow(max(0.0, 0.5 + 0.5 * sin(lp.y * 430.0 + lp.x * 30.0)), 4.0) * 0.55;
  vec2 lantern = vec2(lp.x * 30.0, (lp.y + 0.006 - 0.012 * sin(lp.x * 17.0)) * 30.0);
  hide += vec3(0.5, 1.9, 2.4) * step(abs(lp.y - 0.012 * sin(lp.x * 17.0)), 0.018) * exp(-dot(fract(lantern) - 0.5, fract(lantern) - 0.5) * 26.0) * (0.65 + 0.35 * sin(t * 2.4 - lp.x * 24.0));
  col = mix(col, hide, fill(whale));
  col += vec3(0.24, 0.85, 1.2) * exp(-abs(whale) * 90.0) * 0.6;
  col += vec3(2.2, 2.8, 3.0) * smoothstep(0.012, 0.006, length(lp - vec2(-0.218, 0.004)));

  // The sea, with the moon's path across it.
  vec2 o = q - par * 0.34;
  if (o.y < -0.28) {
    float depth = clamp((-0.28 - o.y) / 0.53, 0.0, 1.0);
    float zz = 1.0 / (depth + 0.065);
    float wave = vnoise(vec2(o.x * zz * 3.0 + t * 0.25, zz * 2.6 - t * 0.5)) + 0.5 * vnoise(vec2(o.x * zz * 7.0 - t * 0.3, zz * 6.0 - t * 0.9));
    vec3 sea = mix(vec3(0.045, 0.28, 0.5), vec3(0.003, 0.026, 0.085), smoothstep(0.0, 0.62, depth));
    sea += vec3(1.2, 2.1, 2.5) * exp(-abs(o.x - 0.36) * 4.6) * smoothstep(0.84, 1.24, wave) + vec3(0.035, 0.16, 0.28) * smoothstep(0.6, 1.1, wave);
    sea += vec3(0.2, 0.7, 1.0) * exp(-depth * 24.0);
    col = mix(col, sea, smoothstep(-0.28, -0.29, o.y));
  }

  // Lantern jellies drifting up past the gate.
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    float rise = fract(t * 0.033 + n * 0.27);
    vec2 p = q - par * 0.08 - vec2((n - 1.5) * 0.46 + 0.08 * sin(t * 0.5 + n * 3.0), -0.98 + rise * 1.95);
    float size = 0.044 + 0.024 * fract(n * 0.37);
    float pump = 1.0 + 0.17 * sin(t * 3.0 + n * 2.0);
    float cap = max(oval(p, vec2(size * pump, size * 0.88 / pump)), -p.y);
    col += vec3(0.24, 0.9, 1.25) * exp(-length(p) * 27.0) * 0.36;
    col = mix(col, vec3(0.3, 1.05, 1.55), fill(cap) * 0.55);
    col += vec3(1.2, 2.2, 2.6) * exp(-abs(cap) * 240.0) * 0.55;
    for (int j = -2; j <= 2; j++) {
      float m = float(j);
      float x = p.x - m * size * 0.36 - 0.012 * sin(p.y * 60.0 - t * 4.0 + m * 2.0);
      col += vec3(0.45, 1.35, 1.8) * exp(-x * x * 80000.0) * step(p.y, 0.0) * smoothstep(-size * 3.5, -size * 0.2, p.y) * 0.8;
    }
  }
  return col;
}
`;

/** Black: ravens circling a total eclipse above a city of tombs, with spirits rising from the mire. */
const ECLIPSE_NECROPOLIS = `
float barren(vec2 p, float h) {
  float d = limb(p, vec2(0.0, 0.0), vec2(0.025, h * 0.5), 0.026, 0.016);
  d = min(d, limb(p, vec2(0.025, h * 0.5), vec2(-0.005, h * 0.86), 0.016, 0.006));
  d = min(d, limb(p, vec2(0.016, h * 0.36), vec2(0.17, h * 0.62), 0.012, 0.004));
  d = min(d, limb(p, vec2(0.17, h * 0.62), vec2(0.18, h * 0.82), 0.004, 0.001));
  d = min(d, limb(p, vec2(0.11, h * 0.53), vec2(0.24, h * 0.55), 0.004, 0.001));
  d = min(d, limb(p, vec2(0.02, h * 0.62), vec2(-0.15, h * 0.8), 0.01, 0.003));
  d = min(d, limb(p, vec2(-0.09, h * 0.74), vec2(-0.12, h * 0.98), 0.004, 0.001));
  d = min(d, limb(p, vec2(0.0, h * 0.82), vec2(0.09, h * 1.04), 0.006, 0.001));
  d = min(d, limb(p, vec2(-0.005, h * 0.86), vec2(-0.05, h * 1.1), 0.005, 0.001));
  return d;
}

vec3 world(vec2 q, vec2 par, float t) {
  vec2 s = q - par;
  vec3 col = mix(vec3(0.17, 0.042, 0.29), vec3(0.022, 0.005, 0.058), smoothstep(-0.28, 0.44, s.y));
  col = mix(col, vec3(0.003, 0.001, 0.01), smoothstep(0.4, 0.9, s.y));

  vec2 e = s - vec2(0.04, 0.3);
  float r = length(e);
  float a = atan(e.y, e.x);
  // Clouds winding in toward the eclipse.
  float wind = a + 0.6 / (r + 0.19) - t * 0.075;
  float cloud = fbm5(vec2(cos(wind), sin(wind)) * 2.3 + r * 4.2);
  float counter = a - 0.38 / (r + 0.2) + t * 0.045;
  float shade = fbm5(vec2(cos(counter), sin(counter)) * 3.1 + r * 6.4 + 11.0);
  col += vec3(0.30, 0.07, 0.55) * smoothstep(0.46, 0.8, cloud) * smoothstep(0.12, 0.36, r) * 1.05;
  col *= 1.0 - 0.6 * smoothstep(0.52, 0.78, shade) * smoothstep(0.2, 0.46, r);
  // Lightning inside the clouds.
  float strike = step(0.86, vnoise(vec2(t * 2.3, 9.0)));
  col += vec3(0.9, 0.5, 1.6) * strike * smoothstep(0.55, 0.8, cloud) * exp(-length(s - vec2(-0.5, 0.45)) * 3.4) * 1.5;
  // The corona reaching out in tongues, the black disc, and one blazing bead on its rim.
  float tongue = fbm5(vec2(cos(a), sin(a)) * 3.2 + vec2(r * 7.0 - t * 0.5, -t * 0.2));
  float corona = exp(-max(r - 0.15, 0.0) * (11.0 - 8.5 * tongue)) * step(0.146, r);
  col += mix(vec3(0.72, 0.18, 1.3), vec3(2.4, 1.85, 2.9), exp(-abs(r - 0.156) * 48.0)) * corona * (0.65 + 1.0 * tongue);
  col = mix(col, vec3(0.0015, 0.0, 0.005), smoothstep(0.154, 0.147, r));
  col += vec3(3.6, 2.9, 4.0) * exp(-length(e - 0.151 * vec2(0.72, 0.69)) * 52.0);

  for (int i = 0; i < 8; i++) {
    float n = float(i);
    float round_ = t * (0.19 + 0.017 * n) + n * 0.83;
    vec2 at = vec2(0.04, 0.3) + vec2(cos(round_) * (0.27 + 0.075 * fract(n * 0.71)), sin(round_) * 0.1 + 0.045 * (fract(n * 0.37) - 0.5) * 3.0);
    vec2 p = (s - at) / (0.78 + 0.3 * sin(round_));
    p.x = abs(p.x);
    float beat = sin(t * (6.5 + n * 0.4) + n * 2.1);
    float wing = min(limb(p, vec2(0.0, 0.0), vec2(0.024, 0.016 * beat + 0.004), 0.0062, 0.0042), limb(p, vec2(0.024, 0.016 * beat + 0.004), vec2(0.052, 0.012 * beat - 0.012), 0.0042, 0.0004));
    wing = min(wing, oval(p, vec2(0.006, 0.011)));
    col = mix(col, vec3(0.0015), fill(wing));
  }

  // The city of tombs: needles of black stone with violet windows.
  vec2 c = q - par * 0.6;
  float top = -0.36 + 0.035 * vnoise(vec2(c.x * 9.0, 1.0));
  top = max(top, spire(c.x, -0.9, 0.09, -0.18, 0.22));
  top = max(top, spire(c.x, -0.66, 0.05, -0.04, 0.3));
  top = max(top, spire(c.x, -0.575, 0.026, -0.12, 0.2));
  top = max(top, spire(c.x, -0.44, 0.075, -0.17, 0.13));
  top = max(top, spire(c.x, -0.33, 0.02, -0.18, 0.16));
  top = max(top, spire(c.x, -0.13, 0.02, -0.28, 0.1));
  top = max(top, spire(c.x, 0.2, 0.018, -0.27, 0.11));
  top = max(top, spire(c.x, 0.39, 0.028, -0.12, 0.19));
  top = max(top, spire(c.x, 0.5, 0.046, 0.0, 0.34));
  top = max(top, spire(c.x, 0.605, 0.026, -0.08, 0.23));
  top = max(top, spire(c.x, 0.75, 0.08, -0.16, 0.13));
  top = max(top, spire(c.x, 0.99, 0.06, -0.07, 0.24));
  if (c.y < top) {
    col = mix(vec3(0.011, 0.004, 0.024), vec3(0.048, 0.018, 0.092), smoothstep(-0.42, 0.1, c.y));
    vec2 cell = vec2(c.x * 72.0, c.y * 32.0);
    float lit = step(0.83, hash21(floor(cell))) * smoothstep(0.21, 0.12, abs(fract(cell.x) - 0.5)) * smoothstep(0.43, 0.25, abs(fract(cell.y) - 0.5)) * step(c.y, top - 0.03);
    col += vec3(1.5, 0.45, 2.35) * lit * (0.75 + 0.25 * sin(t * 3.0 + hash21(floor(cell)) * 30.0));
  }
  col += vec3(0.52, 0.16, 0.92) * exp(-abs(c.y - top) * 120.0) * 0.55;

  // The mire, holding the eclipse's light, with bare trees at its edge and mist over it.
  vec2 d = q - par * 0.3;
  if (d.y < -0.43) {
    float depth = clamp((-0.43 - d.y) / 0.38, 0.0, 1.0);
    vec3 mire = mix(vec3(0.055, 0.022, 0.1), vec3(0.004, 0.002, 0.012), depth);
    float ripple = 0.5 + 0.5 * sin(d.y * 150.0 / (depth + 0.5) - t * 1.6 + vnoise(vec2(d.x * 18.0, d.y * 30.0)) * 4.0);
    mire += vec3(1.1, 0.42, 1.75) * exp(-abs(d.x - 0.05) * 7.0) * ripple * (1.0 - depth * 0.6) * 0.75;
    col = mix(col, mire, smoothstep(-0.43, -0.442, d.y));
  }
  float trees = min(barren(d - vec2(-0.76, -0.62), 0.55), barren(vec2(-(d.x - 0.8), d.y + 0.66), 0.46));
  col = mix(col, vec3(0.002, 0.001, 0.005), fill(trees));
  col += vec3(0.35, 0.1, 0.6) * exp(-max(trees, 0.0) * 150.0) * step(0.0, trees) * 0.25;
  float mist = fbm5(vec2(d.x * 3.2 - t * 0.1, d.y * 8.0 + t * 0.03)) * exp(-pow(max(0.0, abs(d.y + 0.42)) * 6.0, 2.0));
  col += mix(vec3(0.08, 0.62, 0.52), vec3(0.45, 0.12, 0.86), 0.5 + 0.5 * sin(d.x * 3.0 + t * 0.2)) * smoothstep(0.2, 0.6, mist) * 0.8;

  // Spirits winding up out of the water, trailing their light.
  vec2 v = q - par * 0.16;
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    float life = fract(t * 0.067 + n * 0.173);
    float x0 = (n - 2.5) * 0.31;
    float light_ = 0.0;
    for (int j = 0; j < 8; j++) {
      float back = life - float(j) * 0.016;
      vec2 at = vec2(x0 + 0.14 * sin(back * 9.5 + n * 2.0), -0.72 + back * 1.2);
      light_ += exp(-length(v - at) * (66.0 + float(j) * 17.0)) * (1.0 - float(j) / 8.0) * step(0.0, back);
    }
    col += mix(vec3(0.3, 1.5, 1.15), vec3(1.35, 0.5, 2.0), fract(n * 0.37)) * light_ * 0.75 * sin(life * 3.14159);
  }
  return col;
}
`;

/** Red: a dragon circling an erupting mountain above a lake of fire. */
const DRAGON_CALDERA = `
float dragon(vec2 p, float t) {
  float d = limb(p, vec2(-0.07, 0.0), vec2(0.06, 0.01), 0.024, 0.031);
  d = smin(d, limb(p, vec2(0.06, 0.012), vec2(0.125, 0.056), 0.018, 0.011), 0.012);
  d = smin(d, limb(p, vec2(0.125, 0.056), vec2(0.152, 0.05), 0.011, 0.016), 0.008);
  d = min(d, limb(p, vec2(0.155, 0.052), vec2(0.208, 0.036), 0.013, 0.004));
  d = min(d, limb(p, vec2(0.158, 0.037), vec2(0.196, 0.016), 0.006, 0.002));
  d = min(d, limb(p, vec2(0.148, 0.062), vec2(0.104, 0.094), 0.0055, 0.0006));
  d = min(d, limb(p, vec2(0.14, 0.058), vec2(0.108, 0.07), 0.004, 0.0006));
  // The tail, snaking behind.
  vec2 from = vec2(-0.07, -0.002);
  for (int i = 1; i <= 6; i++) {
    float n = float(i);
    vec2 to = vec2(-0.07 - n * 0.043, 0.019 * sin(t * 3.6 - n * 0.85) * n * 0.36 - n * 0.004);
    d = min(d, limb(p, from, to, 0.021 - n * 0.0028, 0.018 - n * 0.0028));
    from = to;
  }
  d = min(d, triangle(p, from + vec2(0.012, 0.0), from + vec2(-0.05, 0.022), from + vec2(-0.04, -0.02)));
  d = min(d, limb(p, vec2(-0.03, -0.015), vec2(-0.055, -0.058), 0.012, 0.004));
  d = min(d, limb(p, vec2(0.035, -0.018), vec2(0.03, -0.06), 0.01, 0.003));
  // Spines along its back.
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    float x = 0.07 - n * 0.032;
    d = min(d, triangle(p, vec2(x + 0.012, 0.018), vec2(x - 0.018, 0.056 - n * 0.004), vec2(x - 0.014, 0.014)));
  }
  // Two great wings beating, the far one a little behind and raised, each a membrane stretched over long fingers.
  for (int i = 0; i < 2; i++) {
    float behind = float(i);
    float beat = sin(t * 2.6 - behind * 0.4);
    float lift = 0.13 * beat + 0.075;
    vec2 base = vec2(0.03 - behind * 0.01, 0.018);
    vec2 elbow = base + vec2(0.05 + behind * 0.05, lift * 0.82 + 0.05 + behind * 0.02);
    vec2 tip = base + vec2(-0.14 + behind * 0.09, lift * 1.7 + 0.09);
    vec2 one = base + vec2(-0.25 + behind * 0.06, lift * 1.1 + 0.04);
    vec2 two = base + vec2(-0.24 + behind * 0.03, lift * 0.55 - 0.02);
    vec2 heel = base + vec2(-0.1, lift * 0.1 - 0.022);
    float wing = min(triangle(p, base, elbow, heel), triangle(p, elbow, tip, one));
    wing = min(wing, min(triangle(p, elbow, one, two), triangle(p, elbow, two, heel)));
    // The membrane is drawn in between the finger tips.
    vec2 ends[4] = vec2[4](tip, one, two, heel);
    for (int j = 0; j < 3; j++) {
      vec2 edge = ends[j + 1] - ends[j];
      vec2 outward = normalize(vec2(-edge.y, edge.x));
      if (dot(outward, mix(ends[j], ends[j + 1], 0.5) - elbow) < 0.0) outward = -outward;
      float radius = length(edge) * 0.62;
      wing = max(wing, radius - length(p - mix(ends[j], ends[j + 1], 0.5) - outward * radius * 0.7));
    }
    wing = min(wing, min(limb(p, base, elbow, 0.012, 0.007), limb(p, elbow, tip, 0.0065, 0.0012)));
    wing = min(wing, min(limb(p, elbow, one, 0.0045, 0.001), limb(p, elbow, two, 0.0045, 0.001)));
    // The claw at the wing's joint.
    wing = min(wing, limb(p, elbow, elbow + vec2(0.026, 0.018), 0.0042, 0.0006));
    d = min(d, wing + behind * 0.001);
  }
  return d;
}

vec3 world(vec2 q, vec2 par, float t) {
  // Heat shimmers over the low ground.
  q.x += 0.006 * sin(q.y * 55.0 - t * 5.0) * smoothstep(0.1, -0.6, q.y);
  vec2 s = q - par;
  vec3 col = mix(vec3(1.45, 0.36, 0.035), vec3(0.32, 0.03, 0.01), smoothstep(-0.28, 0.3, s.y));
  col = mix(col, vec3(0.03, 0.004, 0.004), smoothstep(0.25, 0.86, s.y));
  float ash = fbm5(vec2(s.x * 2.4 + t * 0.05, s.y * 3.8 - t * 0.06));
  col = mix(col, vec3(0.035, 0.01, 0.008), smoothstep(0.5, 0.76, ash) * 0.72);
  col += vec3(1.35, 0.34, 0.04) * smoothstep(0.5, 0.72, ash) * smoothstep(0.66, 0.0, s.y) * 0.5;

  vec2 v = q - par * 0.68;
  // The ash column, lit from inside by its own lightning.
  vec2 pp = v - vec2(0.08, -0.08);
  if (pp.y > 0.0) {
    float lean = pp.x - pp.y * 0.3;
    float spread = 0.065 + pp.y * 0.44;
    float billow = fbm5(vec2(lean / spread * 1.7, pp.y * 5.2 - t * 0.42));
    float body = smoothstep(spread, spread * 0.2, abs(lean + (billow - 0.5) * 0.2));
    vec3 smoke = mix(vec3(0.03, 0.008, 0.007), vec3(0.36, 0.065, 0.02), billow);
    smoke += vec3(2.8, 0.78, 0.08) * exp(-pp.y * 7.5) * (0.4 + billow);
    float flash = step(0.88, vnoise(vec2(t * 3.1, 4.0)));
    float bolt = exp(-abs(lean + 0.06 * (vnoise(vec2(pp.y * 22.0, floor(t * 9.0))) - 0.5) * 2.0) * 110.0) * step(0.14, pp.y) * step(pp.y, 0.5);
    smoke += vec3(2.4, 1.5, 1.8) * flash * (exp(-length(pp - vec2(0.1, 0.34)) * 8.0) + bolt * 1.6);
    col = mix(col, smoke, body * smoothstep(0.42, 0.62, billow + 0.17));
  }
  // Fire thrown from the crater.
  for (int i = 0; i < 16; i++) {
    float n = float(i);
    float life = fract(t * 0.52 + n * 0.0631);
    float vx = (hash21(vec2(n, 1.0)) - 0.5) * 0.42;
    vec2 at = vec2(0.08 + vx * life, -0.07 + (0.58 + 0.34 * hash21(vec2(n, 2.0))) * life - 0.86 * life * life);
    col += vec3(3.4, 1.2, 0.14) * exp(-length((v - at) * vec2(1.0, 0.7)) * 125.0) * (1.0 - life);
  }
  float cone = -0.035 - abs(v.x - 0.08) * 0.7 + 0.045 * fbm5(vec2(v.x * 9.0, 0.0));
  cone = min(cone, -0.075 + 0.022 * vnoise(vec2(v.x * 42.0, 2.0)));
  cone = max(cone, -0.64);
  if (v.y < cone) {
    vec3 rock = mix(vec3(0.075, 0.012, 0.006), vec3(0.018, 0.004, 0.004), smoothstep(-0.6, cone, v.y));
    rock *= 0.7 + 0.7 * fbm5(vec2(v.x * 22.0, v.y * 8.0));
    float flow = 0.0;
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float x = v.x - 0.08 - (n - 1.0) * (-0.04 - v.y) * 0.56 - 0.045 * sin(v.y * (15.0 + n * 3.0) + n * 3.0) - 0.02 * (vnoise(vec2(v.y * 30.0, n)) - 0.5);
      flow = max(flow, exp(-abs(x) * (62.0 + n * 12.0)));
    }
    flow *= step(v.y, -0.065);
    float run = 0.45 + 1.0 * fbm5(vec2(v.x * 18.0, v.y * 13.0 + t * 0.9));
    rock += mix(vec3(1.7, 0.16, 0.0), vec3(3.6, 1.8, 0.3), smoothstep(0.5, 1.1, flow * run)) * smoothstep(0.14, 0.75, flow * run);
    rock += vec3(2.1, 0.55, 0.06) * exp(-(cone - v.y) * 66.0) * 0.65;
    col = rock;
  }
  col += vec3(2.6, 0.9, 0.1) * exp(-length((v - vec2(0.08, -0.07)) * vec2(1.0, 1.7)) * 9.5);

  // The dragon, wheeling round the mountain and now and then breathing fire.
  vec2 d = q - par * 0.46;
  float wheel = t * 0.21 + 1.3;
  vec2 at = vec2(0.58 * sin(wheel), 0.27 + 0.09 * cos(wheel * 2.0) + 0.025 * sin(t * 0.9));
  float heading = smoothstep(-0.22, 0.22, cos(wheel)) * 2.0 - 1.0;
  float size = 1.5 + 0.28 * cos(wheel);
  vec2 p = (d - at) / size;
  p.x /= sign(heading + 0.0001) * max(abs(heading), 0.25);
  float tilt = -0.16 * sin(wheel * 2.0);
  p = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * p;
  float beast = dragon(p, t) * size;
  col = mix(col, vec3(0.009, 0.0016, 0.0012), fill(beast));
  col += vec3(2.0, 0.5, 0.05) * exp(-abs(beast) * 200.0) * 0.5 * smoothstep(0.05, -0.04, p.y);
  col += vec3(4.0, 2.2, 0.3) * smoothstep(0.0075, 0.003, length(p - vec2(0.17, 0.053)));
  float breath = smoothstep(0.72, 0.9, sin(t * 0.43));
  if (breath > 0.001) {
    vec2 b = p - vec2(0.205, 0.03);
    if (b.x > 0.0) {
      float flare = fbm5(vec2(b.x * 28.0 - t * 9.0, b.y * 36.0));
      float jet = smoothstep(0.014 + b.x * 0.34, 0.0, abs(b.y + b.x * 0.34 + (flare - 0.5) * 0.06 * b.x * 6.0)) * smoothstep(0.34, 0.02, b.x);
      col += mix(vec3(3.2, 0.55, 0.02), vec3(4.2, 2.6, 0.7), smoothstep(0.16, 0.0, b.x)) * jet * (0.5 + flare) * breath * 1.5;
    }
  }

  // A black ridge, and the lake of fire in front of it with its drifting crust.
  vec2 m = q - par * 0.3;
  float ridge = -0.38 + 0.17 * abs(fbm5(vec2(m.x * 2.6, 7.0)) - 0.5) * 2.0 - 0.11 * smoothstep(0.58, 0.0, abs(m.x - 0.05));
  if (m.y < ridge) col = vec3(0.012, 0.0024, 0.0018) * (0.5 + fbm5(m * 24.0)) + vec3(0.95, 0.2, 0.015) * exp(-(ridge - m.y) * 80.0) * 0.8;
  if (m.y < -0.52) {
    float depth = (-0.52 - m.y) / 0.32;
    float zz = 1.0 / (depth + 0.13);
    vec2 lk = vec2(m.x * zz * 1.5, zz * 1.4 + t * 0.05);
    float seam = smoothstep(0.17, 0.015, cellEdge(lk * 2.0 + vec2(fbm5(lk * 1.3) * 1.3, 0.0)));
    float hot = smoothstep(0.34, 0.76, fbm5(lk * 1.9 - t * 0.14));
    vec3 lake = vec3(0.06, 0.008, 0.002) + mix(vec3(1.7, 0.22, 0.005), vec3(3.8, 2.0, 0.36), hot) * seam + vec3(0.9, 0.12, 0.0) * hot * 0.35;
    col = mix(col, lake, smoothstep(-0.52, -0.538, m.y));
  }
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 g = (q - par * (0.1 + 0.1 * n)) * vec2(15.0, 9.0) * (1.0 + n * 0.6);
    g.y -= t * (1.5 + n);
    g.x += sin(g.y * 1.3 + t) * 0.3;
    vec2 f = (fract(g) - 0.5) * vec2(7.0, 3.0);
    float h = hash21(floor(g));
    col += vec3(3.3, 1.05, 0.1) * step(0.9, h) * exp(-dot(f, f)) * (0.55 + 0.45 * sin(t * 5.0 + h * 40.0));
  }
  return col;
}
`;

/** Green: a world tree in an ancient wood, with a stag with antlers of light standing watch. */
const WORLD_TREE = `
vec3 world(vec2 q, vec2 par, float t) {
  vec2 s = q - par;
  vec3 col = mix(vec3(0.60, 0.92, 0.32), vec3(0.075, 0.31, 0.14), smoothstep(-0.18, 0.36, s.y));
  col = mix(col, vec3(0.006, 0.06, 0.03), smoothstep(0.3, 0.86, s.y));
  col += vec3(1.35, 1.45, 0.55) * exp(-length((s - vec2(-0.36, 0.26)) * vec2(1.0, 1.3)) * 3.1) * 0.95;

  // Wooded hills one behind another, the farthest lost in light.
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    vec2 r = q - par * (0.84 - n * 0.1);
    float crest = -0.07 - n * 0.095 + 0.14 * (fbm5(vec2(r.x * (2.6 + n) + n * 5.0, n)) - 0.5)
      + 0.034 * abs(sin(r.x * (42.0 - n * 9.0) + vnoise(vec2(r.x * 12.0, n)) * 5.0));
    if (r.y < crest) {
      vec3 wood_ = mix(vec3(0.15, 0.40, 0.21), vec3(0.014, 0.1, 0.056), n / 2.0);
      wood_ *= 0.75 + 0.55 * vnoise(r * vec2(60.0, 46.0));
      col = mix(vec3(0.46, 0.74, 0.34), wood_, smoothstep(0.0, 0.14, crest - r.y) * 0.68 + 0.32);
    }
  }

  // A fall of bright water over a cliff.
  vec2 w = q - par * 0.58;
  float cliff = -0.56 + 0.07 * fbm5(vec2(w.y * 9.0, 3.0));
  if (w.x < cliff && w.y < 0.1 + 0.05 * vnoise(vec2(w.x * 16.0, 1.0))) {
    col = vec3(0.012, 0.05, 0.03) * (0.5 + 1.4 * fbm5(w * vec2(16.0, 9.0)));
    col += vec3(0.1, 0.36, 0.1) * smoothstep(0.55, 0.75, fbm5(w * 26.0));
  }
  float fx = w.x - cliff + 0.035 - 0.012 * sin(w.y * 22.0);
  float cascade = exp(-fx * fx * 700.0) * step(w.y, 0.09) * smoothstep(-0.66, -0.46, w.y);
  col = mix(col, vec3(0.85, 1.55, 1.25) * (0.55 + 0.75 * vnoise(vec2(fx * 90.0, w.y * 26.0 + t * 3.6))), cascade * 0.92);
  col += vec3(0.7, 1.2, 0.9) * exp(-length((w - vec2(cliff - 0.02, -0.52)) * vec2(1.0, 2.4)) * 12.0) * (0.6 + 0.4 * fbm2(w * 12.0 - vec2(0.0, t * 0.7)));

  // The world tree: a vast trunk on spreading roots, its limbs lost in leaves, light running in its veins.
  vec2 p = q - par * 0.48 - vec2(0.3 + 0.004 * sin(t * 0.5 + q.y * 3.0), 0.0);
  float trunk = limb(p, vec2(0.0, -0.78), vec2(0.025, -0.22), 0.19, 0.092);
  trunk = smin(trunk, limb(p, vec2(0.025, -0.22), vec2(-0.02, 0.36), 0.092, 0.068), 0.05);
  trunk = smin(trunk, limb(p, vec2(-0.05, -0.46), vec2(-0.43, -0.73), 0.074, 0.012), 0.055);
  trunk = smin(trunk, limb(p, vec2(0.05, -0.49), vec2(0.42, -0.71), 0.07, 0.01), 0.055);
  trunk = smin(trunk, limb(p, vec2(0.0, -0.56), vec2(-0.2, -0.86), 0.058, 0.018), 0.04);
  trunk = smin(trunk, limb(p, vec2(0.0, 0.14), vec2(-0.43, 0.46), 0.052, 0.011), 0.036);
  trunk = smin(trunk, limb(p, vec2(0.01, 0.24), vec2(0.43, 0.55), 0.047, 0.011), 0.036);
  trunk = smin(trunk, limb(p, vec2(-0.2, 0.3), vec2(-0.57, 0.33), 0.024, 0.005), 0.02);
  trunk = smin(trunk, limb(p, vec2(0.0, 0.3), vec2(0.09, 0.62), 0.05, 0.014), 0.03);
  trunk += 0.012 * (fbm5(vec2(p.x * 20.0, p.y * 6.0)) - 0.5);
  if (trunk < 0.004) {
    vec3 bark = mix(vec3(0.012, 0.04, 0.022), vec3(0.075, 0.13, 0.055), smoothstep(0.35, 0.72, fbm5(vec2(p.x * 40.0 + sin(p.y * 6.0) * 1.5, p.y * 6.0))));
    float vein = abs(fbm5(vec2(p.x * 15.0 + sin(p.y * 5.0) * 1.3, p.y * 3.1)) - 0.5);
    bark += mix(vec3(0.3, 1.2, 0.35), vec3(1.6, 2.8, 0.8), 0.5 + 0.5 * sin(p.y * 16.0 - t * 2.3)) * smoothstep(0.034, 0.002, vein) * (0.45 + 0.55 * pow(max(0.0, 0.5 + 0.5 * sin(p.y * 11.0 - t * 1.7)), 3.0));
    bark += vec3(0.85, 1.05, 0.36) * exp(-abs(trunk) * 80.0) * smoothstep(0.04, -0.08, p.x) * 0.55;
    col = mix(col, bark, fill(trunk));
  }
  float crown = 9.0;
  for (int i = 0; i < 9; i++) {
    vec3 clump = i == 0 ? vec3(-0.52, 0.51, 0.18) : i == 1 ? vec3(-0.29, 0.63, 0.21) : i == 2 ? vec3(0.0, 0.71, 0.25)
      : i == 3 ? vec3(0.31, 0.65, 0.22) : i == 4 ? vec3(0.54, 0.52, 0.17) : i == 5 ? vec3(-0.64, 0.33, 0.1)
      : i == 6 ? vec3(0.65, 0.36, 0.12) : i == 7 ? vec3(-0.12, 0.54, 0.15) : vec3(0.19, 0.51, 0.14);
    crown = min(crown, length((p - clump.xy) * vec2(1.0, 1.28)) - clump.z);
  }
  crown += (fbm5(p * 15.0 + vec2(t * 0.035, 0.0)) - 0.5) * 0.15;
  if (crown < 0.004) {
    float tuft = fbm5(p * 27.0 + vec2(t * 0.06, 0.0));
    vec3 leaves = mix(vec3(0.006, 0.07, 0.028), vec3(0.15, 0.47, 0.11), smoothstep(0.36, 0.74, tuft));
    leaves += vec3(0.7, 0.95, 0.22) * smoothstep(0.55, 0.8, tuft) * exp(-length(p - vec2(-0.45, 0.62)) * 2.6) * 0.9;
    vec2 bloom_ = p * 46.0;
    leaves += vec3(1.5, 2.4, 1.0) * step(0.965, hash21(floor(bloom_))) * exp(-dot(fract(bloom_) - 0.5, fract(bloom_) - 0.5) * 20.0) * (0.6 + 0.4 * sin(t * 2.0 + hash21(floor(bloom_)) * 30.0));
    col = mix(col, leaves, fill(crown));
  }

  // Shafts of sunlight through the leaves.
  float beam = pow(max(0.0, 0.5 + 0.5 * sin((s.x * 1.1 + s.y * 0.64) * 17.0 + t * 0.15 + vnoise(s * 3.0) * 3.0)), 5.0) * smoothstep(-0.72, 0.4, s.y) * exp(-length(s - vec2(-0.36, 0.46)) * 1.35);
  col += vec3(1.35, 1.55, 0.58) * beam * 0.62;

  // A stag on a mossy rock, antlers shining.
  vec2 f = q - par * 0.24;
  float boulder = oval(f - vec2(-0.46, -0.82), vec2(0.36, 0.25)) + 0.045 * (fbm5(f * 10.0) - 0.5);
  if (boulder < 0.004) {
    vec3 rock = vec3(0.006, 0.026, 0.016) * (0.6 + fbm5(f * 24.0));
    rock += vec3(0.1, 0.34, 0.06) * smoothstep(0.42, 0.7, fbm5(f * 17.0)) * smoothstep(-0.7, -0.56, f.y);
    col = mix(col, rock, fill(boulder));
  }
  vec2 b = (f - vec2(-0.47, -0.475)) / 1.12;
  float nod = 0.006 * sin(t * 0.62);
  float stag = limb(b, vec2(-0.072, 0.03), vec2(0.056, 0.034), 0.035, 0.041);
  stag = smin(stag, limb(b, vec2(0.056, 0.042), vec2(0.102, 0.128 + nod), 0.026, 0.0135), 0.014);
  stag = smin(stag, limb(b, vec2(0.1, 0.133 + nod), vec2(0.15, 0.118 + nod), 0.019, 0.007), 0.008);
  stag = min(stag, limb(b, vec2(0.098, 0.145 + nod), vec2(0.07, 0.168 + nod), 0.008, 0.001));
  stag = min(stag, limb(b, vec2(0.052, 0.018), vec2(0.058, -0.04), 0.013, 0.0065));
  stag = min(stag, limb(b, vec2(0.058, -0.04), vec2(0.05, -0.1), 0.0062, 0.0042));
  stag = min(stag, limb(b, vec2(0.028, 0.012), vec2(0.022, -0.098), 0.0105, 0.004));
  stag = min(stag, limb(b, vec2(-0.062, 0.022), vec2(-0.092, -0.036), 0.019, 0.007));
  stag = min(stag, limb(b, vec2(-0.092, -0.036), vec2(-0.07, -0.1), 0.0066, 0.0042));
  stag = min(stag, limb(b, vec2(-0.04, 0.018), vec2(-0.044, -0.098), 0.012, 0.004));
  stag = min(stag, limb(b, vec2(-0.096, 0.05), vec2(-0.118, 0.062), 0.011, 0.004));
  stag *= 1.12;
  col = mix(col, vec3(0.004, 0.02, 0.012), fill(stag));
  col += vec3(0.8, 1.2, 0.35) * exp(-abs(stag) * 260.0) * 0.45;
  vec2 h = b - vec2(0.0, nod);
  float horn = limb(h, vec2(0.106, 0.145), vec2(0.08, 0.2), 0.0, 0.0);
  horn = min(horn, limb(h, vec2(0.08, 0.2), vec2(0.088, 0.258), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.088, 0.258), vec2(0.122, 0.296), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.08, 0.2), vec2(0.04, 0.236), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.088, 0.256), vec2(0.056, 0.292), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.092, 0.222), vec2(0.128, 0.238), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.122, 0.145), vec2(0.156, 0.196), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.156, 0.196), vec2(0.192, 0.244), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.192, 0.244), vec2(0.186, 0.294), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.156, 0.196), vec2(0.2, 0.204), 0.0, 0.0));
  horn = min(horn, limb(h, vec2(0.19, 0.242), vec2(0.23, 0.266), 0.0, 0.0));
  horn = abs(horn) * 1.12;
  col += vec3(2.2, 2.9, 1.1) * exp(-horn * 340.0) + vec3(0.5, 1.1, 0.3) * exp(-horn * 62.0) * (0.34 + 0.1 * sin(t * 1.9));
  col += vec3(2.5, 3.0, 1.4) * smoothstep(0.0062, 0.0025, length(b - vec2(0.128, 0.127 + nod)));

  // Ferns framing the gate.
  vec2 near = q - par * 0.05;
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    float side = i < 3 ? -1.0 : 1.0;
    float fan = mod(n, 3.0);
    vec2 root = vec2(side * 1.06, -0.86);
    vec2 reach = vec2(-side * (0.2 + 0.17 * fan), 0.5 - 0.15 * fan);
    vec2 rel = near - root;
    float u = clamp(dot(rel, reach) / dot(reach, reach), 0.0, 1.0);
    vec2 bend = reach * u + vec2(0.0, 0.14 * sin(u * 3.14159) + 0.012 * sin(t * 0.8 + n) * u);
    float off = length(rel - bend);
    float leaflet = 0.062 * (1.0 - u * 0.8) * pow(abs(sin(u * 46.0)), 0.6);
    float frond = smoothstep(leaflet + 0.004, leaflet - 0.004, off) * step(0.02, u) * step(u, 0.995);
    col = mix(col, vec3(0.003, 0.03, 0.014) + vec3(0.04, 0.17, 0.05) * smoothstep(leaflet, 0.0, off), frond);
  }
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 g = (q - par * (0.12 + 0.12 * n)) * (9.0 + 5.0 * n);
    g += vec2(sin(t * 0.3 + g.y * 0.7) * 0.7, -t * (0.18 + 0.1 * n));
    vec2 f2 = fract(g) - 0.5;
    float hh = hash21(floor(g));
    col += vec3(2.0, 2.8, 0.8) * step(0.86, hh) * exp(-dot(f2, f2) * 95.0) * (0.5 + 0.5 * sin(t * 2.7 + hh * 40.0));
  }
  return col;
}
`;

export const WORLDS: readonly string[] = [RADIANT_CITY, DROWNED_SKY, ECLIPSE_NECROPOLIS, DRAGON_CALDERA, WORLD_TREE];
