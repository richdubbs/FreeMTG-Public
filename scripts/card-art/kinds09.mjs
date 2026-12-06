// Creature kinds, part 9: vampires, druids and cats, one generic portrait per kind and color.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, specks, smooth, rimFilter, rng, between, r1, moon, solid, blobPath } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles } from './spellkit.mjs';
import { cape, pauldrons } from './pw5.mjs';

const defs = (sky, rim, extra = []) => [sky, fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const vsky = (stops) => lin('sky', stops);
const hsky = (stops) => lin('sky', stops, 1, 0);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const dot = (x, y, r) => blobPath(x, y, r);
const rotP = ([x, y, w], [cx, cy], deg) => { const a = (deg * Math.PI) / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a), w]; };
const glowEye = (x, y, r, c) => circ(x, y, r * 2.4, c, 'filter="url(#glow)" opacity=".95"') + circ(x, y, r, '#ffffff');

/* ------------------------------------------------------------------ figures */

/** A figure with its own bent legs: the biped is cut at the hips and each leg goes hip, knee, foot. legs: [side, kneeX, kneeY (from the hip), footX, toe dir] in head units. */
const posed = (o, legs) => {
  const { x, gy, drop = 0 } = o, k = o.build ?? 1;
  const b = biped({ stance: 0.5, ...o, build: k, ground: gy + drop });
  const u = b.unit, hw = u * 0.75 * k, lw = u * 0.5 * k, id = `cl${Math.round(x)}_${Math.round(gy)}_${Math.round(o.h)}`;
  const boot = (fx, s) => smooth([[fx - lw * 0.55, gy - u * 0.55], [fx + lw * 0.55, gy - u * 0.55], [fx + s * lw * 1.3, gy - u * 0.15], [fx + s * lw * 1.25, gy, 0], [fx - s * lw * 0.75, gy, 0]]);
  const L = legs.map(([s, kx, ky, fx, td]) => { const hx = x + s * hw * 0.45, hy = b.hipY, K = [x + kx * u, hy + ky * u], F = [x + fx * u, gy - u * 0.3]; return taper([[hx, hy, lw * 1.3], [K[0], K[1], lw * 0.95], [F[0], F[1], lw * 0.62]]) + dot(K[0], K[1], lw * 0.46) + boot(F[0], td); }).join('');
  return { b, legs: solid(L), body: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + u * 0.35 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>` };
};
/** Draw a head path (local units: 1 = unit / 20, crown at -10, chin at +10, facing right) on a figure; dir -1 mirrors it. */
const headAt = (b, d, dir = 1, s = 1) => `<path d="${d}" transform="translate(${P(b.head[0], b.head[1])}) scale(${r1((dir * b.unit * s) / 20 * 100) / 100} ${r1((b.unit * s) / 20 * 100) / 100})"/>`;
const hp = (b, lx, ly, dir = 1, s = 1) => [b.head[0] + dir * lx * b.unit * s / 20, b.head[1] + ly * b.unit * s / 20];

/** Vampire head, front view, with swept pointed ears. */
const VF = smooth([[0, -10.5], [5.5, -9], [7, -4.5], [13.5, -9.5, 0], [7.6, 0.5], [6.2, 4], [3.4, 8.6], [0, 10], [-3.4, 8.6], [-6.2, 4], [-7.6, 0.5], [-13.5, -9.5, 0], [-7, -4.5], [-5.5, -9]]) + 'M-5.5 -9L0 -4L5.5 -9L0 -11Z';
/** Vampire head in profile facing right, ear swept back. */
const VS = smooth([[1, -10.5], [5.6, -8.5], [7.6, -3], [10, 0.6, 0], [7.6, 2.4], [7.4, 5], [5.2, 6.4, 0], [4.5, 9], [1, 10], [-3.6, 8.2], [-5.6, 4], [-6.3, 1.2], [-14, -7, 0], [-6, -3], [-5.2, -8]]);
/** Lion-folk head in profile facing right: domed brow, short broad muzzle, small round ear. */
const LEO = smooth([[-6.5, 5], [-7.6, -2], [-5, -8], [0, -10], [4.6, -8.4], [7, -4.5], [10.4, -1.8], [12.2, 0.8, 0], [11, 4], [7.6, 5], [8, 7.4, 0], [4, 9.8], [-2, 9.4]]) + 'M-4.6 -7.2Q-7 -15.4 1.4 -9.4Z';
/** Lynx-folk head in profile facing right: tall tufted ears and a spiky cheek ruff. */
const LYNX = smooth([[-6, 5], [-7, -2], [-4.6, -8], [0, -9.6], [4.6, -8], [6.8, -4.5], [10, -1.5], [11.4, 1, 0], [10, 3.8], [7, 4.6], [7.2, 7, 0], [3.6, 9], [-1, 9.4], [-4.4, 11.6, 0], [-5.2, 8.6], [-8.8, 10, 0], [-6.8, 6.4]])
  + 'M-5.4 -6.6L-3.6 -17L1.6 -8.6Z' + taper([[-3.6, -16.6, 1.3], [-3.2, -21, 0.5]]) + 'M0.6 -8.8L3 -15.6L5.8 -7.4Z' + taper([[3, -15.2, 1.1], [3.6, -19, 0.4]]);

/** Pointed fangs (light) below a mouth point, n = 1 or 2. */
const fangs = (x, y, s, n = 2, color = '#fff6f0') => path((n === 2 ? [-1.1, 0.5] : [0]).map((dx) => `M${P(x + dx * s - s * 0.35, y)}h${r1(s * 0.7)}l${r1(-s * 0.35)} ${r1(s * 1.4)}Z`).join(''), color);
/** A tall vampire collar flaring up behind the head. */
const collar = (b, k = 1) => { const u = b.unit, x = b.head[0], hy = b.head[1], s = b.shoulderY; return [-1, 1].map((d) => `M${P(x + d * u * 0.3, s + u * 0.2)}L${P(x + d * u * 1.1, s + u * 0.05)}L${P(x + d * u * 1.5 * k, hy - u * 0.7 * k)}L${P(x + d * u * 0.85, hy + u * 0.45)}Z`).join(''); };
/** A cloak spread like bat wings from hand to hand, the hem cut in scallops. */
const batCloak = (b, n = 4, sag = 1.4) => {
  const u = b.unit, x = b.head[0], gy = b.ground;
  const side = (H, d) => { const end = [x + d * u * 0.9, gy - u * 0.5], pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([H[0] + d * u * 0.6 * (1 - t) + (end[0] - H[0]) * t, H[1] + (end[1] - H[1]) * t + Math.sin(t * Math.PI) * u * sag]); } return pts; };
  const l = side(b.hands.L, -1), rr = side(b.hands.R, 1).reverse();
  const arc = (c) => { const [px, py] = arc.last; const mx = (px + c[0]) / 2, my = (py + c[1]) / 2; arc.last = c; return `Q${P(mx + (x - mx) * 0.12, my - u * 0.75)} ${P(c[0], c[1])}`; };
  arc.last = l[0];
  let d = `M${P(x - u * 0.8, b.shoulderY)}L${P(b.hands.L[0] - u * 0.2, b.hands.L[1] - u * 0.6)}L${P(l[0][0], l[0][1])}`;
  for (let i = 1; i < l.length; i++) d += arc(l[i]);
  d += `L${P(rr[0][0], rr[0][1])}`; arc.last = rr[0];
  for (let i = 1; i < rr.length; i++) d += arc(rr[i]);
  return d + `L${P(b.hands.R[0] + u * 0.2, b.hands.R[1] - u * 0.6)}L${P(x + u * 0.8, b.shoulderY)}Z`;
};
/** Hooked claw fingers splayed from a hand, pointing along deg. */
const claw = (p, deg, s) => { const a = (deg * Math.PI) / 180; return [-0.5, -0.17, 0.17, 0.5].map((k) => { const aa = a + k; return taper([[p[0], p[1], s * 0.55], [p[0] + Math.cos(aa) * s * 1.5, p[1] + Math.sin(aa) * s * 1.5, s * 0.32], [p[0] + Math.cos(aa + 0.3) * s * 2.5, p[1] + Math.sin(aa + 0.3) * s * 2.5, s * 0.1]]); }).join(''); };
/** A nose, lips and chin on the side of a round head (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A small cowl hugging the head, open toward the face. */
const cowl = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.4, hy + u * 0.75], [hx - d * u * 0.9, hy - u * 0.05], [hx - d * u * 0.45, hy - u * 0.98], [hx + d * u * 0.4, hy - u * 0.78], [hx + d * u * 0.62, hy - u * 0.2], [hx + d * u * 0.2, hy + u * 0.05], [hx + d * u * 0.3, hy + u * 0.7]]); };
/** A long beard from the chin over the chest, toward dir. */
const beard = (b, d = 1, len = 2) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - d * u * 0.15, hy + u * 0.2], [hx + d * u * 0.5, hy + u * 0.35], [hx + d * u * 0.45, hy + u * (0.6 + len * 0.4)], [hx + d * u * 0.15, hy + u * (0.6 + len), 0], [hx - d * u * 0.25, hy + u * (0.5 + len * 0.5)]]); };
/** A cat tail from the hip curling out toward dir and up. */
const catTail = (b, d = -1, up = 1, tuft = false) => { const u = b.unit, x = b.head[0], y = b.hipY; const t = taper([[x + d * u * 0.5, y, u * 0.55], [x + d * u * 1.8, y + u * 0.9, u * 0.45], [x + d * u * 3.0, y + u * 0.4 - up * u * 0.6, u * 0.38], [x + d * u * 3.4, y - up * u * 1.4, u * 0.3], [x + d * u * 3.0, y - up * u * 2.2, u * 0.2]]); return t + (tuft ? dot(x + d * u * 3.0, y - up * u * 2.3, u * 0.42) : ''); };
/** A jagged ruff of fur: points between radius r0 and r1 around (x, y) over angles a0..a1. */
const ruff = (x, y, r0, r1x, a0, a1, n) => { let d = ''; for (let i = 0; i <= n * 2; i++) { const a = a0 + ((a1 - a0) * i) / (n * 2), r = i % 2 ? r1x : r0; d += `${i ? 'L' : 'M'}${P(x + Math.cos(a) * r, y + Math.sin(a) * r)}`; } return d + `L${P(x, y)}Z`; };
/** A leaf at (x, y) pointing along angle a. */
const leaf = (x, y, L, a, w = 0.35) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(x + c * L * t + nx * L * o, y + s * L * t + ny * L * o); return `M${Q(0, 0)}Q${Q(0.4, w)} ${Q(1, 0)}Q${Q(0.4, -w)} ${Q(0, 0)}Z`; };
/** Branched antlers rising from both sides of the head. */
const antlers = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => { const B = [hx + d * u * 0.4, hy - u * 0.6], M = [hx + d * u * 1.0 * k, hy - u * 1.5 * k], T = [hx + d * u * 1.3 * k, hy - u * 2.6 * k]; return taper([[B[0], B[1], u * 0.28], [M[0], M[1], u * 0.22], [T[0], T[1], u * 0.08]]) + taper([[M[0] - d * u * 0.05, M[1] + u * 0.2, u * 0.16], [M[0] - d * u * 0.35, M[1] - u * 0.75, u * 0.06]]) + taper([[(M[0] + T[0]) / 2, (M[1] + T[1]) / 2, u * 0.15], [(M[0] + T[0]) / 2 + d * u * 0.6, (M[1] + T[1]) / 2 - u * 0.35, u * 0.06]]) + taper([[B[0] + d * u * 0.25, B[1] - u * 0.35, u * 0.16], [B[0] + d * u * 0.95, B[1] - u * 0.45, u * 0.06]]); }).join(''); };
/** A band around the brow. */
const band = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 0.62, hy - u * 0.42)}Q${P(hx, hy - u * 0.62)} ${P(hx + u * 0.62, hy - u * 0.42)}V${r1(hy - u * 0.18)}Q${P(hx, hy - u * 0.38)} ${P(hx - u * 0.62, hy - u * 0.18)}Z`; };

/* ------------------------------------------------------------------ four-legged cats */

/** A clawed paw resting on the ground line y, toes forward (right). */
const paw = (x, y, w) => `M${P(x - w * 0.9, y)}Q${P(x - w * 0.95, y - w * 1.3)} ${P(x + w * 0.2, y - w * 1.3)}Q${P(x + w * 1.4, y - w * 1.15)} ${P(x + w * 1.6, y)}Z`;
const settle = (pts, gy) => { const n = pts.length, dy = gy - pts[n - 1][1]; return pts.map(([x, y, w], i) => [x, y + dy * (i / (n - 1)) ** 1.5, w]); };
/**
 * A four-legged cat facing right with its feet on y = 0, in its own frame (len shoulder to hip, leg, depth, w leg thickness,
 * ang [nearFore, farFore, nearHind, farHind], neck [dx, dy], head path, hr head turn, hs head scale, eyeAt, tail [[dx, dy, w]...] from the rump, lift).
 */
const feline = (o) => {
  const { len = 50, leg = 24, depth = 20, hump = 0.1, tuck = 0.45, w = 6 } = o;
  const top = -leg - depth;
  const S = [len / 2, -leg - depth * 0.5], H = [-len / 2, -leg - depth * 0.5];
  const body = smooth([
    [H[0] - depth * 0.5, H[1] - depth * 0.05], [H[0] - depth * 0.15, top + depth * 0.04], [0, top + depth * 0.1],
    [S[0] - depth * 0.2, top - depth * hump * 0.45], [S[0] + depth * 0.45, S[1] - depth * 0.2], [S[0] + depth * 0.38, -leg + depth * 0.08],
    [S[0] - depth * 0.3, -leg + depth * 0.1], [0, -leg - depth * tuck * 0.5], [H[0] + depth * 0.2, -leg - depth * 0.02], [H[0] - depth * 0.45, H[1] + depth * 0.3],
  ]);
  const [aFn, aFf, aHn, aHf] = o.ang ?? [-10, 8, 10, -8];
  const fy = -w * 0.55, LF = -S[1], LH = -H[1];
  const limb = (pts, pivot, a, onGround) => { const q = pts.map((p) => rotP(p, pivot, a)); const s = onGround ? settle(q, fy) : q; const e = s[s.length - 1]; return taper(s) + paw(e[0], onGround ? 0 : e[1] - fy, w * 0.8); };
  const fore = (dx, a, lift) => limb([[S[0] + dx, S[1] - depth * 0.15, w * 1.9], [S[0] + dx - 1, S[1] + LF * 0.48, w * 1.0], [S[0] + dx + 0.5, S[1] + LF * 0.8, w * 0.7], [S[0] + dx + 1, fy, w * 0.68]], [S[0] + dx, S[1]], a, !lift);
  const hind = (dx, a) => limb([[H[0] + dx, H[1] - depth * 0.1, w * 2.6], [H[0] + dx + w * 1.1, H[1] + LH * 0.42, w * 1.3], [H[0] + dx - w * 0.9, H[1] + LH * 0.76, w * 0.7], [H[0] + dx - w * 0.5, fy, w * 0.68]], [H[0] + dx, H[1]], a, true);
  const [ndx, ndy] = o.neck ?? [depth * 0.6, -depth * 0.5];
  const N0 = [S[0] + depth * 0.05, S[1] - depth * 0.2], N = [S[0] + ndx, S[1] + ndy], nw = o.nw ?? 1;
  const neck = taper([[N0[0] - 2, N0[1] + 4, depth * 0.85 * nw], [(N0[0] + N[0]) / 2 + 1, (N0[1] + N[1]) / 2, depth * 0.62 * nw], [N[0], N[1], depth * 0.45 * nw]]);
  const hs = o.hs ?? depth / 14, hr = o.hr ?? 0;
  const head = `<path d="${o.head}" transform="translate(${P(N[0], N[1])}) rotate(${hr}) scale(${r1(hs * 100) / 100})"/>`;
  const rump = [H[0] - depth * 0.45, H[1] - depth * 0.05];
  const tail = o.tail ? taper(o.tail.map(([dx, dy, tw]) => [rump[0] + dx, rump[1] + dy, tw])) : '';
  const a = (hr * Math.PI) / 180;
  const at = ([px, py]) => [N[0] + (px * Math.cos(a) - py * Math.sin(a)) * hs, N[1] + (px * Math.sin(a) + py * Math.cos(a)) * hs];
  const farH = `<path d="${hind(w * 0.9, aHf)}" transform="translate(3 -1)"/>`, farF = `<path d="${fore(w * 0.7, aFf, o.liftFar)}" transform="translate(3 -1)"/>`;
  return {
    svg: farH + farF + [tail, hind(0, aHn), neck, body, fore(0, aFn, o.lift)].filter(Boolean).map((d) => `<path d="${d}"/>`).join('') + head,
    eye: at(o.eyeAt ?? [10, -3]), at, S, H, N, rump, hr, hs,
  };
};
/** Place a cat frame at (x, y) with scale s (flip faces it left). */
const place = (x, y, s, kids, flip = false) => `<g transform="translate(${P(x, y)}) scale(${r1((flip ? -s : s) * 100) / 100} ${s})">${kids.join('')}</g>`;
const Wp = (x, y, s, [px, py], flip = false) => [x + (flip ? -1 : 1) * px * s, y + py * s];

/** Cat heads for the four-legged cats, facing right, origin at the neck end. */
const CAT = smooth([[-3, 5], [-4, -2], [-1, -6.5], [3, -7.6], [8, -7], [11.5, -5], [14.4, -2.6], [16.4, -0.4, 0], [15.8, 2], [12.4, 3.2], [12.6, 5.2, 0], [8, 6.6], [2, 6.8]]) + 'M0.4 -6.4L1.6 -12.2Q4.2 -12.4 6 -7.4Z';
const ROAR = smooth([[-3, 5], [-4, -3], [0, -7], [6, -8], [11, -6.5], [16, -4.6], [20, -3.2], [22.4, -0.6, 0], [21.4, 1.4], [15, 1.8], [12, 2.6], [19.6, 7.4, 0], [17.4, 9.6], [10, 8.8], [4, 8]]) + 'M5 -7.4Q5 -12.6 10 -7.6Z';
const ROAR_TEETH = 'M19.2 1.3l0.9 3 1-3.1ZM16.4 7.4l1.2-2.8 1 2.9Z';

/* ------------------------------------------------------------------ scenery */

/** A gothic castle on a crag: towers with pointed roofs and a jagged rock base. */
const castle = (x, y, s) => {
  const T = (dx, w, h, roof) => `M${P(x + (dx - w / 2) * s, y)}V${r1(y - h * s)}H${r1(x + (dx + w / 2) * s)}V${r1(y)}ZM${P(x + (dx - w / 2 - 1) * s, y - h * s)}L${P(x + dx * s, y - (h + roof) * s)}L${P(x + (dx + w / 2 + 1) * s, y - h * s)}Z`;
  return T(-10, 5, 22, 9) + T(0, 7, 32, 13) + T(9, 5, 18, 8) + `M${P(x - 14 * s, y)}V${r1(y - 12 * s)}H${r1(x + 13 * s)}V${r1(y)}Z` + `M${P(x - 22 * s, y + 1)}L${P(x - 14 * s, y - 2 * s)}L${P(x + 14 * s, y - 2 * s)}L${P(x + 24 * s, y + 1)}L${P(x + 10 * s, y + 18 * s)}L${P(x - 4 * s, y + 24 * s)}L${P(x - 12 * s, y + 14 * s)}Z`;
};
/** A small flying bat. */
const bat = (x, y, s) => `M${P(x, y - s)}L${P(x + 2 * s, y - 2.2 * s)}L${P(x + 5 * s, y - 3 * s)}L${P(x + 8.4 * s, y - 1.4 * s)}L${P(x + 6.6 * s, y - 0.4 * s)}L${P(x + 5.6 * s, y + 0.8 * s)}L${P(x + 4.2 * s, y)}L${P(x + 3 * s, y + 1.2 * s)}L${P(x + 1.2 * s, y + 0.4 * s)}L${P(x, y + 1.6 * s)}L${P(x - 1.2 * s, y + 0.4 * s)}L${P(x - 3 * s, y + 1.2 * s)}L${P(x - 4.2 * s, y)}L${P(x - 5.6 * s, y + 0.8 * s)}L${P(x - 6.6 * s, y - 0.4 * s)}L${P(x - 8.4 * s, y - 1.4 * s)}L${P(x - 5 * s, y - 3 * s)}L${P(x - 2 * s, y - 2.2 * s)}ZM${P(x - 0.8 * s, y - 0.9 * s)}l${r1(0.1 * s)} ${r1(-1.4 * s)}l${r1(0.5 * s)} ${r1(0.9 * s)}ZM${P(x + 0.8 * s, y - 0.9 * s)}l${r1(-0.1 * s)} ${r1(-1.4 * s)}l${r1(-0.5 * s)} ${r1(0.9 * s)}Z`;
/** A gabled house with a chimney. */
const house = (x, y, w, h) => `M${P(x - w / 2, y)}V${r1(y - h)}L${P(x, y - h - w * 0.45)}L${P(x + w / 2, y - h)}V${r1(y)}ZM${P(x + w * 0.2, y - h - w * 0.2)}v${r1(-w * 0.35)}h${r1(w * 0.12)}v${r1(w * 0.45)}Z`;
/** A leafy tree: a forked trunk under a ragged crown of leaf clumps. */
const leafy = (R, x, y, h) => {
  let d = taper([[x, y, h * 0.1], [x + between(R, -2, 2), y - h * 0.45, h * 0.065], [x, y - h * 0.66, h * 0.04]]);
  d += taper([[x, y - h * 0.42, h * 0.045], [x - h * 0.2, y - h * 0.62, h * 0.025], [x - h * 0.3, y - h * 0.7, h * 0.01]]) + taper([[x, y - h * 0.38, h * 0.045], [x + h * 0.22, y - h * 0.58, h * 0.025], [x + h * 0.32, y - h * 0.66, h * 0.01]]);
  for (let i = 0; i < 26; i++) { const a = between(R, 0, Math.PI * 2), rr = Math.sqrt(R()); d += dot(x + Math.cos(a) * rr * h * 0.32, y - h * 0.78 + Math.sin(a) * rr * h * 0.17, h * between(R, 0.045, 0.085)); }
  return d;
};
/** A flat-topped savanna tree. */
const acacia = (R, x, y, h) => { let d = taper([[x, y, h * 0.08], [x + h * 0.05, y - h * 0.5, h * 0.05], [x - h * 0.2, y - h * 0.82, h * 0.025]]) + taper([[x + h * 0.04, y - h * 0.45, h * 0.04], [x + h * 0.3, y - h * 0.8, h * 0.02]]); for (let i = 0; i < 16; i++) d += dot(x + between(R, -h * 0.5, h * 0.5), y - h * 0.85 + between(R, -h * 0.06, h * 0.04), h * between(R, 0.08, 0.12)); return d; };
/** A bare, twisted dead tree. */
const deadTree = (R, x, y, h) => { let d = ''; const br = (x0, y0, a, len, w, depth) => { const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; d += taper([[x0, y0, w], [(x0 + x1) / 2 + between(R, -2, 2), (y0 + y1) / 2, w * 0.7], [x1, y1, w * 0.35]]); if (depth > 0) { br(x1, y1, a - between(R, 0.35, 0.7), len * 0.68, w * 0.5, depth - 1); br(x1, y1, a + between(R, 0.3, 0.65), len * 0.62, w * 0.5, depth - 1); } }; br(x, y, -Math.PI / 2 + between(R, -0.1, 0.1), h * 0.42, h * 0.09, 3); return d; };
/** An upright standing stone with a rounded top. */
const stone = (x, y, w, h, lean = 0) => `M${P(x - w / 2, y)}L${P(x - w / 2 + lean, y - h + w * 0.3)}Q${P(x + lean, y - h - w * 0.15)} ${P(x + w / 2 + lean, y - h + w * 0.3)}L${P(x + w / 2, y)}Z`;
/** A banner hanging from a pole with a swallowtail end. */
const banner = (x, y, h, w) => `M${P(x - 0.5, y)}V${r1(y - h)}h1V${r1(y)}ZM${P(x + 0.5, y - h + 1)}h${r1(w)}v${r1(h * 0.5)}l${r1(-w * 0.4)} ${r1(-h * 0.12)}l${r1(-w * 0.6)} ${r1(h * 0.12)}Z`;
/** A spiral of small leaves rising from (x, y). */
const leafSpiral = (R, x, y, h, n, r0) => { let d = ''; for (let i = 0; i < n; i++) { const t = i / n, a = t * Math.PI * 5, rr = r0 * (0.4 + t * 0.9); d += leaf(x + Math.cos(a) * rr, y - t * h, between(R, 2.6, 4), a + 1.2, 0.4); } return d; };

/* ------------------------------------------------------------------ vampires */

/** White Vampire: a vampire noble in a high flared collar and long cape raises a golden chalice of blood before the glowing rose window of a gilded cathedral, his other hand resting on the hilt of a sheathed sword. */
export function nvampirew() {
  const R = rng(90901);
  const b = biped({ x: 100, ground: 126, h: 80, build: 1.0, stance: 0.45, head: '', armL: [0.5, 1.2, 0.2, 2.3], armR: [1.0, -0.4, 1.1, -2.0] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const cup = `M${P(rx - 4.2, ry - 9.5)}Q${P(rx - 3.8, ry - 3.4)} ${P(rx - 0.7, ry - 2.6)}V${r1(ry + 2)}L${P(rx - 3, ry + 3.6)}H${r1(rx + 3)}L${P(rx + 0.7, ry + 2)}V${r1(ry - 2.6)}Q${P(rx + 3.8, ry - 3.4)} ${P(rx + 4.2, ry - 9.5)}Z`;
  const sword = `M${P(lx - 0.8, ly - 1)}L${P(lx - u * 2.6, b.ground - u * 0.9)}L${P(lx - u * 2.5, b.ground - u * 0.7)}L${P(lx + 0.6, ly + 0.2)}Z` + `M${P(lx - 2.6, ly - 2.6)}L${P(lx + 2.4, ly + 1.8)}L${P(lx + 1.6, ly + 2.6)}L${P(lx - 3.4, ly - 1.8)}Z`;
  let petals = ''; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; petals += dot(100 + Math.cos(a) * 17, 40 + Math.sin(a) * 17, 5); }
  const pillar = (px, w) => `M${px - w / 2} 128V0h${w}V128Z`;
  const [e1, e2] = [hp(b, -3, -1, 1, 1.15), hp(b, 3, -1, 1, 1.15)];
  return svg(defs(vsky([[0, '#2a140c'], [0.45, '#8a5424'], [0.8, '#e8c070'], [1, '#fff0c8']]), '#fff0c0'), [
    rect('url(#sky)'),
    path(`M58 128V48A42 42 0 0 1 142 48V128Z`, '#f4d58c', 'opacity=".35"'),
    pool('rose', 100, 40, 46, '#fff4cc', 0.95), path(petals, '#fff2c0', 'opacity=".55"'), circ(100, 40, 10, '#fffbe8', 'opacity=".9"'),
    stroke('M100 18V62M78 40H122M84 24L116 56M116 24L84 56', 1.4, '#7a4a1c', 'opacity=".55"'),
    beam(100, 40, 70, 128, 8, 26, '#fff2c0', 0.22), beam(100, 40, 130, 128, 8, 26, '#fff2c0', 0.22),
    path(pillar(22, 14) + pillar(178, 14), '#3a2010', 'opacity=".85"'), path(pillar(44, 8) + pillar(156, 8), '#5a3418', 'opacity=".7"'),
    path('M10 0Q100 -10 190 0V8Q100 -2 10 8Z', '#2a1408'),
    ground(126, '#4a2a14'), path('M-6 126L60 112H140L206 126Z', '#8a5a2a', 'opacity=".6"'),
    ...[[34, 108], [166, 108], [54, 114], [146, 114]].map(([x, y]) => path(`M${x - 1.2} ${y}h2.4v12h-2.4Z`, '#f8e8c0', 'opacity=".9"') + circ(x, y - 2, 2.4, '#ffd070', 'filter="url(#glow)"') + circ(x, y - 2, 0.9, '#fff8e0')),
    g('filter="url(#rim)"', [
      path(cape(b, -1, 0.35, 0), SIL), path(collar(b, 1), SIL), fig(b), headAt(b, VF, 1, 1.15), path(pauldrons(b, 0.45), SIL),
      path(sword, SIL), path(cup, SIL),
    ]),
    pool('cupg', rx, ry - 9, 12, '#ffcf6a', 0.75), path(`M${P(rx - 3.8, ry - 9.2)}Q${P(rx, ry - 10.6)} ${P(rx + 3.8, ry - 9.2)}Q${P(rx, ry - 7.8)} ${P(rx - 3.8, ry - 9.2)}Z`, '#c01828'),
    glowEye(e1[0], e1[1], 0.42, '#ff3030'), glowEye(e2[0], e2[1], 0.42, '#ff3030'), fangs(b.head[0], hp(b, 0, 5.4, 1, 1.15)[1], 1.1),
    specks(R, 40, 10, 10, 190, 110, '#fff4c8', 0.3, 1.0), sparkles(R, 6, 60, 10, 140, 70, '#ffffff', 1.8),
  ]);
}

/** Black Vampire: a vampire lord in a towering collar spreads his scalloped cloak wide like bat wings before a huge violet moon, a castle on a crag behind him and bats wheeling through the night. */
export function nvampireb() {
  const R = rng(90902);
  const b = biped({ x: 100, ground: 126, h: 74, build: 1.0, stance: 0.45, head: '', armL: [1.3, -0.3, 2.7, -0.9], armR: [1.3, -0.3, 2.7, -0.9] });
  const u = b.unit, [e1, e2] = [hp(b, -3, -1), hp(b, 3, -1)];
  return svg(defs(vsky([[0, '#08040f'], [0.5, '#24123e'], [0.85, '#5a3278'], [1, '#8a5aa0']]), '#d8b8ff'), [
    rect('url(#sky)'), moon(100, 44, 27, '#ecdcff', 2.2),
    path(cloud(30, 30, 26) + cloud(176, 22, 20), '#3a2458', 'opacity=".7"'),
    path(castle(34, 82, 1.1), '#2a1840'), circ(34, 50, 1.2, '#ffd890'), circ(26, 66, 1, '#ffd890'), circ(44, 72, 1, '#ffd890'),
    ridge(R, 98, 4, 6, '#2a1a3e'), path(deadTree(R, 172, 112, 46), '#1e1230'),
    path(bat(150, 38, 1.3) + bat(170, 58, 0.9) + bat(60, 26, 1.0) + bat(140, 18, 0.7) + bat(186, 36, 0.6), '#140a20'),
    pool('mist', 100, 122, 80, '#a070d0', 0.4),
    g('filter="url(#rim)"', [
      path('M-6 146V124Q50 116 100 118Q150 116 206 124V146Z', SIL),
      path(batCloak(b, 4, 1.6), SIL), path(collar(b, 1.05), SIL), fig(b), headAt(b, VF),
    ]),
    glowEye(e1[0], e1[1], 0.42, '#ff2a40'), glowEye(e2[0], e2[1], 0.42, '#ff2a40'), fangs(b.head[0], hp(b, 0, 5.4)[1], 0.95),
    specks(R, 34, 0, 0, 200, 110, '#e8d8ff', 0.3, 1.0),
  ]);
}

/** Red Vampire: a feral vampire with streaming hair and a ragged cloak crouches on a rocky ledge, fangs bared and clawed hands spread to pounce, a village burning below under a blood-red moon. */
export function nvampirer() {
  const R = rng(90903);
  const { b, body, legs } = posed({ x: 84, gy: 116, h: 74, drop: 74 / 7.5 * 1.5, head: '', armL: [0.7, 1.2, 1.6, 2.3], armR: [1.1, 0.5, 2.6, 0.2] },
    [[1, 1.9, -0.25, 2.2, 1], [-1, -0.9, 1.5, -2.6, -1]]);
  const u = b.unit, x = b.head[0], piv = [x, b.hipY], lean = 10;
  const rp = (p) => rotP([p[0], p[1], 0], piv, lean);
  const hair = taper([[x - u * 0.2, b.head[1] - u * 0.6, u * 0.9], [x - u * 1.0, b.head[1] - u * 0.5, u * 0.75], [x - u * 1.8, b.head[1] - u * 0.9, u * 0.4], [x - u * 2.3, b.head[1] - u * 1.5, u * 0.12]]);
  const rag = (y0, len, wv) => taper([[x - u * 0.6, y0, u * 0.9], [x - u * (0.6 + len * 0.4), y0 + u * 0.6 + wv, u * 0.8], [x - u * (0.6 + len * 0.75), y0 + u * 0.3 - wv, u * 0.55], [x - u * (0.6 + len), y0 + u * 0.8, u * 0.12]]);
  const cloak = rag(b.waistY - u * 0.4, 2.6, u * 0.4) + rag(b.waistY + u * 0.3, 3.0, -u * 0.3);
  const e = rp(hp(b, 4.6, -1.5)), f = rp(hp(b, 6.6, 6));
  const fire = (fx, fy, w) => path(flames(R, 4, fx - w / 2, fx + w / 2, fy, 8, 16, 3, 5), 'url(#fire)');
  return svg(defs(vsky([[0, '#140404'], [0.5, '#5a100c'], [0.82, '#c8401a'], [1, '#ffa850']]), '#ffb27a'), [
    rect('url(#sky)'), moon(156, 32, 15, '#ff5040', 1.8), circ(156, 32, 13, '#ff8a6a', 'opacity=".55"'),
    path(cloud(110, 22, 22) + cloud(40, 30, 18), '#3a0c0a', 'opacity=".6"'),
    ridge(R, 92, 3, 6, '#3a0e0c'),
    pool('town', 160, 100, 46, '#ff7020', 0.7),
    path(house(140, 104, 12, 8) + house(156, 102, 14, 10) + house(174, 104, 12, 8) + house(190, 103, 10, 8) + 'M162 102V80l3 -3 3 3V102Z', '#24080a'),
    fire(156, 90, 10), fire(140, 95, 8), fire(176, 96, 8), fire(165, 78, 6),
    path('M120 94Q150 80 156 60Q166 44 200 40V64Q170 70 160 92Z', '#702010', 'opacity=".4" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [
      path('M-6 146V116Q30 112 60 114Q100 110 122 118L134 128Q150 134 206 132V146Z', SIL),
      `<g transform="rotate(${lean} ${P(piv[0], piv[1])})" fill="${SIL}"><path d="${cloak}"/><path d="${hair}"/>${body}${headAt(b, VS)}<path d="${claw(b.hands.R, -10, u * 0.55)}"/><path d="${claw(b.hands.L, 120, u * 0.5)}"/></g>`,
      legs,
    ]),
    glowEye(e[0], e[1], 0.55, '#ff3020'), `<g transform="rotate(${lean} ${P(f[0], f[1])})">${fangs(f[0], f[1], 1.0, 1)}</g>`,
    specks(R, 46, 100, 30, 200, 110, '#ffc070', 0.3, 1.1), specks(R, 20, 0, 0, 200, 80, '#ffd8b0', 0.3, 0.8),
  ]);
}

/** Multicolor Vampire: a caped vampire duelist in a high collar lunges along a castle terrace with a long rapier, violet moonlight falling from one side and red fire from the burning towers on the other. */
export function nvampirem() {
  const R = rng(90904);
  const h = 72, u0 = h / 7.5;
  const { b, body, legs } = posed({ x: 92, gy: 122, h, drop: u0 * 0.7, head: '', armL: [0.7, -0.9, 1.1, -2.0], armR: [1.3, -0.2, 2.8, -0.4] },
    [[1, 1.9, 1.0, 2.5, 1], [-1, -1.5, 1.6, -3.0, -1]]);
  const u = b.unit, [rx, ry] = b.hands.R;
  const rap = blade(rx + 1, ry, -6, 46, 1.1) + `M${P(rx + 1.6, ry - 3.2)}Q${P(rx + 4.6, ry)} ${P(rx + 1.6, ry + 3.2)}L${P(rx + 0.6, ry + 3)}Q${P(rx + 3, ry)} ${P(rx + 0.6, ry - 3)}Z`;
  const e = hp(b, 4.6, -1.5), f = hp(b, 6.6, 6);
  const bal = Array.from({ length: 14 }, (_, i) => { const x = 4 + i * 14.5; return `M${x - 2} 122V108Q${x - 3.5} 104 ${x} 102Q${x + 3.5} 104 ${x + 2} 108V122Z`; }).join('') + 'M-6 102H206V98H-6Z';
  return svg(defs(hsky([[0, '#1e1040'], [0.35, '#5a3a8a'], [0.62, '#a04060'], [1, '#ff8a3a']]), '#ffd0e0'), [
    rect('url(#sky)'),
    moon(34, 32, 15, '#e4d4ff', 2), pool('burn', 176, 70, 70, '#ff7a20', 0.75),
    path(castle(170, 104, 1.0), '#2a0c10'), path(flames(R, 5, 158, 184, 74, 10, 18, 3, 5), 'url(#fire)'), path(flames(R, 3, 152, 168, 84, 6, 10, 2, 4), 'url(#fire)'),
    path(castle(20, 90, 0.7), '#1a1030', 'opacity=".9"'),
    path(bat(60, 22, 0.9) + bat(78, 36, 0.6), '#140a20'),
    path(bal, '#3a1e30', 'opacity=".85"'),
    ground(122, '#2a1420'), path('M-6 122H206V124H-6Z', '#8a5a7a', 'opacity=".6"'),
    g('filter="url(#rim)"', [
      path(cape(b, -1, 1.4, 0.9), SIL), path(collar(b, 1), SIL), body, headAt(b, VS), legs, path(rap, SIL),
    ]),
    glowEye(e[0], e[1], 0.55, '#ff3040'), fangs(f[0], f[1], 0.95, 1),
    specks(R, 24, 120, 20, 200, 110, '#ffc080', 0.3, 1.1), specks(R, 24, 0, 0, 90, 90, '#e0d0ff', 0.3, 0.9),
  ]);
}

/* ------------------------------------------------------------------ druids */

/** Green Druid: a bearded, hooded druid in a long robe plants a leaf-sprouting staff among ancient standing stones and holds his hand over a glowing sapling that rises in a spiral of leaves, sunbeams falling through the forest. */
export function ndruidg() {
  const R = rng(90905);
  const b = biped({ x: 84, ground: 124, h: 78, build: 1.05, robe: 1, armL: [0.3, 1.2, 0.2, 1.8], armR: [1.1, 0.4, 2.4, 0.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const top = b.head[1] - u * 1.6;
  const staff = `M${P(lx - 0.8, 124)}L${P(lx - 0.9, top)}Q${P(lx - 1, top - 6)} ${P(lx + 3, top - 7)}Q${P(lx + 7, top - 6)} ${P(lx + 5.6, top - 2)}L${P(lx + 4.4, top - 2.4)}Q${P(lx + 5, top - 5)} ${P(lx + 2.6, top - 5.2)}Q${P(lx + 0.8, top - 4.6)} ${P(lx + 0.8, top)}L${P(lx + 0.8, 124)}Z`;
  const staffLeaves = leaf(lx + 0.4, top - 2, 6, -2.4) + leaf(lx, top + 3, 5, -0.4) + leaf(lx - 0.4, top + 6, 5, -2.8) + leaf(lx + 5, top - 2, 4, 1.2);
  const sx = rx + 8, sy = 124;
  const sap = taper([[sx, sy, 3], [sx + 1.4, sy - 14, 1.8], [sx - 0.6, sy - 26, 0.7]]) + taper([[sx + 1, sy - 12, 1.2], [sx + 6, sy - 18, 0.5]]) + leaf(sx + 5.6, sy - 18, 8, -0.7) + leaf(sx + 0.6, sy - 9, 8, -0.3) + leaf(sx + 0.4, sy - 17, 7, -2.6) + leaf(sx - 0.6, sy - 26, 6, -1.4) + leaf(sx, sy - 6, 6, -2.9);
  return svg(defs(vsky([[0, '#0a2010'], [0.5, '#2a6a2a'], [0.82, '#a8c860'], [1, '#f0f0b0']]), '#e8ffb8'), [
    rect('url(#sky)'), pool('sun', 140, 20, 90, '#fff8c0', 0.6),
    beam(130, -10, 100, 130, 6, 18, '#fff8c8', 0.18), beam(170, -10, 160, 130, 4, 14, '#fff8c8', 0.16), beam(40, -10, 60, 130, 4, 12, '#fff8c8', 0.12),
    path(leafy(R, 20, 112, 90) + leafy(R, 186, 110, 96), '#14361a', 'opacity=".9"'), path(leafy(R, 150, 104, 60) + leafy(R, 50, 104, 54), '#2a5a28', 'opacity=".7"'),
    path(stone(32, 120, 12, 34, -1) + stone(150, 118, 11, 30, 1) + stone(178, 120, 13, 40) + 'M140 92H190V86H140Z', '#26421e'),
    ground(120, '#163018'),
    pool('sap', sx, sy - 10, 30, '#c8ff7a', 0.85), path(leafSpiral(R, sx, sy - 6, 36, 14, 9), '#d8ff9a', 'opacity=".9"'),
    g('filter="url(#rim)"', [
      path('M-6 146V124Q60 120 100 122Q150 120 206 124V146Z', SIL),
      fig(b), path(cowl(b, 1) + face(b, 1) + beard(b, 1, 2.2), SIL), path(staff + staffLeaves, SIL), path(sap, SIL),
    ]),
    circ(rx + 1, ry - 1, 3, '#e8ffb0', 'filter="url(#glow)" opacity=".8"'),
    sparkles(R, 10, sx - 14, 70, sx + 14, 118, '#f4ffd0', 1.8), specks(R, 40, 0, 10, 200, 116, '#f0ffc8', 0.3, 1.0),
  ]);
}

/** Multicolor Druid: an antlered druid kneels at the edge of the wild between a moonlit blue lake and a golden-green forest, both arms raised as a spiral of leaves and water rises from the earth before her. */
export function ndruidm() {
  const R = rng(90906);
  const gy = 122, h = 74, x = 92;
  const b = biped({ x, ground: gy + h * 0.147, h, build: 1.0, stance: 0.4, robe: 0, armL: [0.9, -0.6, 1.2, -2.1], armR: [1.0, -0.4, 2.0, -1.6] });
  const u = b.unit, id = 'dmk';
  const dir = 1, hy = b.hipY + u * 0.1, w = u * 0.55, ax = x + dir * u * 2.0, ay = gy - u * 0.4;
  const front = taper([[x + dir * u * 0.2, hy, w * 1.35], [x + dir * u * 1.9, hy - u * 0.05, w * 1.05]]) + taper([[x + dir * u * 1.9, hy - u * 0.05, w * 1.0], [ax, ay, w * 0.8]]) + dot(x + dir * u * 1.9, hy - u * 0.05, w * 0.55)
    + smooth([[ax - dir * u * 0.4, gy - u * 0.65], [ax + dir * u * 0.35, gy - u * 0.6], [ax + dir * u * 1.05, gy - u * 0.15], [ax + dir * u * 1.05, gy, 0], [ax - dir * u * 0.45, gy, 0]]);
  const kx = x - dir * u * 0.35;
  const back = taper([[x - dir * u * 0.1, hy, w * 1.35], [kx, gy - u * 0.38, w * 1.0]]) + dot(kx, gy - u * 0.38, w * 0.52) + taper([[kx, gy - u * 0.38, w * 0.95], [x - dir * u * 2.0, gy - u * 0.42, w * 0.7]])
    + smooth([[x - dir * u * 1.8, gy - u * 0.75], [x - dir * u * 2.3, gy - u * 0.6], [x - dir * u * 2.7, gy, 0], [x - dir * u * 2.0, gy, 0], [x - dir * u * 1.8, gy - u * 0.2]]);
  const skirt = smooth([[x - u * 0.8, b.waistY], [x - u * 1.5, hy + u * 0.6], [x - u * 2.2, gy - u * 0.1], [x - u * 0.4, gy - u * 0.2], [x + u * 1.2, hy + u * 0.5], [x + u * 0.8, b.waistY]]);
  const hairD = taper([[x - u * 0.3, b.head[1] - u * 0.5, u * 0.8], [x - u * 0.8, b.head[1] + u * 0.6, u * 0.85], [x - u * 1.0, b.head[1] + u * 1.8, u * 0.55], [x - u * 0.7, b.head[1] + u * 2.8, u * 0.15]]);
  const ox = x + u * 3.4, oy = gy - u * 5.6;
  const drops = Array.from({ length: 9 }, (_, i) => { const t = i / 9, a = t * Math.PI * 4 + 1.6, rr = 6 + t * 10; return dot(ox + Math.cos(a) * rr, gy - 4 - t * 48, 1.1 + (i % 3) * 0.3); }).join('');
  return svg(defs(hsky([[0, '#0c2a4a'], [0.4, '#2a6a8a'], [0.6, '#4a8a3a'], [1, '#c8d870']]), '#e0ffe0'), [
    rect('url(#sky)'), moon(30, 28, 11, '#e0f0ff', 2), pool('gold', 178, 30, 70, '#fff0a0', 0.6),
    path('M-6 96H96L100 104H-6Z', '#1a4a6a'), path('M-6 98H90V120H-6Z', '#2a6a90', 'opacity=".85"'),
    stroke('M30 102V118', 3, '#e0f0ff', 'opacity=".5" filter="url(#soft)"'), stroke('M10 106h18M40 112h22M14 116h14', 0.6, '#bfe6ff', 'opacity=".6"'),
    path(pine(20, 98, 30) + pine(40, 98, 22) + pine(62, 98, 26), '#0e2a3e', 'opacity=".9"'),
    path(leafy(R, 150, 106, 70) + leafy(R, 188, 112, 86) + leafy(R, 122, 102, 46), '#1e4418', 'opacity=".9"'),
    beam(176, -10, 150, 120, 4, 14, '#fff8c0', 0.2),
    path('M-6 122Q60 118 100 120Q150 118 206 122V146H-6Z', '#10200e'),
    stroke(`M${ox} ${gy}Q${ox - 30} ${gy + 4} ${ox - 60} ${gy + 2}M${ox} ${gy}Q${ox + 30} ${gy + 6} ${ox + 66} ${gy + 3}M${ox} ${gy}Q${ox - 10} ${gy + 10} ${ox - 30} ${gy + 16}M${ox} ${gy}Q${ox + 12} ${gy + 10} ${ox + 34} ${gy + 17}`, 1.2, '#b8ffb0', 'opacity=".8" filter="url(#soft)"'),
    pool('orb', ox, oy + 16, 34, '#a0f0c8', 0.8),
    path(leafSpiral(R, ox, gy - 2, 50, 12, 14), '#c8ff8a', 'opacity=".95"'), path(drops, '#a8e0ff'),
    g('filter="url(#rim)"', [
      `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + u * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>`,
      solid(back + front + skirt), path(hairD + antlers(b, 0.95) + band(b) + face(b, 1), SIL),
    ]),
    sparkles(R, 8, ox - 20, 60, ox + 20, 118, '#f0fff0', 1.8), specks(R, 40, 0, 0, 200, 116, '#e8fff0', 0.3, 1.0),
  ]);
}

/* ------------------------------------------------------------------ cats */

/** White Cat: a maned lion-folk warrior in shoulder plates stands guard on a golden savanna, spear planted at his side and a round sun shield on his arm, his tufted tail curling behind him and banners flying under the sun. */
export function ncatw() {
  const R = rng(90907);
  const b = biped({ x: 98, ground: 124, h: 80, build: 1.18, stance: 0.55, head: '', armL: [0.6, 1.2, 0.5, 2.1], armR: [1.0, 0.9, 1.5, 0.4] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const mane = ruff(b.head[0] - u * 0.25, b.head[1] + u * 0.15, u * 1.05, u * 1.45, 0.9, 4.85, 14);
  const spear = `M${P(rx - 0.7, 124)}V${r1(b.head[1] - u * 2)}h1.4V124Z` + `M${P(rx, b.head[1] - u * 2 - 9)}L${P(rx + 2.4, b.head[1] - u * 2 - 1)}L${P(rx, b.head[1] - u * 2 + 1)}L${P(rx - 2.4, b.head[1] - u * 2 - 1)}Z`;
  const skirt = `M${P(b.head[0] - u * 0.9, b.waistY)}L${P(b.head[0] - u * 1.3, b.hipY + u * 1.3)}L${P(b.head[0] + u * 1.3, b.hipY + u * 1.3)}L${P(b.head[0] + u * 0.9, b.waistY)}Z`;
  const e = hp(b, 4.8, -3, 1, 1.35);
  return svg(defs(vsky([[0, '#5a6a98'], [0.45, '#e8b868'], [0.8, '#fff0c0'], [1, '#fff8e0']]), '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 46, 50, 90, '#fffbe0', 0.9), rays(46, 50, 12, 150, 28, '#fff4c8', 1.4, 0.32),
    path(cloud(160, 24, 30) + cloud(186, 60, 18), '#fff4e0', 'opacity=".5"'),
    path('M-6 96Q40 90 90 94T206 92V146H-6Z', '#e0b070'), path(acacia(R, 160, 96, 34) + acacia(R, 30, 98, 22), '#9a6a3a', 'opacity=".8"'),
    path('M-6 106Q60 100 120 104T206 102V146H-6Z', '#c08a50'),
    path(banner(140, 104, 26, 9) + banner(176, 106, 22, 8), '#7a5028'), path('M141 79h9v13l-3.6-3-5.4 3Z', '#fff4d0', 'opacity=".8"'),
    g('filter="url(#rim)"', [
      path('M-6 146V124Q50 118 100 120Q150 118 206 124V146Z', SIL),
      path(catTail(b, -1, 1, true), SIL), path(mane, SIL), fig(b), headAt(b, LEO, 1, 1.35), path(pauldrons(b, 0.5) + skirt, SIL), path(spear, SIL),
      circ(lx - u * 0.2, ly - u * 0.2, u * 1.6, SIL),
    ]),
    `<g opacity=".85">${stroke(`M${P(lx - u * 0.2, ly - u * 1.1)}V${r1(ly + u * 0.7)}M${P(lx - u * 1.1, ly - u * 0.2)}H${r1(lx + u * 0.7)}`, 0.9, '#ffe8a0')}</g>`,
    circ(lx - u * 0.2, ly - u * 0.2, u * 0.4, '#ffe8a0', 'opacity=".9"'),
    glowEye(e[0], e[1], 0.55, '#ffd040'),
    specks(R, 40, 0, 10, 200, 110, '#fff8d8', 0.3, 1.0), sparkles(R, 5, 10, 20, 90, 80, '#ffffff', 1.8),
  ]);
}

/** Black Cat: a sleek black panther stalks low along a fallen log through a misty swamp, head lowered and long tail curling, its violet eyes burning under a full moon among dead trees. */
export function ncatb() {
  const R = rng(90908);
  const X = 100, Y = 104, s = 1.05;
  const c = feline({ len: 58, leg: 19, depth: 17, hump: 0.05, tuck: 0.5, w: 5.2, ang: [-26, 14, 20, -14], neck: [15, 3], nw: 0.95, head: CAT, hr: 6, hs: 1.15, eyeAt: [10, -3.2],
    tail: [[0, 0, 4], [-10, 4, 3.2], [-20, 14, 2.6], [-26, 26, 2.2], [-22, 32, 1.6], [-16, 30, 1]] });
  const [ex, ey] = Wp(X, Y, s, c.eye);
  return svg(defs(vsky([[0, '#06030c'], [0.5, '#1e1034'], [0.85, '#4a2a66'], [1, '#6a4a80']]), '#d0b0ff'), [
    rect('url(#sky)'), moon(56, 34, 18, '#ece0ff', 2.2),
    path(deadTree(R, 20, 110, 70) + deadTree(R, 176, 108, 80), '#170c24'), path(deadTree(R, 140, 100, 40), '#2a1a40', 'opacity=".8"'),
    path('M-6 100H206V146H-6Z', '#1a1030'), stroke('M20 108h40M90 112h50M150 106h40M30 120h30', 0.7, '#9a7ac8', 'opacity=".5"'),
    pool('mist', 100, 108, 90, '#8a60c0', 0.45),
    g('filter="url(#rim)"', [
      path('M-6 146V128Q40 124 80 128Q140 122 206 128V146Z', SIL),
      path(`M10 ${Y + 0.5}Q100 ${Y - 3} 196 ${Y + 1}L198 ${Y + 9}Q100 ${Y + 6} 8 ${Y + 10}ZM176 ${Y + 3}L192 ${Y - 6}L194 ${Y - 4}L182 ${Y + 5}ZM40 ${Y + 8}L34 ${Y + 26}L42 ${Y + 26}L46 ${Y + 8}Z`, SIL),
      place(X, Y, s, [`<g fill="${SIL}">${c.svg}</g>`]),
    ]),
    glowEye(ex, ey, 0.75, '#c070ff'),
    specks(R, 30, 0, 0, 200, 100, '#e0d0ff', 0.3, 0.9),
  ]);
}

/** Red Cat: a great maned lion roars from a rocky crag with one forepaw raised, its tufted tail lashing, as a volcano erupts behind it and embers fill the burning sky. */
export function ncatr() {
  const R = rng(90909);
  const X = 74, Y = 112, s = 1.05;
  const c = feline({ len: 52, leg: 25, depth: 23, hump: 0.25, tuck: 0.35, w: 6.8, ang: [-38, 6, 10, -10], lift: true, neck: [16, -18], nw: 1.05, head: ROAR, hr: -24, hs: 1.3, eyeAt: [13, -3.6],
    tail: [[0, 0, 4], [-9, 3, 3.2], [-17, -3, 2.4], [-22, -14, 1.8], [-19, -22, 1.2]] });
  const tuft = dot(c.rump[0] - 19, c.rump[1] - 24, 4) + dot(c.rump[0] - 17, c.rump[1] - 27, 3);
  const mane = ruff(c.N[0] - 2, c.N[1] + 2, 13, 18.5, -2.6, 2.0, 16);
  const [ex, ey] = Wp(X, Y, s, c.eye);
  return svg(defs(vsky([[0, '#1a0606'], [0.45, '#6a1a0c'], [0.8, '#d85a1a'], [1, '#ffb040']]), '#ffbe80'), [
    rect('url(#sky)'), pool('erupt', 174, 36, 70, '#ff7a20', 0.85),
    '<g transform="translate(14 0)">', path('M110 98L150 40H170L206 98Z', '#3a0e08'), path(flames(R, 6, 150, 170, 42, 14, 28, 4, 7), 'url(#fire)'),
    stroke('M160 44Q150 70 136 98M164 44Q172 70 184 98', 2.2, '#ff8a2a', 'opacity=".85"'),
    path('M140 40Q120 10 150 2Q176 -4 186 20Q196 36 172 40Z', '#4a1408', 'opacity=".6" filter="url(#smoke)"'), '</g>',
    ridge(R, 98, 4, 6, '#2a0806'),
    g('filter="url(#rim)"', [
      path(`M-6 146V${Y + 2}Q20 ${Y - 4} 50 ${Y - 2}Q90 ${Y - 4} 120 ${Y + 2}L136 ${Y + 6}Q150 ${Y + 16} 206 ${Y + 18}V146Z`, SIL),
      path(`M${X + 26} ${Y + 1}L${X + 30} ${Y - 9}L${X + 44} ${Y - 11}L${X + 52} ${Y + 2}Z`, SIL),
      place(X, Y, s, [`<g fill="${SIL}"><path d="${mane}"/>${c.svg}<path d="${tuft}"/></g>`]),
    ]),
    place(X, Y, s, [`<path d="${ROAR_TEETH}" fill="#fff4e0" transform="translate(${P(c.N[0], c.N[1])}) rotate(${c.hr}) scale(${c.hs})"/>`]),
    glowEye(ex, ey, 0.6, '#ffd040'),
    specks(R, 60, 0, 0, 200, 110, '#ffc070', 0.3, 1.2),
  ]);
}

/** Green Cat: a lithe jungle leopard pads along a thick mossy branch high in the rainforest, its long tail hanging and curling below, broad leaves, vines and shafts of golden light all around. */
export function ncatg() {
  const R = rng(90910);
  const X = 112, Y = 92, s = 1.0;
  const c = feline({ len: 54, leg: 21, depth: 18, hump: 0.08, tuck: 0.5, w: 5.4, ang: [-14, 14, 16, -10], neck: [15, -9], nw: 0.95, head: CAT, hr: 2, hs: 1.2, eyeAt: [10, -3.2],
    tail: [[0, 0, 4], [-6, 8, 3.4], [-8, 20, 2.8], [-6, 32, 2.2], [0, 40, 1.6], [6, 38, 1]] });
  const [ex, ey] = Wp(X, Y, s, c.eye);
  const vines = [24, 58, 150, 186].map((vx, i) => taper([[vx, -4, 1.4], [vx + (i % 2 ? 3 : -3), 30, 1.1], [vx, 58 + i * 6, 0.7]])).join('');
  const bigLeaves = leaf(-4, 30, 30, 0.3, 0.3) + leaf(-4, 60, 26, -0.2, 0.32) + leaf(206, 40, 30, 2.9, 0.3) + leaf(206, 74, 24, 3.4, 0.32) + leaf(-4, 118, 34, -0.4, 0.3) + leaf(206, 120, 32, 3.5, 0.3);
  return svg(defs(vsky([[0, '#0a2a14'], [0.5, '#2a7a34'], [0.85, '#b8d060'], [1, '#f8f0a0']]), '#eaffb0'), [
    rect('url(#sky)'), pool('sun', 120, 0, 100, '#fff8c0', 0.6),
    beam(110, -10, 80, 140, 5, 18, '#fff8c0', 0.2), beam(150, -10, 170, 140, 4, 14, '#fff8c0', 0.18),
    path(leafy(R, 60, 140, 110) + leafy(R, 170, 140, 120), '#245a24', 'opacity=".7"'),
    path(vines, '#1a4a1e', 'opacity=".85"'),
    g('filter="url(#rim)"', [
      path(`M-6 ${Y + 1}Q60 ${Y - 2} 120 ${Y}Q170 ${Y + 1} 206 ${Y - 2}V${Y + 7}Q150 ${Y + 10} 100 ${Y + 9}Q50 ${Y + 11} -6 ${Y + 12}Z`, SIL),
      path(`M40 ${Y + 8}Q30 ${Y + 30} 32 146H50Q46 ${Y + 30} 58 ${Y + 8}ZM150 ${Y + 6}Q160 ${Y + 18} 176 ${Y + 22}L178 ${Y + 18}Q164 ${Y + 14} 160 ${Y + 6}Z`, SIL),
      place(X, Y, s, [`<g fill="${SIL}">${c.svg}</g>`]),
      path(bigLeaves, SIL),
    ]),
    glowEye(ex, ey, 0.6, '#e8ff60'),
    sparkles(R, 6, 20, 10, 190, 80, '#fffff0', 1.8), specks(R, 50, 0, 0, 200, 140, '#f0ffc0', 0.3, 1.1),
  ]);
}

/** Multicolor Cat: a lynx-eared cat-folk blademaster lunges forward with a curved saber raised in each hand on a ridge where a golden sunlit plain meets a green forest, her long tail streaming behind. */
export function ncatm() {
  const R = rng(90911);
  const h = 74, u0 = h / 7.5;
  const { b, body, legs } = posed({ x: 96, gy: 122, h, drop: u0 * 0.6, build: 0.95, head: '', armL: [-0.5, 1.2, -1.8, 1.3], armR: [1.0, -0.8, 1.8, -2.0] },
    [[1, 2.0, 0.9, 2.6, 1], [-1, -1.5, 1.6, -3.1, -1]]);
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, x = b.head[0];
  const sab = (p, deg, len) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, Q = (t, o) => P(p[0] + c * t + nx * o, p[1] + s * t + ny * o); return `M${Q(-2, -1)}L${Q(-2, 1)}L${Q(0, 1.2)}Q${Q(len * 0.6, 1.6)} ${Q(len, -2.6)}Q${Q(len * 0.6, -0.6)} ${Q(0, -1.2)}Z` + `M${Q(0.6, -3)}L${Q(1.6, -3)}L${Q(1.6, 3)}L${Q(0.6, 3)}Z`; };
  const tail = taper([[x - u * 0.5, b.hipY, u * 0.55], [x - u * 1.6, b.hipY - u * 0.2, u * 0.45], [x - u * 2.4, b.hipY - u * 1.3, u * 0.38], [x - u * 2.6, b.hipY - u * 2.6, u * 0.28], [x - u * 2.0, b.hipY - u * 3.4, u * 0.16]]);
  const sash = `M${P(x - u * 0.85, b.waistY - u * 0.3)}L${P(x + u * 0.85, b.waistY - u * 0.3)}L${P(x + u * 0.8, b.waistY + u * 0.2)}L${P(x - u * 0.8, b.waistY + u * 0.2)}Z` + taper([[x - u * 0.6, b.waistY, u * 0.4], [x - u * 1.6, b.waistY + u * 0.8, u * 0.35], [x - u * 2.4, b.waistY + u * 0.6, u * 0.1]]);
  const e = hp(b, 4.6, -3, 1, 1.4);
  return svg(defs(hsky([[0, '#f8e0a0'], [0.35, '#e0b860'], [0.6, '#7aa84a'], [1, '#1e5a2a']]), '#fff4c8'), [
    rect('url(#sky)'), pool('sun', 26, 40, 80, '#fffbe0', 0.9), rays(26, 40, 10, 120, 24, '#fff6d0', 1.2, 0.35),
    path('M-6 100Q30 94 70 98T130 96V146H-6Z', '#e0b46a', 'opacity=".9"'), path(banner(40, 98, 16, 6), '#9a7040', 'opacity=".8"'),
    path(leafy(R, 160, 104, 80) + leafy(R, 194, 108, 92) + leafy(R, 130, 100, 50), '#1a4a1c', 'opacity=".9"'),
    beam(170, -10, 150, 120, 4, 12, '#f8ffc0', 0.2),
    path('M-6 112Q60 106 120 110T206 108V146H-6Z', '#6a6a30', 'opacity=".7"'),
    g('filter="url(#rim)"', [
      path('M-6 146V122Q50 118 100 120Q150 118 206 122V146Z', SIL),
      path(tail, SIL), body, headAt(b, LYNX, 1, 1.4), legs, path(sash, SIL), path(sab(b.hands.R, -125, 26) + sab(b.hands.L, -12, 22), SIL),
    ]),
    glowEye(e[0], e[1], 0.55, '#d8ff60'),
    sparkles(R, 5, 6, 10, 80, 70, '#ffffff', 1.8), specks(R, 40, 0, 10, 200, 116, '#fff8d0', 0.3, 1.0),
  ]);
}
