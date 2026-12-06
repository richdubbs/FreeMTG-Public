// Jointed bodies for the card pictures: tapered limbs, four-legged and two-legged figures, and heads by kind.
// Everything faces right; mirror with a transform to face left.
import { r1, smooth } from './kit.mjs';

/** A tapered limb along points [x, y, width]: a closed outline with round ends. */
export function taper(pts) {
  const n = pts.length;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const [x, y, w] = pts[i];
    L.push([x - ty * w / 2, y + tx * w / 2]);
    R.push([x + ty * w / 2, y - tx * w / 2]);
  }
  const [ex, ey, ew] = pts[n - 1], [sx, sy, sw] = pts[0];
  const e = pts[n - 1], e0 = pts[n - 2];
  const ed = Math.hypot(e[0] - e0[0], e[1] - e0[1]) || 1;
  const s1 = pts[1];
  const sd = Math.hypot(s1[0] - sx, s1[1] - sy) || 1;
  const endCap = [ex + ((e[0] - e0[0]) / ed) * ew * 0.45, ey + ((e[1] - e0[1]) / ed) * ew * 0.45];
  const startCap = [sx - ((s1[0] - sx) / sd) * sw * 0.45, sy - ((s1[1] - sy) / sd) * sw * 0.45];
  return smooth([...L, endCap, ...R.reverse(), startCap]);
}

/** Place a path drawn around (0,0) at (x, y), rotated (degrees) and scaled; returns a <g> wrapper string. */
export const place = (d, fill, x, y, rot = 0, s = 1, extra = '') => `<path d="${d}" fill="${fill}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${s})" ${extra}/>`;

/* ------------------------------------------------------------------ heads (facing right, origin = where the neck joins) */

export const HEADS = {
  canine: ({ muzzle = 1, ear = 1, open = 0 } = {}) =>
    smooth([[-2, 4], [-3.5, -2], [-1.5, -6], [-0.5, -7], [1.5, -7 - 6 * ear, 0], [4.5, -7], [6.5, -7.2], [8.5, -7 - 5.5 * ear, 0], [10, -5.5], [12.5, -4], [15 + 4.5 * muzzle, -3], [17.5 + 4.5 * muzzle, -2], [18.3 + 4.5 * muzzle, 0, 0], [17 + 4.5 * muzzle, 1.4], [13 + 3 * muzzle, 2 + open * 2.5], [16.5 + 4 * muzzle, 3 + open * 5.5, 0], [10.5, 5.5 + open * 2], [4, 7.5]]),
  bear: () => smooth([[-2, 6], [-4, -1], [-2.5, -5.5], [-2.5, -9], [0.5, -10.5], [3, -8.5], [6, -8.8], [8.5, -10.2], [11, -8], [12.5, -5.5], [16, -4.2], [19.5, -3.5], [21, -1.6, 0], [20, 1.4], [15, 3.2], [10, 6], [4, 8]]),
  feline: ({ ear = 1 } = {}) => smooth([[-2, 3], [-3, -2], [0, -6], [1, -8 - 5 * ear, 0], [5, -7], [9, -8 - 5 * ear, 0], [11, -5], [14, -2], [16, 0, 0], [14, 2.5], [9, 5], [3, 6]]),
  deer: () => smooth([[-2, 4], [-2.5, -3], [0, -6], [-6, -9, 0], [-1, -5.5], [3, -6.5], [8, -5], [13, -3], [16, -1.5], [17, 0.8, 0], [15, 2.6], [9, 3.4], [3, 5.5]]),
  boar: () => smooth([[-2, 5], [-3, -3], [0, -7], [2, -11, 0], [5, -7], [12, -5], [20, -2], [23, -1, 0], [23, 2, 0], [19, 3], [16, 6], [17, 1, 0], [13, 6], [5, 8]]),
  reptile: ({ horn = 1, open = 0 } = {}) =>
    smooth([[-2, 4], [-3, -3], [1, -6], [-6 - 8 * horn, -12 - 4 * horn, 0], [5, -7], [12, -6], [22, -3], [26, -1, 0], [20, 0.5], [12, 1.5 + open * 2], [24, 2 + open * 7, 0], [14, 5 + open * 4], [6, 6]]),
  bird: ({ hook = 1 } = {}) => smooth([[-2, 3], [-2, -3], [2, -6], [7, -6], [10, -4], [16, -2.5], [20 + 2 * hook, 0.5 + 2.5 * hook, 0], [15, 1], [11, 3], [4, 5]]),
  bull: () => smooth([[-2, 4], [-3, -3], [1, -7], [-4, -16, 0], [5, -9], [9, -8], [14, -5], [19, -2], [21, 1, 0], [20, 4], [14, 6], [6, 7]]),
  serpent: ({ open = 0 } = {}) => smooth([[-2, 3], [-2, -2], [3, -5], [12, -5], [20, -2], [22, 0, 0], [15, 0.5], [21, 1 + open * 5, 0], [12, 3 + open * 2], [3, 4]]),
};

/* ------------------------------------------------------------------ four-legged body */

/**
 * A four-legged creature standing on `ground`, its body centered at x.
 * o: { x, ground, len (shoulder to hip), leg (leg length), girth (body depth), neck: [dx, dy] from shoulder to head, head (path), headRot, headS,
 *      tail: [[dx,dy,w]...] from the hip, feet: 'paw'|'hoof'|'claw', stride (-1..1), thick (leg thickness), hump, tuck }
 * Returns { far, near, eye: [x, y] }: far legs (draw darker, behind) and the body with near legs.
 */
export function quadruped(o) {
  const { x, ground, len = 50, leg = 28, girth = 22, thick = 1, stride = 0.4, hump = 0, tuck = 0.3, feet = 'paw' } = o;
  const top = ground - leg - girth;
  const tilt = o.tilt ?? 0; // degrees: positive drops the chest (stalking), negative lifts it (rearing)
  const S = [x + len / 2, top + girth * 0.35 + Math.sin((tilt * Math.PI) / 180) * len]; // shoulder
  const Hp = [x - len / 2, top + girth * 0.4]; // hip
  const t = thick * girth * 0.32;
  const footW = t * 0.95;
  const rot = (p, c, ang) => { const r = (ang * Math.PI) / 180, dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * Math.cos(r) - dy * Math.sin(r), c[1] + dx * Math.sin(r) + dy * Math.cos(r), p[2]]; };
  const limb = (pts, pivot, ang) => { const q = pts.map((p) => rot(p, pivot, ang)); return { d: taper(q), at: q[q.length - 1] }; };
  const front = (dx, k, lifted) => { const c = [S[0] + dx, S[1]]; const sg = S[1] - (top + girth * 0.35); const L = ground - S[1];
    if (lifted) return limb([
      [S[0] + dx - 2, S[1] - 4, t * 1.7],
      [S[0] + dx - 4, S[1] + L * 0.42, t * 0.95],
      [S[0] + dx + 3, S[1] + L * 0.6, t * 0.62],
      [S[0] + dx + 1, S[1] + L * 0.74, footW * 0.8],
    ], c, -k * 22);
    return limb([
    [S[0] + dx - 2, S[1] - 4, t * 1.7],
    [S[0] + dx - 3, S[1] + L * 0.48, t * 0.95],
    [S[0] + dx, S[1] + L * 0.8, t * 0.62],
    [S[0] + dx + 1, ground - 1, footW * 0.8],
  ], c, -k * 22); };
  const hind = (dx, k) => { const c = [Hp[0] + dx, Hp[1]]; return limb([
    [Hp[0] + dx + 1, Hp[1] - 5, t * 2.5],
    [Hp[0] + dx + 7, ground - leg * 0.62, t * 1.15],
    [Hp[0] + dx - 4, ground - leg * 0.32, t * 0.55],
    [Hp[0] + dx - 1, ground - 1, footW * 0.8],
  ], c, -k * 18); };
  const foot = (p) => {
    const fx = p[0], gy = p[1] + 1; 
    if (feet === 'hoof') return `M${r1(fx - footW * 0.55)} ${r1(gy - 2.6)}h${r1(footW * 1.2)}l1 2.8h${r1(-footW * 1.2 - 2)}Z`;
    const claws = feet === 'claw' ? [0, 1, 2].map((i) => `M${r1(fx + footW * 0.5)} ${r1(gy - 1.6 + i * 0.7)}l${r1(footW * 0.7)} 0.8l${r1(-footW * 0.7)} 0.5Z`).join('') : '';
    return `M${r1(fx - footW * 0.7)} ${r1(gy)}c0-${r1(footW * 0.9)} ${r1(footW * 1.9)}-${r1(footW)} ${r1(footW * 2)} 0Z${claws}`;
  };
  const kF = -stride, kH = stride;
  const P = (...ds) => ds.filter(Boolean).map((d) => `<path d="${d}"/>`).join('');
  const fF = front(6, -kF), fH = hind(7, -kH), nF = front(0, kF, o.lift), nH = hind(0, kH);
  const far = P(fF.d, fH.d, foot(fF.at), foot(fH.at));
  const body = smooth([
    [Hp[0] - girth * 0.32, top + girth * 0.3], // rump
    [Hp[0], top - girth * 0.02],
    [x, top + girth * (0.05 - hump * 0.25)],
    [S[0] - girth * 0.05, S[1] - girth * (0.43 + hump * 0.4)], // withers
    [S[0] + girth * 0.38, S[1] - girth * 0.05], // chest front
    [S[0] + girth * 0.2, S[1] + girth * (0.6 + (o.chest ?? 0) * 0.2)], // chest bottom
    [x + len * 0.05, top + girth * (1 - tuck * 0.35)], // belly
    [Hp[0] + girth * 0.1, top + girth * (0.74 - tuck * 0.1)],
    [Hp[0] - girth * 0.3, top + girth * 0.6],
  ]);
  const [ndx, ndy] = o.neck ?? [girth * 0.5, -girth * 0.6];
  const N0 = [S[0] + girth * 0.05, S[1] - girth * 0.15];
  const N1 = [S[0] + ndx, S[1] - girth * 0.35 + ndy];
  const nk = o.neckW ?? 1;
  const neck = taper([[N0[0] - 2, N0[1] + 4, girth * 0.78 * nk], [(N0[0] + N1[0]) / 2 + 1, (N0[1] + N1[1]) / 2, girth * 0.55 * nk], [N1[0], N1[1], girth * 0.4 * nk]]);
  const tail = o.tail ? taper(o.tail.map(([dx, dy, w]) => [Hp[0] - girth * 0.28 + dx, top + girth * 0.28 + dy, w])) : '';
  const hs = o.headS ?? girth / 14;
  const head = o.head ? `<path d="${o.head}" transform="translate(${r1(N1[0])} ${r1(N1[1])}) rotate(${o.headRot ?? 0}) scale(${r1(hs)})"/>` : '';
  const near = P(tail, body, neck, nF.d, nH.d, foot(nF.at), foot(nH.at)) + head;
  const a = ((o.headRot ?? 0) * Math.PI) / 180, ex = o.eyeAt ?? [10, -3];
  const eye = [N1[0] + (ex[0] * Math.cos(a) - ex[1] * Math.sin(a)) * hs, N1[1] + (ex[0] * Math.sin(a) + ex[1] * Math.cos(a)) * hs];
  return { far, near, eye, shoulder: S, hip: Hp, top, neckEnd: N1 };
}

/* ------------------------------------------------------------------ two-legged figure */

/**
 * A standing humanoid, feet on `ground`, centered at x, height h (feet to crown).
 * o: { x, ground, h, build (0.8 slim .. 1.4 hulking), armL / armR: [elbow dx, dy, hand dx, dy] relative to the shoulder (in head units),
 *      stance (leg spread), robe (0..1 hides the legs under a robe), head: path (unit head around 0,0, about 2 wide), cloak }
 * Returns { far, near, hands: {L, R}, head: [x, y], unit }.
 */
export function biped(o) {
  const { x, ground, h, build = 1, stance = 0.6, robe = 0 } = o;
  const u = h / 7.5; // head units
  const crown = ground - h;
  const neckY = crown + u * 1.05;
  const shY = crown + u * 1.5;
  const sw = u * 1.15 * build; // half shoulder width
  const waistY = crown + u * 3.6;
  const hipY = crown + u * 4.1;
  const hw = u * 0.75 * build;
  const torso = smooth([
    [x - u * 0.28, neckY], [x - sw * 0.7, shY - u * 0.12], [x - sw, shY + u * 0.15], [x - sw * 0.9, shY + u * 0.9], [x - hw * 0.85, waistY], [x - hw, hipY + u * 0.3],
    [x + hw, hipY + u * 0.3], [x + hw * 0.85, waistY], [x + sw * 0.9, shY + u * 0.9], [x + sw, shY + u * 0.15], [x + sw * 0.7, shY - u * 0.12], [x + u * 0.28, neckY],
  ]);
  const lw = u * 0.5 * build;
  const leg = (s, bend) => taper([
    [x + s * hw * 0.5, hipY, lw * 1.25],
    [x + s * (hw * 0.5 + stance * u * 0.6) + bend * u * 0.3, crown + u * 5.8, lw * 0.85],
    [x + s * (hw * 0.5 + stance * u * 1.2), ground - u * 0.25, lw * 0.6],
  ]);
  const boot = (s) => { const fx = x + s * (hw * 0.5 + stance * u * 1.2); return smooth([[fx - lw * 0.55, ground - u * 0.55], [fx + lw * 0.55, ground - u * 0.55], [fx + s * lw * 1.3, ground - u * 0.15], [fx + s * lw * 1.25, ground, 0], [fx - s * lw * 0.75, ground, 0]]); };
  const aw = u * 0.42 * build;
  const arm = (s, spec) => {
    const [ex, ey, hx, hy] = spec ?? [0.25, 1.4, 0.35, 2.7];
    const S0 = [x + s * sw * 0.92, shY + u * 0.25];
    const E = [S0[0] + s * ex * u, S0[1] + ey * u];
    const Hh = [S0[0] + s * hx * u, S0[1] + hy * u];
    return { d: taper([[S0[0], S0[1], aw * 1.5], [E[0], E[1], aw * 1.0], [Hh[0], Hh[1], aw * 0.75]]) + '|' + `M${r1(Hh[0] - aw * 0.55)} ${r1(Hh[1])}a${r1(aw * 0.55)} ${r1(aw * 0.62)} 0 1 0 ${r1(aw * 1.1)} 0a${r1(aw * 0.55)} ${r1(aw * 0.62)} 0 1 0 ${r1(-aw * 1.1)} 0Z`, hand: Hh, shoulder: S0, elbow: E };
  };
  const A = arm(-1, o.armL), B = arm(1, o.armR);
  const neck = taper([[x, crown + u * 0.75, u * 0.42], [x, shY - u * 0.05, u * 0.62]]);
  const headD = o.head ?? smooth([[0, -1.05], [0.62, -0.88], [0.82, -0.25], [0.7, 0.35], [0.38, 0.85], [0, 1.0], [-0.38, 0.85], [-0.7, 0.35], [-0.82, -0.25], [-0.62, -0.88]]);
  const head = `<path d="${headD}" transform="translate(${r1(x)} ${r1(crown + u * 0.5)}) scale(${r1(u * 0.46)} ${r1(u * 0.5)})"/>`;
  const robeD = robe ? smooth([[x - hw * 0.95, waistY], [x - hw * (1.2 + robe * 0.6), ground - u * 0.1], [x, ground + u * 0.05], [x + hw * (1.2 + robe * 0.6), ground - u * 0.1], [x + hw * 0.95, waistY]]) : '';
    return {
    far: (o.farArm === 'L' ? A.d : o.farArm === 'R' ? B.d : '').split('|').filter(Boolean).map((d) => `<path d="${d}"/>`).join(''),
    near: [robe ? robeD : '', robe ? '' : leg(-1, -1), robe ? '' : leg(1, 1), robe ? '' : boot(-1), robe ? '' : boot(1), torso, neck, ...(o.farArm === 'L' ? [] : A.d.split('|')), ...(o.farArm === 'R' ? [] : B.d.split('|'))].filter(Boolean).map((d) => `<path d="${d}"/>`).join('') + head,
    hands: { L: A.hand, R: B.hand },
    elbows: { L: A.elbow, R: B.elbow },
    head: [x, crown + u * 0.5],
    ground,
    unit: u,
    shoulderY: shY,
    hipY,
    waistY,
  };
}
