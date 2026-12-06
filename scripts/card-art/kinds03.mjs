// Creature kinds, part 3: clerics and elves, one portrait per color.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, sparkle, solid, moon, blobPath, grass, fern, eye, openHand } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, glyph, rays, sparkles, vortex } from './spellkit.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const dot = (x, y, r) => blobPath(x, y, r);

/* ------------------------------------------------------------------ shared parts */

/** A small cowl hugging the head, open on the side the figure faces. */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.45, hy + u * 0.75], [hx - d * u * 0.88, hy - u * 0.05], [hx - d * u * 0.42, hy - u * 0.98], [hx + d * u * 0.45, hy - u * 0.72], [hx + d * u * 0.8, hy + u * 0.05], [hx + d * u * 0.38, hy + u * 0.62]]); };
/** A hood that drapes onto the shoulders as a short mantle. */
const mantle = (b) => { const u = b.unit, x = b.head[0], s = b.shoulderY; return smooth([[x - u * 0.6, s - u * 0.3], [x - u * 1.45, s + u * 0.3], [x - u * 1.1, s + u * 1.3], [x, s + u * 1.6], [x + u * 1.1, s + u * 1.3], [x + u * 1.45, s + u * 0.3], [x + u * 0.6, s - u * 0.3]]); };
/** A tall pointed mitre sitting on the head. */
const mitre = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.2)}L${r1(hx - u * 0.6)} ${r1(hy - u * 1.15)}Q${r1(hx - u * 0.35)} ${r1(hy - u * 1.75)} ${r1(hx)} ${r1(hy - u * 2.05)}Q${r1(hx + u * 0.35)} ${r1(hy - u * 1.75)} ${r1(hx + u * 0.6)} ${r1(hy - u * 1.15)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.2)}Z`; };
/** A long stole: two bands hanging from the neck over the robe. */
const stole = (b, len = 3.4) => { const u = b.unit, x = b.head[0], s = b.shoulderY; return [-1, 1].map((d) => `M${r1(x + d * u * 0.15)} ${r1(s - u * 0.1)}L${r1(x + d * u * 0.62)} ${r1(s)}L${r1(x + d * u * 0.55)} ${r1(s + u * len)}L${r1(x + d * u * 0.12)} ${r1(s + u * len)}Z`).join(''); };

/** Kneeling legs: a thigh forward to a knee planted on the ground, the other shin folded back with the foot behind. */
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, w = u * 0.55, ax = x + dir * u * 2.0, ay = gy - u * 0.4;
  const front = taper([[x + dir * u * 0.2, hy, w * 1.35], [x + dir * u * 1.9, hy - u * 0.05, w * 1.05]]) + taper([[x + dir * u * 1.9, hy - u * 0.05, w * 1.0], [ax, ay, w * 0.8]]) + dot(x + dir * u * 1.9, hy - u * 0.05, w * 0.55)
    + smooth([[ax - dir * u * 0.4, gy - u * 0.65], [ax + dir * u * 0.35, gy - u * 0.6], [ax + dir * u * 1.05, gy - u * 0.15], [ax + dir * u * 1.05, gy, 0], [ax - dir * u * 0.45, gy, 0]]);
  const kx = x - dir * u * 0.35;
  const back = taper([[x - dir * u * 0.1, hy, w * 1.35], [kx, gy - u * 0.38, w * 1.0]]) + dot(kx, gy - u * 0.38, w * 0.52) + taper([[kx, gy - u * 0.38, w * 0.95], [x - dir * u * 2.0, gy - u * 0.42, w * 0.7]])
    + smooth([[x - dir * u * 1.8, gy - u * 0.75], [x - dir * u * 2.3, gy - u * 0.6], [x - dir * u * 2.7, gy, 0], [x - dir * u * 2.0, gy, 0], [x - dir * u * 1.8, gy - u * 0.2]]);
  return back + front; };
const kneelR = (x, gy, h, dir, arms, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${solid(kneelLegs(b, dir, gy))}` }; };

/** Elf heads (unit head about 2 wide): front view with two long pointed ears, and a profile facing right with the ear swept back. */
const ELF_FRONT = smooth([[0, -1.05], [0.6, -0.9], [0.78, -0.5], [2.0, -1.3, 0], [0.84, 0.05], [0.7, 0.38], [0.38, 0.85], [0, 1.0], [-0.38, 0.85], [-0.7, 0.38], [-0.84, 0.05], [-2.0, -1.3, 0], [-0.78, -0.5], [-0.6, -0.9]]);
const ELF_SIDE = smooth([[0.1, -1.05], [0.62, -0.85], [0.84, -0.3], [1.12, 0.06, 0], [0.84, 0.24], [0.82, 0.5], [0.58, 0.64, 0], [0.5, 0.9], [0.1, 1.0], [-0.4, 0.82], [-0.62, 0.4], [-0.7, 0.12], [-2.3, -1.1, 0], [-0.66, -0.3], [-0.58, -0.8]]);
const sideHead = (dir) => (dir > 0 ? ELF_SIDE : ELF_SIDE.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, a, c) => `${r1(-a)} ${c}`));
/** Long hair flowing from the back of the head, blown toward `wind` (-1 left, 1 right). */
const hair = (b, wind, len = 3.2, lift = 0.4) => { const u = b.unit, [hx, hy] = b.head; return taper([[hx + wind * u * 0.2, hy - u * 0.55, u * 0.85], [hx + wind * u * 0.75, hy + u * 0.3, u * 0.9], [hx + wind * u * 1.4, hy + u * (1.2 - lift), u * 0.7], [hx + wind * u * (1.6 + len * 0.3), hy + u * (2.0 - lift * 1.5), u * 0.45], [hx + wind * u * (1.7 + len * 0.55), hy + u * (len - lift * 2), u * 0.12]]); };

/** Long pointed elf ears: both sides for a front view (dir 0), or one swept back for a profile facing dir. */
const ears = (b, dir = 0, k = 1) => { const u = b.unit, [hx, hy] = b.head; const one = (s) => smooth([[hx + s * u * 0.34, hy - u * 0.12], [hx + s * u * (0.75 * k + 0.4), hy - u * (0.32 + 0.12 * k)], [hx + s * u * (1.3 * k + 0.35), hy - u * (0.55 + 0.25 * k), 0], [hx + s * u * (0.7 * k + 0.42), hy - u * (0.08 + 0.06 * k)], [hx + s * u * 0.38, hy + u * 0.25]]); return dir ? one(-dir) : one(-1) + one(1); };

/** Slim leaf-shaped elf ears for a front view: from the sides of the head at eye level, angled up and out. */
const earsFront = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((s) => smooth([[hx + s * u * 0.34, hy - u * 0.18], [hx + s * u * (0.36 + 0.22 * k), hy - u * (0.22 + 0.15 * k)], [hx + s * u * (0.36 + 0.62 * k), hy - u * (0.25 + 0.45 * k), 0], [hx + s * u * (0.4 + 0.32 * k), hy - u * 0.08], [hx + s * u * 0.36, hy + u * 0.24]])).join(''); };

/** Hair falling from the nape (below the ears) and streaming toward wind. */
const hairLow = (b, wind, len = 3) => { const u = b.unit, [hx, hy] = b.head; return taper([[hx + wind * u * 0.1, hy - u * 0.75, u * 0.6], [hx + wind * u * 0.55, hy + u * 0.1, u * 0.7], [hx + wind * u * 1.2, hy + u * 0.8, u * 0.6], [hx + wind * u * (1.5 + len * 0.3), hy + u * 1.3, u * 0.4], [hx + wind * u * (1.6 + len * 0.6), hy + u * (1.2 + len * 0.3), u * 0.1]]); };

/** A leafy tree: a forked trunk under a ragged crown of many small leaf clumps. */
const leafy = (R, x, y, h, fill) => {
  let d = taper([[x, y, h * 0.1], [x + between(R, -2, 2), y - h * 0.45, h * 0.065], [x, y - h * 0.66, h * 0.04]]);
  d += taper([[x, y - h * 0.42, h * 0.045], [x - h * 0.2, y - h * 0.62, h * 0.025], [x - h * 0.3, y - h * 0.7, h * 0.01]]) + taper([[x, y - h * 0.38, h * 0.045], [x + h * 0.22, y - h * 0.58, h * 0.025], [x + h * 0.32, y - h * 0.66, h * 0.01]]);
  for (let i = 0; i < 26; i++) { const a = between(R, 0, Math.PI * 2), rr = Math.sqrt(R()); d += dot(x + Math.cos(a) * rr * h * 0.32, y - h * 0.78 + Math.sin(a) * rr * h * 0.17, h * between(R, 0.045, 0.085)); }
  return solid(d, fill);
};
/** A bare, twisted dead tree. */
const deadTree = (R, x, y, h, fill) => {
  let d = '';
  const br = (x0, y0, a, len, w, depth) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; d += taper([[x0, y0, w], [(x0 + x1) / 2 + between(R, -2, 2), (y0 + y1) / 2, w * 0.7], [x1, y1, w * 0.35]]); if (depth > 0) { br(x1, y1, a - between(R, 0.35, 0.7), len * 0.68, w * 0.5, depth - 1); br(x1, y1, a + between(R, 0.3, 0.65), len * 0.62, w * 0.5, depth - 1); } };
  br(x, y, -Math.PI / 2 + between(R, -0.1, 0.1), h * 0.42, h * 0.09, 3);
  return solid(d, fill);
};
const tomb = (x, y, w, h) => `M${r1(x - w / 2)} ${y}V${r1(y - h + w / 2)}A${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(x + w / 2)} ${r1(y - h + w / 2)}V${y}Z`;
const cross = (x, y, s) => `M${r1(x - s * 0.12)} ${y}V${r1(y - s)}H${r1(x + s * 0.12)}V${y}ZM${r1(x - s * 0.4)} ${r1(y - s * 0.72)}h${r1(s * 0.8)}v${r1(s * 0.22)}h${r1(-s * 0.8)}Z`;
const glowLine = (d, w, glowC, core, op = 0.55) => stroke(d, w * 3, glowC, `opacity="${op}" filter="url(#glow)"`) + stroke(d, w, core);
/** A sun disc with points, for holy symbols. */
const sunDisc = (x, y, r, n = 12) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; d += `M${r1(x + Math.cos(a - 0.18) * r * 0.7)} ${r1(y + Math.sin(a - 0.18) * r * 0.7)}L${r1(x + Math.cos(a) * r * 1.35)} ${r1(y + Math.sin(a) * r * 1.35)}L${r1(x + Math.cos(a + 0.18) * r * 0.7)} ${r1(y + Math.sin(a + 0.18) * r * 0.7)}Z`; } return d + dot(x, y, r * 0.8); };

/* ------------------------------------------------------------------ clerics */

/** Cleric, white: a mitred high priest in a long stole stands in a cathedral nave, one hand raised in blessing and the other gripping a planted staff crowned with a golden sun disc, light pouring through a great rose window behind. */
export function nclericw() {
  const R = rng(30301);
  const b = biped({ x: 96, ground: 126, h: 72, build: 1.0, robe: 1, armL: [0.9, -0.5, 1.0, -1.9], armR: [0.5, 1.0, 1.3, 1.3] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, top = b.head[1] - u * 3.2;
  const pillar = (px, w) => `M${px - w / 2} 126V18h${w}V126Z`;
  const arch = (cx, w, y) => `M${cx - w / 2} 126V${y}A${w / 2} ${w / 2} 0 0 1 ${cx + w / 2} ${y}V126Z`;
  let petals = ''; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; petals += dot(100 + Math.cos(a) * 14, 34 + Math.sin(a) * 14, 4.2); }
  return svg(defs([[0, '#2a1a0a'], [0.5, '#8a6a30'], [0.85, '#f0d890'], [1, '#fff4d0']], '#fff2c8'), [
    rect('url(#sky)'),
    path(arch(100, 60, 50), '#c8a868', 'opacity=".45"'), pool('rose', 100, 34, 46, '#fff0b8', 0.85),
    `<circle cx="100" cy="34" r="22" fill="none" stroke="#5a4020" stroke-width="2"/>`, path(petals, '#fff6d8', 'opacity=".55"'), circ(100, 34, 5, '#fffbe8'),
    stroke('M100 12V56M78 34H122M84 18L116 50M116 18L84 50', 1, '#5a4020', 'opacity=".7"'),
    beam(100, 34, 70, 126, 4, 26, '#fff0c0', 0.22), beam(100, 34, 130, 126, 4, 26, '#fff0c0', 0.18),
    ...[[18, 14], [44, 10], [156, 10], [182, 14]].map(([px, w]) => path(pillar(px, w), '#3a2a14') + stroke(`M${px - w / 2 + 1} 126V18`, 0.7, '#ffe0a0', 'opacity=".55"')),
    path('M-6 18Q50 6 100 4Q150 6 206 18V-4H-6Z', '#2a1c0c'),
    ground(126, '#2e2010'), stroke('M-6 126H206M30 126L10 140M70 126L62 140M130 126L138 140M170 126L190 140', 0.6, '#ffe0a0', 'opacity=".45"'),
    path('M64 126h72v-3h-72Z', '#4a3418'), stroke('M64 123h72', 0.7, '#ffe8b0'),
    g('filter="url(#rim)"', [fig(b), path(mantle(b), SIL), path(mitre(b), SIL), path(stole(b, 4.2), SIL), stroke(`M${r1(rx)} 125V${r1(top + 6)}`, 2.2), path(`M${r1(rx - 1.4)} ${r1(ry - 2.4)}h2.8v4.8h-2.8Z`, SIL)]),
    stroke(`M${r1(b.head[0])} ${r1(b.head[1] - u * 1.7)}V${r1(b.head[1] - u * 0.5)}M${r1(b.head[0] - u * 0.3)} ${r1(b.head[1] - u * 1.25)}H${r1(b.head[0] + u * 0.3)}`, 0.8, '#ffd870'),
    stroke(stole(b, 4.2).replace(/Z/g, ''), 0.5, '#ffd870', 'opacity=".6"'),
    pool('sun', rx, top, 22, '#ffd860', 0.95), path(sunDisc(rx, top, 5.5), '#fff0a8'), circ(rx, top, 3, '#ffffff'),
    pool('bless', lx, ly - 2, 14, '#fff4c8', 0.85), rays(lx, ly - 2, 4, 12, 10, '#fff4c8', 0.6, 0.8),
    specks(R, 40, 40, 20, 160, 120, '#fff0c0', 0.3, 1, 0.7), sparkles(R, 8, 20, 10, 180, 100, '#ffffff', 1.6),
  ]);
}

/** Cleric, blue: a hooded sea-priest stands on a wave-washed rock in the surf at night, both arms raised to lift a chalice overflowing with glowing blue water toward the moon as breakers curl behind. */
export function nclericu() {
  const R = rng(30302);
  const b = biped({ x: 100, ground: 118, h: 66, build: 0.95, robe: 1, armL: [0.75, -1.3, 0.0, -2.95], armR: [0.75, -1.3, 0.0, -2.95] });
  const u = b.unit, cx = (b.hands.L[0] + b.hands.R[0]) / 2, cy = b.hands.L[1] + 2, hw = (b.hands.R[0] - b.hands.L[0]) / 2;
  const cup = `M${r1(cx - hw - 0.5)} ${r1(cy - 8)}Q${r1(cx - hw)} ${r1(cy)} ${r1(cx)} ${r1(cy + 1)}Q${r1(cx + hw)} ${r1(cy)} ${r1(cx + hw + 0.5)} ${r1(cy - 8)}Z` + `M${r1(cx - 1)} ${r1(cy)}h2v3h-2Z` + `M${r1(cx - 4)} ${r1(cy + 2.6)}h8l-1 1.6h-6Z`;
  return svg(defs([[0, '#03081e'], [0.5, '#0e2e60'], [0.85, '#2a6aa0'], [1, '#6ab0d8']], '#bfeaff'), [
    rect('url(#sky)'), specks(R, 60, 0, 0, 200, 60, '#ffffff', 0.2, 0.8), moon(156, 22, 9, '#e8f6ff', 2.4),
    path(cloud(30, 30, 34) + cloud(170, 40, 40), '#1a3a6a', 'opacity=".8"'),
    path('M-6 92Q30 86 60 92T120 90T206 92V146H-6Z', '#0e3058'),
    path('M-6 100C20 80 46 76 60 86C50 84 44 92 52 98ZM140 98C150 78 180 74 206 88V100Z', '#2a6aa0', 'opacity=".85"'),
    stroke('M-6 100C20 80 46 76 60 86M140 98C150 78 180 74 206 88', 1, '#bfeaff', 'opacity=".8"'),
    path('M-6 112Q40 104 80 112T206 110V146H-6Z', '#0a2848'),
    path('M68 118Q74 106 88 104H112Q128 106 134 118L140 130H62Z', '#12202e'), stroke('M68 118Q74 106 88 104H112Q128 106 134 118', 0.8, '#8ad0ff', 'opacity=".7"'),
    path('M-6 128Q30 120 64 128Q70 122 80 130H120Q130 122 140 128Q170 120 206 128V146H-6Z', '#174a7a'), stroke('M-6 128Q30 120 64 128M140 128Q170 120 206 128', 0.9, '#e8f8ff', 'opacity=".8"'),
    g('filter="url(#rim)"', [fig(b), path(mantle(b), SIL), path(cup, SIL)]),
    stroke(`M${r1(b.head[0])} ${r1(b.shoulderY + u * 0.4)}v${r1(u * 1.2)}`, 0.8, '#8ad8ff'), circ(b.head[0], b.shoulderY + u * 1.8, 1.4, '#bfeaff'),
    pool('cup', cx, cy - 8, 26, '#6ac8ff', 0.95), path(`M${r1(cx - hw)} ${r1(cy - 8)}Q${r1(cx)} ${r1(cy - 11.5)} ${r1(cx + hw)} ${r1(cy - 8)}Q${r1(cx)} ${r1(cy - 5.5)} ${r1(cx - hw)} ${r1(cy - 8)}Z`, '#e8f8ff'), eye(b.head[0] - u * 0.22, b.head[1] + u * 0.05, 0.5, '#bfeaff', -1), eye(b.head[0] + u * 0.22, b.head[1] + u * 0.05, 0.5, '#bfeaff', 1),
    beam(cx, cy - 8, cx, -4, 3, 10, '#bfeaff', 0.25),
    specks(R, 18, cx - 16, cy - 2, cx + 16, cy + 22, '#bfeaff', 0.3, 0.9), sparkles(R, 10, 10, 10, 190, 80, '#e8f8ff', 1.6),
    stroke('M20 0L12 40M50 0L42 40M150 0L142 40M180 0L172 40', 0.4, '#bfeaff', 'opacity=".3"'),
  ]);
}

/** Cleric, black: a hooded death-priest in a moonlit graveyard leans on a staff crowned with a horned skull and swings a censer on a chain, thick violet smoke curling up from it among the tombstones. */
export function nclericb() {
  const R = rng(30303);
  const b = biped({ x: 88, ground: 124, h: 74, build: 1.0, robe: 1, armL: [0.4, 0.9, 0.3, 1.0], armR: [0.9, 0.6, 2.0, 0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, top = b.head[1] - u * 1.8;
  const ch = [rx + 8, ry + 22];
  const censer = dot(ch[0], ch[1], 4.2) + `M${r1(ch[0] - 2.6)} ${r1(ch[1] - 3.2)}L${r1(ch[0])} ${r1(ch[1] - 7)}L${r1(ch[0] + 2.6)} ${r1(ch[1] - 3.2)}Z` + `M${r1(ch[0] - 2)} ${r1(ch[1] + 3.6)}h4l-1 2h-2Z`;
  const sx = lx, sy = top;
  const skull = smooth([[sx - 4, sy + 1], [sx - 4.6, sy - 4], [sx - 2, sy - 7.4], [sx + 2, sy - 7.4], [sx + 4.6, sy - 4], [sx + 4, sy + 1], [sx + 2.4, sy + 2.2], [sx + 2.2, sy + 4.6, 0], [sx - 2.2, sy + 4.6, 0], [sx - 2.4, sy + 2.2]])
    + taper([[sx - 3.6, sy - 5, 1.8], [sx - 7, sy - 8, 1.4], [sx - 7.4, sy - 12, 0.4]]) + taper([[sx + 3.6, sy - 5, 1.8], [sx + 7, sy - 8, 1.4], [sx + 7.4, sy - 12, 0.4]]);
  const smoke = cloud(ch[0] + 6, ch[1] - 14, 12) + cloud(ch[0] + 14, ch[1] - 30, 16) + cloud(ch[0] + 8, ch[1] - 50, 18);
  return svg(defs([[0, '#0a0414'], [0.5, '#2e1450'], [0.85, '#6a3a90'], [1, '#a080c0']], '#d8b8ff'), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 60, '#ffffff', 0.2, 0.7), moon(150, 30, 13, '#efe4ff', 2.6),
    path(cloud(120, 46, 30) + cloud(40, 24, 34), '#2a1440', 'opacity=".8"'),
    ridge(R, 100, 3, 5, '#2a1640'), deadTree(R, 176, 112, 70, '#1a0c28'), deadTree(R, 18, 110, 56, '#1a0c28'),
    path(tomb(130, 112, 9, 14) + tomb(160, 110, 8, 12) + cross(40, 112, 16) + tomb(58, 110, 7, 10) + cross(186, 114, 14), '#24123a'),
    ground(116, '#1a0c26'), path('M-6 124Q60 118 110 122T206 120V146H-6Z', '#120818'),
    g('filter="url(#smoke)" opacity=".55"', [path(smoke, '#9a5ad8')]), g('opacity=".55"', [path(smoke, '#5a2a8a')]),
    g('filter="url(#rim)"', [path(tomb(128, 132, 12, 20) + tomb(30, 134, 10, 16), SIL), fig(b), path(mantle(b), SIL), path(cowl(b, 1), SIL), stroke(`M${r1(lx)} 124V${r1(sy + 3)}`, 2.2), path(skull, SIL), stroke(`M${r1(rx)} ${r1(ry)}L${r1(ch[0])} ${r1(ch[1] - 6)}`, 0.7), path(censer, SIL)]),
    circ(sx - 1.7, sy - 3, 1, '#c890ff'), circ(sx + 1.7, sy - 3, 1, '#c890ff'), pool('sk', sx, sy - 3, 10, '#a060ff', 0.6),
    pool('cn', ch[0], ch[1], 12, '#b070ff', 0.8), circ(ch[0] - 1.4, ch[1], 0.7, '#e8c8ff'), circ(ch[0] + 1.4, ch[1], 0.7, '#e8c8ff'),
    circ(b.head[0] + u * 0.32, b.head[1], 0.9, '#d8a8ff'),
    specks(R, 26, 100, 40, 200, 120, '#c890ff', 0.3, 1),
  ]);
}

/** Cleric, red: a hooded fire-priest kneels on one knee before a great blazing brazier at a mountain shrine, both arms raised in prayer as embers stream up toward a red volcanic sky. */
export function nclericr() {
  const R = rng(30304);
  const face = smooth([[0.1, -1.05], [0.62, -0.85], [0.84, -0.3], [1.12, 0.06, 0], [0.84, 0.24], [0.82, 0.5], [0.58, 0.64, 0], [0.5, 0.9], [0.1, 1.0], [-0.4, 0.82], [-0.75, 0.3], [-0.7, -0.5], [-0.5, -0.9]]);
  const k = kneelR(70, 124, 66, 1, { head: face, farArm: 'L', armL: [-1.4, -0.1, -2.35, -1.45], armR: [1.0, -0.9, 1.85, -2.15] });
  const b = k.b, u = b.unit, x = b.head[0], [hx, hy] = b.head, gy = 124;
  const hood = smooth([[hx + u * 0.5, hy - u * 0.7], [hx + u * 0.02, hy - u * 0.4], [hx - u * 0.08, hy + u * 0.3], [hx + u * 0.15, hy + u * 0.9], [hx + u * 0.6, b.shoulderY + u * 0.3], [hx - u * 0.9, b.shoulderY + u * 0.4], [hx - u * 1.05, hy + u * 0.2], [hx - u * 0.75, hy - u * 0.75], [hx, hy - u * 1.15]]);
  const robe = smooth([[x - u * 0.85, b.waistY], [x - u * 1.3, b.hipY + u * 0.9], [x - u * 2.25, gy - u * 0.2], [x - u * 2.3, gy, 0], [x + u * 0.35, gy, 0], [x + u * 0.55, gy - u * 0.6], [x + u * 1.05, b.hipY + u * 0.95], [x + u * 1.7, gy - u * 1.15, 0], [x + u * 2.35, gy - u * 1.05, 0], [x + u * 2.35, b.hipY + u * 0.2], [x + u * 1.9, b.hipY - u * 0.45], [x + u * 0.6, b.hipY - u * 0.45], [x + u * 0.85, b.waistY]]);
  const folds = `M${r1(x + u * 0.5)} ${r1(b.hipY - u * 0.2)}Q${r1(x + u * 1.3)} ${r1(b.hipY - u * 0.3)} ${r1(x + u * 2.1)} ${r1(b.hipY + u * 0.05)}M${r1(x + u * 2.05)} ${r1(b.hipY + u * 0.5)}Q${r1(x + u * 2.0)} ${r1(gy - u * 1.6)} ${r1(x + u * 2.1)} ${r1(gy - u * 1.15)}M${r1(x - u * 0.5)} ${r1(b.hipY + u * 0.4)}Q${r1(x - u * 0.6)} ${r1(gy - u * 0.9)} ${r1(x - u * 0.2)} ${r1(gy - u * 0.15)}M${r1(x - u * 1.0)} ${r1(b.hipY + u * 0.9)}Q${r1(x - u * 1.5)} ${r1(gy - u * 0.6)} ${r1(x - u * 1.9)} ${r1(gy - u * 0.15)}`;
  const sleeve = (S, E, H) => { const d = [H[0] - E[0], H[1] - E[1]], W = [H[0] - d[0] * 0.15, H[1] - d[1] * 0.15]; return taper([[S[0], S[1], u * 0.8], [E[0], E[1], u * 0.75]]) + smooth([[E[0] - u * 0.35, E[1] - u * 0.1], [W[0] - u * 0.25, W[1] - u * 0.15], [W[0] + u * 0.35, W[1] + u * 0.1], [W[0] - u * 0.1, W[1] + u * 0.9], [E[0] - u * 0.2, E[1] + u * 1.45, 0], [E[0] - u * 0.5, E[1] + u * 0.6]]); };
  const shR = [x + u * 1.06, b.shoulderY + u * 0.25], shL = [x - u * 0.3, b.shoulderY + u * 0.3];
  const sleeves = sleeve(shL, b.elbows.L, b.hands.L) + sleeve(shR, b.elbows.R, b.hands.R);
  const palms = openHand(b.hands.L[0] + 0.5, b.hands.L[1] - 1.5, -70, u * 0.75, SIL) + openHand(b.hands.R[0] + 0.5, b.hands.R[1] - 1.5, -55, u * 0.8, SIL);
  const bx = 142, by = 96;
  const brazier = `M${bx - 19} ${by}Q${bx} ${by + 15} ${bx + 19} ${by}Z` + `M${bx - 20} ${by - 1.5}h40v2.6h-40Z` + taper([[bx - 6, by + 6, 2.2], [bx - 12, 124, 1.8]]) + taper([[bx + 6, by + 6, 2.2], [bx + 12, 124, 1.8]]) + taper([[bx, by + 8, 2.2], [bx, 124, 1.8]]);
  return svg(defs([[0, '#1a0404'], [0.45, '#6a1408'], [0.8, '#d8501a'], [1, '#ffb050']], '#ffd8a0'), [
    rect('url(#sky)'), pool('vol', 40, 50, 50, '#ff6a1a', 0.5),
    peaks(R, 100, 20, 50, 4, '#3a0c08'), path('M24 56L32 40L42 56Z', '#ff8a2a', 'opacity=".6"'),
    peaks(R, 112, 8, 22, 6, '#260806'),
    path('M44 124V52h5V124ZM186 124V52h5V124ZM38 52h158v-6h-158ZM34 46h166l-6 -6h-154Z', '#2a0a06'),
    ground(124, '#1e0806'), path('M70 130h90l4 -6h-98Z', '#2e0e08'),
    pool('brz', bx, by - 16, 54, '#ffa040', 0.75),
    g('filter="url(#rim)"', [k.svg, path(robe, SIL), solid(sleeves), palms, path(hood, SIL), path(brazier, SIL)]),
    stroke(folds, 0.5, '#ffb060', 'opacity=".55"'),
    path(flames(R, 9, bx - 15, bx + 15, by, 18, 40, 6, 10), 'url(#fire)'), path(flames(R, 5, bx - 8, bx + 8, by, 10, 20, 3, 6), '#fff6c4', 'opacity=".9"'),
    specks(R, 60, 90, 0, 200, 96, '#ffb060', 0.3, 1.2), sparkles(R, 6, 110, 10, 190, 60, '#fff0c0', 1.6),
    circ(hx + u * 0.42, hy - u * 0.04, 0.7, '#ffd890'), pool('sym', x + u * 0.7, b.shoulderY + u * 1.2, 6, '#ffd060', 0.95), path(sunDisc(x + u * 0.7, b.shoulderY + u * 1.2, 1.4, 8), '#ffe8a0'), stroke(`M${r1(hx + u * 0.3)} ${r1(hy + u * 0.85)}L${r1(x + u * 0.7)} ${r1(b.shoulderY + u * 0.9)}`, 0.4, '#ffd890', 'opacity=".8"'), pool('lh', b.hands.L[0], b.hands.L[1] - 3, 10, '#ffc060', 0.55), pool('rh', b.hands.R[0], b.hands.R[1] - 3, 11, '#ffc060', 0.6),
  ]);
}

/** Cleric, green: a forest healer with a leaf circlet walks through a sunlit mossy wood, a lantern of green light hanging from the crook of her tall staff and a bundle of healing herbs in her other hand. */
export function nclericg() {
  const R = rng(30305);
  const b = biped({ x: 110, ground: 124, h: 70, build: 0.92, robe: 1, armL: [0.5, 1.0, 1.5, 1.4], armR: [0.6, 0.6, 1.2, 0.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const top = hy - u * 2.4;
  const crook = `M${r1(rx)} 124V${r1(top)}C${r1(rx)} ${r1(top - 8)} ${r1(rx + 10)} ${r1(top - 8)} ${r1(rx + 10)} ${r1(top)}`;
  const lan = [rx + 10, top + 10];
  const lantern = `M${r1(lan[0] - 3)} ${r1(lan[1] - 3.5)}h6l1 2v4l-1 2h-6l-1 -2v-4Z` + `M${r1(lan[0] - 2)} ${r1(lan[1] - 5)}h4v1.6h-4Z`;
  const leaves = [-3, -1.6, 0, 1.6, 3].map((k) => { const a = (-90 + k * 14) * Math.PI / 180, x0 = hx + Math.cos(a) * u * 0.62, y0 = hy + u * 0.1 + Math.sin(a) * u * 0.62, x1 = hx + Math.cos(a) * u * 1.05, y1 = hy + u * 0.1 + Math.sin(a) * u * 1.05; return taper([[x0, y0, u * 0.12], [(x0 + x1) / 2, (y0 + y1) / 2, u * 0.32], [x1, y1, u * 0.05]]); }).join('');
  const herbs = [-26, -8, 10].map((d) => { const a = (d - 100) * Math.PI / 180, ex = lx + Math.cos(a) * 14, ey = ly + Math.sin(a) * 14; let s = taper([[lx, ly + 3, 0.7], [ex, ey, 0.5]]); for (const t of [0.45, 0.7, 0.95]) { const px = lx + Math.cos(a) * 14 * t, py = ly + Math.sin(a) * 14 * t; for (const sd of [-1, 1]) { const la = a + sd * 0.9; s += taper([[px, py, 0.3], [px + Math.cos(la) * 1.6, py + Math.sin(la) * 1.6, 1.4], [px + Math.cos(la) * 3.2, py + Math.sin(la) * 3.2, 0.2]]); } } return s; }).join('');
  return svg(defs([[0, '#0a2010'], [0.5, '#2e6a2a'], [0.85, '#a8c860'], [1, '#f0e8a0']], '#f0ffc0'), [
    rect('url(#sky)'), pool('sun', 150, 10, 70, '#fff4b0', 0.6),
    beam(150, -4, 120, 124, 6, 18, '#fff4c0', 0.22), beam(176, -4, 160, 124, 4, 12, '#fff4c0', 0.18),
    g('filter="url(#soft)" opacity=".55"', [leafy(R, 40, 112, 90, '#2e5a28'), leafy(R, 170, 108, 80, '#2e5a28'), pine(80, 108, 50, '#2e5a28')]),
    ridge(R, 108, 3, 4, '#3a6a30', 'opacity=".7"'),
    leafy(R, 10, 130, 140, '#0e2410'), leafy(R, 196, 130, 130, '#0e2410'),
    ground(124, '#173016'), path(smooth([[-6, 128], [50, 122], [120, 126], [206, 121], [206, 146], [-6, 146]]), '#10240e'),
    g('filter="url(#rim)"', [fig(b), path(mantle(b), SIL), solid(leaves), stroke(crook, 2.2), stroke(`M${r1(lan[0])} ${r1(top)}V${r1(lan[1] - 5)}`, 0.6), path(lantern, SIL), solid(herbs)]),
    pool('lan', lan[0], lan[1], 20, '#a8ff6a', 0.9), path(`M${r1(lan[0] - 2)} ${r1(lan[1] - 2)}h4v4h-4Z`, '#e8ffc0'),
    pool('herb', lx, ly - 8, 10, '#c8ff8a', 0.5),
    eye(hx - u * 0.22, hy + u * 0.05, 0.6, '#d8ff9a', -1), eye(hx + u * 0.22, hy + u * 0.05, 0.6, '#d8ff9a', 1),
    grass(R, 122, 142, 60, '#0c200c', 5, 12), fern(-4, 142, 40, -0.8, 0.05, '#0a1c0a', 11), fern(204, 142, 38, -2.3, -0.05, '#0a1c0a', 10),
    specks(R, 30, 0, 20, 200, 120, '#e8ffa0', 0.3, 1),
  ]);
}

/** Cleric, multicolor: a hooded arbiter-priest stands where a golden dawn meets a violet night, holding a glowing balance scale high in one hand, sun-light in one pan and moon-shadow in the other, an open prayer book in the other hand. */
export function nclericm() {
  const R = rng(30306);
  const b = biped({ x: 100, ground: 124, h: 72, build: 1.0, robe: 1, armL: [0.8, 0.7, 1.3, 1.0], armR: [0.8, -0.8, 1.0, -2.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const tx = rx, ty = ry - 4, bar = ty - 1;
  const pl = [tx - 14, bar + 14], pr = [tx + 14, bar + 14];
  const scale = `M${r1(tx - 1)} ${r1(ry + 1)}V${r1(ty - 4)}h2V${r1(ry + 1)}Z` + `M${r1(tx - 15)} ${r1(bar - 1)}h30v2h-30Z` + [pl, pr].map(([px, py]) => `M${r1(px - 6)} ${r1(py)}Q${r1(px)} ${r1(py + 4.5)} ${r1(px + 6)} ${r1(py)}Z`).join('');
  const chains = [pl, pr].map(([px, py]) => `M${r1(px)} ${r1(bar)}L${r1(px - 5.6)} ${r1(py)}M${r1(px)} ${r1(bar)}L${r1(px + 5.6)} ${r1(py)}`).join('');
  const book = `M${r1(lx)} ${r1(ly + 1)}Q${r1(lx - 4)} ${r1(ly - 4)} ${r1(lx - 10)} ${r1(ly - 3)}L${r1(lx - 10)} ${r1(ly + 2)}Q${r1(lx - 4)} ${r1(ly + 1)} ${r1(lx)} ${r1(ly + 5)}Q${r1(lx + 4)} ${r1(ly + 1)} ${r1(lx + 10)} ${r1(ly + 2)}L${r1(lx + 10)} ${r1(ly - 3)}Q${r1(lx + 4)} ${r1(ly - 4)} ${r1(lx)} ${r1(ly + 1)}Z`;
  return svg(defs([[0, '#0a0618'], [0.55, '#3a2a5a'], [1, '#c8a8a0']], '#fff0d0', [lin('split', [[0, '#ffd870', 0.75], [0.45, '#ffd870', 0.2], [0.55, '#8a50d0', 0.2], [1, '#6a30b0', 0.75]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    pool('sun', 26, 70, 60, '#ffe080', 0.85), circ(26, 70, 11, '#fff4c8', 'filter="url(#soft)"'), rays(26, 70, 14, 70, 18, '#fff0b0', 1, 0.4),
    moon(172, 30, 10, '#efe0ff', 2.4), specks(R, 40, 120, 0, 200, 70, '#ffffff', 0.2, 0.8),
    path('M182 26a10 10 0 1 0 0 8a8 8 0 1 1 0 -8Z', '#3a2a5a', 'opacity=".9"'),
    ridge(R, 104, 4, 5, '#2a1e3a'), path('M-6 112Q40 104 100 110T206 106V146H-6Z', '#4a3a2a', 'opacity=".7"'),
    path('M100 110Q150 104 206 106V146H100Z', '#2a1a40', 'opacity=".7"'),
    ground(124, '#1a1222'), stroke('M-6 124H100', 0.8, '#ffd890', 'opacity=".6"'), stroke('M100 124H206', 0.8, '#c8a0ff', 'opacity=".6"'),
    g('filter="url(#rim)"', [fig(b), path(mantle(b), SIL), path(cowl(b, 1), SIL), path(stole(b, 4.0), SIL), path(scale, SIL), stroke(chains, 0.6), path(book, SIL)]),
    pool('pl', pl[0], pl[1] - 3, 13, '#ffd860', 0.95), path(sunDisc(pl[0], pl[1] - 3.6, 2.6, 8), '#fff4c0'),
    pool('pr', pr[0], pr[1] - 3, 13, '#a060ff', 0.95), path(`M${r1(pr[0] + 2.4)} ${r1(pr[1] - 6.8)}a3.2 3.2 0 1 0 0 6a2.5 2.5 0 1 1 0 -6Z`, '#e8d8ff'),
    pool('bk', lx, ly - 3, 14, '#fff0c0', 0.6), stroke(`M${r1(lx - 7)} ${r1(ly - 2.4)}l6 2M${r1(lx - 7)} ${r1(ly)}l6 2M${r1(lx + 1)} ${r1(ly + 1)}l6 -2M${r1(lx + 1)} ${r1(ly - 1.4)}l6 -2`, 0.4, '#ffe8b0'),
    stroke(stole(b, 4.0).replace(/Z/g, ''), 0.5, '#ffd870', 'opacity=".6"'),
    sparkles(R, 6, 10, 20, 90, 100, '#fff8e0', 1.6), specks(R, 24, 110, 40, 200, 120, '#c890ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ elves */

/** Elf, white: a long-eared elf sentinel with flowing hair and a cape stands on a dawn hillside, a leaf-shaped shield on one arm and a tall pennoned spear planted at her side, white spires and banners on the plains behind. */
export function nelfw() {
  const R = rng(30311);
  const b = biped({ x: 96, ground: 122, h: 72, build: 1.0, stance: 0.7, armL: [0.9, 0.9, 1.7, 1.2], armR: [0.6, 0.8, 1.3, 0.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const top = hy - u * 3.4;
  const spearHead = `M${r1(rx)} ${r1(top - 9)}Q${r1(rx + 3)} ${r1(top - 3)} ${r1(rx)} ${r1(top + 1)}Q${r1(rx - 3)} ${r1(top - 3)} ${r1(rx)} ${r1(top - 9)}Z`;
  const pennon = `M${r1(rx)} ${r1(top + 2)}C${r1(rx + 8)} ${r1(top)} ${r1(rx + 14)} ${r1(top + 6)} ${r1(rx + 22)} ${r1(top + 4)}L${r1(rx + 16)} ${r1(top + 8)}L${r1(rx + 21)} ${r1(top + 12)}C${r1(rx + 13)} ${r1(top + 14)} ${r1(rx + 7)} ${r1(top + 10)} ${r1(rx)} ${r1(top + 11)}Z`;
  const sy = ly - 10, sx = lx - 1;
  const shield = `M${r1(sx)} ${r1(sy - 4)}Q${r1(sx + 9)} ${r1(sy + 6)} ${r1(sx)} ${r1(sy + 26)}Q${r1(sx - 9)} ${r1(sy + 6)} ${r1(sx)} ${r1(sy - 4)}Z`;
  const cape = smooth([[hx + u * 0.6, b.shoulderY], [hx + u * 1.3, b.hipY], [hx + u * 2.4, b.ground - u * 0.4, 0], [hx + u * 0.4, b.ground - u * 0.9], [hx - u * 0.6, b.shoulderY + u * 0.4]]);
  const spire = (x, h) => `M${x - 2.4} 108V${108 - h}L${x} ${108 - h - 8}L${x + 2.4} ${108 - h}V108Z`;
  return svg(defs([[0, '#3a4a78'], [0.5, '#c8a878'], [0.82, '#ffe0a0'], [1, '#fff6d8']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 150, 96, 70, '#fff0b8', 0.8), circ(150, 98, 12, '#fffbe8', 'filter="url(#soft)"'), rays(150, 98, 16, 120, 30, '#fff4d0', 1.1, 0.35),
    path(cloud(40, 30, 30) + cloud(170, 24, 36), '#f0d8b0', 'opacity=".55"'),
    ridge(R, 106, 2, 5, '#b89868', 'opacity=".8"'),
    path(spire(150, 22) + spire(158, 30) + spire(166, 18) + spire(30, 16) + spire(36, 24), '#a88a60'),
    path('M158 70L158 62L168 65L158 68Z', '#fff0c0'),
    path('M-6 112Q60 100 120 108T206 110V146H-6Z', '#6a5434'),
    path('M-6 122Q50 112 110 118T206 124V146H-6Z', '#3a2c1a'),
    grass(R, 118, 134, 40, '#2a1e10', 4, 9),
    g('filter="url(#rim)"', [path(cape, SIL), solid(taper([[hx, hy - u * 0.6, u * 1.0], [hx, hy + u * 0.6, u * 1.3], [hx - u * 0.15, hy + u * 1.9, u * 1.25], [hx - u * 0.35, hy + u * 2.6, u * 0.4]])), fig(b), path(earsFront(b, 1), SIL), stroke(`M${r1(rx)} 122V${r1(top)}`, 2), path(spearHead, SIL), path(pennon, SIL), path(shield, SIL)]),
    stroke(`M${r1(sx)} ${r1(sy + 1)}V${r1(sy + 18)}M${r1(sx - 4)} ${r1(sy + 6)}Q${r1(sx)} ${r1(sy + 4)} ${r1(sx + 4)} ${r1(sy + 6)}`, 0.7, '#ffd870'),
    stroke(`M${r1(hx - u * 0.55)} ${r1(hy - u * 0.35)}Q${r1(hx)} ${r1(hy - u * 0.6)} ${r1(hx + u * 0.55)} ${r1(hy - u * 0.35)}`, 0.8, '#ffd870'),
    eye(hx - u * 0.22, hy + u * 0.05, 0.55, '#fff0b0', -1), eye(hx + u * 0.22, hy + u * 0.05, 0.55, '#fff0b0', 1),
    pool('tip', rx, top - 4, 10, '#fff4c0', 0.8), path(sparkle(rx, top - 5, 3.5), '#ffffff'),
    sparkles(R, 8, 10, 10, 190, 90, '#fff8e0', 1.6), specks(R, 30, 0, 40, 200, 120, '#fff0c0', 0.3, 0.9),
  ]);
}

/** Elf, blue: a slender elf mage in profile stands on a sea cliff under the moon, long hair and cloak streaming in the wind, one hand reaching out over the waves holding a floating orb of blue light. */
export function nelfu() {
  const R = rng(30312);
  const b = biped({ x: 84, ground: 108, h: 70, build: 0.9, robe: 0.7, head: sideHead(1), armL: [0.9, 1.0, 1.6, 1.5], armR: [1.2, -0.1, 2.5, -0.5] });
  const u = b.unit, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const ox = rx + 7, oy = ry - 6;
  const cloak = smooth([[hx - u * 0.5, b.shoulderY - u * 0.1], [hx - u * 1.6, b.waistY], [hx - u * 3.6, b.waistY + u * 1.2, 0], [hx - u * 2.6, b.hipY + u * 1.4], [hx - u * 3.2, b.ground - u * 0.6, 0], [hx - u * 0.9, b.ground - u * 0.3], [hx + u * 0.6, b.shoulderY + u * 0.6]]);
  return svg(defs([[0, '#020818'], [0.5, '#0c2a5a'], [0.85, '#2a6aa8'], [1, '#7ab8e0']], '#bfeaff'), [
    rect('url(#sky)'), specks(R, 80, 0, 0, 200, 70, '#ffffff', 0.2, 0.8), moon(164, 28, 12, '#eef8ff', 2.8),
    path(cloud(120, 40, 26) + cloud(30, 26, 30), '#173a6a', 'opacity=".8"'),
    path('M-6 84Q60 80 120 84T206 82V146H-6Z', '#0e3058'), stroke('M120 92Q150 90 190 94M130 100Q160 98 200 102', 0.7, '#bfeaff', 'opacity=".5"'),
    beam(164, 40, 170, 140, 2, 18, '#e8f8ff', 0.15),
    path('M100 116C130 104 160 100 206 104V146H120Z', '#174a7a', 'opacity=".8"'), stroke('M120 112C140 104 170 100 206 104', 0.9, '#e8f8ff', 'opacity=".7"'),
    path('M-6 108H112L118 114L114 124L120 146H-6Z', '#0a1626'), stroke('M-6 108H112L118 114L114 124', 0.8, '#8ad0ff', 'opacity=".7"'),
    g('filter="url(#rim)"', [path(cloak, SIL), solid(hairLow(b, -1, 3.4)), fig(b), path(ears(b, 1, 1.1), SIL)]),
    eye(hx + u * 0.42, hy - u * 0.02, 0.5, '#bfeaff', 1),
    pool('orb', ox, oy, 26, '#6ac8ff', 0.95), circ(ox, oy, 4.4, '#bfeaff'), circ(ox - 1, oy - 1, 2, '#ffffff'),
    vortex(ox, oy, 10, '#bfeaff', 4, 0.6), glowLine(`M${r1(ox + 5)} ${r1(oy + 2)}Q${r1(ox + 26)} ${r1(oy + 20)} ${r1(ox + 50)} ${r1(oy + 40)}`, 0.6, '#6ac8ff', '#e8f8ff', 0.4),
    stroke(`M${r1(hx - u * 0.5)} ${r1(hy - u * 0.35)}Q${r1(hx)} ${r1(hy - u * 0.65)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}`, 0.7, '#8ad8ff'),
    sparkles(R, 10, 110, 10, 200, 90, '#e8f8ff', 1.6), specks(R, 20, 0, 60, 120, 110, '#bfeaff', 0.2, 0.7),
  ]);
}

/** Elf, black: a masked elf assassin with long pointed ears and a curling braid crouches low in a moonlit dead forest, two curved daggers drawn, one held forward and one reversed behind, violet mist rising around her. */
export function nelfb() {
  const R = rng(30313);
  const h = 66, U = h / 7.5, gy = 124, x = 98, lean = 10;
  const b = biped({ x, ground: gy + U * 1.25, h, build: 0.95, robe: 0, armL: [0.8, 1.35, 1.15, 2.55], armR: [1.2, 0.25, 2.2, 0.75] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head, hp = b.hipY, lw = u * 0.5 * 0.95;
  const knife = (px, py, deg, len, flip = 1) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s * flip, ny = c * flip; const P = (t, o) => `${r1(px + c * t + nx * o)} ${r1(py + s * t + ny * o)}`; return `M${P(0, -1.2)}Q${P(len * 0.5, -2.6)} ${P(len, 1.6)}Q${P(len * 0.55, 0.6)} ${P(0, 1.2)}Z` + `M${P(-0.5, -3)}L${P(0.6, -3)}L${P(0.6, 3)}L${P(-0.5, 3)}Z`; };
  const bp = [[hx - u * 0.3, hy + u * 0.1], [hx - u * 1.0, hy + u * 0.3], [hx - u * 1.6, hy + u * 0.75], [hx - u * 2.1, hy + u * 1.35], [hx - u * 2.35, hy + u * 2.0]];
  const braid = taper([[...bp[0], u * 0.5], [...bp[1], u * 0.46], [...bp[2], u * 0.4], [...bp[3], u * 0.32], [...bp[4], u * 0.1]]) + dot(bp[4][0], bp[4][1] + 1.2, u * 0.16);
  const bands = bp.slice(1, 4).map(([px, py]) => `M${r1(px - 1.4)} ${r1(py - 1.2)}L${r1(px + 1.2)} ${r1(py + 1.2)}`).join('');
  const ka = [x + u * 1.9, hp + u * 0.35], fa = [x + u * 2.0, gy - u * 0.35];
  const kb = [x - u * 1.6, hp + u * 1.0], fb = [x - u * 2.6, gy - u * 0.4];
  const legs = taper([[x + u * 0.3, hp, lw * 1.35], [...ka, lw * 1.0]]) + dot(...ka, lw * 0.5) + taper([[...ka, lw * 0.95], [...fa, lw * 0.65]])
    + smooth([[fa[0] - u * 0.35, gy - u * 0.6], [fa[0] + u * 0.3, gy - u * 0.55], [fa[0] + u * 1.0, gy - u * 0.12], [fa[0] + u * 1.0, gy, 0], [fa[0] - u * 0.45, gy, 0]])
    + taper([[x - u * 0.3, hp, lw * 1.35], [...kb, lw * 1.0]]) + dot(...kb, lw * 0.5) + taper([[...kb, lw * 0.95], [...fb, lw * 0.65]])
    + smooth([[fb[0] + u * 0.3, gy - u * 0.75], [fb[0] - u * 0.3, gy - u * 0.5], [fb[0] - u * 0.9, gy, 0], [fb[0] + u * 0.1, gy, 0]]);
  const id = 'crb';
  const rot = `transform="rotate(${lean} ${x} ${r1(hp)})"`;
  const upper = `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(hp + u * 0.35 + 10)}"/></clipPath><g ${rot}><g clip-path="url(#${id})">${fig(b)}</g>${solid(braid)}${path(earsFront(b, 0.85), SIL)}${path(knife(rx, ry, -30, 16), SIL)}${path(knife(lx, ly, 115, 13, -1), SIL)}</g>`;
  return svg(defs([[0, '#06020e'], [0.5, '#24103e'], [0.85, '#4e2a78'], [1, '#8a6ab0']], '#d8b8ff'), [
    rect('url(#sky)'), moon(124, 34, 18, '#efe4ff', 2.2),
    deadTree(R, 26, 126, 120, '#1e0e30'), deadTree(R, 176, 126, 110, '#1e0e30'),
    g('filter="url(#soft)" opacity=".7"', [deadTree(R, 60, 110, 60, '#3a2058'), deadTree(R, 146, 108, 54, '#3a2058')]),
    ridge(R, 112, 3, 5, '#2a1444'), g('filter="url(#smoke)" opacity=".6"', [path(cloud(40, 112, 30) + cloud(160, 114, 34) + cloud(100, 122, 40), '#7a4ab0')]),
    ground(124, '#140a20'),
    g('filter="url(#rim)"', [solid(legs), upper]),
    `<g ${rot}>${stroke(bands, 0.5, '#c8a0ff', 'opacity=".8"')}${eye(hx - u * 0.22, hy + u * 0.05, 0.55, '#d8a8ff', -1)}${eye(hx + u * 0.22, hy + u * 0.05, 0.55, '#d8a8ff', 1)}${stroke(`M${r1(rx + 2)} ${r1(ry - 2.5)}L${r1(rx + 13)} ${r1(ry - 9)}`, 0.5, '#e8d8ff', 'opacity=".8"')}</g>`,
    specks(R, 40, 0, 50, 200, 124, '#c890ff', 0.3, 1), sparkles(R, 6, 60, 10, 140, 50, '#ffffff', 1.4),
  ]);
}

/** Elf, green: a lean long-eared elf archer in profile draws a longbow to the cheek in a sunlit forest glade, quiver on his back, the arrow aimed past great trees and ferns. */
export function nelfg() {
  const R = rng(30314);
  const b0 = biped({ x: 92, ground: 124, h: 70, build: 0.9, stance: 0.9 });
  const u = b0.unit;
  const b = biped({ x: 92, ground: 124, h: 70, build: 0.9, stance: 0.9, head: sideHead(1), armR: [1.3, -0.15, 2.7, -0.3], armL: [-0.1, -0.25, -1.4, -1.0] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const bt = [rx - 6, ry - 22], bb = [rx - 6, ry + 22];
  const bow = `M${r1(bt[0])} ${r1(bt[1])}Q${r1(rx + 12)} ${r1(ry)} ${r1(bb[0])} ${r1(bb[1])}`;
  const qa = [hx - u * 1.15, b.shoulderY + u * 0.2], qb = [hx - u * 0.35, b.waistY + u * 0.2];
  const quiver = taper([[...qa, u * 0.55], [...qb, u * 0.55]]) + [0, 1, 2].map((i) => taper([[qa[0] + i * 1.2, qa[1] + 1, 0.6], [qa[0] - u * 0.55 + i * 1.6, qa[1] - u * 0.9, 0.5]])).join('') + [0, 1, 2].map((i) => `M${r1(qa[0] - u * 0.55 + i * 1.6)} ${r1(qa[1] - u * 0.9)}l-1.8 -1.6l2.4 -.6Z`).join('');
  const hairS = taper([[hx - u * 0.2, hy - u * 0.75, u * 0.55], [hx - u * 0.6, hy + u * 0.2, u * 0.6], [hx - u * 0.85, hy + u * 1.0, u * 0.45], [hx - u * 1.3, hy + u * 1.5, u * 0.1]]);
  return svg(defs([[0, '#0c2414'], [0.5, '#2e6430'], [0.82, '#a8c060'], [1, '#f0e8a8']], '#f4ffc8'), [
    rect('url(#sky)'), pool('sun', 160, 40, 70, '#fff6c0', 0.7),
    beam(166, -4, 140, 124, 5, 16, '#fff4c0', 0.2), beam(120, -4, 100, 124, 3, 10, '#fff4c0', 0.14),
    g('filter="url(#soft)" opacity=".55"', [leafy(R, 150, 110, 80, '#2e5a2e'), leafy(R, 60, 108, 70, '#2e5a2e'), pine(110, 106, 46, '#2e5a2e'), pine(190, 110, 52, '#2e5a2e')]),
    ridge(R, 108, 3, 4, '#4a7a40', 'opacity=".6"'),
    leafy(R, 12, 132, 150, '#0e2612'), leafy(R, 196, 134, 120, '#0e2612'),
    ground(124, '#173418'), path(smooth([[-6, 127], [60, 121], [130, 125], [206, 120], [206, 146], [-6, 146]]), '#10260e'),
    g('filter="url(#rim)"', [solid(quiver), solid(hairS), fig(b), path(ears(b, 1, 1.1), SIL), stroke(bow, 2.4)]),
    stroke(`M${r1(bt[0])} ${r1(bt[1])}L${r1(lx)} ${r1(ly)}L${r1(bb[0])} ${r1(bb[1])}`, 0.5, '#f4ffc8', 'opacity=".95"'),
    stroke(`M${r1(lx)} ${r1(ly)}L${r1(rx + 18)} ${r1(ry + (ry - ly) * 0.3)}`, 0.9, '#f4ffc8'),
    path(`M${r1(rx + 18)} ${r1(ry + (ry - ly) * 0.3)}l-3.8 -2.2l.2 4.2Z`, '#f4ffc8'),
    eye(hx + u * 0.42, hy - u * 0.02, 0.5, '#d8ff8a', 1),
    grass(R, 122, 142, 70, '#0c220e', 5, 13), fern(-4, 142, 46, -0.8, 0.05, '#0a1e0c', 12), fern(204, 142, 42, -2.3, -0.05, '#0a1e0c', 11),
    specks(R, 30, 0, 20, 200, 120, '#eaffb0', 0.3, 1),
  ]);
}

/** Elf, multicolor: a long-eared elf druid with a crown of leaves stands where a green forest meets a fiery sunset, raising a branching living staff that spins a spiral of green leaves and orange embers around her. */
export function nelfm() {
  const R = rng(30315);
  const b = biped({ x: 100, ground: 124, h: 72, build: 0.95, robe: 1, armL: [0.8, 1.1, 1.5, 1.7], armR: [0.7, -0.8, 0.9, -2.1] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const top = ry - 18;
  const staff = taper([[rx, 124, 2.4], [rx - 0.5, ry, 2.2], [rx, top, 1.8]]) + taper([[rx, top + 2, 1.4], [rx - 5, top - 5, 1], [rx - 7, top - 11, 0.3]]) + taper([[rx, top + 1, 1.4], [rx + 5, top - 6, 1], [rx + 6, top - 12, 0.3]]) + taper([[rx, top, 1.3], [rx + 0.5, top - 8, 0.3]]);
  const leaves = [[rx - 7, top - 11, -40], [rx + 6, top - 12, 30], [rx + 0.5, top - 8, -10], [rx - 4, top - 4, -70], [rx + 4, top - 4, 60]].map(([x, y, d]) => { const a = ((d - 90) * Math.PI) / 180; return taper([[x, y, 0.4], [x + Math.cos(a) * 2.5, y + Math.sin(a) * 2.5, 2.2], [x + Math.cos(a) * 5, y + Math.sin(a) * 5, 0.2]]); }).join('');
  const crown = [-2, -1, 0, 1, 2].map((k) => { const a = (-90 + k * 22) * Math.PI / 180, x0 = hx + Math.cos(a) * u * 0.6, y0 = hy + Math.sin(a) * u * 0.62, x1 = hx + Math.cos(a) * u * 1.05, y1 = hy + Math.sin(a) * u * 1.08; return taper([[x0, y0, u * 0.12], [(x0 + x1) / 2, (y0 + y1) / 2, u * 0.3], [x1, y1, u * 0.05]]); }).join('');
  let spiral = ''; for (let i = 0; i < 18; i++) { const t = i / 18, a = t * Math.PI * 4, rr = 6 + t * 26; spiral += `${i ? 'L' : 'M'}${r1(rx + Math.cos(a) * rr)} ${r1(top - 6 + Math.sin(a) * rr * 0.55 + t * 20)}`; }
  const swirlLeaves = Array.from({ length: 12 }, (_, i) => { const t = i / 12, a = t * Math.PI * 4 + 0.4, rr = 8 + t * 26; const x = rx + Math.cos(a) * rr, y = top - 6 + Math.sin(a) * rr * 0.55 + t * 20; return { x, y, warm: Math.cos(a) > 0 }; });
  const leafAt = (x, y, deg) => { const a = (deg * Math.PI) / 180; return taper([[x, y, 0.3], [x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.8], [x + Math.cos(a) * 4.4, y + Math.sin(a) * 4.4, 0.2]]); };
  return svg(defs([[0, '#0e1a10'], [0.55, '#3a4a20'], [1, '#e8a050']], '#fff0c0', [lin('split', [[0, '#3ab04a', 0.55], [0.45, '#3ab04a', 0.1], [0.55, '#ff6a1a', 0.1], [1, '#ff6a1a', 0.6]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    pool('sun', 176, 92, 60, '#ffb040', 0.9), circ(176, 94, 12, '#fff0b0', 'filter="url(#soft)"'), rays(176, 94, 14, 90, 24, '#ffd890', 1, 0.35),
    peaks(R, 108, 10, 30, 4, '#5a1e10', 'opacity=".6"'),
    pine(8, 126, 96, '#0e2a12'), pine(30, 124, 72, '#14361a'), leafy(R, 56, 120, 70, '#1e4a22'),
    beam(30, -4, 60, 124, 3, 12, '#c8ff8a', 0.15),
    path('M150 124L160 112L170 116L182 108L196 114L206 110V124Z', '#3a1408'),
    ground(124, '#1a1a0e'), path('M-6 124H100V146H-6Z', '#10260e', 'opacity=".8"'), path('M100 124H206V146H100Z', '#2a0e06', 'opacity=".8"'),
    grass(R, 122, 140, 30, '#0c200c', 4, 10),
    g('filter="url(#rim)"', [fig(b), path(earsFront(b, 1), SIL), solid(crown), solid(staff), solid(leaves)]),
    stroke(spiral, 0.6, '#ffe8a0', 'opacity=".5"'),
    ...swirlLeaves.map(({ x, y, warm }, i) => path(leafAt(x, y, i * 47), warm ? '#ff9a3a' : '#8aff6a', 'opacity=".9"')),
    pool('st', rx, top - 6, 16, '#d8ff8a', 0.8), pool('lh', lx, ly - 2, 10, '#ffb060', 0.6),
    eye(hx - u * 0.22, hy + u * 0.05, 0.55, '#d8ff9a', -1), eye(hx + u * 0.22, hy + u * 0.05, 0.55, '#ffd890', 1),
    specks(R, 24, 110, 20, 200, 120, '#ffb060', 0.3, 1.1), specks(R, 24, 0, 20, 90, 120, '#c8ff8a', 0.3, 1),
  ]);
}
