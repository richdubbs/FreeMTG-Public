// Creature kinds, part 7: shamans and biomechanical horrors, one generic portrait per kind and color.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, moon, solid, blobPath } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames, horns } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles } from './spellkit.mjs';
import { hero, shaft, cape } from './pw5.mjs';

const defs = (sky, rim, extra = []) => [sky.length && Array.isArray(sky[0]) ? lin('sky', sky) : sky, fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const rot = (deg, x, y, kids) => `<g transform="rotate(${deg} ${r1(x)} ${r1(y)})">${kids.join('')}</g>`;
const at = (x, y, s, d, fill = SIL) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})">${solid(d, fill)}</g>`;
/** A curved scythe blade from (x, y) along deg, bellying toward side (1 or -1). */
const scythe = (x, y, deg, len, w, side = 1) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s * side, ny = c * side, Q = (t, o) => P(x + c * len * t + nx * o, y + s * len * t + ny * o); return `M${Q(0, -w * 0.4)}Q${Q(0.5, w * 1.6)} ${Q(1, w * 0.2)}Q${Q(0.55, w * 0.6)} ${Q(0, w * 0.5)}Z`; };

/* ------------------------------------------------------------------ shaman parts */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A small cowl hugging the head, open toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A forehead band around the head. */
const band = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.62, hy - u * 0.42)}Q${P(hx, hy - u * 0.62)} ${P(hx + u * 0.62, hy - u * 0.42)}V${r1(hy - u * 0.18)}Q${P(hx, hy - u * 0.38)} ${P(hx - u * 0.62, hy - u * 0.18)}Z`; };
/** A fan of feathers rising behind the head, angles in degrees (−90 is straight up). */
const featherFan = (b, angs, len) => { const u = b.unit, [hx, hy] = b.head; return angs.map((a) => { const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), x0 = hx + c * u * 0.4, y0 = hy - u * 0.35 + s * u * 0.3; return taper([[x0, y0, u * 0.22], [x0 + c * len * 0.5, y0 + s * len * 0.5, u * 0.45], [x0 + c * len, y0 + s * len, u * 0.1]]); }).join(''); };
/** Ragged fur hanging from the waist to the knees. */
const rags = (b, w = 1, l = 1) => { const u = b.unit, x = b.head[0], y = b.waistY; let d = `M${P(x - u * 0.95 * w, y)}`; for (let i = 0; i < 6; i++) d += `l${r1(u * 0.16 * w)} ${r1(u * (i % 2 ? -0.7 : 1.4) * l)}`; d += `l${r1(u * 0.16 * w)} ${r1(u * 1.0 * l)}`; for (let i = 0; i < 5; i++) d += `l${r1(u * 0.16 * w)} ${r1(u * (i % 2 ? 0.9 : -0.8) * l)}`; return d + `L${P(x + u * 0.95 * w, y)}Z`; };
/** Beads strung across the chest from shoulder to shoulder. */
const beads = (b, color, n = 9, sag = 1.1) => { const u = b.unit, x = b.head[0], y = b.shoulderY + u * 0.1; return Array.from({ length: n }, (_, i) => { const t = i / (n - 1), k = (t - 0.5) * 2; return circ(x + k * u * 0.8, y + (1 - k * k) * u * sag, u * (i === (n - 1) / 2 ? 0.2 : 0.1), color); }).join(''); };
/** Hanging feathers on a cord below a point. */
const hangers = (x, y, n, len, w = 2) => Array.from({ length: n }, (_, i) => { const dx = (i - (n - 1) / 2) * w * 1.4; return `M${P(x + dx * 0.4, y)}L${P(x + dx, y + len * 0.5)}` + ''; }).join('') ;
const featherOn = (x, y, len, w, lean = 0) => taper([[x, y, w * 0.3], [x + lean * 0.5, y + len * 0.45, w], [x + lean, y + len, w * 0.15]]);
/** A small horned skull, facing right. */
const ramSkull = (x, y, s) => smooth([[x - 4 * s, y - 2 * s], [x - 2 * s, y - 5 * s], [x + 3 * s, y - 5 * s], [x + 5 * s, y - 1 * s], [x + 3 * s, y + 3 * s], [x + 1 * s, y + 6 * s], [x - 2 * s, y + 6 * s], [x - 4 * s, y + 2 * s]]) + taper([[x - 3 * s, y - 4 * s, 2.6 * s], [x - 8 * s, y - 8 * s, 2 * s], [x - 10 * s, y - 2 * s, 1.4 * s], [x - 7 * s, y + 1 * s, 0.6 * s]]) + taper([[x + 2 * s, y - 4 * s, 2.6 * s], [x + 7 * s, y - 9 * s, 2 * s], [x + 10 * s, y - 3 * s, 1.4 * s], [x + 7 * s, y, 0.6 * s]]);
const reeds = (R, n, x0, x1, y, hMin, hMax) => { let d = ''; for (let i = 0; i < n; i++) { const x = between(R, x0, x1), h = between(R, hMin, hMax), l = between(R, -4, 4); d += taper([[x, y, 1.4], [x + l * 0.5, y - h * 0.6, 1], [x + l, y - h, 0.3]]); if (R() < 0.4) d += taper([[x + l * 0.6, y - h * 0.7, 2], [x + l * 0.7, y - h * 0.7 - 6, 1.6]]); } return d; };
const deadTree = (x, y, h) => taper([[x, y, h * 0.09], [x + h * 0.03, y - h * 0.5, h * 0.06], [x - h * 0.05, y - h, h * 0.02]]) + taper([[x + h * 0.02, y - h * 0.45, h * 0.04], [x + h * 0.25, y - h * 0.7, h * 0.025], [x + h * 0.4, y - h * 0.72, h * 0.01]]) + taper([[x, y - h * 0.6, h * 0.035], [x - h * 0.22, y - h * 0.82, h * 0.02], [x - h * 0.34, y - h * 0.8, h * 0.008]]) + taper([[x + h * 0.25, y - h * 0.7, h * 0.02], [x + h * 0.3, y - h * 0.88, h * 0.008]]);
const leaf = (x, y, L, a, w = 0.35) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * L * t + nx * L * o, y + s * L * t + ny * L * o); return `M${Q(0, 0)}Q${Q(0.4, w)} ${Q(1, 0)}Q${Q(0.4, -w)} ${Q(0, 0)}Z`; };
const leafyTree = (R, x, y, h) => { let d = taper([[x, y, h * 0.08], [x, y - h * 0.55, h * 0.05]]) + taper([[x, y - h * 0.4, h * 0.035], [x + h * 0.2, y - h * 0.62, h * 0.02]]) + taper([[x, y - h * 0.45, h * 0.035], [x - h * 0.18, y - h * 0.66, h * 0.02]]); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, rr = h * between(R, 0.1, 0.15); d += blobPath(x + Math.cos(a) * h * 0.2, y - h * 0.72 + Math.sin(a) * h * 0.14, rr); } return d + blobPath(x, y - h * 0.76, h * 0.16); };
/** A wisp of smoke or spirit: a soft curling line. */
const wisp = (pts, w, color, op = 0.7) => stroke(smooth(pts, false), w * 3, color, `opacity="${op * 0.5}" filter="url(#glow)"`) + stroke(smooth(pts, false), w, color, `opacity="${op}"`);

/* ------------------------------------------------------------------ horror parts */

/** A long eyeless biomechanical head with a swept-back crest (dir = facing). */
const phHead = (d = 1, crest = 1) => smooth([[-0.3, -1.0], [0.5, -0.95], [0.85, -0.4], [0.95, 0.3], [0.75, 0.75], [0.4, 1.1], [-0.15, 1.0], [-0.6, 0.5], [-1.2 - 0.4 * crest, -0.3 - 0.3 * crest], [-1.8 - 1.0 * crest, -1.0 - 0.6 * crest, 0], [-0.9, -1.0]].map(([x, y, t]) => [x * d, y, t]));
/** A narrow upright head plate with a high crest. */
const slimHead = smooth([[-0.55, -0.6], [0, -2.2, 0], [0.55, -0.6], [0.7, 0.3], [0.4, 1.05], [0, 1.2], [-0.4, 1.05], [-0.7, 0.3]]);
/** Glowing eye slits or dots on a head. */
const slits = (b, d, color, n = 3) => { const u = b.unit, [hx, hy] = b.head; return Array.from({ length: n }, (_, i) => { const x = hx + d * u * (0.15 + i * 0.22), y = hy - u * (0.25 - i * 0.08); return circ(x, y, u * 0.16, color, 'filter="url(#glow)" opacity=".8"') + circ(x, y, u * 0.07, '#ffffff'); }).join(''); };
/** A grille of teeth on the lower face. */
const teeth = (b, d, color) => { const u = b.unit, [hx, hy] = b.head; let s = `M${P(hx + d * u * 0.05, hy + u * 0.45)}`; for (let i = 0; i < 6; i++) s += `L${P(hx + d * u * (0.1 + i * 0.12), hy + u * (i % 2 ? 0.45 : 0.72))}`; return stroke(s, 0.6, color, 'opacity=".9"'); };
/** Light seams across armor plates: curved strokes in a pale color. */
const seams = (ds, color, w = 0.6, op = 0.75) => stroke(ds.join(''), w, color, `opacity="${op}"`);
/** Pale rib lines across the chest. */
const ribs = (b, color, n = 4) => { const u = b.unit, x = b.head[0]; let d = `M${P(x, b.shoulderY + u * 0.2)}V${r1(b.waistY + u * 0.1)}`; for (let i = 0; i < n; i++) { const y = b.shoulderY + u * (0.55 + i * 0.5), w = u * (0.85 - i * 0.08); d += `M${P(x - w, y + u * 0.35)}Q${P(x - w * 0.5, y - u * 0.05)} ${P(x, y)}Q${P(x + w * 0.5, y - u * 0.05)} ${P(x + w, y + u * 0.35)}`; } return d; };
/** Long hooked claw fingers splayed from a hand, pointing along deg. */
const claw = (p, deg, s) => { const a = (deg * Math.PI) / 180; return [-0.45, -0.15, 0.15, 0.45].map((k) => { const aa = a + k; return taper([[p[0], p[1], s * 0.5], [p[0] + Math.cos(aa) * s * 1.6, p[1] + Math.sin(aa) * s * 1.6, s * 0.3], [p[0] + Math.cos(aa + 0.25) * s * 2.6, p[1] + Math.sin(aa + 0.25) * s * 2.6, s * 0.1]]); }).join(''); };
/** Blade spines from the back, given base points and angles. */
const spines = (list) => list.map(([x, y, a, len, w]) => { const r = (a * Math.PI) / 180; return taper([[x, y, w], [x + Math.cos(r) * len * 0.6, y + Math.sin(r) * len * 0.6, w * 0.55], [x + Math.cos(r) * len, y + Math.sin(r) * len, 0.3]]); }).join('');
/** Black oil drips hanging from a line. */
const drips = (R, n, x0, x1, y, lMin, lMax) => { let d = ''; for (let i = 0; i < n; i++) { const x = between(R, x0, x1), l = between(R, lMin, lMax), w = between(R, 1, 2.2); d += `M${P(x - w, y)}Q${P(x - w * 0.4, y + l * 0.6)} ${P(x - w * 0.6, y + l)}A${r1(w * 0.6)} ${r1(w * 0.6)} 0 0 0 ${P(x + w * 0.6, y + l)}Q${P(x + w * 0.4, y + l * 0.6)} ${P(x + w, y)}Z`; } return d; };
/** A glossy sheen of oil: thin pale highlight arcs. */
const sheen = (x, y, w, color) => stroke(`M${P(x - w * 0.4, y - 0.6)}Q${P(x, y - 1.4)} ${P(x + w * 0.35, y - 0.4)}M${P(x - w * 0.1, y + 0.8)}h${r1(w * 0.25)}`, 0.6, color, 'opacity=".7"');
const pipeArm = (pts, w) => taper(pts.map(([x, y], i) => [x, y, w * (1 - i * 0.12)])) + pts.slice(1, -1).map(([x, y]) => blobPath(x, y, w * 0.75)).join('');

/* ------------------------------------------------------------------ shamans */

/** Black Shaman: a cowled swamp shaman with a crown of crow feathers plants a ram-skull staff in the mire and spreads a hand over a bubbling cauldron, violet spirit smoke curling up under the moon among dead trees and reeds. */
export function nshamanb() {
  const R = rng(50701);
  const b = hero(80, 122, 80, { build: 1.0, stance: 0.7, armL: [0.9, 1.1, 1.2, 2.0], armR: [1.3, 0.5, 2.6, 0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const st = shaft(b.hands.L, -90, ly - 34, b.ground - ly), [tx, ty] = st.top;
  const cx = 134, cy = 112;
  const pot = `M${P(cx - 15, cy - 8)}H${r1(cx + 15)}Q${P(cx + 16, cy + 8)} ${P(cx, cy + 9)}Q${P(cx - 16, cy + 8)} ${P(cx - 15, cy - 8)}ZM${P(cx - 17, cy - 10)}h34v3h-34ZM${P(cx - 11, cy + 6)}l-3 6h3l2 -5ZM${P(cx + 11, cy + 6)}l3 6h-3l-2 -5Z`;
  return svg(defs([[0, '#06030c'], [0.5, '#2a1444'], [0.85, '#6a4a86'], [1, '#8a70a0']], '#dcc8ff'), [
    rect('url(#sky)'), moon(160, 28, 13, '#efe4ff', 2.4),
    path(cloud(40, 22, 24) + cloud(120, 14, 18), '#1a0e2a', 'opacity=".7" filter="url(#soft)"'),
    path(deadTree(18, 108, 62) + deadTree(184, 106, 54), '#170c24'),
    ridge(R, 100, 2, 4, '#24143a'), pool('fog', 110, 104, 90, '#a080d0', 0.35),
    path('M-6 112Q60 106 120 110T206 108V146H-6Z', '#140a20'), path('M10 118Q70 114 130 118T200 116', 'none', 'stroke="#b8a0e0" stroke-width=".6" opacity=".5"'),
    pool('brew', cx, cy - 20, 40, '#c080ff', 0.55),
    wisp([[cx - 4, cy - 10], [cx - 10, cy - 24], [cx - 2, cy - 36], [rx + 2, ry - 4], [cx - 18, ry - 14], [cx - 8, 26]], 1.4, '#e0c8ff'),
    wisp([[cx + 4, cy - 10], [cx + 12, cy - 26], [cx + 4, cy - 40], [cx + 16, cy - 56], [cx + 8, 30]], 1.1, '#c8a8ff', 0.6),
    wisp([[cx, cy - 10], [cx + 2, cy - 30], [cx - 6, cy - 48], [cx + 2, cy - 64]], 0.8, '#ffffff', 0.5),
    g('filter="url(#rim)"', [path(reeds(R, 14, -4, 40, 122, 10, 26) + reeds(R, 10, 160, 206, 122, 10, 24), SIL),
      fig(b), path(rags(b, 1.1, 1.1), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), path(featherFan(b, [-150, -132, -114], u * 1.3), SIL),
      stroke(st.d, 1.8), path(ramSkull(tx, ty - 3, 1.1), SIL), path(featherOn(tx - 5, ty + 4, 12, 2.2, -2) + featherOn(tx + 4, ty + 4, 10, 2, 2), SIL),
      path(pot, SIL), ground(122, SIL)]),
    circ(tx + 1.5, ty - 4, 0.9, '#e8d0ff'), beads(b, '#e8dcf0'),
    path(`M${P(cx - 13, cy - 8)}Q${P(cx, cy - 12)} ${P(cx + 13, cy - 8)}Z`, '#e0c0ff', 'opacity=".85"'),
    specks(R, 14, cx - 14, cy - 40, cx + 14, cy - 10, '#f0e0ff', 0.4, 1.2, 0.9), specks(R, 26, 0, 0, 200, 90, '#e0d0ff', 0.2, 0.7, 0.6),
  ]);
}

/** Red Shaman: a horn-crowned shaman dances on a mountain ledge beside a roaring bonfire, beating a raised hide drum, a fur cape whipping behind him and sparks flying toward a glowing volcano. */
export function nshamanr() {
  const R = rng(50702);
  const b = hero(72, 124, 78, { build: 1.05, stance: 1.2, armL: [0.9, -0.4, 1.5, -1.9], armR: [1.2, 0.2, 2.2, -0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const dx = lx - u * 0.3, dy = ly - u * 1.1, dr = u * 1.35;
  const beat = shaft(b.hands.R, -125, u * 1.8, u * 0.2), [bx, by] = beat.top;
  const fx = 150;
  return svg(defs([[0, '#1a0406'], [0.45, '#6a1408'], [0.8, '#d05014'], [1, '#ffb050']], '#ffc890'), [
    rect('url(#sky)'),
    path('M96 92L134 40L142 46L150 38L196 92Z', '#4a1208'), path('M134 41Q142 37 150 39Q142 44 134 41Z', '#ffb040', 'opacity=".9"'), pool('vol', 142, 38, 30, '#ff8030', 0.6),
    stroke('M141 46Q138 60 132 72M146 44Q150 58 158 70', 1.4, '#ff7020', 'opacity=".7"'),
    path(cloud(130, 18, 28) + cloud(168, 12, 22), '#3a0a08', 'opacity=".7" filter="url(#smoke)"'),
    peaks(R, 98, 6, 20, 6, '#2e0a06'), ridge(R, 106, 3, 4, '#200604'),
    pool('blaze', fx, 108, 40, '#ff7020', 0.6), pool('hero', 80, 90, 50, '#ffa050', 0.3),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.2, 0.6), SIL), fig(b), path(rags(b, 1.1, 0.9), SIL), path(horns(b, 0.75), SIL), path(band(b), SIL), path(face(b, 1), SIL),
      circ(dx, dy, dr, SIL), stroke(beat.d, 1.2), circ(bx, by, 1.5, SIL),
      path(`M${fx - 18} 124L${fx - 6} 112L${fx + 8} 113L${fx + 20} 124ZM${fx - 14} 124l20 -14l3 3l-18 11ZM${fx + 14} 124l-18 -13l-3 3l17 10Z`, SIL),
      path('M-6 124Q60 118 120 122T206 120V146H-6Z', SIL)]),
    circ(dx, dy, dr * 0.72, '#ff9a4a', 'opacity=".35"'), stroke(`M${P(dx - dr * 0.5, dy)}h${r1(dr)}M${P(dx, dy - dr * 0.5)}v${r1(dr)}`, 0.5, '#ffc890', 'opacity=".5"'),
    beads(b, '#ffd8a0', 7, 0.9),
    path(flames(R, 9, fx - 14, fx + 14, 116, 18, 38, 7, 11), 'url(#fire)'), path(flames(R, 5, fx - 7, fx + 7, 116, 10, 18, 4, 6), '#fff0b0'),
    specks(R, 40, fx - 40, 20, fx + 40, 100, '#ffd070', 0.3, 1.1, 0.95), specks(R, 20, 0, 0, 200, 60, '#ffb060', 0.2, 0.6, 0.6),
  ]);
}

/** Green Shaman: an antler-crowned jungle shaman plants a feathered totem staff and lifts an open palm, a glowing green spirit bird rising from it, sunbeams falling through great leaves beside a carved totem pole. */
export function nshamang() {
  const R = rng(50703);
  const b = hero(114, 124, 80, { build: 1.0, stance: 0.75, armL: [1.2, 0.2, 2.3, -0.5], armR: [0.5, 1.1, 0.9, 2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const st = shaft(b.hands.R, -90, ry - 30, b.ground - ry), [tx, ty] = st.top;
  const ant = (d) => taper([[hx + d * u * 0.35, hy - u * 0.6, u * 0.28], [hx + d * u * 0.9, hy - u * 1.6, u * 0.2], [hx + d * u * 1.5, hy - u * 2.4, u * 0.08]]) + taper([[hx + d * u * 0.8, hy - u * 1.4, u * 0.16], [hx + d * u * 0.4, hy - u * 2.1, u * 0.06]]) + taper([[hx + d * u * 1.2, hy - u * 2.0, u * 0.14], [hx + d * u * 1.9, hy - u * 2.0, u * 0.05]]);
  const totem = 'M160 124V44h16v80Z' + 'M156 58h24v4h-24ZM156 84h24v4h-24ZM152 46l8 -6h16l8 6v4h-32Z' + 'M150 64h8v8h-8ZM178 64h8v8h-8Z';
  const sx = lx - 4, sy = ly - 14;
  const mantle = Array.from({ length: 7 }, (_, i) => leaf(hx - u * 1.1 + i * u * 0.36, b.shoulderY + u * 0.1, u * 1.0, Math.PI / 2 + (i - 3) * 0.12, 0.3)).join('');
  return svg(defs([[0, '#062010'], [0.5, '#1e5a26'], [0.85, '#8aa840'], [1, '#e0d080']], '#e0ffb0'), [
    rect('url(#sky)'),
    path(leafyTree(R, 20, 104, 90) + leafyTree(R, 196, 100, 80), '#0e3418', 'opacity=".9"'),
    beam(70, -4, 96, 124, 8, 24, '#fff0a0', 0.22), beam(130, -4, 150, 124, 6, 18, '#fff0a0', 0.18),
    ridge(R, 104, 2, 4, '#1a4a20'), pool('spirit', sx, sy, 34, '#a8ff70', 0.6),
    g('filter="url(#rim)"', [path(totem, SIL),
      path(leaf(-6, 70, 46, -0.2) + leaf(-6, 96, 40, 0.15) + leaf(206, 80, 40, Math.PI + 0.25) + leaf(206, 60, 36, Math.PI - 0.2), SIL),
      fig(b), path(rags(b, 1.1, 1.3), SIL), path(mantle, SIL), path(band(b), SIL), path(ant(-1) + ant(1), SIL), path(face(b, -1), SIL),
      stroke(st.d, 1.9), path(blobPath(tx, ty - 2, 3) + featherOn(tx - 3, ty, 13, 2.2, -3) + featherOn(tx + 3, ty, 11, 2, 3) + featherOn(tx, ty + 1, 15, 2, 0), SIL),
      path(`M${P(lx - 1.8, ly - 0.6)}l-3.6 -1.4l.6 1.8l-2.4 .4l2.6 1.2Z`, SIL),
      ground(124, SIL)]),
    circ(166, 68, 1.5, '#d8ff80'), circ(172, 68, 1.5, '#d8ff80'), circ(tx, ty - 2, 1.4, '#c8ff70', 'filter="url(#glow)"'),
    g('opacity=".9"', [path(spreadWing(sx, sy, 16, 9, -1, 5) + spreadWing(sx, sy, 16, 9, 1, 5), '#c8ff90', 'filter="url(#soft)"'), path(spreadWing(sx, sy, 15, 8, -1, 5) + spreadWing(sx, sy, 15, 8, 1, 5), '#e8ffc8', 'opacity=".75"'),
      path(`M${P(sx - 2.4, sy + 1)}Q${P(sx, sy - 5)} ${P(sx + 2.4, sy + 1)}L${P(sx + 1.4, sy + 8)}L${P(sx, sy + 12)}L${P(sx - 1.4, sy + 8)}Z`, '#f4ffe0'), circ(sx, sy - 3, 2.2, '#f4ffe0')]),
    wisp([[lx, ly - 1], [lx - 3, ly - 6], [sx + 1, sy + 10]], 0.8, '#e0ffc0', 0.6),
    specks(R, 30, 0, 20, 200, 110, '#f0ffb0', 0.3, 1, 0.8), sparkles(R, 6, sx - 20, sy - 20, sx + 20, sy + 10, '#ffffff', 1.6),
  ]);
}

/** Multicolor Shaman: a feather-crested shaman stands where a volcanic waste meets a green forest, arms flung wide, holding a flame in one palm and a whirl of glowing leaves in the other, the sky split between fire and forest light. */
export function nshamanm() {
  const R = rng(50704);
  const sky = lin('sky', [[0, '#c03a10'], [0.4, '#e08a30'], [0.6, '#9ab040'], [1, '#1e6a2a']], 1, 0);
  const b = hero(100, 124, 76, { build: 1.0, stance: 0.9, armL: [1.4, -0.1, 2.7, -0.8], armR: [1.4, -0.1, 2.7, -0.8] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const whirl = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, rr = 6 + (i % 3) * 2.5; return leaf(rx + Math.cos(a) * rr, ry - 10 + Math.sin(a) * rr * 0.7, 6, a + Math.PI / 2, 0.38); }).join('');
  return svg([sky, lin('dark', [[0, '#000000'], [1, '#000000']]), fireGrad(), rimFilter('rim', '#fff0c8', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), rect('#000', 0.25),
    peaks(R, 102, 10, 30, 3, '#5a160a'), path('M-6 102L20 72L34 82L52 60L70 84L96 102Z', '#4a1208'),
    path('M50 62L54 60L57 64', 'none', 'stroke="#ffa040" stroke-width="1.2"'), path(cloud(40, 20, 26), '#4a1006', 'opacity=".6" filter="url(#smoke)"'),
    path(pine(130, 104, 34, '#0e3a18') + pine(146, 104, 42, '#0e3a18') + pine(164, 106, 36, '#0e3a18') + pine(182, 104, 46, '#0e3a18') + pine(200, 106, 38, '#0e3a18'), ''),
    pool('heat', 40, 110, 60, '#ff6a20', 0.45), pool('green', 160, 100, 60, '#c8ff70', 0.35), pool('core', 100, 70, 45, '#fff0c0', 0.4),
    g('filter="url(#rim)"', [path(cape(b, 0, 1.2, 0.2), SIL), fig(b), path(rags(b, 1.1, 1.0), SIL), path(band(b), SIL), path(featherFan(b, [-160, -135, -112, -90, -68, -45, -20], u * 1.6), SIL), path(face(b, 1), SIL),
      path(`M-6 124Q60 118 100 122T206 118V146H-6Z`, SIL)]),
    stroke('M-6 132L14 128L22 134L40 130L58 136L76 132', 1.2, '#ff7a20', 'opacity=".9"'), stroke('M8 140L20 136L34 141', 1, '#ffa040', 'opacity=".8"'),
    path(reeds(R, 16, 124, 206, 124, 3, 7), '#2a6a26'),
    pool('flame', lx, ly - 8, 18, '#ff8030', 0.8), path(flames(R, 5, lx - 4, lx + 4, ly - 1, 10, 18, 4, 6), 'url(#fire)'), path(flames(R, 3, lx - 2, lx + 2, ly - 1, 5, 9, 2, 3), '#fff0b0'),
    pool('leafglow', rx, ry - 10, 20, '#c8ff70', 0.75), path(whirl, '#d8ff90'), wisp([[rx - 6, ry - 2], [rx + 6, ry - 6], [rx + 2, ry - 16], [rx - 6, ry - 12]], 0.6, '#f0ffd0', 0.6),
    beads(b, '#ffe8b0', 7, 0.9),
    specks(R, 20, 0, 40, 90, 120, '#ffc060', 0.3, 1.1, 0.9), specks(R, 20, 110, 40, 200, 120, '#e0ffa0', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ biomechanical horrors */

/** White Phyrexian: a tall porcelain-plated horror with an eyeless crested head stands in a defiled golden cathedral, a halo of long blades fanned behind its shoulders, one arm ending in a lance blade and the other in hooked claws, black oil weeping down the pillars. */
export function nphyrexianw() {
  const R = rng(50711);
  const b = hero(100, 128, 86, { build: 0.95, stance: 0.65, head: phHead(-1, 0.7), armL: [1.0, 1.0, 1.7, 2.2], armR: [0.6, 1.3, 1.2, 2.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, x = b.head[0], sy = b.shoulderY;
  const halo = Array.from({ length: 9 }, (_, i) => { const a = -168 + i * 19.5, r = (a * Math.PI) / 180, len = 30 + (i % 2 ? 0 : 6), x0 = x + Math.cos(r) * 6, y0 = sy + 2 + Math.sin(r) * 4; return blade(x0, y0, a, len, 3.2); }).join('');
  const lance = blade(rx, ry, 72, 32, 3.6);
  const arch = (cx, w, top) => `M${cx - w} 106V${top + w}Q${cx - w} ${top} ${cx} ${top - w * 0.4}Q${cx + w} ${top} ${cx + w} ${top + w}V106h-3V${top + w}Q${cx + w - 3} ${top + 3} ${cx} ${top + 2 - w * 0.3}Q${cx - w + 3} ${top + 3} ${cx - w + 3} ${top + w}V106Z`;
  return svg(defs([[0, '#3a2a1a'], [0.45, '#b08a4a'], [0.8, '#f0d890'], [1, '#fff4d0']], '#fff2c8'), [
    rect('url(#sky)'), pool('rose', 100, 30, 70, '#fff0c0', 0.75), circ(100, 30, 18, '#fff4d8', 'opacity=".8"'), glyphRose(100, 30, 16),
    beam(100, 30, 100, 128, 10, 40, '#fff0c0', 0.25),
    path(arch(30, 16, 40) + arch(170, 16, 40), '#7a5a34'), path('M-6 106V20h12V106ZM194 106V20h12V106ZM50 106V24h10V106ZM140 106V24h10V106Z', '#6a4a2a'),
    path(drips(R, 5, 50, 60, 24, 10, 40) + drips(R, 5, 140, 150, 24, 10, 46) + drips(R, 4, -6, 6, 20, 14, 50) + drips(R, 4, 194, 206, 20, 14, 40), '#140c10'),
    ground(106, '#a8824a'), path('M-6 112Q100 104 206 112V146H-6Z', '#6a4a2c'), path('M80 106L60 146H140L120 106Z', '#e8c888', 'opacity=".45"'),
    g('filter="url(#rim)"', [path(halo, SIL), stroke(`M${P(x - 20, sy - 10)}Q${P(x - 10, sy + 6)} ${P(x - 4, sy + 2)}M${P(x + 22, sy - 8)}Q${P(x + 12, sy + 8)} ${P(x + 4, sy + 2)}`, 0.8),
      fig(b), path(spines([[x - u * 0.9, sy, -120, 8, 2.4], [x + u * 0.9, sy, -60, 8, 2.4]]), SIL),
      path(lance, SIL), solid(claw(b.hands.L, 110, u * 0.45)),
      path(`M${P(x - u * 0.8, b.waistY)}L${P(x - u * 1.4, b.hipY + u * 1.6)}L${P(x - u * 0.4, b.hipY + u * 0.8)}L${P(x, b.hipY + u * 1.9)}L${P(x + u * 0.4, b.hipY + u * 0.8)}L${P(x + u * 1.4, b.hipY + u * 1.6)}L${P(x + u * 0.8, b.waistY)}Z`, SIL)]),
    seams([`M${P(x - u * 0.9, sy + u * 0.4)}Q${P(x, sy + u * 1.2)} ${P(x + u * 0.9, sy + u * 0.4)}`, `M${P(x - u * 0.7, sy + u * 1.3)}Q${P(x, sy + u * 2.0)} ${P(x + u * 0.7, sy + u * 1.3)}`, `M${P(x, sy + u * 0.5)}V${r1(b.waistY)}`, `M${P(x - u * 0.6, b.hipY + u * 0.5)}L${P(x, b.hipY + u * 1.5)}L${P(x + u * 0.6, b.hipY + u * 0.5)}`], '#ffe8b0'),
    slits(b, -1, '#fff6d0', 3), teeth(b, -1, '#fff0d0'),
    path(drips(R, 3, x - 4, x + 1, b.head[1] + u * 0.7, 3, 8), '#0b0a0c'), sheen(x - 2, 131, 50, '#ffe8b0'),
    specks(R, 30, 0, 10, 200, 100, '#fff4d0', 0.3, 1, 0.8), sparkles(R, 5, 60, 10, 140, 50, '#ffffff', 1.4),
  ]);
}
const glyphRose = (cx, cy, r) => stroke(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `M${P(cx, cy)}L${P(cx + Math.cos(a) * r, cy + Math.sin(a) * r)}`; }).join('') + `M${P(cx - r * 0.5, cy)}a${r1(r * 0.5)} ${r1(r * 0.5)} 0 1 0 ${r1(r)} 0a${r1(r * 0.5)} ${r1(r * 0.5)} 0 1 0 ${r1(-r)} 0`, 1.2, '#b08a4a', 'opacity=".7"');

/** Blue Phyrexian: a lanky biomechanical surgeon hunches over a glowing blue vat in a laboratory, two extra jointed steel arms with needles arching from its back, cables running from its skull into the ceiling and something curled in the liquid. */
export function nphyrexianu() {
  const R = rng(50712);
  const b = hero(74, 126, 82, { build: 0.9, stance: 0.9, head: phHead(1, 0.9), armL: [-0.6, 1.2, -1.9, 1.6], armR: [1.0, 0.9, 2.4, 1.2] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const vx = 150, vt = 44, vb = 112;
  const back = [x - u * 0.6, sy + u * 0.2];
  const extra1 = pipeArm([back, [x - u * 1.2, sy - u * 2.4], [x + u * 1.6, sy - u * 3.6], [x + u * 4.4, sy - u * 1.2]], 2.2);
  const extra2 = pipeArm([[x - u * 0.2, sy + u * 0.4], [x - u * 0.2, sy - u * 1.6], [x + u * 2.6, sy - u * 2.2], [x + u * 4.6, sy + u * 0.4]], 1.9);
  const n1 = [x + u * 4.4, sy - u * 1.2], n2 = [x + u * 4.6, sy + u * 0.4];
  const hunch = 10;
  return svg(defs([[0, '#020818'], [0.5, '#0a2a50'], [1, '#2a6a90']], '#bfe8ff'), [
    rect('url(#sky)'),
    stroke('M-6 14H206M-6 22H206', 2, '#0a1e38'), stroke('M30 -2V100M184 -2V100', 4, '#0c2240'),
    path(`M10 100h28v12h-28ZM14 40h20v60h-20Z`, '#0e2a48'), path(`M16 44h16v54h-16Z`, '#3a9ad0', 'opacity=".5"'),
    pool('vat', vx, 80, 60, '#5ac8ff', 0.6),
    path(`M${vx - 18} ${vt}h36v${vb - vt}h-36Z`, '#4ab8f0', 'opacity=".55"'), path(`M${vx - 14} ${vt + 4}h4v${vb - vt - 8}h-4Z`, '#e0f6ff', 'opacity=".5"'),
    path(smooth([[vx - 6, 70], [vx + 4, 64], [vx + 9, 74], [vx + 6, 88], [vx - 2, 92], [vx - 8, 84], [vx - 2, 80], [vx + 2, 74]]), '#06223a', 'opacity=".85"'), circ(vx + 4, 70, 1, '#bfe8ff'),
    specks(R, 18, vx - 16, vt + 4, vx + 16, vb - 4, '#e0f8ff', 0.4, 1.3, 0.8),
    g('filter="url(#rim)"', [path(`M${vx - 21} ${vt - 6}h42v8h-42ZM${vx - 21} ${vb}h42v10h-42ZM${vx - 16} ${vb + 10}h6v4h-6ZM${vx + 10} ${vb + 10}h6v4h-6Z`, SIL),
      stroke(`M${vx - 10} ${vt - 6}V-4M${vx + 8} ${vt - 6}Q${vx + 10} 20 ${vx + 30} 10`, 2.4),
      stroke(`M${P(x - u * 1.2, hy - u * 0.6)}Q${P(x - u * 2, 20)} ${P(x - 6, -4)}M${P(x - u * 0.8, hy - u * 0.9)}Q${P(x + 4, 16)} ${P(x + 12, -4)}`, 1.6),
      rot(hunch, x, b.ground, [fig(b), path(extra1 + extra2, SIL), path(spines([[x - u * 0.8, sy + u * 0.8, -150, 7, 2], [x - u * 0.8, sy + u * 1.6, -160, 6, 1.8]]), SIL),
        solid(claw(b.hands.R, 10, u * 0.42)), solid(claw(b.hands.L, 20, u * 0.38))]),
      ground(126, SIL)]),
    rot(hunch, x, b.ground, [stroke(`M${P(n1[0], n1[1])}l5 4M${P(n2[0], n2[1])}l6 2`, 0.9, '#e8f8ff'), slits(b, 1, '#8ae0ff', 3), teeth(b, 1, '#cfefff'), seams([ribs(b, '', 3)], '#9ad8ff', 0.5, 0.6)]),
    specks(R, 20, 0, 0, 200, 120, '#9ad8ff', 0.2, 0.7, 0.6),
  ]);
}

/** Black Phyrexian: a gaunt flayed horror with a metal rib cage, blade spines and a long bladed cable tail stalks out of a pool of black oil in a moonlit crypt, oil dripping from its fanged jaw and hooked claws. */
export function nphyrexianb() {
  const R = rng(50713);
  const b = hero(100, 122, 80, { build: 1.0, stance: 1.0, head: phHead(1, 0.5), armL: [0.9, 0.9, 1.5, 2.1], armR: [1.2, 0.5, 2.3, 1.3] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const tail = taper([[x - u * 0.6, b.hipY, 4.4], [x - u * 3, b.hipY + u * 0.8, 3.6], [x - u * 4.6, b.hipY - u * 0.6, 2.8], [x - u * 4.4, b.hipY - u * 2.6, 2], [x - u * 3.4, b.hipY - u * 3.6, 1.4]]) + blade(x - u * 3.4, b.hipY - u * 3.6, -20, 10, 3.4);
  const crypt = 'M-6 -2H206V18Q170 6 150 30V104H136V36Q100 10 64 36V104H50V30Q30 6 -6 18Z';
  return svg(defs([[0, '#06030e'], [0.55, '#2a1440'], [1, '#5a3a70']], '#d8c0ff'), [
    rect('url(#sky)'), moon(100, 46, 12, '#f0e8ff', 2.6), beam(100, 40, 100, 120, 6, 30, '#d8c0ff', 0.18),
    path(crypt, '#120a1c'), path('M14 104V60h8v44ZM178 104V60h8v44Z', '#1a1028'), circ(18, 56, 3, '#ffd890', 'filter="url(#glow)"'), circ(182, 56, 3, '#ffd890', 'filter="url(#glow)"'),
    path(drips(R, 6, 64, 136, 30, 6, 22), '#06040a'),
    ground(104, '#24163a'), path('M-6 110Q100 102 206 110V146H-6Z', '#170e26'),
    pool('mist', 100, 112, 80, '#a880e0', 0.35),
    path('M30 124Q100 112 172 124Q100 132 30 124Z', '#06040a'), sheen(70, 120, 40, '#c8a8ff'), sheen(130, 121, 30, '#c8a8ff'),
    g('filter="url(#rim)"', [path(tail, SIL), fig(b), path(spines([[x - u * 0.7, sy, -140, 10, 2.6], [x - u * 0.6, sy + u * 0.9, -160, 9, 2.4], [x - u * 0.5, sy + u * 1.8, -170, 8, 2.2], [x + u * 0.7, sy, -50, 7, 2.2]]), SIL),
      solid(claw(b.hands.R, 20, u * 0.5)), solid(claw(b.hands.L, 100, u * 0.5)),
      path(`M${P(x + u * 0.2, hy + u * 0.7)}L${P(x + u * 1.1, hy + u * 1.3)}L${P(x + u * 0.5, hy + u * 0.95)}Z`, SIL)]),
    seams([ribs(b, '', 4)], '#d8c0ff', 0.7, 0.8), slits(b, 1, '#e8a0ff', 2), teeth(b, 1, '#efe0ff'),
    path(drips(R, 3, x + u * 0.3, x + u * 0.9, hy + u * 1.0, 3, 9) + drips(R, 3, b.hands.R[0] + 2, b.hands.R[0] + 8, b.hands.R[1] + 2, 3, 8), '#0b0a0c'),
    specks(R, 24, 0, 0, 200, 110, '#e0d0ff', 0.2, 0.7, 0.6),
  ]);
}

/** Red Phyrexian: a hulking furnace-bellied brute with smokestacks on its back raises a spinning saw-blade arm in a burning foundry, a clamp-fist dragging low, its chest grate blazing and fire roaring from its stacks over rivers of molten metal. */
export function nphyrexianr() {
  const R = rng(50714);
  const b = hero(96, 126, 78, { build: 1.6, stance: 1.2, head: phHead(1, 0.3), armL: [0.9, 1.0, 1.3, 2.3], armR: [1.2, 0.2, 2.0, -0.9] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const sr = u * 1.5, scx = rx + u * 0.4, scy = ry - u * 1.1;
  const saw = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, a2 = a + 0.2; return `L${P(scx + Math.cos(a) * sr * 1.18, scy + Math.sin(a) * sr * 1.18)}L${P(scx + Math.cos(a2 + 0.19) * sr, scy + Math.sin(a2 + 0.19) * sr)}`; }).join('').replace(/^L/, 'M') + 'Z';
  const stacks = `M${P(x - u * 1.4, sy + u * 0.4)}L${P(x - u * 1.9, sy - u * 3.0)}h${r1(u * 0.9)}L${P(x - u * 0.6, sy)}ZM${P(x - u * 2.1, sy - u * 3.0)}h${r1(u * 1.3)}v${r1(-u * 0.5)}h${r1(-u * 1.3)}Z` + `M${P(x + u * 0.4, sy)}L${P(x + u * 0.1, sy - u * 2.2)}h${r1(u * 0.8)}L${P(x + u * 1.2, sy + u * 0.4)}ZM${P(x - 0.1 * u, sy - u * 2.2)}h${r1(u * 1.2)}v${r1(-u * 0.5)}h${r1(-u * 1.2)}Z`;
  const clamp = `M${P(lx - 4, ly - 1)}h8l2 5l-3 7h-2l1 -6h-4l1 6h-2l-3 -7Z`;
  const t1 = [x - u * 1.4, sy - u * 3.5], t2 = [x + u * 0.5, sy - u * 2.7];
  return svg(defs([[0, '#1a0404'], [0.5, '#5a1208'], [1, '#c84a14']], '#ffb878'), [
    rect('url(#sky)'),
    path('M-6 -2H206V12H-6Z', '#140404'), stroke('M20 12V60M180 12V50', 1.2, '#2a0806'), path('M16 60h8v6h-8ZM176 50h8v6h-8Z', '#2a0806'),
    path('M-6 100V40h30V100ZM176 100V30h30V100Z', '#2a0a06'), path('M2 64h14v18h-14ZM184 54h14v18h-14Z', '#ff8a30', 'opacity=".8"'),
    path(cloud(60, 20, 30) + cloud(150, 16, 26), '#3a0c08', 'opacity=".7" filter="url(#smoke)"'),
    ground(100, '#3a0c06'), path('M-6 108Q60 102 100 106T206 104V146H-6Z', '#240604'),
    path('M-6 118Q40 110 80 116T160 112T206 116V122Q160 118 120 122T40 120T-6 124Z', '#ff7a20'), path('M-6 120Q40 113 80 118T160 115T206 118', 'none', 'stroke="#ffe080" stroke-width=".8"'),
    pool('heat', 100, 110, 80, '#ff6a20', 0.45),
    path(cloud(t1[0], t1[1] - 14, 10) + cloud(t2[0] + 4, t2[1] - 16, 9), '#2a0a08', 'opacity=".75" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(stacks, SIL), fig(b), path(saw, SIL), path(clamp, SIL),
      path(spines([[x + u * 1.2, sy + u * 0.1, -40, 8, 2.6], [x - u * 1.2, sy + u * 0.1, -140, 6, 2.4]]), SIL),
      stroke(`M${P(x - u * 1.0, sy + u * 1.4)}Q${P(x - u * 2.4, b.waistY)} ${P(x - u * 1.2, b.hipY + u * 0.4)}`, 1.8)]),
    path(flames(R, 4, t1[0] - 1, t1[0] + 1, t1[1] + 1, 8, 14, 3, 5) + flames(R, 4, t2[0] - 1, t2[0] + 1, t2[1] + 1, 7, 12, 3, 5), 'url(#fire)'),
    pool('belly', x, b.waistY - u * 0.6, u * 2.4, '#ff8a30', 0.7), path(`M${P(x - u * 0.75, b.waistY - u * 1.4)}h${r1(u * 1.5)}v${r1(u * 1.2)}h${r1(-u * 1.5)}Z`, '#ffb040'),
    stroke(`M${P(x - u * 0.4, b.waistY - u * 1.4)}v${r1(u * 1.2)}M${P(x, b.waistY - u * 1.4)}v${r1(u * 1.2)}M${P(x + u * 0.4, b.waistY - u * 1.4)}v${r1(u * 1.2)}`, 1.1, '#0b0a0c'),
    circ(scx, scy, sr * 0.3, '#0b0a0c', 'stroke="#ffb878" stroke-width=".6"'), stroke(`M${P(scx - sr * 1.6, scy - sr * 0.4)}A${r1(sr * 1.5)} ${r1(sr * 1.5)} 0 0 1 ${P(scx - sr * 0.4, scy - sr * 1.6)}`, 1.2, '#ffd070', 'opacity=".7"'),
    specks(R, 18, scx - 14, scy - 4, scx + 18, scy + 18, '#ffe080', 0.3, 1, 1), slits(b, 1, '#ffd070', 2), teeth(b, 1, '#ffd8a0'),
    specks(R, 30, 0, 0, 200, 110, '#ffb060', 0.2, 0.8, 0.8),
  ]);
}

/** Green Phyrexian: a four-legged plated predator with a spine of blades, a cable tail and a long fanged jaw prowls a corrupted jungle, metal tubes hanging like vines from the trees in shafts of green and gold light. */
export function nphyrexiang() {
  const R = rng(50715);
  const toes = (fx, y, d = 1) => [-1, 0, 1].map((k) => taper([[fx, y - 1.5, 1.8], [fx + d * (2.4 + k * 0.6), y - 0.4 + k * 0.3, 1.1], [fx + d * (4 + k * 0.8), y + 0.2, 0.3]])).join('');
  const backLeg = (x, fx) => taper([[x, -6, 9], [x + 5, 5, 5.6], [x - 2, 13, 3.6], [fx, 18.5, 2.8]]) + toes(fx, 20);
  const frontLeg = (x, fx) => taper([[x, -6, 7.5], [x - 1, 6, 4.6], [x + (fx - x) * 0.6, 14, 3.4], [fx, 18.5, 2.8]]) + toes(fx, 20);
  const body = smooth([[-24, -2], [-26, -12], [-14, -20], [4, -22], [18, -18], [24, -8], [20, 2], [-18, 4]]);
  const neck = taper([[14, -12, 13], [24, -18, 9], [30, -19, 7]]);
  const head = smooth([[24, -21], [30, -28], [40, -28], [50, -23], [60, -18, 0], [48, -15], [36, -14], [26, -13]]) + smooth([[28, -14], [40, -11], [52, -6], [58, -3, 0], [48, -1.5], [36, -5], [27, -8]])
    + 'M44 -15.2L45.2 -10.6L46.6 -15.2ZM38.5 -14.6L39.5 -11L40.8 -14.6ZM51 -16.6L52 -12.6L53.2 -16.6ZM46 -5.2L47.4 -9.4L48.6 -4.6ZM40 -7.6L41.2 -11.2L42.4 -7Z' + taper([[30, -26, 4], [24, -33, 2.4], [18, -36, 0.6]]) + taper([[36, -27.5, 3], [33, -33, 0.6]]);
  const legs = backLeg(-20, -30) + backLeg(-7, -12) + frontLeg(8, 4) + frontLeg(19, 28);
  const back = spines(Array.from({ length: 7 }, (_, i) => [-18 + i * 6, -19 - Math.sin((i / 6) * Math.PI) * 3, -110 + i * 6, 9 + (i % 2) * 3, 3]));
  const tail = taper([[-24, -10, 5.4], [-34, -20, 4], [-38, -32, 3], [-32, -40, 2]]) + blade(-32, -40, -30, 9, 3.4);
  const sx = 98, sy = 94, s = 1.5;
  const L = (px, py) => [sx + px * s, sy + py * s];
  const hd = L(44, -22), jaw = L(52, -4);
  const vine = (x0, len) => stroke(`M${x0} -2Q${x0 + 4} ${len * 0.5} ${x0 - 2} ${len}`, 1.6, '#0b1a10') + circ(x0 - 2, len, 1.6, '#0b1a10');
  return svg(defs([[0, '#04180a'], [0.5, '#1a5020'], [0.85, '#8aa83a'], [1, '#e0d070']], '#d8ffa0'), [
    rect('url(#sky)'),
    path(leafyTree(R, 14, 104, 96) + leafyTree(R, 188, 102, 90), '#0c2c14'),
    vine(30, 60), vine(44, 40), vine(170, 52), vine(182, 70), vine(118, 26),
    beam(110, -4, 120, 124, 8, 26, '#fff0a0', 0.2), beam(60, -4, 70, 124, 5, 14, '#fff0a0', 0.15),
    ridge(R, 106, 2, 4, '#1a4220'), pool('glow', 100, 90, 70, '#c8ff70', 0.35),
    path('M40 124Q70 118 96 122Q80 128 40 124Z', '#06100a'), sheen(70, 122, 30, '#c8ff90'),
    g('filter="url(#rim)"', [at(sx, sy, s, body + neck + head + legs + back + tail),
      path(leaf(-6, 112, 30, -0.1) + leaf(206, 108, 26, Math.PI + 0.2), SIL), ground(124, SIL)]),
    seams([`M${P(...L(-14, -14))}Q${P(...L(0, -18))} ${P(...L(14, -14))}`, `M${P(...L(-18, -6))}Q${P(...L(0, -10))} ${P(...L(16, -6))}`, `M${P(...L(-4, -20))}V${r1(L(0, 0)[1])}`, `M${P(...L(30, -25))}L${P(...L(50, -20))}`], '#d8ffa0', 0.6, 0.7),
    ...[0, 1, 2].map((i) => circ(hd[0] - i * 3.4, hd[1] + i * 0.6, 1.9 - i * 0.3, '#e8ff70', 'opacity=".55"') + circ(hd[0] - i * 3.4, hd[1] + i * 0.6, 0.6, '#ffffff')),
    path(drips(R, 2, jaw[0] - 8, jaw[0] - 2, jaw[1] + 2, 3, 7), '#0b0a0c'),
    specks(R, 30, 0, 10, 200, 110, '#f0ffb0', 0.3, 1, 0.8),
  ]);
}

/** Colorless Phyrexian: a gaunt steel sentinel with a crested head plate and an open rib cage stands guard among broken grey columns, a long glaive planted at its side and cables trailing from its spine across the cold flagstones. */
export function nphyrexianc() {
  const R = rng(50716);
  const b = hero(96, 126, 86, { build: 0.8, stance: 0.6, head: slimHead, armL: [0.5, 1.3, 0.6, 2.6], armR: [0.9, 0.9, 1.5, 1.6] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.R, -90, ry - 26, b.ground - ry), [tx, ty] = sp.top;
  const glaive = `M${P(tx - 1.2, ty + 2)}Q${P(tx - 3, ty - 10)} ${P(tx, ty - 18)}Q${P(tx + 6, ty - 8)} ${P(tx + 1.2, ty + 2)}ZM${P(tx, ty - 6)}l7 -4l-1 5Z`;
  const col = (x0, top, w) => `M${x0} 104V${top}l${w * 0.3} -3l${w * 0.25} 4l${w * 0.25} -6l${w * 0.2} 5V104Z`;
  return svg(defs([[0, '#2a3038'], [0.5, '#6a7480'], [0.85, '#c0c8d0'], [1, '#e8ecf0']], '#eef2f8'), [
    rect('url(#sky)'), circ(150, 34, 12, '#f4f6fa', 'opacity=".85"'), pool('sun', 150, 34, 50, '#f0f4ff', 0.5),
    path(cloud(40, 28, 30) + cloud(170, 60, 20), '#a0a8b4', 'opacity=".5" filter="url(#smoke)"'),
    path(col(14, 40, 14) + col(40, 62, 12) + col(150, 50, 14) + col(178, 34, 14) + 'M8 40h26v-5h-26ZM144 50h26v-4h-26Z', '#4a525c'),
    path('M-6 104V96h30v8ZM150 104V98h56v6Z', '#3a424c'),
    ground(104, '#8a929c'), path('M-6 110Q100 102 206 110V146H-6Z', '#5a626c'),
    stroke('M-6 118H206M-6 130H206M30 110V146M80 112V146M130 112V146M176 110V146', 0.6, '#3a424c', 'opacity=".6"'),
    pool('mist', 100, 108, 90, '#e8eef8', 0.4),
    g('filter="url(#rim)"', [
      stroke(`M${P(x - u * 0.3, sy + u * 1.2)}Q${P(x - u * 3, b.waistY)} ${P(x - u * 3.4, b.ground - 4)}Q${P(x - u * 4, b.ground)} ${P(x - u * 6, b.ground - 1)}M${P(x - u * 0.2, sy + u * 2)}Q${P(x - u * 2, b.hipY + u * 2)} ${P(x - u * 2.2, b.ground)}`, 1.4),
      fig(b), path(spines([[x - u * 0.9, sy, -130, 9, 2.2], [x + u * 0.9, sy, -50, 9, 2.2]]), SIL),
      stroke(sp.d, 1.7), path(glaive, SIL), solid(claw(b.hands.L, 95, u * 0.42))]),
    seams([ribs(b, '', 4), `M${P(x - u * 0.5, b.hipY)}L${P(x, b.hipY + u * 0.6)}L${P(x + u * 0.5, b.hipY)}`], '#e8eef8', 0.6, 0.75),
    stroke(`M${P(x, hy - u * 0.4)}v${r1(u * 0.9)}`, 0.9, '#c8e8ff', 'filter="url(#glow)"'), stroke(`M${P(x, hy - u * 0.4)}v${r1(u * 0.9)}`, 0.5, '#ffffff'),
    specks(R, 24, 0, 0, 200, 110, '#ffffff', 0.2, 0.7, 0.6),
  ]);
}

/** Multicolor Phyrexian: a towering six-armed abomination of plates and cables rises from a heap of wreckage, every arm ending in a blade, the sky behind it split into gold, violet and green light over a tiny ruined town. */
export function nphyrexianm() {
  const R = rng(50717);
  const sky = lin('sky', [[0, '#e8b850'], [0.5, '#5a2a7a'], [1, '#3a8a3a']], 1, 0);
  const b = hero(100, 134, 92, { build: 1.5, stance: 0.6, head: phHead(1, 0.6), armL: [1.2, -0.6, 2.2, -1.8], armR: [1.2, -0.6, 2.2, -1.8] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const midL = pipeArm([[x - u * 1.3, sy + u * 1.2], [x - u * 2.6, sy + u * 1.6], [x - u * 3.8, sy + u * 0.9]], 5.4), midR = pipeArm([[x + u * 1.3, sy + u * 1.2], [x + u * 2.6, sy + u * 1.6], [x + u * 3.8, sy + u * 0.9]], 5.4);
  const lowL = pipeArm([[x - u * 1.1, b.waistY - u * 0.4], [x - u * 2.4, b.waistY - u * 0.1], [x - u * 3.2, b.waistY + u * 0.9]], 5), lowR = pipeArm([[x + u * 1.1, b.waistY - u * 0.4], [x + u * 2.4, b.waistY - u * 0.1], [x + u * 3.2, b.waistY + u * 0.9]], 5);
  const blades = scythe(lx, ly, -100, 26, 7, -1) + scythe(rx, ry, -80, 26, 7, 1) + scythe(x - u * 3.8, sy + u * 0.9, -175, 24, 6, -1) + scythe(x + u * 3.8, sy + u * 0.9, -5, 24, 6, 1) + scythe(x - u * 3.2, b.waistY + u * 0.9, 120, 18, 5, 1) + scythe(x + u * 3.2, b.waistY + u * 0.9, 60, 18, 5, -1);
  const heap = `M-6 146V128Q20 120 40 124L52 112L62 118L74 106L86 112Q100 104 114 112L126 106L138 118L148 112L160 124Q180 120 206 128V146Z`;
  const town = 'M8 104v-6l3 -3l3 3v6ZM16 104v-9l2 -4l2 4v9ZM176 104v-7l3 -3l3 3v7ZM186 104v-10l2 -5l2 5v10ZM194 104v-5l3 -3l3 3v5Z';
  return svg([sky, fireGrad(), rimFilter('rim', '#f4ecff', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)], [
    rect('url(#sky)'), rect('#000', 0.15),
    pool('gold', 20, 30, 70, '#fff0b0', 0.6), pool('green', 186, 40, 70, '#c8ff80', 0.45), pool('violet', 100, 30, 60, '#c080ff', 0.4),
    rays(20, 30, 10, 90, 16, '#fff0c0', 1, 0.3),
    path(cloud(150, 18, 26) + cloud(60, 14, 22), '#2a1a3a', 'opacity=".5" filter="url(#smoke)"'),
    ridge(R, 100, 2, 5, '#3a2a40'), path(town + pine(30, 104, 12, '#2a2030') + pine(36, 104, 10, '#2a2030') + pine(166, 104, 12, '#1a3020') + pine(170, 104, 9, '#1a3020'), '#2a2030'),
    ground(104, '#3a2c40'),
    g('filter="url(#rim)"', [path(spines([[x - u * 0.8, sy - u * 0.1, -120, 16, 3.4], [x + u * 0.8, sy - u * 0.1, -60, 16, 3.4], [x - u * 0.3, sy - u * 0.3, -100, 12, 2.6], [x + u * 0.3, sy - u * 0.3, -80, 12, 2.6]]), SIL),
      fig(b), solid(midL + midR + lowL + lowR + blades),
      stroke(`M${P(x - u * 0.6, b.waistY)}Q${P(x - 24, 120)} ${P(x - 46, 124)}M${P(x + u * 0.6, b.waistY)}Q${P(x + 24, 120)} ${P(x + 50, 122)}M${P(x, b.hipY)}Q${P(x - 6, 118)} ${P(x - 14, 128)}`, 2),
      path(heap, SIL)]),
    seams([ribs(b, '', 3), `M${P(x - u * 1.2, sy + u * 0.2)}Q${P(x - u * 0.6, sy - u * 0.2)} ${P(x - u * 0.2, sy + u * 0.3)}`, `M${P(x + u * 1.2, sy + u * 0.2)}Q${P(x + u * 0.6, sy - u * 0.2)} ${P(x + u * 0.2, sy + u * 0.3)}`], '#f0e0ff', 0.7, 0.75),
    slits(b, 1, '#ffe080', 2), circ(hx - u * 0.1, hy - u * 0.15, u * 0.12, '#c8ff70', 'filter="url(#glow)"'), teeth(b, 1, '#f4ecff'),
    specks(R, 24, 0, 0, 90, 100, '#fff0c0', 0.2, 0.8, 0.8), specks(R, 24, 110, 0, 200, 100, '#d8ffa0', 0.2, 0.8, 0.8),
  ]);
}
