// Creature kinds, part 26: Kithkin, Skeletons, Werewolves, Vedalken, Centaurs, Samurai and Rangers, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, oak, blobPath, solid, sparkle } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, glyph } from './spellkit.mjs';
import { horseRider } from './horse.mjs';

const defs = (stops, rim, extra = [], x2 = 0, y2 = 1) => [lin('sky', stops, x2, y2), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const dot = (x, y, r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
/** Wraps parts drawn in a local frame: moved to (x, y), scaled by s and mirrored when dir is -1. */
const at = (x, y, s, dir, kids) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s * dir * 100) / 100} ${r1(s * 100) / 100})">${kids}</g>`;
/** A small hood fitted round the head, open at the face side (dir). */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.45, hy + u * 0.8], [hx - d * u * 0.95, hy - u * 0.05], [hx - d * u * 0.5, hy - u * 1.0], [hx + d * u * 0.45, hy - u * 0.8], [hx + d * u * 0.8, hy + u * 0.05], [hx + d * u * 0.4, hy + u * 0.65]]); };
/** Arm specs (head units) so that the left / right hands of a biped(x, ground, h, build) reach world points; bend pushes the elbows down. */
const reachArms = (x, gy, h, build, L, Rt, bendL = [0, 1], bendR = [0, 1]) => {
  const u = h / 7.5, sy = gy - h + u * 1.75, sw = u * 1.15 * build, sl = x - sw * 0.92, sr = x + sw * 0.92;
  const spec = (sx, s, [px, py], [bx, by]) => { const hx = (s * (px - sx)) / u, hy = (py - sy) / u; return [hx / 2 + bx, hy / 2 + by, hx, hy]; };
  return { armL: spec(sl, -1, L, bendL), armR: spec(sr, 1, Rt, bendR) };
};
/** A curved blade from the grip point (x, y) along angle deg: handle behind, round guard, slim curved blade. */
const katana = (x, y, deg, len, w = 2) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
  const Q = (t, o) => P(x + c * t + nx * o, y + s * t + ny * o);
  const hilt = stroke(`M${Q(-len * 0.16, 0)}L${Q(len * 0.12, 0)}`, w * 1.1);
  const guard = `<ellipse cx="${r1(x + c * len * 0.13)}" cy="${r1(y + s * len * 0.13)}" rx="${r1(w * 1.3)}" ry="${r1(w * 0.55)}" transform="rotate(${r1(deg + 90)} ${r1(x + c * len * 0.13)} ${r1(y + s * len * 0.13)})" fill="${SIL}"/>`;
  const bl = path(`M${Q(len * 0.14, -w * 0.45)}Q${Q(len * 0.6, -w * 0.45 - len * 0.05)} ${Q(len, -len * 0.07)}Q${Q(len * 0.6, w * 0.5 - len * 0.05)} ${Q(len * 0.14, w * 0.45)}Z`, SIL);
  return { d: hilt + guard + bl, edge: `M${Q(len * 0.2, w * 0.3 - len * 0.006)}Q${Q(len * 0.6, w * 0.35 - len * 0.05)} ${Q(len * 0.97, -len * 0.066)}` };
};

/* ------------------------------------------------------------------ kithkin */

/** A kithkin: a stout child-sized biped with a big round face and a little pointed cap. */
const kith = (x, gy, h, o = {}) => {
  const b = biped({ x, ground: gy, h, build: 1.2, stance: 0.6, ...o });
  const u = b.unit, [hx, hy] = b.head;
  const head = dot(hx, hy + u * 0.1, u * 0.88) + smooth([[hx - u * 0.9, hy - u * 0.25], [hx - u * 0.55, hy - u * 0.85], [hx - u * 0.1, hy - u * 1.25, 0], [hx + u * 0.5, hy - u * 0.85], [hx + u * 0.95, hy - u * 0.3], [hx, hy - u * 0.5]]) + dot(hx - u * 0.9, hy + u * 0.15, u * 0.22) + dot(hx + u * 0.9, hy + u * 0.15, u * 0.22);
  return { b, d: fig(b) + solid(head) };
};
/** A sling: cords from the hand whirling round to a stone pouch. */
const sling = (hand, r, a) => { const [x, y] = hand, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; return { d: stroke(`M${P(x, y)}Q${P(x + Math.cos(a + 0.5) * r * 0.7, y + Math.sin(a + 0.5) * r * 0.7)} ${P(px, py)}`, 0.6) + solid(dot(px, py, 1.4)), pouch: [px, py] }; };
/** A bushy hedge wall: a rounded leafy top over a dark base, from x0 to x1 with its top near y. */
const hedge = (R, x0, x1, y, base, fill) => { let d = `M${x0} ${base}`; for (let x = x0; x <= x1; x += 5) d += `L${r1(x)} ${r1(y + between(R, -1.6, 1.6))}`; d += `L${x1} ${base}Z`; for (let x = x0 + 3; x < x1; x += 6) d += blobPath(x, y + between(R, -0.5, 1), between(R, 3, 4.4)); return path(d, fill); };
const cottage = (x, y, w, h, fill) => path(`M${x} ${y}V${y - h}H${x + w}V${y}ZM${x - 4} ${y - h + 1}L${x + w / 2} ${y - h - w * 0.55}L${x + w + 4} ${y - h + 1}Z`, fill);

/** White Kithkin: a round-faced, child-sized village slinger whirls a sling overhead in front of a hedge wall at golden dawn, two small comrades with spear and sling peeking over the hedge behind, thatched cottages beyond. */
export function nkithkinw() {
  const R = rng(26101);
  const gy = 118;
  const main = kith(92, gy, 44, { armR: [0.9, -1.4, 1.2, -3.0], armL: [0.7, 1.0, 1.2, 1.9] });
  const sl = sling(main.b.hands.R, 13, -2.2);
  const c1 = kith(124, 104, 36, { armR: [0.5, -0.6, 0.7, -1.8], armL: [0.3, 1.2, 0.5, 2.3] });
  const c2 = kith(150, 104, 34, { armR: [0.7, -1.2, 0.8, -2.6] });
  const s2 = sling(c2.b.hands.R, 9, -0.9);
  const sp = c1.b.hands.R;
  return svg(defs([[0, '#6a7aa8'], [0.45, '#e8c080'], [0.8, '#fff0c8'], [1, '#fffbe8']], '#fff2c4'), [
    rect('url(#sky)'), pool('sun', 52, 66, 70, '#fff4c8', 0.85), rays(52, 66, 10, 100, 24, '#fffbe0', 0.9, 0.35), circ(52, 66, 9, '#fffbe8', 'filter="url(#soft)"'),
    path(cloud(150, 26, 22) + cloud(30, 20, 16), '#fff4dc', 'opacity=".55" filter="url(#soft)"'),
    ridge(R, 90, 4, 6, '#c8a070'),
    cottage(14, 96, 18, 9, '#8a6a48'), cottage(168, 94, 20, 10, '#8a6a48'), path('M176 94v-5h4v5Z', '#ffd890'), path('M19 96v-4h4v4Z', '#ffd890'),
    path('M-6 102Q60 96 120 100T206 98V146H-6Z', '#a08050'),
    g('filter="url(#rim)"', [c1.d, stroke(`M${P(sp[0], sp[1] + 18)}L${P(sp[0] + 1, sp[1] - 12)}`, 1.1), path(`M${P(sp[0] - 1.6, sp[1] - 11)}L${P(sp[0] + 1, sp[1] - 17)}L${P(sp[0] + 3, sp[1] - 11)}Z`, SIL), c2.d, s2.d]),
    hedge(R, 104, 206, 92, 112, '#2a3a1a'), path('M104 112V100H206V112Z', '#1e2a12'),
    stroke('M110 98q6 -3 12 0M140 96q6 -3 12 0M172 98q6 -3 12 0', 0.8, '#e8d890', 'opacity=".5"'),
    path(`M-6 ${gy - 6}Q80 ${gy - 10} 206 ${gy - 6}V146H-6Z`, '#6a4e2c'), path(`M-6 ${gy}Q80 ${gy - 3} 206 ${gy}V146H-6Z`, '#3e2c18'),
    pool('back', 92, 92, 34, '#fff0b8', 0.55),
    g('filter="url(#rim)"', [main.d, sl.d]),
    stroke(`M${P(main.b.hands.R[0] - 12, main.b.hands.R[1] - 3)}A13 13 0 0 1 ${P(main.b.hands.R[0] + 10, main.b.hands.R[1] - 9)}`, 0.7, '#fff6d0', 'opacity=".7" stroke-dasharray="2 2"'),
    specks(R, 26, 0, 0, 200, 110, '#fff6d8', 0.3, 0.9, 0.7), sparkles(R, 5, 10, 10, 190, 80, '#fffbe8', 1.6),
  ]);
}

/** Multicolor Kithkin: a round-faced kithkin captain with a short sword and a little round shield leads a tight band of small comrades through a gap in a hedge, sunlit gold meadow on one side and deep green forest on the other. */
export function nkithkinm() {
  const R = rng(26102);
  const gy = 120;
  const main = kith(84, gy, 46, { stance: 0.9, armR: [1.0, -0.4, 2.0, -1.4], armL: [0.6, 0.9, 0.9, 1.4] });
  const hR = main.b.hands.R, hL = main.b.hands.L, u = main.b.unit;
  const c1 = kith(112, 108, 38, { armR: [0.6, -0.6, 0.8, -1.9] });
  const c2 = kith(132, 108, 36, { armR: [0.8, -1.0, 1.0, -2.6], armL: [0.6, 0.8, 1.1, 1.3] });
  const c3 = kith(60, 108, 34, { armL: [0.6, -1.0, 0.7, -2.4] });
  const s2 = sling(c2.b.hands.R, 9, -1.0);
  const sp = c1.b.hands.R, sp3 = c3.b.hands.L;
  return svg(defs([[0, '#284a2a'], [0.5, '#a8a040'], [0.85, '#f4dc90'], [1, '#fff4c8']], '#f4f4b0', [], 1, 0.3), [
    rect('url(#sky)'), pool('sun', 30, 50, 70, '#fff0b0', 0.8), rays(30, 50, 8, 90, 22, '#fffbe0', 0.8, 0.3),
    pool('green', 175, 60, 70, '#2a6a2a', 0.6),
    ...[150, 162, 178, 192, 204].map((x, i) => pine(x, 104, 44 + (i % 2) * 10, '#163a1a')), oak(R, 140, 102, 36, '#1e4a20'),
    path('M-6 100Q50 94 100 98T206 96V146H-6Z', '#8a8a3a'), path('M110 98Q150 94 206 96V146H110Z', '#2a4a1e', 'opacity=".8"'),
    g('filter="url(#rim)"', [c1.d, stroke(`M${P(sp[0], sp[1] + 16)}L${P(sp[0] + 1, sp[1] - 12)}`, 1.1), path(`M${P(sp[0] - 1.6, sp[1] - 11)}L${P(sp[0] + 1, sp[1] - 17)}L${P(sp[0] + 3, sp[1] - 11)}Z`, SIL), c2.d, s2.d, c3.d, stroke(`M${P(sp3[0] - 2, sp3[1] + 14)}L${P(sp3[0] - 1, sp3[1] - 10)}`, 1.1), path(`M${P(sp3[0] - 2.6, sp3[1] - 9)}L${P(sp3[0] - 1, sp3[1] - 15)}L${P(sp3[0] + 0.8, sp3[1] - 9)}Z`, SIL)]),
    hedge(R, -6, 70, 98, 112, '#3a4a1a'), hedge(R, 100, 206, 98, 112, '#1a3214'), path('M-6 112V102H70V112ZM100 112V102H206V112Z', '#1a2810'),
    path(`M-6 ${gy - 6}Q80 ${gy - 10} 206 ${gy - 6}V146H-6Z`, '#5a5a26'), path(`M-6 ${gy}Q80 ${gy - 3} 206 ${gy}V146H-6Z`, '#2a3216'),
    pool('back', 84, 94, 34, '#f8f0b0', 0.55),
    g('filter="url(#rim)"', [main.d, path(`M${P(hR[0], hR[1] - 0.6)}L${P(hR[0] + 15, hR[1] - 9)}L${P(hR[0] + 16.5, hR[1] - 7)}L${P(hR[0] + 0.8, hR[1] + 1.2)}Z`, SIL), stroke(`M${P(hR[0] - 1, hR[1] - 2.4)}L${P(hR[0] + 1.6, hR[1] + 2)}`, 1.3), solid(dot(hL[0] + u * 0.3, hL[1] - u * 0.2, u * 1.0))]),
    stroke(`M${P(hR[0] + 3, hR[1] - 2.2)}L${P(hR[0] + 15, hR[1] - 8.6)}`, 0.5, '#fffbe0', 'opacity=".9"'), circ(hL[0] + u * 0.3, hL[1] - u * 0.2, u * 0.35, '#f0e0a0', 'opacity=".7"'),
    sparkles(R, 5, 6, 10, 90, 80, '#fffbe8', 1.6), specks(R, 20, 110, 20, 200, 110, '#c8f080', 0.3, 0.9, 0.7), specks(R, 20, 0, 0, 110, 100, '#fff6d8', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ skeletons */

/** One bone between two joints with knobbed ends. */
const bone = ([ax, ay], [bx, by], w) => taper([[ax, ay, w], [(ax + bx) / 2, (ay + by) / 2, w * 0.6], [bx, by, w]]) + dot(ax, ay, w * 0.62) + dot(bx, by, w * 0.62);
/**
 * A skeleton warrior in its own frame: feet on y = 0, facing right, about 80 tall. j: { kneeN, footN, kneeF, footF, elbowN, handN, elbowF, handF } override joints.
 * Returns the bones as solid outline, plus the rib strokes, and the skull centre / hands for glowing sockets and weapons.
 */
const skeleton = (j = {}) => {
  const pel = [0, -40], neck = [3, -65], sk = [5, -72];
  const hipN = [3, -39], hipF = [-3, -39], shN = [10, -61], shF = [-5, -61];
  const kneeN = j.kneeN ?? [10, -21], footN = j.footN ?? [15, -2], kneeF = j.kneeF ?? [-7, -21], footF = j.footF ?? [-14, -3];
  const elbowN = j.elbowN ?? [16, -48], handN = j.handN ?? [24, -40], elbowF = j.elbowF ?? [-12, -50], handF = j.handF ?? [-16, -38];
  let d = '';
  d += bone(hipF, kneeF, 2.6) + bone(kneeF, footF, 2.2) + `M${P(footF[0] - 1.5, footF[1] - 1)}L${P(footF[0] + 5, footF[1] + 0.5)}L${P(footF[0] + 5, footF[1] + 2)}L${P(footF[0] - 2, footF[1] + 2)}Z`;
  d += bone(shF, elbowF, 2.2) + bone(elbowF, handF, 1.9) + dot(handF[0], handF[1], 1.8);
  d += smooth([[-6, -42], [-3, -46], [0, -43], [3, -46], [6, -42], [4, -37], [0, -35], [-4, -37]]);
  d += taper([[0, -40, 2.4], [1, -48, 2.6], [2.4, -57, 2.4], [neck[0], neck[1], 2]]);
  d += taper([[shF[0], shF[1], 1.8], [3, -62.5, 2], [shN[0], shN[1], 1.8]]);
  d += smooth([[sk[0] - 6, sk[1] + 1], [sk[0] - 5.4, sk[1] - 5], [sk[0], sk[1] - 7.4], [sk[0] + 5.6, sk[1] - 5.4], [sk[0] + 7, sk[1] - 0.4], [sk[0] + 6.4, sk[1] + 3.4], [sk[0] + 3.6, sk[1] + 4.2], [sk[0] - 2, sk[1] + 4.4]]);
  d += `M${P(sk[0] - 0.4, sk[1] + 3.4)}L${P(sk[0] + 6.4, sk[1] + 3.6)}L${P(sk[0] + 6, sk[1] + 7)}L${P(sk[0] + 0.4, sk[1] + 6.8)}Z`;
  d += bone(hipN, kneeN, 2.8) + bone(kneeN, footN, 2.3) + `M${P(footN[0] - 1.5, footN[1] - 1)}L${P(footN[0] + 5.5, footN[1] + 0.5)}L${P(footN[0] + 5.5, footN[1] + 2)}L${P(footN[0] - 2, footN[1] + 2)}Z`;
  d += bone(shN, elbowN, 2.4) + bone(elbowN, handN, 2) + dot(handN[0], handN[1], 1.9);
  const ribs = [0, 1, 2, 3].map((i) => { const y = -59 + i * 4.4, sx = 1.8 + i * 0.25, w = 7.4 - i * 0.7; return `M${P(sx, y)}Q${P(sx + w + 1.4, y - 0.6)} ${P(sx + w, y + 3.4)}M${P(sx, y)}Q${P(sx - w - 1.2, y - 0.6)} ${P(sx - w + 0.6, y + 3.4)}`; }).join('');
  const teeth = `M${P(sk[0] + 1.4, sk[1] + 3.8)}v2.6M${P(sk[0] + 2.8, sk[1] + 3.8)}v2.6M${P(sk[0] + 4.2, sk[1] + 3.8)}v2.6`;
  return { d, ribs, teeth, sk, handN, handF };
};
/** Glowing eye sockets and a nose hole on a skeleton skull centre (in its own frame). */
const sockets = ([x, y], col) => `<g fill="${col}"><ellipse cx="${r1(x + 0.6)}" cy="${r1(y - 0.4)}" rx="1.5" ry="1.8"/><ellipse cx="${r1(x + 4.4)}" cy="${r1(y - 0.4)}" rx="1.3" ry="1.7"/><path d="M${P(x + 2.6, y + 1.4)}l-.8 1.6h1.6Z"/></g>`;
const tomb = (x, y, w, h, a, fill) => path(`M${x - w / 2} ${y}V${y - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${y - h + w / 2}V${y}Z`, fill, `transform="rotate(${a} ${x} ${y})"`);

/** Black Skeleton: a bony skeleton warrior with bare ribs, skull and knobbed joints climbs out of an open grave in a moonlit violet graveyard, a notched sword raised high, its empty sockets glowing. */
export function nskeletonb() {
  const R = rng(26201);
  const x = 96, gy = 120, s = 0.95;
  const sk = skeleton({ kneeN: [12, -26], footN: [20, -16], kneeF: [-6, -22], footF: [-10, -2], elbowN: [20, -66], handN: [24, -80], elbowF: [-14, -52], handF: [-20, -42] });
  const H = (p) => [x + p[0] * s, gy + p[1] * s];
  const hn = H(sk.handN);
  return svg(defs([[0, '#07040e'], [0.5, '#2a1648'], [0.85, '#6a3a8a'], [1, '#b080c8']], '#e8c8ff'), [
    rect('url(#sky)'), pool('mg', 150, 32, 60, '#d8b8ff', 0.55), moon(150, 32, 12, '#f2e8ff', 3),
    path(cloud(60, 24, 26) + cloud(176, 52, 20), '#3a2456', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 104Q40 98 100 102T206 100V146H-6Z', '#1e1230'),
    tomb(30, 106, 10, 16, -8, '#2e1e44'), tomb(170, 104, 9, 14, 6, '#2e1e44'), tomb(186, 108, 8, 12, -12, '#2a1a3e'), path('M46 106V92h2v-4h2v4h2v14Z', '#2a1a3e'),
    oak(R, 14, 104, 34, '#140a20'),
    ground(gy, '#160c22'), path(`M-6 ${gy}Q50 ${gy - 4} 100 ${gy - 1}T206 ${gy - 2}V146H-6Z`, '#22142e'),
    path(`M62 ${gy + 2}Q100 ${gy - 6} 138 ${gy + 2}L132 ${gy + 14}H70Z`, '#050208'), path(`M58 ${gy + 2}Q100 ${gy - 8} 142 ${gy + 2}`, 'none', 'stroke="#4a3466" stroke-width="2"'),
    path(`M140 ${gy + 2}l8 -6 10 2 4 6Z`, '#2a1a3a'), tomb(150, gy - 4, 12, 22, 14, '#2a1c3c'),
    pool('rise', x, gy - 40, 46, '#9a5ad8', 0.45),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sk.d) + stroke(sk.ribs, 1.7) + stroke(sk.teeth, 0.5, '#000')), path(`M${P(hn[0] - 1.6, hn[1])}L${P(hn[0] - 4, hn[1] - 30)}L${P(hn[0] - 2, hn[1] - 33)}L${P(hn[0] + 0.6, hn[1] - 29)}l1 4-1.4 2 1.4 3L${P(hn[0] + 1.6, hn[1])}Z`, SIL), stroke(`M${P(hn[0] - 4, hn[1] + 1)}L${P(hn[0] + 4, hn[1] - 0.6)}`, 1.6), stroke(`M${P(hn[0], hn[1])}l.6 4`, 1.6)]),
    at(x, gy, s, 1, sockets(sk.sk, '#e8a8ff')), pool('eye', x + 7.5 * s, gy - 72.5 * s, 6, '#d080ff', 0.8),
    path(`M58 ${gy + 2}Q100 ${gy - 2} 142 ${gy + 2}L140 ${gy + 12}H60Z`, '#08040c'),
    path(cloud(40, 128, 30) + cloud(160, 130, 34), '#6a4a8a', 'opacity=".4" filter="url(#smoke)"'),
    specks(R, 30, 0, 0, 200, 110, '#e0c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** Multicolor Skeleton: a bony skeleton warrior with a battle-axe and a cracked round shield marches through a burning battlefield, violet night above and orange fire below, its sockets burning. */
export function nskeletonm() {
  const R = rng(26202);
  const x = 100, gy = 122, s = 0.95;
  const sk = skeleton({ kneeN: [13, -22], footN: [20, -2], kneeF: [-6, -20], footF: [-14, -2], elbowN: [19, -51], handN: [26, -60], elbowF: [-13, -54], handF: [-17, -46] });
  const H = (p) => [x + p[0] * s, gy + p[1] * s];
  const hn = H(sk.handN), hf = H(sk.handF);
  return svg(defs([[0, '#0e0618'], [0.45, '#3a1648'], [0.75, '#a03a2a'], [1, '#ffa040']], '#ffd0a0'), [
    rect('url(#sky)'), pool('vio', 50, 24, 60, '#a070e0', 0.45), moon(46, 24, 8, '#eedcff', 2),
    peaks(R, 98, 14, 34, 6, '#2a0e18'),
    path(cloud(150, 50, 30) + cloud(80, 56, 24), '#2a0a10', 'opacity=".7" filter="url(#smoke)"'),
    path(flames(R, 7, 130, 200, 102, 10, 22, 3, 6) + flames(R, 5, -6, 50, 104, 8, 18, 3, 5), 'url(#fire)', 'opacity=".9"'),
    path('M-6 104Q50 98 110 102T206 100V146H-6Z', '#2a0c0c'),
    stroke('M150 104L158 82M156 84l6 -2M30 106L26 90M24 92l6 1', 1.2, '#140608'),
    ground(gy, '#1a0808'), path(`M-6 ${gy}Q60 ${gy - 4} 120 ${gy}T206 ${gy - 2}V${gy + 3}H-6Z`, '#4a1410'),
    pool('heat', x, gy - 36, 48, '#ff7a30', 0.4),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(sk.d) + stroke(sk.ribs, 1.7) + stroke(sk.teeth, 0.5, '#000')),
      stroke(`M${P(hn[0] - 2, hn[1] + 16)}L${P(hn[0] + 2, hn[1] - 14)}`, 1.6), path(`M${P(hn[0] + 1.4, hn[1] - 12)}Q${P(hn[0] + 12, hn[1] - 17)} ${P(hn[0] + 14, hn[1] - 6)}Q${P(hn[0] + 8, hn[1] - 9)} ${P(hn[0] + 0.6, hn[1] - 6)}Z`, SIL),
      path(`${dot(hf[0] - 3, hf[1] + 1, 9)}`, SIL)]),
    stroke(`M${P(hf[0] - 3, hf[1] - 6)}l2 5-3 3 3 5`, 0.8, '#ff9a50', 'opacity=".9"'), circ(hf[0] - 3, hf[1] + 1, 6, 'none', 'stroke="#ff9a50" stroke-width=".5" opacity=".6"'),
    at(x, gy, s, 1, sockets(sk.sk, '#ffd070')), pool('eye', x + 7.5 * s, gy - 72.5 * s, 6, '#ff9040', 0.8),
    path(flames(R, 5, 150, 206, gy + 2, 8, 16, 3, 5) + flames(R, 4, -6, 40, gy + 2, 8, 14, 3, 5), 'url(#fire)'),
    specks(R, 40, 0, 20, 200, 130, '#ffc070', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ werewolves */

/** A wolf head in its own frame, facing right, around the skull at (0, 0): long muzzle, tall pointed ears, a jagged ruff; open jaws when snarl. */
const wolfHead = (snarl = true) => smooth([[-6, 4], [-7, -3], [-3, -7], [3, -7], [8, -4.6], [16, -3], [21, -2, 0], [21, 0.8], [13, 1.8], [8, 2.4]]) +
  (snarl ? smooth([[6, 3], [12, 3.6], [17, 5.6, 0], [12, 6.6], [5, 7.4]]) : smooth([[6, 2], [13, 2.6], [17, 3.4, 0], [12, 4.8], [5, 6]])) +
  'M-5 -5L-7 -18L1 -6.6ZM0 -6.6L3 -19L7 -5.4Z' + 'M-7 0L-12 3L-8 5L-11 9L-5 8L-6 12L0 7Z';
/**
 * A werewolf in its own frame: feet on y = 0, facing right, about 92 tall: hunched furry back, a wolf head, long clawed arms,
 * backward-bent wolf legs, a tail and torn trousers. o.pose: 'howl' (head thrown back, arms low) or 'lunge' (arms spread, head forward).
 */
const werewolf = (pose = 'lunge') => {
  let d = taper([[-10, -46, 6], [-18, -42, 9], [-26, -34, 9], [-31, -24, 6], [-33, -16, 1.5]]) + 'M-22 -40l-6 -1 4 -3ZM-28 -32l-6 0 5 -4ZM-32 -22l-5 1 4 -5Z';
  const leg = (hip, knee, hock, paw, w) => taper([[...hip, w], [...knee, w * 0.8], [...hock, w * 0.5], [...paw, w * 0.42]]) + `M${P(paw[0] - 2, paw[1] - 2)}L${P(paw[0] + 7, paw[1] - 0.5)}L${P(paw[0] + 9, paw[1] + 1.4)}L${P(paw[0] - 3, paw[1] + 1.4)}Z`;
  d += leg([-6, -44], [-2, -27], [-14, -12], [-8, -1], 12);
  const arm = (sh, el, wr, w, fan) => taper([[...sh, w], [...el, w * 0.75], [...wr, w * 0.55]]) + dot(wr[0], wr[1], w * 0.38) + fan.map(([dx, dy]) => taper([[wr[0], wr[1], 2], [wr[0] + dx * 0.6, wr[1] + dy * 0.6, 1.4], [wr[0] + dx, wr[1] + dy, 0.3]])).join('');
  const howl = pose === 'howl';
  d += howl ? arm([-2, -70], [-16, -62], [-26, -54], 9, [[-5, 6], [-2, 8], [1, 8]]) : arm([-2, -72], [-16, -74], [-26, -84], 9, [[-6, -6], [-2, -8], [2, -8]]);
  d += smooth([[-12, -44], [-15, -56], [-12, -70], [-4, -80], [6, -83], [16, -78], [21, -68], [18, -56], [10, -46], [2, -40]]);
  /* fur tufts along the back and elbows */
  d += 'M-14 -54l-4 -1 4 -3ZM-14 -64l-4 -3 5 -1ZM-9 -73l-3 -4 5 1Z';
  /* torn trousers: ragged hem below the hips */
  d += `M-14 -48L14 -46L17 -38L13 -34L11 -38L8 -32L5 -37L1 -31L-2 -36L-6 -30L-9 -36L-13 -32L-16 -40Z`;
  d += leg([4, -44], [14, -28], [4, -12], [10, -1], 12.5);
  d += taper([[14, -76, 9], [22, -80, 7]]);
  d += howl ? arm([14, -72], [28, -62], [36, -50], 9.6, [[4, 7], [7, 4], [8, 0]]) : arm([14, -72], [28, -66], [40, -70], 9.6, [[7, -3], [8, 0], [7, 3]]);
  /* torn shirt shreds at the shoulder and waist */
  d += 'M10 -78l6 3 -1 6 -3 -3 -2 5Z';
  const head = howl ? { x: 22, y: -86, a: -34 } : { x: 26, y: -80, a: 8 };
  return { d, head };
};
const wHead = (w, snarl) => `<path d="${wolfHead(snarl)}" transform="translate(${w.head.x} ${w.head.y}) rotate(${w.head.a})" fill="${SIL}"/>`;
const wEye = (w, col) => { const a = (w.head.a * Math.PI) / 180, ex = 6, ey = -2.6; return circ(w.head.x + Math.cos(a) * ex - Math.sin(a) * ey, w.head.y + Math.sin(a) * ex + Math.cos(a) * ey, 1.1, col); };

/** Red Werewolf: a hulking wolf-headed beast in torn trousers howls on a rocky mountain crag under a huge blood-red moon, claws hanging low, fire-lit peaks and embers around it. */
export function nwerewolfr() {
  const R = rng(26301);
  const x = 92, gy = 120, s = 0.95;
  const w = werewolf('howl');
  return svg(defs([[0, '#1a0404'], [0.5, '#6a1408'], [0.85, '#d85a1a'], [1, '#ffb050']], '#ffc890'), [
    rect('url(#sky)'), pool('mh', 128, 36, 64, '#ff5030', 0.55), moon(128, 36, 22, '#ff9a6a', 4), circ(122, 30, 4, '#e07050', 'opacity=".5"'), circ(134, 42, 3, '#e07050', 'opacity=".5"'),
    peaks(R, 100, 24, 50, 5, '#3a0a06'), path(flames(R, 4, 150, 200, 100, 6, 14, 3, 5), 'url(#fire)', 'opacity=".8"'),
    path(cloud(40, 30, 26) + cloud(186, 20, 22), '#2a0806', 'opacity=".7" filter="url(#smoke)"'),
    path(`M-6 146V${gy}Q30 ${gy - 6} 60 ${gy - 4}L74 ${gy - 8}Q100 ${gy - 10} 124 ${gy - 4}L150 ${gy + 2}Q180 ${gy + 6} 206 ${gy + 2}V146Z`, '#200606'),
    stroke(`M60 ${gy - 4}L74 ${gy - 8}Q100 ${gy - 10} 124 ${gy - 4}`, 1.2, '#ff8a3a', 'opacity=".6"'),
    pool('heat', x, gy - 50, 50, '#ff6a2a', 0.4),
    g('filter="url(#rim)"', [at(x, gy - 8, s, 1, solid(w.d) + wHead(w, false))]),
    at(x, gy - 8, s, 1, wEye(w, '#ffe080')),
    stroke('M128 46q4 -6 2 -12M134 50q6 -8 4 -16', 0.7, '#ffe0c0', 'opacity=".45"'),
    specks(R, 40, 0, 20, 200, 130, '#ffb060', 0.3, 1, 0.8),
  ]);
}

/** Green Werewolf: a hulking wolf-headed beast in torn clothes lunges out of a moonlit pine forest with clawed arms spread wide and jaws open, a pale green-gold moon above the trees. */
export function nwerewolfg() {
  const R = rng(26302);
  const x = 96, gy = 122, s = 0.95;
  const w = werewolf('lunge');
  return svg(defs([[0, '#04100a'], [0.5, '#16402a'], [0.85, '#5a8a3a'], [1, '#c8d880']], '#e0f8b0'), [
    rect('url(#sky)'), pool('mg', 60, 30, 56, '#e8f0a0', 0.55), moon(60, 30, 13, '#f4f8d0', 3),
    ...[8, 22, 150, 166, 180, 196].map((px, i) => pine(px, 108, 54 + (i % 3) * 10, '#0e2a16')),
    ...[36, 136, 172].map((px) => pine(px, 104, 36, '#1e4a26')),
    path('M-6 106Q50 100 110 104T206 102V146H-6Z', '#102814'),
    beam(60, 30, 96, 120, 6, 26, '#e8f0b0', 0.12),
    ground(gy, '#0a1a0c'), path(`M-6 ${gy}Q60 ${gy - 4} 120 ${gy}T206 ${gy - 2}V${gy + 3}H-6Z`, '#20401c'),
    pool('back', x, gy - 54, 46, '#a8d870', 0.35),
    g('filter="url(#rim)"', [at(x, gy, s, 1, solid(w.d) + wHead(w, true))]),
    at(x, gy, s, 1, wEye(w, '#f0ff90')),
    ...[14, 186].map((px) => `<path d="M${px} ${gy + 2}l-3 -10 3 4 2 -9 2 9 3 -4 -3 10Z" fill="#081408"/>`),
    sparkles(R, 6, 10, 10, 190, 100, '#e8ffb0', 1.4), specks(R, 30, 0, 0, 200, 120, '#d8f0a0', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ vedalken */

/** A tall, smooth, hairless head shape (unit frame for biped's head). */
const VHEAD = smooth([[0, -1.3], [0.72, -1.1], [0.9, -0.4], [0.72, 0.3], [0.34, 0.82], [0, 0.96], [-0.34, 0.82], [-0.72, 0.3], [-0.9, -0.4], [-0.72, -1.1]]);
/** Four long thin fingers spreading from a hand at (x, y) toward angle deg. */
const fingers = ([x, y], deg, len, spread = 22) => [-1.5, -0.5, 0.5, 1.5].map((k) => { const a = ((deg + k * spread * 0.5) * Math.PI) / 180, b = ((deg + k * spread * 0.8) * Math.PI) / 180; return taper([[x, y, 1.1], [x + Math.cos(a) * len * 0.55, y + Math.sin(a) * len * 0.55, 0.85], [x + Math.cos(b) * len, y + Math.sin(b) * len, 0.5]]); }).join('');
/** A vedalken: very tall and slender, a long robe and a high collar. */
const vedalken = (x, gy, h, o) => {
  const b = biped({ x, ground: gy, h, build: 0.78, stance: 0.4, robe: 0.45, head: VHEAD, ...o });
  const u = b.unit, [hx, hy] = b.head;
  const collar = smooth([[hx - u * 1.0, b.shoulderY + u * 0.15], [hx - u * 0.75, b.shoulderY - u * 0.35], [hx - u * 0.3, b.shoulderY - u * 0.1], [hx + u * 0.3, b.shoulderY - u * 0.1], [hx + u * 0.75, b.shoulderY - u * 0.35], [hx + u * 1.0, b.shoulderY + u * 0.15]]);
  return { b, d: fig(b) + solid(collar) + solid(`M${P(hx - u * 0.12, hy + u * 0.4)}L${P(hx + u * 0.12, hy + u * 0.4)}L${P(hx + u * 0.22, b.shoulderY)}L${P(hx - u * 0.22, b.shoulderY)}Z`), eyes: (c) => circ(hx - u * 0.17, hy - u * 0.05, u * 0.07, c) + circ(hx + u * 0.17, hy - u * 0.05, u * 0.07, c) };
};

/** Blue Vedalken: a very tall, slender, hairless vedalken scholar with long fingers holds a glowing floating orrery between both hands in a towering library lit by blue light, a tall window onto a stormy sea behind. */
export function nvedalkenu() {
  const R = rng(26401);
  const x = 96, gy = 124, h = 96;
  const dev = [114, 64];
  const arms = reachArms(x, gy, h, 0.78, [dev[0] - 6, dev[1] + 3], [dev[0] + 7, dev[1] + 4], [-0.2, 1.4], [0.1, 1.2]);
  const v = vedalken(x, gy, h, arms);
  const shelves = [10, 26, 160, 176].map((sx) => path(`M${sx} 110V18h14v92Z`, '#0e2a48') + stroke(Array.from({ length: 6 }, (_, i) => `M${sx} ${30 + i * 14}h14`).join(''), 0.8, '#3a6a98') + Array.from({ length: 6 }, (_, i) => path(Array.from({ length: 4 }, (_, k) => `M${sx + 1.5 + k * 3.2} ${30 + i * 14}v${-r1(between(R, 6, 10))}h2.4v${r1(between(R, 6, 10))}Z`).join(''), '#2a5a88')).join('')).join('');
  return svg(defs([[0, '#040c22'], [0.5, '#0e2c54'], [0.85, '#2a6a9a'], [1, '#6ab0d8']], '#bfeaff'), [
    rect('url(#sky)'),
    path('M70 104V36Q96 4 122 36V104Z', '#2a6aa0'), pool('win', 96, 50, 40, '#9ad8ff', 0.5), path('M70 80Q96 76 122 82V104H70Z', '#1a4a7a'), stroke('M74 88q8 -3 16 0M98 92q8 -3 16 0', 0.8, '#d8f4ff', 'opacity=".6"'),
    path('M96 8V104M70 60H122', 'none', 'stroke="#0a1a30" stroke-width="2"'),
    shelves,
    ground(110, '#0a1a30'), path('M-6 110H206V114H-6Z', '#1a3a5a'), ground(124, '#06101e'),
    pool('dev', dev[0], dev[1], 34, '#7ad8ff', 0.7),
    g('filter="url(#rim)"', [v.d, solid(fingers(v.b.hands.L, -20, 6) + fingers(v.b.hands.R, 200, 6))]), v.eyes('#bfeeff'),
    g('', [circ(dev[0], dev[1], 3.4, '#f0fcff', 'filter="url(#soft)"'), circ(dev[0], dev[1], 2.2, '#ffffff'),
      `<ellipse cx="${dev[0]}" cy="${dev[1]}" rx="11" ry="4" fill="none" stroke="#bfeeff" stroke-width=".8" transform="rotate(-18 ${dev[0]} ${dev[1]})"/>`,
      `<ellipse cx="${dev[0]}" cy="${dev[1]}" rx="8" ry="8" fill="none" stroke="#8ad8ff" stroke-width=".6" stroke-dasharray="2 1.5"/>`,
      `<ellipse cx="${dev[0]}" cy="${dev[1]}" rx="4" ry="10" fill="none" stroke="#bfeeff" stroke-width=".6" transform="rotate(30 ${dev[0]} ${dev[1]})"/>`,
      circ(dev[0] + 10.4, dev[1] - 3.4, 1.2, '#e8fbff'), circ(dev[0] - 3, dev[1] + 7.6, 1, '#e8fbff'), circ(dev[0] - 3.5, dev[1] - 9, 0.9, '#e8fbff')]),
    sparkles(R, 7, 100, 50, 136, 90, '#e8fbff', 1.4), specks(R, 30, 0, 0, 200, 120, '#bfe8ff', 0.3, 0.8, 0.5),
  ]);
}

/** Multicolor Vedalken: a very tall, hairless vedalken savant on an observatory terrace raises a glowing crystal lens toward the sky with long fingers, an open book in the other hand, gold sunset on one side and blue sea-light on the other. */
export function nvedalkenm() {
  const R = rng(26402);
  const x = 104, gy = 124, h = 98;
  const v = vedalken(x, gy, h, { armR: [1.3, -0.9, 2.2, -2.2], armL: [0.7, 1.0, 1.2, 1.3] });
  const lens = [v.b.hands.R[0] + 2, v.b.hands.R[1] - 8], hL = v.b.hands.L;
  return svg(defs([[0, '#ffe0a0'], [0.4, '#c89a60'], [0.6, '#3a6a9a'], [1, '#0a2448']], '#fff0d0', [rimFilter('rimU', '#bfeaff', 0, -1)], 1, 0), [
    rect('url(#sky)'), pool('sun', 20, 84, 60, '#fff0b0', 0.8), pool('sea', 180, 70, 60, '#6ac0ff', 0.45),
    path('M-6 96Q30 92 70 96L70 110H-6Z', '#a07048'), path('M130 98Q170 94 206 98V110H130Z', '#123a64'), stroke('M140 102h20M168 104h22', 0.7, '#cfefff', 'opacity=".6"'),
    path('M160 96V56l8 -10 8 10v40Z', '#1a3a60'), path('M164 60h8M168 46V36', 'none', 'stroke="#1a3a60" stroke-width="1.2"'), circ(168, 36, 2, '#9ad8ff'),
    path('M-6 108H206V146H-6Z', '#1a1a2a'), path('M-6 108H206V111H-6Z', '#c8a878', 'opacity=".5"'),
    ...[14, 36, 164, 186].map((px) => path(`M${px - 3} 108V92h6v16Z`, '#2a2438')), path('M-6 92H50M150 92H206', 'none', 'stroke="#2a2438" stroke-width="3"'),
    ground(124, '#0e0e18'),
    beam(lens[0], lens[1], lens[0] + 30, -10, 3, 16, '#fff4d0', 0.35), pool('lens', lens[0], lens[1], 22, '#bfeaff', 0.8),
    g('filter="url(#rim)"', [v.d, solid(fingers(v.b.hands.R, -70, 6, 28))]), v.eyes('#dff4ff'),
    g('filter="url(#rimU)"', [path(`M${P(hL[0] - 11, hL[1] - 12)}L${P(hL[0], hL[1] - 9)}L${P(hL[0] + 11, hL[1] - 12)}L${P(hL[0] + 11, hL[1] + 0.5)}L${P(hL[0], hL[1] + 2)}L${P(hL[0] - 11, hL[1] + 0.5)}Z`, SIL), solid(fingers(hL, -60, 5, 24))]),
    path(`M${P(hL[0] - 10, hL[1] - 11)}L${P(hL[0] - 0.4, hL[1] - 8.4)}V${P(hL[0] - 0.4, hL[1]).split(' ')[1]}L${P(hL[0] - 10, hL[1] - 1)}ZM${P(hL[0] + 10, hL[1] - 11)}L${P(hL[0] + 0.4, hL[1] - 8.4)}V${P(hL[0], hL[1]).split(' ')[1]}L${P(hL[0] + 10, hL[1] - 1)}Z`, '#f8ecc0', 'opacity=".9"'),
    stroke([0, 1, 2, 3].map((i) => `M${P(hL[0] - 8.5, hL[1] - 8.6 + i * 2)}l6.5 1.6M${P(hL[0] + 2, hL[1] - 7 + i * 2)}l6.5 -1.6`).join(''), 0.4, '#8a6a40', 'opacity=".7"'), pool('pg', hL[0], hL[1] - 5, 14, '#fff0c0', 0.35),
    `<path d="M${P(lens[0], lens[1] - 6)}L${P(lens[0] + 4, lens[1])}L${P(lens[0], lens[1] + 6)}L${P(lens[0] - 4, lens[1])}Z" fill="#e8f8ff" filter="url(#soft)"/>`, path(`M${P(lens[0], lens[1] - 5)}L${P(lens[0] + 3, lens[1])}L${P(lens[0], lens[1] + 5)}L${P(lens[0] - 3, lens[1])}Z`, '#ffffff'),
    rays(lens[0], lens[1], 7, 16, 10, '#fff8e0', 0.8, 0.6),
    sparkles(R, 6, 10, 10, 190, 80, '#fffbe8', 1.5), specks(R, 30, 0, 0, 200, 100, '#e0f0ff', 0.3, 0.8, 0.6),
  ]);
}

/* ------------------------------------------------------------------ centaurs */

/** A centaur from horseRider (no rider) with the horse's neck and head clipped away and a human torso in its place, facing right. arm: 'bow' or 'spear'. */
const centaur = (id, x, y, s, arm) => {
  const h = horseRider(x, y, s, { rider: false });
  const W = (px, py) => P(x + px * s, y + py * s);
  const clip = `<clipPath id="${id}"><path d="M${W(-80, 12)}L${W(-80, -110)}L${W(16, -110)}L${W(16, -46)}L${W(27, -34)}L${W(29, -27)}L${W(70, -27)}L${W(70, 12)}Z"/></clipPath>`;
  const hip = [20, -36], sh = [24, -64], head = [27, -73];
  let d = smooth([[10, -30], [10, -42], [16, -52], [16, -62], [20, -67], [29, -67], [32, -61], [31, -50], [30, -40], [30, -29]]);
  d += taper([[25, -66, 4.6], [26.4, -70, 3.8]]) + dot(head[0], head[1], 4.2) + 'M23 -75Q24 -79 28 -78.6Q31 -78 31.5 -74Z';
  let held = '';
  if (arm === 'bow') {
    const bh = [50, -64], dh = [24, -66];
    d += taper([[30, -63, 4.4], [40, -64, 3.6], [bh[0], bh[1], 3]]) + dot(bh[0], bh[1], 2) + taper([[18, -62, 4.4], [14, -58, 3.6], [dh[0], dh[1], 3]]) + dot(dh[0], dh[1], 1.8);
    held = stroke(`M${P(bh[0] - 3, bh[1] - 20)}Q${P(bh[0] + 7, bh[1])} ${P(bh[0] - 3, bh[1] + 20)}`, 1.8) + stroke(`M${P(bh[0] - 3, bh[1] - 20)}L${P(dh[0], dh[1])}L${P(bh[0] - 3, bh[1] + 20)}`, 0.4) + stroke(`M${P(dh[0] - 2, dh[1])}L${P(bh[0] + 10, bh[1])}`, 0.9) + path(`M${P(bh[0] + 10, bh[1] - 1.6)}L${P(bh[0] + 14, bh[1])}L${P(bh[0] + 10, bh[1] + 1.6)}Z`, SIL);
  } else {
    const rh = [34, -92], lh = [40, -58];
    d += taper([[29, -64, 4.4], [34, -78, 3.6], [rh[0], rh[1], 3]]) + dot(rh[0], rh[1], 2) + taper([[18, -62, 4.4], [24, -54, 3.6], [lh[0], lh[1], 3]]) + dot(lh[0], lh[1], 1.8);
    held = stroke(`M${P(rh[0] - 6, rh[1] + 28)}L${P(rh[0] + 8, rh[1] - 18)}`, 1.4) + path(`M${P(rh[0] + 6.6, rh[1] - 16)}L${P(rh[0] + 11, rh[1] - 26)}L${P(rh[0] + 10, rh[1] - 14)}Z`, SIL) + solid(smooth([[lh[0] - 1, lh[1] - 9], [lh[0] + 6, lh[1] - 8], [lh[0] + 8, lh[1]], [lh[0] + 5, lh[1] + 9, 0], [lh[0] - 2, lh[1] + 6]]));
  }
  d += taper([[22, -72, 2], [16, -70, 2.6], [11, -66, 1.6], [7, -60, 0.6]]);
  const T = `translate(${r1(x)} ${r1(y)}) scale(${s})`;
  return { clip, svg: `<g clip-path="url(#${id})">${h.svg}</g><g transform="${T}">${solid(d)}${held}</g>`, detail: h.detail, eye: [x + 29 * s, y - 73.5 * s] };
};

/** Green Centaur: a centaur, horse body below and a man's torso above, gallops through a sunlit forest glade drawing a longbow, gold light pouring between the trees. */
export function ncentaurg() {
  const R = rng(26501);
  const c = centaur('cg', 86, 120, 0.95, 'bow');
  return svg(defs([[0, '#0c2a12'], [0.45, '#2a6a2a'], [0.8, '#a8c04a'], [1, '#f0e8a0']], '#f0ffc0'), [
    rect('url(#sky)'), pool('sun', 120, 40, 70, '#fff4b0', 0.6),
    beam(130, -10, 110, 120, 6, 18, '#fff8c8', 0.18), beam(160, -10, 160, 120, 4, 14, '#fff8c8', 0.14), beam(70, -10, 40, 120, 4, 12, '#fff8c8', 0.12),
    ...[6, 24, 176, 194].map((px, i) => pine(px, 108, 64 + (i % 2) * 14, '#0e2a14')), oak(R, 150, 104, 44, '#1a4a1e'), oak(R, 46, 104, 38, '#1a4a1e'),
    path('M-6 104Q50 98 110 102T206 100V146H-6Z', '#2a4a1a'),
    ground(120, '#142a0e'), path('M-6 120Q60 116 120 120T206 118V123H-6Z', '#3a5a20'),
    pool('back', 96, 80, 44, '#e8f0a0', 0.4),
    c.clip, g('filter="url(#rim)"', [c.svg]), c.detail,
    specks(R, 40, 0, 0, 200, 120, '#f0f8b0', 0.3, 0.9, 0.7), sparkles(R, 5, 100, 10, 190, 80, '#fffbe0', 1.5),
  ]);
}

/** Multicolor Centaur: a centaur warrior with spear raised and round shield gallops across open plains where a fiery red sunset on one side meets a deep green forest on the other. */
export function ncentaurm() {
  const R = rng(26502);
  const c = centaur('cm', 92, 122, 0.95, 'spear');
  return svg(defs([[0, '#ffb050'], [0.35, '#c84a20'], [0.65, '#3a6a2a'], [1, '#0e2a14']], '#ffe8b0', [], 1, 0), [
    rect('url(#sky)'), pool('sun', 26, 80, 50, '#ffd070', 0.9), circ(26, 82, 12, '#fff0c0', 'filter="url(#soft)"'), rays(26, 82, 14, 80, 20, '#ffe8b0', 0.8, 0.3),
    path(cloud(60, 30, 22) + cloud(20, 46, 14), '#7a2010', 'opacity=".6" filter="url(#soft)"'),
    ...[140, 154, 168, 182, 196].map((px, i) => pine(px, 106, 46 + (i % 2) * 12, '#0a2410')),
    peaks(R, 104, 8, 18, 4, '#5a1a10'),
    path('M-6 104Q60 98 120 102T206 100V146H-6Z', '#5a3a18'), path('M120 102Q170 98 206 100V146H120Z', '#1e3a14', 'opacity=".85"'),
    ground(122, '#1e140a'), path('M-6 122Q60 118 120 122T206 120V125H-6Z', '#6a3a18'),
    pool('back', 100, 80, 44, '#ffc070', 0.35),
    c.clip, g('filter="url(#rim)"', [c.svg]), c.detail,
    path(flames(R, 3, 6, 40, 104, 4, 8, 2, 3), 'url(#fire)', 'opacity=".7"'),
    specks(R, 20, 0, 0, 100, 120, '#ffd090', 0.3, 0.9, 0.7), specks(R, 20, 110, 0, 200, 120, '#c8f080', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ samurai */

/** A samurai: armored biped with boxy shoulder plates, a skirt of plates, and a helmet with a flared neck guard, a face mask and a tall single blade crest on its brow band. */
const samurai = (x, gy, h, o) => {
  const b = biped({ x, ground: gy, h, build: 1.2, stance: 1.1, ...o });
  const u = b.unit, [hx, hy] = b.head, sy = b.shoulderY;
  const sode = [-1, 1].map((d) => `M${P(hx + d * u * 0.9, sy - u * 0.15)}L${P(hx + d * u * 1.9, sy + u * 0.05)}L${P(hx + d * u * 2.0, sy + u * 1.3)}L${P(hx + d * u * 1.15, sy + u * 1.15)}Z`).join('');
  const skirt = `M${P(hx - u * 1.0, b.waistY)}L${P(hx + u * 1.0, b.waistY)}L${P(hx + u * 1.6, b.hipY + u * 1.3)}L${P(hx + u * 0.5, b.hipY + u * 1.1)}L${P(hx, b.hipY + u * 1.4)}L${P(hx - u * 0.5, b.hipY + u * 1.1)}L${P(hx - u * 1.6, b.hipY + u * 1.3)}Z`;
  const helm = `M${P(hx - u * 0.62, hy + u * 0.1)}Q${P(hx - u * 0.7, hy - u * 0.95)} ${P(hx, hy - u * 0.98)}Q${P(hx + u * 0.7, hy - u * 0.95)} ${P(hx + u * 0.62, hy + u * 0.1)}Z` +
    `M${P(hx - u * 0.6, hy - u * 0.2)}L${P(hx + u * 0.6, hy - u * 0.2)}L${P(hx + u * 1.35, hy + u * 0.55)}L${P(hx + u * 1.1, hy + u * 0.85)}L${P(hx + u * 0.4, hy + u * 0.4)}L${P(hx - u * 0.4, hy + u * 0.4)}L${P(hx - u * 1.1, hy + u * 0.85)}L${P(hx - u * 1.35, hy + u * 0.55)}Z` +
    `M${P(hx - u * 0.75, hy - u * 0.3)}L${P(hx + u * 0.75, hy - u * 0.3)}L${P(hx + u * 0.75, hy - u * 0.5)}L${P(hx - u * 0.75, hy - u * 0.5)}Z` +
    `M${P(hx - u * 0.18, hy - u * 0.9)}Q${P(hx - u * 0.35, hy - u * 1.8)} ${P(hx, hy - u * 2.5)}Q${P(hx + u * 0.35, hy - u * 1.8)} ${P(hx + u * 0.18, hy - u * 0.9)}Z` +
    `M${P(hx - u * 0.55, hy + u * 0.3)}Q${P(hx, hy + u * 0.95)} ${P(hx + u * 0.55, hy + u * 0.3)}L${P(hx + u * 0.3, hy + u * 0.75)}L${P(hx - u * 0.3, hy + u * 0.75)}Z`;
  return { b, d: fig(b) + solid(sode + skirt + helm), plates: (col) => stroke([0.35, 0.7, 1.0].map((k) => `M${P(hx - u * 1.9, sy + u * (0.05 + k))}L${P(hx - u * 1.1, sy + u * (k - 0.05))}M${P(hx + u * 1.1, sy + u * (k - 0.05))}L${P(hx + u * 1.95, sy + u * (0.05 + k))}`).join('') + [0.4, 0.8].map((k) => `M${P(hx - u * (1 + k * 0.6), b.waistY + (b.hipY + u * 1.3 - b.waistY) * k)}L${P(hx + u * (1 + k * 0.6), b.waistY + (b.hipY + u * 1.3 - b.waistY) * k)}`).join(''), 0.5, col, 'opacity=".55"'), eye: [hx + u * 0.05, hy + u * 0.15] };
};

/** White Samurai: an armored samurai with a crested helmet and boxy shoulder plates holds a katana high overhead in both hands before a temple gate at golden dawn, blossom petals drifting in the light. */
export function nsamuraiw() {
  const R = rng(26601);
  const x = 100, gy = 122, h = 74;
  const grip = [x + 19, gy - h + 18];
  const arms = reachArms(x, gy, h, 1.2, [grip[0] - 1, grip[1] + 3], [grip[0] + 1, grip[1] - 1], [-0.3, 1.0], [0.4, 1.0]);
  const S = samurai(x, gy, h, arms);
  const k = katana(grip[0], grip[1] + 1, -78, 46, 2.2);
  return svg(defs([[0, '#7a86b0'], [0.45, '#f0c890'], [0.8, '#fff0c8'], [1, '#fffbec']], '#fff4cc'), [
    rect('url(#sky)'), pool('sun', 100, 74, 80, '#fff6d0', 0.85), rays(100, 74, 12, 110, 28, '#fffbe4', 0.9, 0.35),
    ridge(R, 96, 6, 5, '#c8a888'), ridge(R, 102, 4, 6, '#a88a6a'),
    path('M40 108V52h6V108ZM154 108V52h6V108Z', '#8a5a40'), path('M30 48Q100 38 170 48L168 54Q100 46 32 54Z', '#8a5a40'), path('M42 62H158V66H42Z', '#8a5a40'), path('M97 54h6v8h-6Z', '#8a5a40'),
    path('M-6 108Q60 104 120 108T206 106V146H-6Z', '#b89868'), path('M60 108h80l10 14H50Z', '#d8c098', 'opacity=".6"'),
    ground(gy, '#5a4028'), path(`M-6 ${gy}Q80 ${gy - 3} 206 ${gy}V${gy + 3}H-6Z`, '#8a6a40'),
    pool('back', x, gy - 44, 40, '#fff4c8', 0.5),
    g('filter="url(#rim)"', [S.d, k.d]), S.plates('#fff0c0'),
    stroke(k.edge, 0.5, '#fffbe8'), circ(S.eye[0], S.eye[1], 0.7, '#fff0b0'),
    path(Array.from({ length: 14 }, () => { const px = between(R, 6, 194), py = between(R, 10, 118); return `M${r1(px)} ${r1(py)}q1.4 -1.4 2.6 0q-1.2 1.6 -2.6 0Z`; }).join(''), '#ffd8e0', 'opacity=".85"'),
    specks(R, 24, 0, 0, 200, 110, '#fff6d8', 0.3, 0.9, 0.7),
  ]);
}

/** Red Samurai: an armored samurai with a crested helmet holds a katana low and ready in both hands, blade angled forward, in front of a burning castle under an orange-red sky, embers swirling. */
export function nsamurair() {
  const R = rng(26602);
  const x = 92, gy = 122, h = 74;
  const grip = [x + 12, gy - 40];
  const arms = reachArms(x, gy, h, 1.2, [grip[0] - 2, grip[1] - 1], [grip[0] + 2, grip[1] + 1], [-0.2, 0.8], [0, 0.9]);
  const S = samurai(x, gy, h, arms);
  const k = katana(grip[0], grip[1], -32, 46, 2.2);
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1a0a'], [0.82, '#e0601a'], [1, '#ffc060']], '#ffd8a0'), [
    rect('url(#sky)'), pool('fire', 150, 70, 70, '#ff7a2a', 0.6),
    path('M128 100V74h8v-6h-12l12 -10h28l12 10h-12v6h8v26ZM140 58V48h-8l10 -8h20l10 8h-8v10Z', '#2a0a06'), path('M150 40l-4 -6h8Z', '#2a0a06'),
    path(flames(R, 7, 126, 176, 74, 10, 26, 3, 6) + flames(R, 4, 136, 166, 50, 8, 18, 3, 5), 'url(#fire)', 'opacity=".95"'),
    path(cloud(150, 20, 30) + cloud(60, 26, 24), '#2a0806', 'opacity=".75" filter="url(#smoke)"'),
    peaks(R, 102, 10, 26, 5, '#3a0e08'),
    path('M-6 104Q50 98 110 102T206 100V146H-6Z', '#2a0a06'),
    ground(gy, '#1a0604'), path(`M-6 ${gy}Q80 ${gy - 3} 206 ${gy}V${gy + 3}H-6Z`, '#5a1a0a'),
    pool('back', x, gy - 44, 40, '#ff8a3a', 0.4),
    g('filter="url(#rim)"', [S.d, k.d]), S.plates('#ffd090'),
    stroke(k.edge, 0.5, '#fff0d0'), circ(S.eye[0], S.eye[1], 0.7, '#ffe080'),
    specks(R, 50, 0, 10, 200, 130, '#ffb060', 0.3, 1.1, 0.85),
  ]);
}

/* ------------------------------------------------------------------ rangers */

/** A wolf sitting upright facing right, rump on y = 0: long muzzle, pointed ears, a narrow tail laid along the ground behind. */
const sitWolf = smooth([[-16, 0], [-19, -10], [-15, -22], [-6, -27], [2, -22], [5, -10], [3, 0]]) +
  smooth([[-8, -22], [-4, -36], [4, -45], [12, -46], [17, -40], [16, -28], [12, -16], [8, -4], [0, -2]]) +
  taper([[11, -22, 5.4], [12, -10, 3.8], [13, -1, 3.4]]) + taper([[5, -20, 5.4], [5, -10, 3.8], [6, -1, 3.4]]) + 'M10 -2h7q1.5 0 1.5 2h-8.5ZM3 -2h7q1.5 0 1.5 2h-8.5Z' +
  smooth([[6, -46], [9, -52], [15, -54], [21, -52], [29, -50], [35, -48], [36, -46, 0], [31, -43.5], [22, -42], [13, -39]]) +
  'M9 -51L9 -63L15 -53ZM14 -53L18 -64L20 -52Z' + taper([[-15, -3, 5], [-24, -1, 3.6], [-32, 0, 2.4], [-37, -2, 1.2]]);
/** A hooded ranger with a long cloak: the cloak hangs behind the body, the hood fits round the head. */
const ranger = (x, gy, h, o) => {
  const b = biped({ x, ground: gy, h, build: 1.0, stance: 0.9, ...o });
  const u = b.unit, [hx] = b.head, sy = b.shoulderY;
  const cloak = smooth([[hx - u * 0.9, sy - u * 0.2], [hx - u * 1.8, sy + u * 2.0], [hx - u * 2.6, gy - u * 1.0], [hx - u * 3.4, gy - u * 0.4, 0], [hx - u * 1.6, gy - u * 0.9], [hx - u * 0.6, b.hipY + u * 0.6], [hx + u * 0.6, sy + u * 0.6]]);
  return { b, back: solid(cloak), d: fig(b) + solid(cowl({ unit: u * 0.82, head: [hx - u * 0.05, b.head[1] + u * 0.05] }, 1)) + solid(smooth([[hx - u * 0.2, b.head[1] - u * 0.75], [hx - u * 0.85, b.head[1] - u * 0.5], [hx - u * 1.5, b.head[1] + u * 0.5, 0], [hx - u * 0.7, b.head[1] + u * 0.5]])) + solid(`M${P(hx - u * 1.1, b.waistY - u * 0.1)}L${P(hx - u * 1.8, b.waistY - u * 2.4)}L${P(hx - u * 1.2, b.waistY - u * 2.6)}L${P(hx - u * 0.6, b.waistY - u * 0.2)}Z`) };
};

/** Green Ranger: a hooded, cloaked ranger draws a longbow and aims across a sunlit forest clearing, a grey wolf companion sitting alert at their side. */
export function nrangerg() {
  const R = rng(26701);
  const x = 104, gy = 122, h = 70;
  const bh = [x + 30, gy - h + 18], dh = [x + 6, gy - h + 16];
  const arms = reachArms(x, gy, h, 1, dh, bh, [-0.4, 0.4], [0, 0.2]);
  const r = ranger(x, gy, h, arms);
  const bowD = stroke(`M${P(bh[0] - 4, bh[1] - 24)}Q${P(bh[0] + 8, bh[1])} ${P(bh[0] - 4, bh[1] + 24)}`, 1.8) + stroke(`M${P(bh[0] - 4, bh[1] - 24)}L${P(dh[0], dh[1])}L${P(bh[0] - 4, bh[1] + 24)}`, 0.4) + stroke(`M${P(dh[0] - 1, dh[1])}L${P(bh[0] + 12, bh[1] + 0.6)}`, 0.9) + path(`M${P(bh[0] + 12, bh[1] - 1)}L${P(bh[0] + 16, bh[1] + 0.6)}L${P(bh[0] + 12, bh[1] + 2.2)}Z`, SIL);
  return svg(defs([[0, '#0a2410'], [0.45, '#2a5a24'], [0.8, '#a0b848'], [1, '#f0e8a8']], '#f4ffc8'), [
    rect('url(#sky)'), pool('sun', 150, 40, 70, '#fff4b8', 0.6),
    beam(150, -10, 140, 120, 6, 20, '#fff8c8', 0.16), beam(90, -10, 70, 120, 4, 12, '#fff8c8', 0.12),
    ...[4, 20, 36, 184, 198].map((px, i) => pine(px, 108, 60 + (i % 2) * 16, '#0c2610')), oak(R, 170, 104, 40, '#1a4a1c'),
    path('M-6 104Q50 98 110 102T206 100V146H-6Z', '#2a4a1a'),
    ground(gy, '#142a0e'), path(`M-6 ${gy}Q60 ${gy - 4} 120 ${gy}T206 ${gy - 2}V${gy + 3}H-6Z`, '#3a5a20'),
    pool('back', x, gy - 40, 40, '#e8f0a0', 0.45),
    g('filter="url(#rim)"', [r.back, r.d, bowD, at(60, gy, 0.82, 1, solid(sitWolf))]),
    circ(60 + 22 * 0.82, gy - 49 * 0.82, 0.8, '#f0ff90'),
    specks(R, 30, 0, 0, 200, 120, '#f0f8b0', 0.3, 0.9, 0.7), sparkles(R, 5, 10, 10, 190, 80, '#fffbe0', 1.4),
  ]);
}

/** Multicolor Ranger: a hooded, cloaked ranger stands on a riverbank rock at dusk with a longbow in one hand and the other arm raised for a hawk landing with spread wings, green forest light on one side and blue river mist on the other. */
export function nrangerm() {
  const R = rng(26702);
  const x = 96, gy = 118, h = 70;
  const r = ranger(x, gy, h, { armR: [0.7, -1.4, 1.6, -2.8], armL: [0.5, 1.2, 0.9, 2.4] });
  const hR = r.b.hands.R, hL = r.b.hands.L;
  const bowD = stroke(`M${P(hL[0] + 2, hL[1] - 26)}Q${P(hL[0] - 8, hL[1])} ${P(hL[0] + 2, hL[1] + 24)}`, 1.8) + stroke(`M${P(hL[0] + 2, hL[1] - 26)}L${P(hL[0] + 2, hL[1] + 24)}`, 0.4);
  const hk = [hR[0] + 1, hR[1] - 4];
  const hawk = spreadWing(hk[0] - 1, hk[1] - 4, 22, 14, -1, 6) + spreadWing(hk[0] + 1, hk[1] - 4, 24, 16, 1, 6) +
    smooth([[hk[0] - 3, hk[1] + 2], [hk[0] - 2.6, hk[1] - 6], [hk[0] + 1, hk[1] - 9], [hk[0] + 4, hk[1] - 6], [hk[0] + 3.6, hk[1] + 2], [hk[0], hk[1] + 4]]) +
    dot(hk[0] + 2, hk[1] - 11, 2.8) + `M${P(hk[0] + 4.4, hk[1] - 12)}L${P(hk[0] + 7.4, hk[1] - 10.4)}L${P(hk[0] + 4.4, hk[1] - 9)}Z` + `M${P(hk[0] - 2, hk[1] + 2)}L${P(hk[0] - 5, hk[1] + 10)}L${P(hk[0] + 3, hk[1] + 10)}L${P(hk[0] + 2, hk[1] + 2)}Z`;
  return svg(defs([[0, '#0e3a20'], [0.4, '#4a8a3a'], [0.6, '#5a8ab8'], [1, '#0a2a4a']], '#e0ffd8', [], 1, 0), [
    rect('url(#sky)'), pool('gl', 30, 40, 60, '#d8f0a0', 0.5), pool('bl', 176, 50, 60, '#9ad0ff', 0.5),
    ...[2, 16, 30, 46].map((px, i) => pine(px, 104, 54 + (i % 2) * 14, '#0c2812')),
    peaks(R, 100, 10, 24, 4, '#1e3a5a'),
    path('M-6 100Q60 96 120 100T206 98V146H-6Z', '#1a3a2a'), path('M100 104Q150 100 206 104V120Q150 118 100 122Z', '#3a7ab0'), stroke('M120 108h20M150 112h26M176 107h18', 0.8, '#d8f0ff', 'opacity=".6"'),
    path(cloud(160, 106, 28), '#bfe4ff', 'opacity=".35" filter="url(#smoke)"'),
    path(`M50 ${gy + 2}Q60 ${gy - 8} 96 ${gy - 8}Q130 ${gy - 8} 140 ${gy + 2}V146H50Z`, '#1a2a22'), ground(gy + 6, '#0a160e'),
    pool('back', x, gy - 44, 40, '#c8f0d8', 0.4),
    g('filter="url(#rim)"', [r.back, r.d, bowD, solid(hawk)]),
    circ(hk[0] + 2.8, hk[1] - 11.6, 0.6, '#ffe080'),
    specks(R, 20, 0, 0, 100, 110, '#e0f8b0', 0.3, 0.9, 0.6), specks(R, 20, 100, 0, 200, 110, '#d8f0ff', 0.3, 0.9, 0.6),
  ]);
}
