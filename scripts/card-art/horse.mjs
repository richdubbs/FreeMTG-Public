// Galloping warhorse in side view, with an optional helmeted rider astride.
import { smooth, solid, r1 } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { SIL, stroke } from './spellkit.mjs';

/* Local frame: facing right, y = 0 is the ground line, 1 unit ~ 1/60 of the horse's height to the ears. */

const rad = (deg) => (deg * Math.PI) / 180;
const dot = (x, y, r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0Z`;

/** A solid hoof hanging from the coronet (x, y), pointing along angle a (degrees, 90 = straight down). */
const hoof = (x, y, a) => {
  const ux = Math.cos(rad(a)), uy = Math.sin(rad(a)), px = -uy, py = ux;
  const P = (along, side) => `${r1(x + ux * along + px * side)} ${r1(y + uy * along + py * side)}`;
  return `M${P(0, -1.5)}L${P(0, 1.5)}L${P(3.2, 2.3)}L${P(3.3, -2)}Z`;
};

/** One leg: upper (forearm/gaskin), joint (knee/hock), cannon, fetlock, pastern, hoof. pts = [top, joint, fetlock, coronet]. */
const leg = ([top, joint, fet, cor], wTop, hind) => {
  const [tx, ty] = top, [jx, jy] = joint, [fx, fy] = fet, [cx, cy] = cor;
  const mid = [(tx + jx) / 2, (ty + jy) / 2];
  const upper = taper([[tx, ty, wTop], [mid[0], mid[1], wTop * 0.72], [jx, jy, 3.2]]);
  const cannon = taper([[jx, jy, 3.0], [(jx + fx) / 2, (jy + fy) / 2, 2.1], [fx, fy, 2.3]]);
  const pastern = taper([[fx, fy, 2.6], [cx, cy, 2.0]]);
  const a = (Math.atan2(cy - fy, cx - fx) * 180) / Math.PI;
  /* point of hock: a small backward spur on hind legs */
  const spur = hind ? `M${r1(jx - 0.4)} ${r1(jy - 2)}L${r1(jx - 3.2)} ${r1(jy - 0.4)}L${r1(jx - 0.2)} ${r1(jy + 1.6)}Z` : '';
  return upper + dot(jx, jy, hind ? 1.9 : 1.8) + cannon + dot(fx, fy, 1.55) + pastern + hoof(cx, cy, a) + spur;
};

/* ----------------------------------------------------------------- horse parts */

const BODY = smooth([
  [-20, -39.6], [-28, -36], [-31.6, -29], [-29.4, -22.6], [-22, -19.6], [-12, -20.6], [2, -18.6], [13, -19.6], [21, -22], [26.6, -27.4], [27.4, -33], [22, -38.4], [12, -41.6], [1, -39], [-10, -39.8],
]);
const NECK = smooth([
  [9, -41], [15, -47.6], [22, -54], [29, -59], [34.6, -59.6], [37.4, -54.6], [36, -48.6], [32, -41], [28.6, -31], [21, -29], [14, -35],
]);
const HEAD = smooth([
  [30.4, -60.6], [35, -61.8], [40, -57.4], [45, -51.4], [49.4, -46.6], [51, -43.4, 0], [50, -40.6], [47, -39.6], [44.6, -40.6], [42, -41.8], [38, -44.2], [34.6, -45.6], [32.6, -49.6], [31.6, -54],
]);
const EARS = 'M31 -60L29.6 -66.8L34 -61.6ZM33.4 -61.2L33.4 -67.6L36.6 -62Z';
const MANE = [[9.6, -41.6], [13.6, -46.4], [18, -50.6], [22.4, -54.4], [26.6, -57.8]].map(([x, y], i) => taper([[x + 2.6, y + 0.6, 4.2], [x - 3.4, y - 2.6 - i * 0.3, 2.8], [x - 9, y - 1.2 - i * 0.6, 0.6]])).join('') + taper([[31.6, -60, 2.6], [34.6, -58.6, 1.8], [36.2, -56, 0.6]]);
const TAIL = taper([[-27, -35, 6.6], [-34, -38.6, 5.6], [-42, -38.4, 4.6], [-49, -35.4, 3], [-55, -33, 1]]) + taper([[-28, -33, 4.4], [-37, -33.6, 3.8], [-45, -30, 2.4], [-50, -25.6, 0.8]]);

/* Classic gallop: near fore reaching forward, far fore folded; near hind pushing off behind, far hind reaching under. */
const LEGS =
  leg([[20.6, -26], [31, -17.6], [41.4, -14.4], [44.6, -11.8]], 9.6, false) +
  leg([[15, -24], [22, -12.4], [16.6, -6], [13.2, -4.2]], 8.6, false) +
  leg([[-22.6, -23.6], [-31.4, -13.2], [-40.6, -4.4], [-44, -2.2]], 12, true) +
  leg([[-14.6, -23], [-18.8, -11.4], [-10.6, -3.8], [-7.2, -2]], 10.6, true);
const THIGH = smooth([[-30, -35], [-16, -38], [-10, -29], [-11, -22], [-17, -18.4], [-26, -18.6], [-31.4, -25]]);
const SHOULDER = smooth([[13, -37], [24, -33], [24, -22], [17, -19.6], [12, -26]]);

/* ----------------------------------------------------------------- rider */

/** Rider astride: hip sits on the back at (0,-35). arm = [elbowDX, elbowDY, handDX, handDY] from the shoulder (units, -y is up). */
const riderParts = (lean, arm) => {
  const hip = [1, -41], sh = [hip[0] + lean * 5, -58];
  const head = [sh[0] + 1.4 + lean * 1.2, sh[1] - 6.2];
  const torso = smooth([[hip[0] - 5, hip[1] + 1.4], [hip[0] - 5.2, hip[1] - 6], [sh[0] - 5, sh[1] + 2.4], [sh[0] - 3.6, sh[1] - 1.6], [sh[0] + 3.4, sh[1] - 1.8], [sh[0] + 5.4, sh[1] + 2.6], [hip[0] + 5.6, hip[1] - 5], [hip[0] + 4.8, hip[1] + 1.4]]);
  const neck = taper([[sh[0] + 0.3, sh[1] + 0.6, 3.8], [head[0] - 0.2, head[1] + 2.4, 3]]);
  const skull = dot(head[0], head[1], 3.3);
  const [qx, qy] = head;
  const helm = `M${r1(qx - 3.8)} ${r1(qy + 1.8)}V${r1(qy - 1)}Q${r1(qx - 3.6)} ${r1(qy - 5)} ${r1(qx)} ${r1(qy - 5.2)}Q${r1(qx + 3.8)} ${r1(qy - 5)} ${r1(qx + 3.9)} ${r1(qy - 1)}L${r1(qx + 4.8)} ${r1(qy + 0.4)}L${r1(qx + 4)} ${r1(qy + 3.2)}L${r1(qx + 2.6)} ${r1(qy + 3.4)}L${r1(qx + 2.6)} ${r1(qy + 0.6)}L${r1(qx - 1)} ${r1(qy + 0.6)}L${r1(qx - 1)} ${r1(qy + 2.6)}Z` +
    `M${r1(qx - 1.1)} ${r1(qy - 4.9)}L${r1(qx + 0.2)} ${r1(qy - 8.6)}L${r1(qx + 1.2)} ${r1(qy - 4.9)}Z` + taper([[qx - 1.6, qy - 4.4, 2.6], [qx - 5.2, qy - 3.4, 2.2], [qx - 7.8, qy - 0.4, 1.2], [qx - 8.6, qy + 2.6, 0.3]]);
  /* near leg: thigh along the flank to the knee, shin down past the belly, boot in a stirrup */
  const knee = [12, -33.4], ankle = [9.6, -15.4];
  const thigh = taper([[hip[0] - 0.6, hip[1] + 0.4, 7.4], [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2, 6], [knee[0], knee[1], 4.8]]);
  const shin = taper([[knee[0], knee[1], 4.6], [(knee[0] + ankle[0]) / 2 + 0.6, (knee[1] + ankle[1]) / 2, 3.8], [ankle[0], ankle[1], 3]]);
  const boot = `M${r1(ankle[0] - 1.9)} ${r1(ankle[1] - 1.6)}L${r1(ankle[0] + 1.7)} ${r1(ankle[1] - 1.6)}L${r1(ankle[0] + 2.3)} ${r1(ankle[1] + 0.4)}L${r1(ankle[0] + 6)} ${r1(ankle[1] + 1)}L${r1(ankle[0] + 6)} ${r1(ankle[1] + 2.8)}L${r1(ankle[0] - 2.3)} ${r1(ankle[1] + 2.8)}Z`;
  /* rein arm: forward and down to the reins above the withers */
  const rh = [sh[0] + 13, sh[1] + 10];
  const rein = taper([[sh[0] + 2, sh[1] + 1.6, 3.6], [sh[0] + 7, sh[1] + 8, 3], [rh[0], rh[1], 2.4]]) + dot(rh[0], rh[1], 1.7);
  const reins = `M${r1(rh[0])} ${r1(rh[1] - 0.5)}L46 -43L46.4 -41.8L${r1(rh[0])} ${r1(rh[1] + 0.7)}Z`;
  const [ex, ey, hx, hy] = arm, el = [sh[0] + ex, sh[1] + ey], hand = [sh[0] + hx, sh[1] + hy];
  const free = taper([[sh[0] - 0.6, sh[1] + 0.4, 4], [el[0], el[1], 3.2], [hand[0], hand[1], 2.6]]) + dot(hand[0], hand[1], 2);
  const cape = smooth([[sh[0] - 3, sh[1] - 0.6], [sh[0] - 10, sh[1] + 0.2], [sh[0] - 18, sh[1] + 3.6], [sh[0] - 26, sh[1] + 3.6, 0], [sh[0] - 20, sh[1] + 9], [sh[0] - 25, sh[1] + 13.4, 0], [sh[0] - 14, sh[1] + 13.4], [hip[0] - 4, hip[1] - 2]]);
  const legLine = `M${r1(hip[0] + 3.4)} ${r1(hip[1] - 3)}L${r1(knee[0] + 2.4)} ${r1(knee[1] - 1.6)}Q${r1(knee[0] + 3)} ${r1(knee[1] + 1.4)} ${r1(knee[0] + 1.8)} ${r1(knee[1] + 3.2)}L${r1(ankle[0] + 1.5)} ${r1(ankle[1] - 1.8)}` +
    `M${r1(hip[0] - 3.4)} ${r1(hip[1] + 3.6)}Q${r1(knee[0] - 4.4)} ${r1(knee[1] + 1)} ${r1(knee[0] - 2.6)} ${r1(knee[1] + 2.8)}L${r1(ankle[0] - 1.9)} ${r1(ankle[1] - 1.6)}`;
  const stirrup = `M${r1(ankle[0] - 0.6)} ${r1(ankle[1] - 4.4)}L${r1(ankle[0] - 0.6)} ${r1(ankle[1] + 3)}H${r1(ankle[0] + 3.8)}`;
  return { d: cape + torso + neck + skull + helm + thigh + shin + boot + rein + reins + free, hand, legLine, stirrup, head };
};

/**
 * horseRider(x, y, s, opts) -> { svg, d, detail, hand, head }
 * x, y: ground point under the girth; s: scale (s = 1 is about 62 units tall with rider ~ 80).
 * opts.flip: face left. opts.rider: seat a helmeted rider. opts.arm: free arm [elbowDX, elbowDY, handDX, handDY] from the shoulder
 * (default raised high and forward). opts.lean: rider lean forward 0..1. opts.fill: silhouette colour. opts.edge: colour of the
 * fine leg outline (detail).
 * svg goes inside the rim-filter group; detail (outline of the rider's leg, stirrup) goes after it; hand and head are canvas points.
 */
export const horseRider = (x, y, s = 1, opts = {}) => {
  const f = opts.flip ? -1 : 1, fill = opts.fill ?? SIL, edge = opts.edge ?? '#ffe8c0';
  let d = TAIL + LEGS + BODY + THIGH + SHOULDER + NECK + HEAD + EARS + MANE;
  let hand = null, head = null, detail = '';
  const T = `translate(${r1(x)} ${r1(y)}) scale(${r1(s * f * 1000) / 1000} ${r1(s * 1000) / 1000})`;
  const toW = ([px, py]) => [r1(x + px * s * f), r1(y + py * s)];
  if (opts.rider) {
    const r = riderParts(opts.lean ?? 0.4, opts.arm ?? [4, -8, 7, -17]);
    d += r.d;
    hand = toW(r.hand);
    head = toW(r.head);
    detail = `<g transform="${T}">${stroke(r.legLine, 0.55, edge, 'opacity=".75"')}${stroke(r.stirrup, 0.7, edge, 'opacity=".8"')}</g>`;
  }
  const marks = `<g transform="${T}">${stroke('M48.4 -43.6q1.2 -.6 1.6 .6', 0.5, edge, 'opacity=".6"')}${stroke('M38.6 -55.4l1.8 .4', 0.6, edge, 'opacity=".55"')}</g>`;
  return { svg: `<g transform="${T}">${solid(d, fill)}</g>`, d, detail: detail + marks, hand, head };
};
