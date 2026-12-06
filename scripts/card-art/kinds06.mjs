// Creature kinds, part 6: Beasts and Knights, one generic portrait per kind and color.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, specks, smooth, rimFilter, rng, between, r1, moon, blobPath, flame } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, rays, sparkles } from './spellkit.mjs';
import { hero, cape, pauldrons } from './pw5.mjs';
import { horseRider } from './horse.mjs';

const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const dot = (x, y, r) => `M${P(x - r, y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;

/* ------------------------------------------------------------------ beast body */

const rotP = ([x, y, w], [cx, cy], deg) => { const a = (deg * Math.PI) / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a), w]; };
/** Ease a rotated limb so its last point lands at height gy, leaving the top in place. */
const settle = (pts, gy) => { const n = pts.length, dy = gy - pts[n - 1][1]; return pts.map(([x, y, w], i) => [x, y + dy * (i / (n - 1)) ** 1.5, w]); };
/** A clawed paw resting on the ground line y, toes forward (right). */
const paw = (x, y, w) => `M${P(x - w * 0.9, y)}Q${P(x - w * 0.95, y - w * 1.3)} ${P(x + w * 0.2, y - w * 1.3)}Q${P(x + w * 1.4, y - w * 1.15)} ${P(x + w * 1.6, y)}Z"/><path d="` + [0, 1, 2].map((i) => `M${P(x + w * (0.8 + i * 0.35), y - w * 0.35)}l${r1(w * 0.75)} ${r1(w * 0.35)}l${r1(-w * 0.8)} ${r1(w * 0.1)}Z`).join('');
/** A blunt hoof on the ground line y. */
const hoof = (x, y, w) => `M${P(x - w * 0.62, y - w * 1.05)}h${r1(w * 1.24)}l${r1(w * 0.42)} ${r1(w * 1.05)}h${r1(-w * 2.08)}Z`;

/**
 * A heavy four-legged beast facing right with its feet on y = 0, in its own frame.
 * o: len (shoulder to hip), leg, depth (body), hump, tuck, w (leg thickness), foot 'paw'|'hoof', ang [nearFore, farFore, nearHind, farHind] in degrees
 * (negative swings a leg forward), neck [dx, dy] from the shoulder, nw (neck width), head (path facing right around the neck end), hr (head turn), hs (head scale),
 * eyeAt (eye in head units), tail ([dx, dy, w] from the rump), lift (front feet off the ground).
 * Returns { front, hind, eye, S, H, N, top, rump, feet }.
 */
const brute = (o) => {
  const { len = 50, leg = 26, depth = 24, hump = 0.3, tuck = 0.2, w = 7, foot = 'paw' } = o;
  const top = -leg - depth;
  const S = [len / 2, -leg - depth * 0.5], H = [-len / 2, -leg - depth * 0.5];
  const body = smooth([
    [H[0] - depth * 0.5, H[1] - depth * 0.05], [H[0] - depth * 0.15, top + depth * 0.04], [0, top + depth * (0.06 - hump * 0.06)],
    [S[0] - depth * 0.2, top - depth * hump * 0.45], [S[0] + depth * 0.45, S[1] - depth * 0.2], [S[0] + depth * 0.38, -leg + depth * 0.08],
    [S[0] - depth * 0.3, -leg + depth * 0.1], [0, -leg - depth * tuck * 0.5], [H[0] + depth * 0.2, -leg - depth * 0.02], [H[0] - depth * 0.45, H[1] + depth * 0.3],
  ]);
  const [aFn, aFf, aHn, aHf] = o.ang ?? [-10, 8, 10, -8];
  const fy = foot === 'paw' ? -w * 0.5 : -w * 0.75;
  const LF = -S[1], LH = -H[1];
  const limb = (pts, pivot, a, onGround) => { const q = pts.map((p) => rotP(p, pivot, a)); const s = onGround ? settle(q, fy) : q; const e = s[s.length - 1]; return `<path d="${taper(s)}"/><path d="${foot === 'paw' ? paw(e[0], onGround ? 0 : e[1] - fy, w * 0.8) : hoof(e[0], onGround ? 0 : e[1] - fy, w * 0.8)}"/>`; };
  const fore = (dx, a) => limb([[S[0] + dx, S[1] - depth * 0.15, w * 1.9], [S[0] + dx - 1, S[1] + LF * 0.48, w * 1.15], [S[0] + dx + 0.5, S[1] + LF * 0.8, w * 0.85], [S[0] + dx + 1, fy, w * 0.85]], [S[0] + dx, S[1]], a, !o.lift);
  const hind = (dx, a) => limb([[H[0] + dx, H[1] - depth * 0.1, w * 2.6], [H[0] + dx + w * 0.9, H[1] + LH * 0.42, w * 1.4], [H[0] + dx - w * 0.7, H[1] + LH * 0.76, w * 0.85], [H[0] + dx - w * 0.3, fy, w * 0.85]], [H[0] + dx, H[1]], a, true);
  const [ndx, ndy] = o.neck ?? [depth * 0.6, -depth * 0.5];
  const N0 = [S[0] + depth * 0.05, S[1] - depth * 0.2], N = [S[0] + ndx, S[1] + ndy], nw = o.nw ?? 1;
  const neck = taper([[N0[0] - 2, N0[1] + 4, depth * 0.85 * nw], [(N0[0] + N[0]) / 2 + 1, (N0[1] + N[1]) / 2, depth * 0.6 * nw], [N[0], N[1], depth * 0.42 * nw]]);
  const hs = o.hs ?? depth / 14, hr = o.hr ?? 0;
  const head = o.head ? `<path d="${o.head}" transform="translate(${P(N[0], N[1])}) rotate(${hr}) scale(${r1(hs)})"/>` : '';
  const rump = [H[0] - depth * 0.45, H[1] - depth * 0.05];
  const tail = o.tail ? taper(o.tail.map(([dx, dy, tw]) => [rump[0] + dx, rump[1] + dy, tw])) : '';
  const a = (hr * Math.PI) / 180, [ex, ey] = o.eyeAt ?? [10, -3];
  const at = ([px, py]) => [N[0] + (px * Math.cos(a) - py * Math.sin(a)) * hs, N[1] + (px * Math.sin(a) + py * Math.cos(a)) * hs];
  const farH = `<g transform="translate(3 -1)">${hind(w * 0.9, aHf)}</g>`, farF = `<g transform="translate(3 -1)">${fore(w * 0.7, aFf)}</g>`;
  return {
    front: farF + [neck, body].map((d) => `<path d="${d}"/>`).join('') + fore(0, aFn) + head,
    hind: farH + (tail ? `<path d="${tail}"/>` : '') + hind(0, aHn),
    eye: at([ex, ey]), at, S, H, N, top, rump,
  };
};
/** Place a beast frame at (x, y) with scale s (flip faces it left); kids are SVG strings in the beast frame. */
const place = (x, y, s, kids, flip = false, rot = 0, pv = [0, 0]) => `<g transform="translate(${P(x, y)}) scale(${r1((flip ? -s : s) * 100) / 100} ${s}) rotate(${rot} ${P(pv[0], pv[1])})">${kids.join('')}</g>`;
const W = (x, y, s, [px, py], flip = false, rot = 0, pv = [0, 0]) => { const a = (rot * Math.PI) / 180, dx = px - pv[0], dy = py - pv[1], qx = pv[0] + dx * Math.cos(a) - dy * Math.sin(a), qy = pv[1] + dx * Math.sin(a) + dy * Math.cos(a); return [x + (flip ? -1 : 1) * qx * s, y + qy * s]; };
/** A glowing beast eye. */
const glowEye = (id, x, y, c, r = 1) => pool(id, r1(x), r1(y), 5 * r, c, 0.9) + circ(x, y, 1.1 * r, c) + circ(x, y, 0.6 * r, '#ffffff');
/** A row of spikes along points of the back, each tilted back. */
const spikes = (pts, h, tilt = -0.4) => pts.map(([x, y, k = 1]) => `M${P(x - 2.6 * k, y + 1)}L${P(x + tilt * h * k, y - h * k)}L${P(x + 2.6 * k, y + 1)}Z`).join('');
/** A jagged ruff of fur: points between radius r0 and r1 around (x, y) over angles a0..a1. */
const ruff = (x, y, r0, r1x, a0, a1, n) => { let d = ''; for (let i = 0; i <= n * 2; i++) { const a = a0 + ((a1 - a0) * i) / (n * 2), r = i % 2 ? r1x : r0; d += `${i ? 'L' : 'M'}${P(x + Math.cos(a) * r, y + Math.sin(a) * r)}`; } return d + `L${P(x, y)}Z`; };
/** Shaggy fringe hanging below a line from (x0, y0) to (x1, y1). */
const fringe = (x0, y0, x1, y1, n, h) => { let d = `M${P(x0, y0)}`; for (let i = 1; i <= n; i++) { const t0 = (i - 0.5) / n, t = i / n; d += `L${P(x0 + (x1 - x0) * t0 - 1, y0 + (y1 - y0) * t0 + h)}L${P(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)}`; } return d + `L${P(x1, y1 - h)}L${P(x0, y0 - h)}Z`; };

/* ------------------------------------------------------------------ beast heads (facing right, origin at the neck end) */

const HORNS = taper([[4, -7, 3.8], [-2, -12.4, 3], [-9, -14.6, 2], [-15, -12.6, 0.6]]) + taper([[8, -7.4, 3], [4, -13, 2.4], [-1, -16.4, 1.4], [-5, -16, 0.5]]);
const LION = smooth([[-3, 5], [-4, -3], [0, -7], [6, -8], [11, -6.5], [16, -4.6], [20, -3.2], [22.4, -0.6, 0], [21.6, 2.6], [17, 3.8], [18.4, 6.6, 0], [12, 7.4], [4, 8]]) + 'M6 -7.4l1.4 -4.4 3.2 3.4Z';
const SEAHEAD = smooth([[-3, 4], [-3, -3], [2, -6], [8, -6], [14, -4.6], [22, -3], [27, -1.6, 0], [26.6, 0.8], [18, 1.6], [25, 3.2, 0], [14, 5], [6, 6]]);
const SEAFRILL = [[-1, -4, -12, -14], [-2, -2, -16, -6], [-2, 1, -14, 4]].map(([x0, y0, x1, y1]) => taper([[x0, y0, 2.4], [(x0 + x1) / 2, (y0 + y1) / 2, 1.6], [x1, y1, 0.5]])).join('');
const SEAFRILLWEB = 'M-1 -4L-12 -14L-16 -6L-14 4L-2 1Z';
const MAW = smooth([[-2, 4], [-3.5, -2], [-1.5, -6], [2, -7.6], [6.4, -7], [11, -5.6], [16, -4.4], [22.6, -3], [24, -1.4, 0], [21, -0.4], [14, 0.6], [23, 6.8, 0], [18.6, 8.6], [10, 7.2], [4, 7.6]]) + 'M2 -7l-1 -6.4 4.4 5.2Z' + taper([[1, -6, 2.8], [-5, -10, 2], [-11.6, -10.6, 0.6]]);
const RHINO = smooth([[-3, 6], [-4, -4], [0, -9], [6, -10], [12, -8], [18, -5], [24, -3], [28, -1, 0], [28, 3, 0], [24, 5], [18, 6.4], [10, 8.6], [2, 9.4]]) + 'M5 -9l-0.6 -5.4 4 4.4Z' + taper([[22, -3, 5.6], [25, -9, 3.8], [24.4, -16, 1.6], [21.6, -20, 0.4]]) + taper([[15, -5.6, 3.6], [16.6, -10, 2.2], [15.4, -12.6, 0.5]]);
const SHAG = smooth([[-3, 6], [-4, -5], [1, -9], [8, -9.6], [14, -7], [19, -4], [22, -0.6], [22, 3, 0], [18, 5.6], [10, 8], [2, 8.6]]) + taper([[6, -8, 4.2], [12, -13.4, 3.2], [18.6, -13.4, 2.2], [22, -9, 0.8]]) + taper([[2, -8, 3.4], [-1, -14, 2.6], [3, -19, 1.4], [8, -20, 0.4]]);
const PLATEHEAD = smooth([[-3, 5], [-4, -3], [1, -7], [8, -7.6], [14, -5.6], [19, -2.4], [21.4, 1.4, 0], [18, 3.4], [21, 5.4, 0], [14, 6.6], [6, 7]]) + taper([[11, -6, 3.6], [13.4, -11, 2.4], [12, -15, 0.6]]) + spikes([[-2, -6], [2, -8]], 6, -0.6);
const HOWL = smooth([[-2, 4], [-3.5, -2], [-1.5, -6], [0, -7], [1.5, -13, 0], [4.5, -7], [6.5, -7.2], [8.5, -12.6, 0], [10, -5.5], [12.5, -4], [19, -3], [23, -2], [24, 0, 0], [22.6, 1.2], [17, 1.6], [22.4, 6.4, 0], [10.5, 7], [4, 7.5]]) + taper([[3, -6, 3], [-3, -12, 2.4], [-10, -14, 1.2], [-15, -12, 0.4]]);

/* ------------------------------------------------------------------ beasts */

/** White Beast: a great maned, ram-horned beast stands proud on a sunlit rock above a golden plain, one forepaw up on the stone and its tufted tail sweeping, light rays blazing behind it. */
export function nbeastw() {
  const R = rng(60601);
  const X = 98, Y = 112.5, s = 1.08;
  const bz = brute({ len: 54, leg: 26, depth: 25, hump: 0.3, tuck: 0.25, w: 7.4, ang: [-24, 6, 12, -10], neck: [17, -17], nw: 1.05, head: LION + HORNS, hr: -8, hs: 1.4, eyeAt: [13, -3.6],
    tail: [[0, 0, 4.2], [-9, 2, 3.2], [-16, -4, 2.4], [-20, -14, 1.8], [-18, -22, 1.2]] });
  const tuft = blobPath(bz.rump[0] - 18, bz.rump[1] - 25, 4) + blobPath(bz.rump[0] - 15.6, bz.rump[1] - 28, 3);
  const mane = ruff(bz.N[0] - 3, bz.N[1] + 3, 14, 20, 0, Math.PI * 2, 15);
  const [ex, ey] = W(X, Y, s, bz.eye);
  return svg(defs([[0, '#6a7aa8'], [0.45, '#f0c888'], [0.8, '#fff0c8'], [1, '#fff8e8']], '#fff4d0'), [
    rect('url(#sky)'), pool('sun', 150, 44, 110, '#fffbe0', 0.85), rays(150, 44, 14, 170, 30, '#fff4c8', 1.4, 0.35),
    path(cloud(30, 30, 34) + cloud(184, 74, 22), '#fff4e0', 'opacity=".55"'),
    path('M-6 92Q40 84 90 90T206 86V146H-6Z', '#e0b878'), path('M-6 104Q60 96 120 102T206 100V146H-6Z', '#c09058'),
    stroke('M20 86V70M34 88V76M176 84V66', 0.8, '#8a6a40'), path('M20 70h7v6l-3.5 -2l-3.5 2ZM34 76h6v5l-3 -2l-3 2ZM176 66h7v6l-3.5 -2l-3.5 2Z', '#fff4d8'),
    g('filter="url(#rim)"', [path('M-6 146V124Q20 120 36 116L46 112.5H156L166 117Q184 123 206 124V146Z', SIL),
      place(X, Y, s, [`<g fill="${SIL}">${bz.hind}<path d="${mane}"/>${bz.front}<path d="${tuft}"/></g>`])]),
    glowEye('eye', ex, ey, '#fff2a0', 1.3 > 2 ? 1.5 : 1),
    specks(R, 40, 0, 10, 200, 110, '#fff8d8', 0.3, 1.1), sparkles(R, 6, 110, 10, 196, 70, '#ffffff', 1.8),
  ]);
}

/** Blue Beast: a long, sail-crested sea beast prowls the wet rocks of a storm-lashed shore, frilled head lowered toward the surf and finned tail curling behind, lightning over the dark sea. */
export function nbeastu() {
  const R = rng(60602);
  const X = 100, Y = 116, s = 1.1;
  const bz = brute({ len: 64, leg: 18, depth: 20, hump: 0.1, tuck: 0.1, w: 6.2, ang: [-16, 10, 14, -12], neck: [16, -4], nw: 0.9, head: SEAHEAD + SEAFRILL, hr: 14, hs: 1.25, eyeAt: [9, -3],
    tail: [[0, 0, 7], [-12, 4, 5.6], [-24, 2, 4.2], [-34, -6, 3], [-38, -16, 1.6]] });
  const tipX = bz.rump[0] - 38, tipY = bz.rump[1] - 16;
  const fin = `M${P(tipX + 1, tipY + 3)}L${P(tipX - 7, tipY - 8)}L${P(tipX + 2, tipY - 4)}L${P(tipX + 5, tipY - 11)}L${P(tipX + 3, tipY + 1)}Z`;
  const xs = Array.from({ length: 8 }, (_, i) => bz.H[0] - 4 + i * 9.4);
  const backY = (x) => bz.top + 2 + Math.abs(x) * 0.02;
  const crestH = (i) => 10 + Math.sin((i / 7) * Math.PI) * 9;
  const sails = xs.map((x, i) => [x, backY(x), crestH(i)]);
  const web = `M${P(xs[0] - 3, backY(xs[0]) + 2)}` + sails.map(([x, y, h]) => `L${P(x - h * 0.35, y - h)}`).join('') + `L${P(xs[7] + 4, backY(xs[7]) + 2)}Z`;
  const spines = sails.map(([x, y, h]) => taper([[x, y + 2, 2.4], [x - h * 0.35, y - h, 0.6]])).join('');
  const [ex, ey] = W(X, Y, s, bz.eye);
  const frillW = `<path d="${SEAFRILLWEB}" transform="translate(${P(bz.N[0], bz.N[1])}) rotate(14) scale(1.25)"/>`;
  return svg(defs([[0, '#04102a'], [0.55, '#1a4a80'], [1, '#6ab0d8']], '#c8ecff'), [
    rect('url(#sky)'), path(cloud(40, 18, 40) + cloud(150, 12, 44), '#0a1a36', 'opacity=".85" filter="url(#soft)"'),
    pool('flash', 168, 40, 50, '#bfe8ff', 0.5), zap(bolt(176, -2, 162, 74, 60611, 7, 7), 1.4, '#8ac8ff', '#f4faff'),
    path('M-6 86Q50 80 100 86T206 82V146H-6Z', '#123a66'),
    stroke(Array.from({ length: 12 }, () => { const x = between(R, 0, 200), y = between(R, 88, 104); return `M${r1(x)} ${r1(y)}q4 -2 8 0`; }).join(''), 0.8, '#9ad4f4', 'opacity=".7"'),
    path('M120 104Q150 84 176 92Q192 98 206 92V114H120Z', '#2a6aa0', 'opacity=".7"'), path('M150 96q10 -8 22 -2q-8 -2 -14 6Z', '#e4f6ff', 'opacity=".8"'),
    stroke(Array.from({ length: 22 }, () => { const x = between(R, -10, 200), y = between(R, 0, 110); return `M${r1(x)} ${r1(y)}l-3 9`; }).join(''), 0.5, '#bfe4ff', 'opacity=".45"'),
    place(X, Y, s, [`<g fill="#4a9ad0" opacity=".75">${`<path d="${web}"/>` + frillW}</g>`]),
    g('filter="url(#rim)"', [path('M-6 146V118Q24 110 60 116Q100 112 140 118Q168 114 206 120V146Z', SIL), path('M150 120q8 -10 20 -6l6 8Z', SIL),
      place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}<path d="${spines + fin}"/></g>`])]),
    glowEye('eye', ex, ey, '#bff4ff', 1.3 > 2 ? 1.5 : 1),
    path('M168 120q6 -8 14 -4q4 -6 10 0', 'none', 'stroke="#e4f6ff" stroke-width="1.2" opacity=".8"'),
    specks(R, 24, 0, 60, 200, 130, '#d8f4ff', 0.3, 0.9, 0.7),
  ]);
}

/** Black Beast: a gaunt, spine-backed beast stalks low through a moonlit swamp, jaws gaping with long fangs, ribs showing under its hide and eyes burning violet among dead trees. */
export function nbeastb() {
  const R = rng(60603);
  const X = 98, Y = 120, s = 1.08;
  const bz = brute({ len: 56, leg: 28, depth: 20, hump: 0.55, tuck: 0.9, w: 5.4, ang: [-26, 10, 14, -6], neck: [17, 2], nw: 0.85, head: MAW, hr: 12, hs: 1.35, eyeAt: [11, -3.6],
    tail: [[0, 0, 4.4], [-10, 6, 3.2], [-18, 16, 2], [-22, 24, 0.6]] });
  const back = [];
  for (let i = 0; i < 9; i++) { const x = bz.H[0] - 8 + i * 7.6; back.push([x, bz.top + 3 - Math.sin(((i + 1) / 10) * Math.PI) * 6 + (i > 6 ? 3 : 0), 0.8 + Math.sin(((i + 1) / 10) * Math.PI) * 0.5]); }
  const ribs = [0, 1, 2, 3].map((i) => `M${P(bz.S[0] - 6 - i * 6, bz.top + 10)}q${r1(-3)} ${r1(7)} ${r1(1)} ${r1(13 - i)}`).join('');
  const [ex, ey] = W(X, Y, s, bz.eye);
  const jaw = W(X, Y, s, bz.at([16, 0.6])), jaw2 = W(X, Y, s, bz.at([20, 6]));
  const deadTree = (x, y, h) => taper([[x, y, h * 0.09], [x + h * 0.03, y - h * 0.5, h * 0.06], [x - h * 0.05, y - h, h * 0.02]]) + taper([[x + h * 0.02, y - h * 0.45, h * 0.04], [x + h * 0.25, y - h * 0.7, h * 0.025], [x + h * 0.4, y - h * 0.72, h * 0.01]]) + taper([[x, y - h * 0.6, h * 0.035], [x - h * 0.22, y - h * 0.82, h * 0.02], [x - h * 0.34, y - h * 0.8, h * 0.008]]);
  return svg(defs([[0, '#07030f'], [0.55, '#2c1248'], [1, '#7a4aa0']], '#e8c8ff'), [
    rect('url(#sky)'), moon(52, 32, 13, '#f0e4ff', 2.6), specks(R, 20, 0, 0, 200, 60, '#ffffff', 0.2, 0.6, 0.7),
    path(deadTree(16, 108, 70) + deadTree(184, 106, 60), '#1a0c2a'), path(deadTree(150, 104, 40) + deadTree(40, 104, 34), '#2c1844'),
    path('M-6 100Q60 94 120 100T206 98V146H-6Z', '#1e0e30'), pool('fog', 100, 112, 90, '#b080e0', 0.4),
    path('M10 116Q60 108 110 114T200 112V122H10Z', '#6a4a9a', 'opacity=".5"'), stroke('M20 118h30M120 116h40M70 121h24', 0.6, '#e0c8ff', 'opacity=".6"'),
    g('filter="url(#rim)"', [ground(122, SIL), path('M6 122q4 -14 2 -26M12 122q2 -10 6 -18M186 122q-2 -12 -6 -20M192 122q2 -10 0 -16', SIL, `stroke="${SIL}" stroke-width="1.4"`),
      place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}<path d="${spikes(back, 7, -0.5)}"/></g>`])]),
    place(X, Y, s, [stroke(ribs, 0.8, '#b890e0', 'opacity=".55"')]),
    path(`M${P(jaw[0] - 3, jaw[1] - 0.6)}l1.2 4l1.2 -4ZM${P(jaw[0] + 1.4, jaw[1] - 0.2)}l1 3.4l1 -3.4ZM${P(jaw2[0] - 4, jaw2[1] - 1.6)}l1 -3.6l1.2 3.4Z`, '#f4eaff'),
    glowEye('eye', ex, ey, '#c890ff', 2.2 > 2 ? 1.5 : 1),
    specks(R, 26, 0, 80, 200, 120, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Red Beast: a hulking horned beast gallops headlong across a volcanic plain, head lowered with its great nose horn thrust forward, front legs reaching and back legs driving off the ground as dust and embers kick up behind. */
export function nbeastr() {
  const R = rng(60604);
  const X = 100, Y = 121, s = 1.12;
  /* jointed legs: [hip/shoulder, elbow/stifle, knee/hock, fetlock, toe] as [x, y, width] in the beast frame, feet on y = 0 */
  const hoofAt = (p, q, w) => { const dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, px = -uy, py = ux, A = (t, o) => P(q[0] + ux * t + px * o, q[1] + uy * t + py * o); return `M${A(-1, -w * 0.55)}L${A(-1, w * 0.55)}L${A(w * 1.1, w * 0.8)}L${A(w * 1.1, -w * 0.75)}Z`; };
  const limb = (pts) => { const n = pts.length; return `<path d="${taper(pts)}"/><path d="${hoofAt(pts[n - 2], pts[n - 1], pts[n - 1][2])}"/>` + pts.slice(1, -1).map(([x, y, w]) => `<path d="${dot(x, y, w * 0.55)}"/>`).join(''); };
  const nearFore = limb([[24, -44, 14], [28, -28, 8.4], [38, -15, 6.2], [46, -9, 5], [51, -7, 4.6]]);
  const farFore = limb([[18, -44, 13], [20, -28, 8], [12, -20, 6], [6, -24, 5], [2, -27, 4.6]]);
  const nearHind = limb([[-26, -46, 18], [-20, -30, 10], [-34, -18, 6.4], [-44, -6, 5], [-48, -2, 4.8]]);
  const farHind = limb([[-20, -46, 16], [-8, -32, 9.4], [-14, -18, 6.2], [-6, -8, 5], [-2, -3, 4.8]]);
  const body = smooth([[-38, -48], [-30, -60], [-12, -64], [8, -72], [20, -70], [34, -58], [40, -46], [34, -34], [20, -32], [0, -34], [-20, -34], [-36, -38]]);
  const neck = taper([[26, -54, 26], [36, -49, 22], [42, -44, 17]]);
  const hr = 40, hs = 1.3, N = [42, -44], a = (hr * Math.PI) / 180;
  const head = `<path d="${RHINO}" transform="translate(${P(N[0], N[1])}) rotate(${hr}) scale(${hs})"/>`;
  const hp = ([px, py]) => [N[0] + (px * Math.cos(a) - py * Math.sin(a)) * hs, N[1] + (px * Math.sin(a) + py * Math.cos(a)) * hs];
  const tail = taper([[-36, -54, 4], [-46, -62, 2.6], [-54, -64, 1]]);
  const [ex, ey] = W(X, Y, s, hp([10, -4]));
  const kick = W(X, Y, s, [-48, 0]), kick2 = W(X, Y, s, [-2, 0]);
  const pebbles = Array.from({ length: 9 }, () => blobPath(kick[0] - between(R, 4, 26), kick[1] - between(R, 3, 18), between(R, 0.7, 1.6))).join('');
  const lines = Array.from({ length: 6 }, (_, i) => { const y = 66 + i * 7; return `M${r1(between(R, 2, 14))} ${y}h${r1(between(R, 14, 26))}`; }).join('');
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1c0c'], [1, '#f08a32']], '#ffd2a0'), [
    rect('url(#sky)'), path(cloud(40, 24, 36) + cloud(160, 16, 40), '#3a0c06', 'opacity=".7" filter="url(#smoke)"'),
    path('M120 92L150 46L160 40L170 46L206 88Z', '#4a1408'), path(flames(R, 4, 152, 168, 44, 8, 16, 4, 7), 'url(#fire)'), pool('crater', 160, 40, 30, '#ff8030', 0.6),
    path('M-6 96L30 74L60 92Z', '#3a1008'), path('M-6 98Q60 92 120 96T206 94V146H-6Z', '#2a0a06'),
    path('M120 104Q160 98 206 104', 'none', 'stroke="#ff7a20" stroke-width="1.6" opacity=".8"'), pool('lava', 170, 106, 40, '#ff6a20', 0.35),
    specks(R, 40, 0, 10, 200, 110, '#ffc060', 0.3, 1.1, 0.9),
    stroke(lines, 1, '#ffb070', 'opacity=".45"'),
    path(cloud(kick[0] - 14, kick[1] - 8, 20) + cloud(kick[0] - 30, kick[1] - 14, 16) + cloud(kick[0] - 6, kick[1] - 3, 12) + cloud(kick2[0] - 4, kick2[1] - 3, 9), '#e8a068', 'opacity=".75" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [ground(121, SIL), path('M170 121l6 -6l8 6ZM120 121l3 -3l5 3Z', SIL),
      place(X, Y, s, [`<g fill="${SIL}"><g transform="translate(2 -1)">${farHind}${farFore}</g><path d="${tail}"/>${nearHind}<path d="${neck}"/><path d="${body}"/>${nearFore}${head}</g>`])]),
    path(pebbles, '#2a0a06'), path(cloud(kick[0] - 10, kick[1] - 4, 10), '#e8a070', 'opacity=".5" filter="url(#soft)"'),
    glowEye('eye', ex, ey, '#ffd060'),
    sparkles(R, 5, 10, 60, 80, 110, '#ffe0a0', 1.6),
  ]);
}

/** Green Beast: a huge shaggy, horned forest beast with ferns and mushrooms growing on its humped back walks through a sunlit jungle, head low and horns forward, among huge trees and hanging vines. */
export function nbeastg() {
  const R = rng(60605);
  const X = 100, Y = 120.5, s = 1.05;
  const bz = brute({ len: 50, leg: 24, depth: 30, hump: 0.8, tuck: 0.1, w: 9.4, ang: [-16, 8, 14, -10], neck: [16, -2], nw: 1.1, head: SHAG, hr: 14, hs: 1.45, eyeAt: [10, -4],
    tail: [[0, 0, 4], [-6, 6, 3], [-9, 14, 2], [-8, 20, 0.6]] });
  const furB = fringe(bz.H[0] + 2, -24 - 3, bz.S[0] + 8, -24 + 1, 15, 4.4);
  const furC = fringe(bz.S[0] + 8, -30, bz.N[0] + 4, bz.N[1] + 8, 3, 5);
  const sprouts = [-18, -8, 2, 12].map((x, i) => { const y = bz.top + 1 - Math.sin(((x + 30) / 60) * Math.PI) * 9; return i % 2 ? taper([[x, y + 2, 1.6], [x + 1, y - 6, 1.2], [x - 1, y - 10, 0.4]]) + `M${P(x + 1, y - 5)}q4 -4 7 -2q-4 1 -7 2ZM${P(x, y - 7)}q-4 -4 -7 -1q4 0 7 1Z` : `M${P(x - 1, y + 2)}v-5h2v5ZM${P(x - 4.6, y - 3)}Q${P(x, y - 8.4)} ${P(x + 4.6, y - 3)}Z`; }).join('');
  const flowers = [[-24, 2], [-4, -1], [8, 0], [18, 3]].map(([x, dy]) => { const y = bz.top + 2 + dy - Math.sin(((x + 30) / 60) * Math.PI) * 9; return [x, y]; });
  const [ex, ey] = W(X, Y, s, bz.eye);
  const vine = (x, y0, y1) => stroke(`M${x} ${y0}Q${x + 6} ${(y0 + y1) / 2} ${x - 2} ${y1}`, 1.2, '#1c4a18') + path(Array.from({ length: 5 }, (_, i) => { const yy = y0 + ((y1 - y0) * (i + 1)) / 6; return `M${x + 1} ${r1(yy)}q4 -3 6 1q-4 2 -6 -1Z`; }).join(''), '#2a6a20');
  return svg(defs([[0, '#0c2a12'], [0.55, '#3a7a2a'], [1, '#d8e08a']], '#f0ffc0'), [
    rect('url(#sky)'), pool('sun', 120, 30, 90, '#fff4b0', 0.6), beam(140, -4, 120, 140, 6, 26, '#fff8c0', 0.2), beam(100, -4, 60, 140, 4, 18, '#fff8c0', 0.16),
    path(taper([[12, 140, 22], [14, 60, 16], [10, -4, 14]]) + taper([[188, 140, 22], [186, 60, 16], [190, -4, 14]]), '#123a12'),
    path(taper([[44, 120, 10], [46, 40, 8], [42, -4, 7]]) + taper([[160, 120, 10], [158, 40, 8], [162, -4, 7]]), '#24561e'),
    vine(30, -4, 60), vine(170, -4, 70), vine(56, -4, 40),
    path('M-6 104Q60 98 120 104T206 100V146H-6Z', '#1e4a18'), specks(R, 36, 10, 10, 190, 115, '#f0ffb0', 0.3, 1, 0.8),
    g('filter="url(#rim)"', [ground(121, SIL), path('M14 122q-6 -12 2 -18q2 8 6 18ZM186 122q6 -12 -2 -16q-2 8 -6 16ZM40 122q2 -8 8 -10q-2 6 0 10Z', SIL),
      place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}<path d="${furB + furC + sprouts}"/></g>`])]),
    ...flowers.map(([x, y]) => { const [fx, fy] = W(X, Y, s, [x, y]); return circ(fx, fy, 1.3, '#ffe070') + circ(fx, fy, 0.5, '#fff8d0'); }),
    glowEye('eye', ex, ey, '#f0ff80'),
  ]);
}

/** Colorless Beast: a heavy plated beast armored in overlapping stone-grey scales stands among broken pillars of a cold ruin, a spiked club tail raised behind it in pale light. */
export function nbeastc() {
  const R = rng(60606);
  const X = 106, Y = 118, s = 1.08;
  const bz = brute({ len: 56, leg: 20, depth: 28, hump: 0.35, tuck: 0.05, w: 8.6, ang: [-12, 8, 10, -8], neck: [14, -2], nw: 0.95, head: PLATEHEAD, hr: 8, hs: 1.25, eyeAt: [10, -3.4],
    tail: [[0, 0, 9], [-10, -2, 7], [-20, -8, 5], [-28, -18, 3.6], [-30, -26, 3.2]] });
  const cx = bz.rump[0] - 30, cy = bz.rump[1] - 28;
  const club = blobPath(cx, cy, 6.4) + spikes([[cx - 4, cy - 5, 0.8], [cx + 2, cy - 6.5, 0.8], [cx - 7, cy + 1, 0.7]], 6, -0.2);
  const back = Array.from({ length: 8 }, (_, i) => { const x = bz.H[0] - 6 + i * 8.6; return [x, bz.top + 4 - Math.sin(((i + 1) / 9) * Math.PI) * 4 - (i === 6 ? 2 : 0), 0.9]; });
  const bands = [0, 1, 2, 3, 4, 5].map((i) => { const x = bz.H[0] - 2 + i * 10; return `M${P(x - 2, bz.top + 6)}Q${P(x + 4, bz.top + 18)} ${P(x - 1, -bz.top * 0 - 24)}`; }).join('');
  const rows = [0, 1].map((k) => `M${P(bz.H[0] - 8, bz.top + 12 + k * 8)}Q${P(0, bz.top + 8 + k * 8)} ${P(bz.S[0] + 8, bz.top + 12 + k * 8)}`).join('');
  const [ex, ey] = W(X, Y, s, bz.eye);
  const pillar = (x, y, w, h, broke) => `M${P(x, y)}V${r1(y - h)}${broke ? `l${r1(w * 0.3)} -4l${r1(w * 0.3)} 3l${r1(w * 0.4)} -6` : `h${r1(w)}`}V${r1(y)}Z` + `M${P(x - 2, y - h - (broke ? 0 : 3))}h${r1(w + 4)}v3h${r1(-w - 4)}Z`.repeat(broke ? 0 : 1);
  return svg(defs([[0, '#1a2026'], [0.55, '#5a6670'], [1, '#c8d0d4']], '#eef4f8'), [
    rect('url(#sky)'), pool('pale', 70, 40, 90, '#eef4f8', 0.5), beam(70, -4, 90, 140, 6, 30, '#ffffff', 0.12),
    path(pillar(14, 112, 12, 70, false) + pillar(40, 108, 10, 44, true) + pillar(168, 112, 12, 62, true) + pillar(150, 108, 9, 80, false), '#3a444c'),
    path('M60 34H170v4H60Z', '#3a444c', 'opacity=".8"'), path('M-6 100Q60 94 120 100T206 98V146H-6Z', '#4a545c'),
    path(cloud(30, 104, 20) + cloud(180, 100, 22), '#c8d0d4', 'opacity=".3" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [ground(120, SIL), path('M20 120l4 -6h10l3 6ZM150 120l6 -8l10 2l2 6Z', SIL),
      place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}<path d="${spikes(back, 6, -0.3) + club}"/></g>`])]),
    place(X, Y, s, [stroke(bands + rows, 0.7, '#b8c4cc', 'opacity=".5"')]),
    glowEye('eye', ex, ey, '#e0f0ff', 1.3 > 2 ? 1.5 : 1),
    specks(R, 30, 0, 10, 200, 120, '#e8f0f4', 0.3, 0.9, 0.6),
  ]);
}

/** Multicolor Beast: a horned wolfish beast stands with its forepaws up on a crag and howls at a sky split between volcanic fire on one side and a green-gold forest on the other. */
export function nbeastm() {
  const R = rng(60607);
  const X = 98, Y = 120.5, s = 1.05, tilt = -14;
  const bz = brute({ len: 50, leg: 30, depth: 22, hump: 0.3, tuck: 0.6, w: 6, ang: [-6, 12, 14, -6], neck: [10, -16], nw: 1.0, head: HOWL, hr: -58, hs: 1.4, eyeAt: [10, -3.2],
    tail: [[0, 0, 5], [-10, 4, 4.4], [-20, 4, 3.2], [-28, 0, 1.4]] });
  const pv = [bz.H[0], 0];
  const [ex, ey] = W(X, Y, s, bz.eye, false, tilt, pv);
  return svg(defs([[0, '#1a0a0a'], [1, '#e08a40']], '#fff0c0', [lin('skyG', [[0, '#0c2a14'], [1, '#c8e08a']]), '<clipPath id="half"><path d="M100 -4L130 146H206V-4Z"/></clipPath>']), [
    rect('url(#sky)'), `<g clip-path="url(#half)">${rect('url(#skyG)')}</g>`,
    path('M10 96L44 50L54 46L62 52L96 96Z', '#4a1408'), path(flames(R, 4, 46, 62, 50, 8, 16, 4, 7), 'url(#fire)'), pool('vol', 54, 48, 34, '#ff7a20', 0.6),
    path(cloud(30, 22, 30), '#3a0c06', 'opacity=".6" filter="url(#smoke)"'),
    `<g clip-path="url(#half)">${pine(150, 104, 60, '#1e4a1a')}${pine(176, 106, 70, '#1e4a1a')}${pine(198, 104, 56, '#1e4a1a')}${pine(132, 106, 40, '#2a6022')}${pool('sun', 170, 30, 50, '#fff4b0', 0.6)}</g>`,
    path('M98 -4L128 146', 'none', 'stroke="#fff0c0" stroke-width="1" opacity=".35"'),
    path('M-6 104Q60 98 100 104L206 100V146H-6Z', '#2a1a10'), pool('lava', 30, 110, 36, '#ff6a20', 0.35),
    g('filter="url(#rim)"', [ground(122, SIL), path('M104 122L112 108Q120 106 132 106.4H150L158 112L166 122Z', SIL),
      place(X, Y, s, [`<g fill="${SIL}">${bz.hind}${bz.front}</g>`], false, tilt, pv)]),
    glowEye('eye', ex, ey, '#ffe080', 1.3 > 2 ? 1.5 : 1),
    specks(R, 22, 0, 10, 100, 110, '#ffb050', 0.3, 1, 0.9), specks(R, 22, 110, 10, 200, 110, '#f0ffb0', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ knight parts */

/** A flat-topped great helm covering the whole head. */
const greatHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.64, hy + u * 0.8)}V${r1(hy - u * 0.5)}Q${P(hx - u * 0.64, hy - u * 1.1)} ${P(hx, hy - u * 1.12)}Q${P(hx + u * 0.64, hy - u * 1.1)} ${P(hx + u * 0.64, hy - u * 0.5)}V${r1(hy + u * 0.8)}Z`; };
/** The lit eye slit and breathing line of a great helm. */
const slit = (b, c) => { const u = b.unit, [hx, hy] = b.head; return stroke(`M${P(hx - u * 0.5, hy - u * 0.2)}H${r1(hx + u * 0.5)}`, u * 0.2, c, 'opacity=".5" filter="url(#glow)"') + stroke(`M${P(hx - u * 0.48, hy - u * 0.2)}H${r1(hx + u * 0.48)}M${P(hx, hy - u * 0.05)}V${r1(hy + u * 0.55)}`, u * 0.1, c); };
/** A plume swept back from the crown of a helm (d = the side it streams toward). */
const plume = (b, d = -1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + d * u * 0.1, hy - u * 1.05], [hx + d * u * 0.4, hy - u * (1.6 * k + 0.1)], [hx + d * u * 1.3, hy - u * (1.6 * k + 0.2)], [hx + d * u * 2.3, hy - u * 1.0, 0], [hx + d * u * 1.2, hy - u * 1.15], [hx + d * u * 0.5, hy - u * 0.8]]); };
/** A ring of spikes on the crown of a helm. */
const spikeCrown = (b) => { const u = b.unit, [hx, hy] = b.head; return [-0.5, -0.17, 0.17, 0.5].map((k, i) => `M${P(hx + k * u - u * 0.15, hy - u * 0.9)}L${P(hx + k * u * 1.5, hy - u * (i === 1 || i === 2 ? 2.0 : 1.6))}L${P(hx + k * u + u * 0.15, hy - u * 0.9)}Z`).join(''); };
/** A surcoat hanging from the shoulders to the knees, split at the hem. */
const surcoat = (b, len = 1.9) => { const u = b.unit, x = b.head[0]; return `M${P(x - u * 0.7, b.shoulderY + u * 0.2)}H${r1(x + u * 0.7)}L${P(x + u * 0.9, b.hipY + u * len)}L${P(x + u * 0.12, b.hipY + u * (len - 0.15))}L${P(x, b.hipY + u * 0.9)}L${P(x - u * 0.12, b.hipY + u * (len - 0.15))}L${P(x - u * 0.9, b.hipY + u * len)}Z`; };
/** A kite shield, point down. */
const kite = (x, y, w, h) => `M${P(x - w / 2, y - h * 0.4)}Q${P(x, y - h * 0.55)} ${P(x + w / 2, y - h * 0.4)}Q${P(x + w * 0.45, y + h * 0.1)} ${P(x, y + h * 0.6)}Q${P(x - w * 0.45, y + h * 0.1)} ${P(x - w / 2, y - h * 0.4)}Z`;
/** A longsword gripped at p, pointing along deg: { hilt (stroke path for grip, guard and pommel), bl (blade path), tip }. */
const sword = (p, deg, len, w = 3) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), Q = (t, o = 0) => P(p[0] + c * t - sn * o, p[1] + sn * t + c * o); return { hilt: `M${Q(-4)}L${Q(3)}M${Q(3, -w * 1.9)}L${Q(3, w * 1.9)}`, pommel: dot(p[0] - c * 4.6, p[1] - sn * 4.6, w * 0.45), bl: blade(p[0] + c * 3.4, p[1] + sn * 3.4, deg, len, w), tip: [p[0] + c * (len + 3.4), p[1] + sn * (len + 3.4)] }; };
const leafyTree = (R, x, y, h, fill) => { const t = h * 0.07; let d = `M${P(x - t * 1.4, y)}Q${P(x - t, y - h * 0.3)} ${P(x - t * 0.7, y - h * 0.5)}L${P(x - h * 0.24, y - h * 0.74)}L${P(x - h * 0.2, y - h * 0.77)}L${P(x, y - h * 0.6)}L${P(x + h * 0.2, y - h * 0.8)}L${P(x + h * 0.23, y - h * 0.77)}L${P(x + t * 0.7, y - h * 0.5)}Q${P(x + t, y - h * 0.3)} ${P(x + t * 1.4, y)}Z`; for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; d += blobPath(x + Math.cos(a) * h * 0.3, y - h * 0.8 + Math.sin(a) * h * 0.17, h * between(R, 0.1, 0.15)); } return path(d + blobPath(x, y - h * 0.84, h * 0.2), fill); };
const kneelLegs = (b, dir, gy) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.6; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${P(kx - u * 0.3, gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };

/* ------------------------------------------------------------------ knights */

/** White Knight: a knight in a crested helm gallops on a caparisoned warhorse across a golden plain at dawn, lance couched with a pennant streaming, a cathedral on the hill behind. */
export function nknightw() {
  const R = rng(60611);
  const X = 82, Y = 126, s = 1.14;
  const h = horseRider(X, Y, s, { rider: true, lean: 0.45, arm: [5, 4, 11, 5] });
  const [hx, hy] = h.hand, a = (-7 * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), L = (t) => [hx + c * t, hy + sn * t];
  const lance = taper([[...L(-22), 2.4], [...L(0), 3.6], [...L(66), 1.4], [...L(80), 0.4]]) + `M${P(...L(4))}L${P(L(10)[0] - sn * 5, L(10)[1] + c * 5)}L${P(L(10)[0] + sn * 5, L(10)[1] - c * 5)}Z`;
  const pt = L(60), pennant = `M${P(pt[0], pt[1])}L${P(pt[0] - 16, pt[1] - 6)}L${P(pt[0] - 10, pt[1] - 2)}L${P(pt[0] - 18, pt[1] + 1)}L${P(pt[0] - 1, pt[1] + 4)}Z`;
  const T = `translate(${X} ${Y}) scale(${s})`;
  const caparison = `M-30 -36Q-20 -41 -2 -40Q14 -42 24 -38L28 -24L26 -16` + Array.from({ length: 8 }, (_, i) => `Q${r1(22 - i * 7.2)} ${i % 2 ? -12 : -14} ${r1(19 - i * 7.2)} -16`).join('') + 'L-33 -16L-33 -28Z';
  const trim = 'M28 -24L26 -17M-33 -17Q-2 -15 26 -17';
  const cath = 'M126 92V70h6V56l4 -10l4 10v14h10V62l8 -16l8 16v8h10V80h6V92Z' + 'M146 70q4 -6 8 0v8h-8Z';
  return svg(defs([[0, '#6a7aa8'], [0.45, '#f0c888'], [0.8, '#fff0c8'], [1, '#fff8e8']], '#fff4d0'), [
    rect('url(#sky)'), pool('sun', 160, 60, 110, '#fffbe0', 0.85), rays(160, 60, 14, 170, 30, '#fff4c8', 1.2, 0.3),
    path(cloud(30, 26, 34) + cloud(110, 18, 24), '#fff4e0', 'opacity=".55"'),
    path('M100 96Q150 76 206 86V146H100Z', '#e8c890'), path(cath, '#c8a070', 'opacity=".9"'), path('M148 64h2v-6h-2ZM172 58h2v-8h-2Z', '#fff4d0'),
    path('M-6 100Q60 92 120 100T206 98V146H-6Z', '#d0a868'), path('M-6 112Q80 106 206 112V146H-6Z', '#a88050'),
    specks(R, 36, 0, 10, 200, 110, '#fff8d8', 0.3, 1.1), sparkles(R, 6, 120, 20, 196, 80, '#ffffff', 1.8),
    path(cloud(20, 120, 14) + cloud(36, 124, 10), '#f0d8a8', 'opacity=".6" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [ground(126.5, SIL), h.svg, `<g transform="${T}"><path d="${caparison}" fill="${SIL}"/></g>`, path(lance + pennant, SIL)]), h.detail,
    `<g transform="${T}">${stroke(trim, 0.9, '#ffd070', 'opacity=".9"')}${path('M-4 -34l3 4l3 -4l-3 -4Z', '#ffd070')}</g>`,
    path(`M${P(pt[0] - 4, pt[1] - 1.2)}L${P(pt[0] - 12, pt[1] - 3.6)}L${P(pt[0] - 12, pt[1] - 1)}Z`, '#ffd070', 'opacity=".9"'),
  ]);
}

/** Blue Knight: an armored knight stands on a storm-lashed sea-wall battlement, kite shield braced on one arm and a longsword raised high, cloak whipping in the wind as lightning splits the sky over the waves. */
export function nknightu() {
  const R = rng(60612);
  const gy = 112;
  const b = hero(100, gy, 80, { build: 1.25, stance: 1.1, armL: [0.3, 1.1, -0.4, 1.6], armR: [0.9, -0.9, 0.7, -2.4] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sw = sword([rx, ry], -76, 36, 3.2);
  const wall = `M-6 146V${gy}` + Array.from({ length: 9 }, (_, i) => { const x0 = -6 + i * 24; return `H${x0 + 12}V${gy - 9}H${x0 + 24}V${gy}`; }).join('') + 'H206V146Z';
  return svg(defs([[0, '#04102a'], [0.55, '#1a4a80'], [1, '#6ab0d8']], '#c8ecff'), [
    rect('url(#sky)'), path(cloud(30, 16, 44) + cloud(170, 10, 46), '#0a1a36', 'opacity=".85" filter="url(#soft)"'),
    pool('flash', 40, 40, 50, '#bfe8ff', 0.5), zap(bolt(30, -2, 50, 80, 60622, 7, 7), 1.4, '#8ac8ff', '#f4faff'),
    path('M-6 88Q60 82 120 88T206 84V146H-6Z', '#123a66'),
    path('M150 92Q170 70 190 80Q200 86 206 82V100H150Z', '#2a6aa0', 'opacity=".7"'), path('M170 82q10 -8 22 -2q-8 -2 -14 6Z', '#e4f6ff', 'opacity=".8"'),
    path('M160 86V58h6v28ZM158 58h10l-5 -6Z', '#0e2a4a'), pool('lamp', 163, 54, 14, '#fff4c0', 0.7),
    stroke(Array.from({ length: 12 }, () => { const x = between(R, 0, 200), y = between(R, 90, 104); return `M${r1(x)} ${r1(y)}q4 -2 8 0`; }).join(''), 0.8, '#9ad4f4', 'opacity=".7"'),
    stroke(Array.from({ length: 26 }, () => { const x = between(R, -10, 200), y = between(R, 0, 110); return `M${r1(x)} ${r1(y)}l-3 9`; }).join(''), 0.5, '#bfe4ff', 'opacity=".45"'),
    pool('bl', sw.tip[0], sw.tip[1] + 14, 26, '#bfe8ff', 0.5),
    g('filter="url(#rim)"', [path(wall, SIL), path(cape(b, -1, 1.8, 0.9), SIL), fig(b), path(surcoat(b, 1.7), SIL), path(pauldrons(b, 0.62), SIL), path(greatHelm(b) + plume(b, -1, 1), SIL),
      stroke(sw.hilt, 2.2), path(sw.pommel + kite(lx + u * 0.2, ly - u * 0.2, u * 2.3, u * 3.3), SIL)]),
    path(sw.bl, '#bfe8ff', 'filter="url(#glow)" opacity=".7"'), path(sw.bl, '#eef8ff'),
    stroke(`M${P(lx - u * 0.75, ly - u * 0.5)}q${r1(u * 0.5)} ${r1(-u * 0.4)} ${r1(u * 1.0)} 0t${r1(u * 1.0)} 0M${P(lx - u * 0.6, ly + u * 0.2)}q${r1(u * 0.45)} ${r1(-u * 0.35)} ${r1(u * 0.9)} 0t${r1(u * 0.9)} 0`, 0.8, '#8ad0ff'),
    slit(b, '#bfe8ff'), specks(R, 20, 0, 40, 200, 130, '#d8f4ff', 0.3, 0.9, 0.7),
  ]);
}

/** Black Knight: a dark knight in a spiked helm with burning violet eye slits stalks out of a crypt yard by moonlight, a long sword trailing low in one hand and a fist clenched around violet shadow, tattered cape behind. */
export function nknightb() {
  const R = rng(60613);
  const gy = 124;
  const b = hero(100, gy, 84, { build: 1.3, stance: 1.3, armL: [0.7, 1.0, 1.5, 0.5], armR: [0.5, 1.3, 1.0, 2.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sw = sword([rx, ry], 62, 32, 3.2);
  const rags = (() => { const x0 = b.head[0] - u * 4.2, x1 = b.head[0] - u * 0.6; let d = `M${P(x0, gy - u * 1.4)}`; for (let i = 1; i <= 6; i++) d += `L${P(x0 + ((x1 - x0) * (i - 0.5)) / 6, gy - u * (i % 2 ? 0.1 : 0.4))}L${P(x0 + ((x1 - x0) * i) / 6, gy - u * 0.9)}`; return d + `L${P(x1, gy - u * 2)}Z`; })();
  const arch = (x, w, h) => `M${P(x - w / 2, 104)}V${r1(104 - h)}Q${P(x, 104 - h - w * 0.7)} ${P(x + w / 2, 104 - h)}V104Z`;
  const grave = (x, y, sc) => `M${P(x - 5 * sc, y)}V${r1(y - 10 * sc)}Q${P(x, y - 16 * sc)} ${P(x + 5 * sc, y - 10 * sc)}V${r1(y)}Z`;
  return svg(defs([[0, '#07030f'], [0.55, '#2c1248'], [1, '#7a4aa0']], '#e8c8ff'), [
    rect('url(#sky)'), moon(150, 28, 12, '#f0e4ff', 2.6), specks(R, 20, 0, 0, 200, 60, '#ffffff', 0.2, 0.6, 0.7),
    path('M10 104V40H70V104Z' + arch(40, 30, 20), '#1e0e30'), path(arch(40, 22, 30), '#3a2060'), pool('door', 40, 90, 24, '#b070ff', 0.45),
    path('M132 104V60L148 44L164 60V104Z', '#1e0e30'), path('M144 70h8v14h-8Z', '#a070e0', 'opacity=".7"'),
    path('M-6 102Q60 96 120 102T206 100V146H-6Z', '#1e0e30'), path(grave(18, 112, 0.9) + grave(176, 112, 1) + grave(192, 116, 0.7), '#2c1844'), pool('fog', 100, 118, 90, '#b080e0', 0.4),
    pool('fist', lx, ly, 18, '#b070ff', 0.8),
    g('filter="url(#rim)"', [ground(gy, SIL), path(cape(b, -1, 1.6, 0.3) + rags, SIL), fig(b), path(surcoat(b, 2.0), SIL), path(pauldrons(b, 0.75), SIL),
      path(greatHelm(b) + spikeCrown(b), SIL), stroke(sw.hilt, 2.3), path(sw.pommel + sw.bl, SIL)]),
    stroke(`M${P(rx + 4, ry + 6)}L${P(sw.tip[0], sw.tip[1])}`, 0.5, '#e0c0ff', 'opacity=".8"'),
    path(`M${P(lx - 1, ly)}q-4 -6 -2 -12q1 5 4 6q-1 -6 3 -10q-1 6 2 10q3 -3 2 -7q3 5 -1 13Z`, '#c890ff', 'opacity=".8" filter="url(#soft)"'),
    slit(b, '#d8a0ff'), specks(R, 20, 0, 80, 200, 124, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Red Knight: a heavily armored knight in a plumed great helm strides across a volcanic battlefield, a great two-handed sword held high and wreathed in flame, lava glowing behind. */
export function nknightr() {
  const R = rng(60614);
  const gy = 124;
  const b = hero(94, gy, 82, { build: 1.3, stance: 1.7, armL: [-0.4, 1.0, -2.0, 0.4], armR: [0.7, 1.1, -0.35, 0.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const gp = [(lx + rx) / 2, (ly + ry) / 2];
  const sw = sword(gp, -52, 44, 4.2);
  const fl = Array.from({ length: 7 }, (_, i) => { const t = 8 + i * 6, a = (-52 * Math.PI) / 180, x = gp[0] + Math.cos(a) * t, y = gp[1] + Math.sin(a) * t; return flame(x, y + 3, 5 + i * 0.3, 9 + i * 1.4, between(R, -1, 1)); }).join('');
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1c0c'], [1, '#f08a32']], '#ffd2a0'), [
    rect('url(#sky)'), path(cloud(40, 24, 36) + cloud(170, 30, 30), '#3a0c06', 'opacity=".7" filter="url(#smoke)"'),
    path('M-6 96L30 52L40 46L50 52L96 96Z', '#4a1408'), path(flames(R, 4, 32, 48, 50, 8, 16, 4, 7), 'url(#fire)'), pool('crater', 40, 46, 30, '#ff8030', 0.6),
    path('M120 100L160 70L206 92V100Z', '#3a1008'),
    path('M-6 100Q60 94 120 100T206 98V146H-6Z', '#2a0a06'), stroke('M-6 108Q40 104 70 110M140 110Q170 104 206 108', 1.6, '#ff7a20', 'opacity=".8"'), pool('lava', 170, 108, 40, '#ff6a20', 0.35),
    path(flames(R, 5, 150, 200, 112, 10, 22, 5, 8), 'url(#fire)', 'opacity=".85"'),
    specks(R, 40, 0, 10, 200, 120, '#ffc060', 0.3, 1.1, 0.9),
    pool('bl', sw.tip[0] - 12, sw.tip[1] + 14, 40, '#ff7a20', 0.55),
    g('filter="url(#rim)"', [ground(gy, SIL), path('M150 124l6 -6l8 6ZM10 124l4 -4l6 4Z', SIL), path(cape(b, -1, 1.4, 0.6), SIL), fig(b), path(surcoat(b, 1.8), SIL), path(pauldrons(b, 0.75), SIL),
      path(greatHelm(b) + plume(b, -1, 1.1), SIL), stroke(sw.hilt, 2.6), path(sw.pommel, SIL)]),
    path(fl, 'url(#fire)', 'opacity=".9"'), path(sw.bl, '#ffb050', 'filter="url(#glow)"'), path(sw.bl, '#fff0c0'),
    slit(b, '#ffc070'), sparkles(R, 6, 60, 10, 180, 70, '#ffe0a0', 1.6),
  ]);
}

/** Green Knight: a knight in a leaf-plumed great helm kneels on one knee before an ancient oak in a sunlit glade, both hands resting on the pommel of a sword planted point-down in the moss. */
export function nknightg() {
  const R = rng(60615);
  const gy = 124, h = 86;
  const b = biped({ x: 76, ground: gy + h * 0.147, h, build: 1.2, stance: 0.4, armL: [-0.5, 1.0, -2.2, 1.45], armR: [0.4, 1.0, 0.1, 1.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const gp = [(lx + rx) / 2 + 0.6, (ly + ry) / 2];
  const sw = sword(gp, 90, gy - gp[1] - 3.4, 3.2);
  const leaves = [0, 1, 2, 3].map((i) => { const [hx, hy] = b.head, a = -Math.PI / 2 - 0.5 - i * 0.35, L = u * (1.6 - i * 0.12), c = Math.cos(a), sn = Math.sin(a), x0 = hx - u * 0.1, y0 = hy - u * 0.95; return `M${P(x0, y0)}Q${P(x0 + c * L * 0.5 - sn * u * 0.35, y0 + sn * L * 0.5 + c * u * 0.35)} ${P(x0 + c * L, y0 + sn * L)}Q${P(x0 + c * L * 0.5 + sn * u * 0.35, y0 + sn * L * 0.5 - c * u * 0.35)} ${P(x0, y0)}Z`; }).join('');
  return svg(defs([[0, '#0c2a12'], [0.55, '#3a7a2a'], [1, '#e0e08a']], '#f4ffc8', [`<clipPath id="kneel"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + u * 0.3 + 10)}"/></clipPath>`]), [
    rect('url(#sky)'), pool('sun', 150, 40, 90, '#fff4b0', 0.65), beam(170, -4, 120, 140, 6, 30, '#fff8c0', 0.22), beam(130, -4, 80, 140, 4, 18, '#fff8c0', 0.16),
    pine(14, 108, 70, '#163a14'), pine(36, 104, 50, '#1e4a18'), path('M-6 104Q60 98 120 104T206 100V146H-6Z', '#24561e'),
    specks(R, 36, 10, 10, 190, 115, '#f0ffb0', 0.3, 1, 0.8),
    g('filter="url(#rim)"', [leafyTree(R, 168, 126, 96, SIL), ground(gy, SIL), path('M110 122q-2 -8 4 -12q0 6 2 12ZM186 122q6 -10 0 -14q-2 6 -4 14Z', SIL),
      `<g clip-path="url(#kneel)">${fig(b)}${path(surcoat(b, 1.0), SIL)}</g>`, path(kneelLegs(b, 1, gy), SIL), path(pauldrons(b, 0.6), SIL),
      path(greatHelm(b) + leaves, SIL), stroke(sw.hilt, 2.2), path(sw.pommel, SIL)]),
    path(sw.bl, '#f0ffa0', 'filter="url(#glow)" opacity=".7"'), path(sw.bl, '#fbffe0'),
    slit(b, '#f0ffb0'), sparkles(R, 6, 120, 20, 196, 80, '#ffffff', 1.6),
    ...[[140, 118], [150, 121], [176, 119], [100, 121]].map(([x, y]) => circ(x, y, 1.2, '#ffe070')),
  ]);
}

/** Multicolor Knight: a knight plants a tall war banner on a hilltop where golden dawn over a cathedral meets the fire of a burning battlefield, sword lowered in the other hand, the sky split between gold and red. */
export function nknightm() {
  const R = rng(60616);
  const gy = 124;
  const b = hero(96, gy, 82, { build: 1.25, stance: 1.2, armL: [0.7, 0.3, 0.6, -0.9], armR: [0.6, 1.0, 1.6, 1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const px = lx, top = 12;
  const flag = `M${P(px, top + 2)}H${r1(px - 40)}L${P(px - 33, top + 16)}L${P(px - 40, top + 30)}Q${P(px - 20, top + 26)} ${P(px, top + 32)}Z`;
  const sw = sword([rx, ry], 58, 28, 3);
  return svg(defs([[0, '#5a6a9a'], [0.5, '#f0c888'], [1, '#fff4d8']], '#fff0c8', [lin('skyR', [[0, '#1a0604'], [0.55, '#8a2410'], [1, '#f08a32']]), '<clipPath id="half"><path d="M110 -4L90 146H206V-4Z"/></clipPath>']), [
    rect('url(#sky)'), pool('sun', 40, 60, 80, '#fffbe0', 0.8), rays(40, 60, 12, 120, 24, '#fff4c8', 1.1, 0.3),
    path('M20 98V76h6V64l4 -10l4 10v12h8V70l6 -12l6 12v28Z', '#c8a070', 'opacity=".85"'),
    `<g clip-path="url(#half)">${rect('url(#skyR)')}${path(cloud(170, 26, 36), '#3a0c06', 'opacity=".7" filter="url(#smoke)"')}${path('M120 100L150 70L170 78L206 64V100Z', '#3a1008')}${path(flames(R, 7, 120, 206, 100, 10, 26, 5, 9), 'url(#fire)', 'opacity=".9"')}${pool('blaze', 170, 96, 50, '#ff7a20', 0.5)}${specks(R, 30, 100, 0, 200, 110, '#ffc060', 0.3, 1.1, 0.9)}</g>`,
    path('M110 -4L90 146', 'none', 'stroke="#fff0c0" stroke-width="1" opacity=".3"'),
    path('M-6 106Q50 96 100 100T206 104V146H-6Z', '#5a3a22'), specks(R, 20, 0, 0, 100, 100, '#fff8d8', 0.3, 1),
    g('filter="url(#rim)"', [path('M-6 146V128Q40 118 96 118Q150 118 206 128V146Z', SIL), path(cape(b, -1, 1.1, 0.3), SIL), fig(b), path(surcoat(b, 1.8), SIL), path(pauldrons(b, 0.65), SIL),
      path(greatHelm(b) + plume(b, 1, 1.0), SIL), stroke(`M${r1(px)} ${gy}V${top}`, 2.4), path(dot(px, top - 1.5, 2.2) + flag, SIL), stroke(sw.hilt, 2.2), path(sw.pommel + sw.bl, SIL)]),
    `<g transform="translate(${r1(px - 18)} ${top + 16})">${circ(-4, 0, 6, 'none', 'stroke="#ffd870" stroke-width="1.2"')}${path('M3 6q-5 -6 0 -12q-1 5 3 6q1 -4 -1 -6q6 4 2 12Z', '#ff8030')}</g>`,
    slit(b, '#fff0c0'),
  ]);
}
