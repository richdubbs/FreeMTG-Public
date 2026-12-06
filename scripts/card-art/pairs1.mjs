// Two-color creatures, part 1: white-blue and blue-black. Each scene mixes both colors' places and light.
import { svg, lin, rad, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, shadow, eye, sparkle, moon, blobPath, grip, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { blade } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
export const cloud = (cx, cy, s) => [blobPath(cx, cy, s * 0.5), blobPath(cx - s * 0.6, cy + s * 0.12, s * 0.38), blobPath(cx + s * 0.62, cy + s * 0.14, s * 0.42), blobPath(cx + s * 0.1, cy - s * 0.3, s * 0.38)].join('');
const sea = (R, y, fill, lines = '#9ad0f0') => { let d = ''; for (let i = 0; i < 10; i++) d += `M${r1(between(R, -4, 160))} ${r1(y + 3 + i * 3.4)}h${r1(between(R, 10, 40))}`; return path(`M-6 ${y}H206V146H-6Z`, fill) + `<path d="${d}" stroke="${lines}" stroke-width=".7" opacity=".5"/>`; };
export const featherWing = (x, y, span, up, dir) => {
  const pts = [[x, y - 2], [x + dir * span * 0.2, y - up * 0.7], [x + dir * span * 0.45, y - up], [x + dir * span * 0.75, y - up * 0.95], [x + dir * span, y - up * 0.55]];
  for (let i = 1; i <= 6; i++) { const t = i / 6; const tip = [x + dir * span * (1 - t * 0.72), y - up * 0.55 + t * (up * 0.55 + span * 0.6)]; pts.push([tip[0] - dir * span * 0.1, tip[1] - span * 0.08, 0], [...tip]); }
  pts.push([x + dir * span * 0.16, y + span * 0.16], [x, y + 4]);
  return smooth(pts);
};
const skyWU = () => lin('sky', [[0, '#3a68a8'], [0.55, '#a8c4e0'], [1, '#fff0d4']]);
const skyUB = () => lin('sky', [[0, '#04060e'], [0.55, '#1a1a3e'], [1, '#2a3a5e']]);

export const upperClip = (id, b) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.35 + 10)}"/></clipPath>`;
export const astride = (b, dx = 1) => { const u = b.unit, x = b.head[0], y = b.hipY; return taper([[x, y, u * 0.7], [x + dx * u * 0.8, y + u * 1.0, u * 0.55], [x + dx * u * 0.2, y + u * 2.0, u * 0.4]]); };
export const birdHead = (x, y, s) => smooth([[x - 8 * s, y + 4 * s], [x - 6 * s, y - 4 * s], [x, y - 7 * s], [x + 7 * s, y - 5 * s], [x + 9 * s, y], [x + 2 * s, y + 5 * s], [x - 4 * s, y + 8 * s]]) + `M${r1(x + 6 * s)} ${r1(y - 5 * s)}C${r1(x + 13 * s)} ${r1(y - 5 * s)} ${r1(x + 16 * s)} ${r1(y - 1 * s)} ${r1(x + 14 * s)} ${r1(y + 5 * s)}C${r1(x + 12 * s)} ${r1(y + 2 * s)} ${r1(x + 10 * s)} ${r1(y + 1 * s)} ${r1(x + 7 * s)} ${r1(y + 2 * s)}Z`;
export const tailFan = (x, y, len, n, spread, dir = -1) => Array.from({ length: n }, (_, i) => { const k = i - (n - 1) / 2; return taper([[x, y, 4], [x + dir * len * 0.7, y + k * spread * 0.6, 4.2], [x + dir * len, y + k * spread, 1.5]]); }).join('');

const resample = (pts, n) => { const out = []; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * (pts.length - 1), k = Math.min(Math.floor(t), pts.length - 2), f = t - k; out.push(pts[k].map((v, j) => v + (pts[k + 1][j] - v) * f)); } return out; };
const ribbonFin = (pts, h, waves) => { const S = resample(pts, 40); const side = (sgn, extra) => S.map((p, i) => { const q = S[Math.min(i + 1, S.length - 1)], o = S[Math.max(i - 1, 0)], dx = q[0] - o[0], dy = q[1] - o[1], n = Math.hypot(dx, dy) || 1, nx = dy / n, ny = -dx / n, w = p[2] / 2 + extra(i); return [p[0] + sgn * nx * w, p[1] + sgn * ny * w]; }); const top = side(1, (i) => (i > 3 && i < 37 ? h * (0.6 + 0.4 * Math.sin((i / 39) * Math.PI * waves)) : 0)), base = side(1, () => -0.5).reverse(); return smooth([...top, ...base]); };

export const spreadWing = (x, y, span, up, dir, n = 6) => {
  const W = [x + dir * span * 0.42, y - up], T = [x + dir * span, y - up * 0.75];
  const arm = smooth([[x, y + 3], [x - dir * 2, y - 4], [W[0] - dir * 4, W[1] - 2], [W[0] + dir * 3, W[1] - 1], [T[0], T[1], 0], [W[0] + dir * span * 0.14, W[1] + up * 0.22], [W[0] + dir * 2, W[1] + up * 0.32], [x + dir * span * 0.12, y - up * 0.25], [x + dir * span * 0.06, y + 2]]);
  let f = '';
  for (let i = 0; i < n; i++) { const t = i / (n - 1), P = [W[0] + (T[0] - W[0]) * t, W[1] + (T[1] - W[1]) * t], len = span * (0.32 + 0.16 * t), ang = (dir > 0 ? 0 : Math.PI) + dir * (1.15 - t * 0.85); f += taper([[P[0], P[1] + 1, 4.4], [P[0] + Math.cos(ang) * len * 0.6, P[1] + Math.sin(ang) * len * 0.6, 3.6], [P[0] + Math.cos(ang) * len, P[1] + Math.sin(ang) * len, 0.8]]); }
  for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4, P = [x + (W[0] - x) * t, y + (W[1] - y) * t + up * 0.12], len = span * 0.12; f += taper([[P[0], P[1], 6], [P[0] + dir * len * 0.5, P[1] + len, 1.5]]); }
  return arm + f;
};
export const talon = (x, y, s, dir = 1) => taper([[x, y, 3 * s], [x + dir * 2 * s, y + 5 * s, 2 * s]]) + [-1, 0, 1].map((k) => `M${r1(x + dir * 2 * s + k * 1.6 * s)} ${r1(y + 5 * s)}q${r1(dir * 1.5 * s)} ${r1(2 * s)} ${r1(dir * 0.5 * s)} ${r1(3.5 * s)}l${r1(-dir * 0.6 * s)} ${r1(-1.5 * s)}Z`).join('');

const tatters = (x0, x1, y, depth, n) => { let d = `M${x0} ${y - depth}`; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; d += `L${r1(x)} ${r1(y + (i % 2 ? 0 : -depth * 0.6))}`; } return d + `L${x1} ${y - depth}Z`; };

/* ------------------------------------------------------------------ white-blue */

/** WU 1: a small winged fairy messenger flying with a sealed scroll over a harbor at dawn. */
export function wu1() {
  const R = rng(13001);
  const b = biped({ x: 0, ground: 16, h: 30, build: 0.8, stance: 0.25, armL: [0.1, 0.9, -0.7, 1.4], armR: [0.1, 0.9, -0.7, 1.4] });
  const u = b.unit, [hx, hy] = b.head;
  const wings = [[-1, -40, 10, 4.4, -1], [1, 40, 10, 4.4, -1], [-1, 10, 7, 3, 3], [1, -10, 7, 3, 3]].map(([s, a, rx, ry, dy]) => { const cx = s * (rx * 0.95 + u * 0.3), cy = b.shoulderY + dy; return `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${r1(cx)} ${r1(cy)})"/>`; }).join('');
  const veins = [-1, 1].map((s) => `M${r1(s * u * 0.3)} ${r1(b.shoulderY)}l${r1(s * 14)} ${r1(-10)}M${r1(s * u * 0.3)} ${r1(b.shoulderY + 1)}l${r1(s * 11)} ${r1(6)}`).join('');
  const sy = b.hands.L[1] - 1;
  const ears = [-1, 1].map((s) => `M${r1(s * u * 0.35)} ${r1(hy - u * 0.1)}l${r1(s * 4)} ${r1(-3)}l${r1(-s * 2.5)} 4Z`).join('');
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 100, 60, '#fff4d0', 0.8),
      path(cloud(30, 26, 22) + cloud(170, 20, 26), '#ffffff', 'opacity=".7" filter="url(#soft)"'),
      sea(R, 110, '#2a5a8a'),
      path('M-6 110V96H20L24 90H34V96H60V110ZM10 96V86l4-6 4 6v10Z', '#1a2a40'),
      path('M60 110H116V107H60ZM66 110v6M80 110v6M94 110v6M108 110v6', '#1a2a40', 'stroke="#1a2a40" stroke-width="1.4"'),
      path('M128 112l4-6h26l-4 6zM164 112l3-5h20l-3 5z', '#1a2a40'), path('M138 106V78M148 106V82M174 107V86', 'none', 'stroke="#1a2a40" stroke-width="1.2"'), path('M139 80L150 92H139ZM149 84L158 96H149ZM175 88L184 98H175Z', '#e8eef8', 'opacity=".9"'),
      `<g transform="translate(92 40) rotate(-8) scale(2)">`,
      `<g fill="#f4faff" fill-opacity=".55" stroke="#ffffff" stroke-width=".3">${wings}</g>`, path(veins, 'none', 'stroke="#ffffff" stroke-width=".25" opacity=".8"'),
      g(`filter="url(#rim)" fill="${SIL}"`, [fig(b), path(ears, SIL)]),
      `<rect x="-4" y="${r1(sy - 1.5)}" width="8" height="3" rx="1.4" fill="#f4ecd8"/>`, circ(-4, sy, 1.5, '#e8dcc0'), circ(4, sy, 1.5, '#e8dcc0'), circ(0, sy, 1.1, '#d84a3a'), path(`M0 ${r1(sy + 1)}l-1 4M0 ${r1(sy + 1)}l1.2 3.6`, 'none', 'stroke="#d84a3a" stroke-width=".6"'),
      eye(hx - u * 0.15, hy, 0.4, '#bfe8ff'), eye(hx + u * 0.15, hy, 0.4, '#bfe8ff', -1), '</g>',
      specks(R, 16, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WU 2: a sky knight with a kite shield riding a great hawk, lance raised. */
export function wu2() {
  const R = rng(13002);
  const body = smooth([[80, 84], [96, 75], [124, 68], [142, 70], [150, 78], [144, 90], [124, 97], [102, 95], [86, 90]]);
  const neck = taper([[138, 76, 18], [150, 68, 12]]);
  const tail = Array.from({ length: 7 }, (_, i) => { const k = i - 3; return taper([[84, 86, 6], [68, 86 + k * 2.4, 7], [58, 86 + k * 3.2, 4]]); }).join('');
  const legs = taper([[118, 92, 6], [110, 99, 4]]) + 'M110 99l-6 1 4 2zM108 98l-5 -2 2 4z';
  const b0 = biped({ x: 122, ground: 70, h: 44 });
  const rider = biped({ x: 122, ground: 70 + (72 - b0.hipY), h: 44, build: 1.05, stance: 0.3, armL: [0.5, 1.0, 1.1, 1.4], armR: [0.9, -0.3, 1.3, -1.4] });
  const rh = rider.head, ru = rider.unit, [rx, ry] = rider.hands.R, [lx, ly] = rider.hands.L;
  const helm = `M${r1(rh[0] - ru * 0.6)} ${r1(rh[1] + ru * 0.4)}L${r1(rh[0] - ru * 0.55)} ${r1(rh[1] - ru * 0.5)}L${r1(rh[0])} ${r1(rh[1] - ru * 1.3)}L${r1(rh[0] + ru * 0.55)} ${r1(rh[1] - ru * 0.5)}L${r1(rh[0] + ru * 0.6)} ${r1(rh[1] + ru * 0.4)}Z`;
  const plume = `M${r1(rh[0])} ${r1(rh[1] - ru * 1.2)}c-3 -4 -9 -4 -12 1c4 -2 8 -1 11 2Z`;
  const shield = `M${r1(lx - 6)} ${r1(ly - 7)}h12v6q0 7 -6 11q-6 -4 -6 -11Z`;
  const saddle = `M${r1(rh[0] - 8)} ${r1(rider.hipY + 1)}h16l-2 3h-12Z`;
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0, -1), blur('soft', 1.4), upperClip('upr', rider)],
    [
      rect('url(#sky)'), pool('sun', 50, 40, 60, '#fff4d0', 0.8),
      path(cloud(40, 130, 50) + cloud(160, 136, 54), '#ffffff', 'opacity=".9"'),
      g('filter="url(#rim)"', [solid(spreadWing(114, 76, 72, 56, -1)), path(tail, SIL), path(body, SIL), path(neck, SIL), path(birdHead(156, 66, 1.15), SIL), path(legs, SIL), path(saddle, SIL), `<g clip-path="url(#upr)">${fig(rider)}</g>`, path(astride(rider), SIL), path(helm + plume, SIL), path(shield, SIL), path(`M${r1(rx - 6)} ${r1(ry + 12)}L${r1(rx + 22)} ${r1(ry - 34)}`, 'none', `stroke="${SIL}" stroke-width="1.8" stroke-linecap="round"`), solid(spreadWing(124, 86, 40, 14, -1, 4))]),
      path(`M${r1(rx + 21)} ${r1(ry - 33)}l2 -7 2 6z`, '#f0f8ff'), path(`M${r1(rx + 18)} ${r1(ry - 26)}l6 2-4 4z`, '#2a5aa8'),
      path(`M${r1(lx)} ${r1(ly - 5)}v14M${r1(lx - 4)} ${r1(ly - 1)}h8`, 'none', 'stroke="#c8d8f0" stroke-width="1"'),
      eye(158, 63, 0.9, '#ffe080'),
      specks(R, 16, 0, 0, 200, 110, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** WU 3: a hooded sky mage on a sea cliff (the sample picture's composition, kept). */
export { wu3 } from './other.mjs';

/** WU 4: a hooded lawmage, head bowed, reading a glowing scroll at the foot of a white tower. */
export function wu4() {
  const R = rng(13004);
  const b = biped({ x: 104, ground: 128, h: 70, build: 1.0, robe: 1, armL: [0.4, 1.2, -0.1, 1.9], armR: [0.4, 1.2, -0.1, 1.9] });
  const u = b.unit, hx = b.head[0], hy = b.head[1] + u * 0.25;
  const hood = smooth([[hx - u * 1.0, hy + u * 0.9], [hx - u * 1.15, hy - u * 0.2], [hx - u * 0.8, hy - u * 1.0], [hx - u * 0.2, hy - u * 1.3], [hx + u * 0.6, hy - u * 1.0], [hx + u * 1.05, hy - u * 0.1], [hx + u * 1.0, hy + u * 0.9]]);
  const sleeves = [-1, 1].map((s) => { const [x, y] = b.hands[s < 0 ? 'L' : 'R'], [ex, ey] = b.elbows[s < 0 ? 'L' : 'R']; return smooth([[ex - s * u * 0.3, ey - u * 0.5], [x + s * u * 0.1, y - u * 0.5], [x + s * u * 0.9, y + u * 0.9, 0], [x - s * u * 0.2, y + u * 0.5], [ex + s * u * 0.6, ey + u * 0.4]]); }).join('');
  const sx = (b.hands.L[0] + b.hands.R[0]) / 2, sy = b.hands.R[1] - 3, sw = u * 2.3;
  const tower = 'M138 128V30H140V24H146V30H152V24H158V30H164V24H170V30H172V128Z';
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0.6, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 60, 50, 70, '#fff4d0', 0.7),
      path(tower, '#e8e8f0'), path('M155 48v8M155 78v8', 'none', 'stroke="#3a4a6a" stroke-width="2.4"'), path('M147 128v-16a8 8 0 0 1 16 0v16Z', '#3a4a6a'), path('M134 128h42v-3h-42zM130 131h50v-3h-50z', '#c8ccd8'),
      path('M155 24V8', 'none', 'stroke="#3a4a6a" stroke-width="1"'), path('M155 8h14l-4 4 4 4h-14z', '#2a5aa8'),
      path('M-6 128H206V146H-6Z', '#6a7a8a'),
      shadow(104, 129, 34), pool('sc', sx, sy - 8, 30, '#d8f4ff', 0.75),
      g('filter="url(#rim)"', [fig(b), path(sleeves, SIL), path(hood, SIL), `<rect x="${r1(b.head[0] - u * 1.6)}" y="${r1(b.hipY - u * 0.4)}" width="${r1(u * 0.8)}" height="${r1(u * 1.1)}" rx=".8" fill="${SIL}"/>`]),
      path(`M${r1(hx - u * 0.75)} ${r1(hy + u * 0.8)}Q${r1(hx)} ${r1(hy - u * 0.3)} ${r1(hx + u * 0.75)} ${r1(hy + u * 0.8)}`, '#bfe8ff', 'opacity=".35"'),
      `<rect x="${r1(sx - sw / 2)}" y="${r1(sy - 5)}" width="${r1(sw)}" height="12" rx="1" fill="#fff8e0"/>`,
      circ(sx - sw / 2, sy + 1, 2.2, '#e8dcc0'), circ(sx + sw / 2, sy + 1, 2.2, '#e8dcc0'),
      path(`M${r1(sx - sw / 2 - 1.5)} ${r1(sy - 3)}v8M${r1(sx - sw / 2 + 0.5)} ${r1(sy - 3)}v8M${r1(sx + sw / 2 - 0.5)} ${r1(sy - 3)}v8M${r1(sx + sw / 2 + 1.5)} ${r1(sy - 3)}v8`, 'none', `stroke="${SIL}" stroke-width="1.3" stroke-linecap="round"`),
      path(`M${r1(sx - sw / 2 + 4)} ${r1(sy - 1)}h${r1(sw - 8)}M${r1(sx - sw / 2 + 4)} ${r1(sy + 2)}h${r1(sw - 11)}M${r1(sx - sw / 2 + 4)} ${r1(sy + 5)}h${r1(sw - 9)}`, 'none', 'stroke="#5a7aa8" stroke-width=".7"'),
      ...[[-6, -10], [2, -16], [8, -9], [-2, -22]].map(([dx, dy]) => path(sparkle(sx + dx, sy + dy, 1.6), '#bfe8ff')).join(''),
      specks(R, 14, 0, 0, 200, 110, '#ffffff', 0.3, 0.8, 0.7),
    ],
  );
}

/** WU 5: a griffin (eagle front, lion back) perched on a lighthouse gallery beside the lamp. */
export function wu5() {
  const R = rng(13005);
  const tower = 'M70 146L80 96H140L150 146Z';
  const gallery = 'M66 96H154V92H66Z';
  const lantern = 'M74 92V70H92V92ZM72 70L83 58L94 70Z';
  const gy = 92;
  const body = smooth([[100, 76], [110, 68], [130, 66], [146, 68], [152, 76], [148, 84], [134, 86], [114, 86], [102, 84]]);
  const haunch = smooth([[96, 82], [100, 68], [114, 64], [122, 74], [120, 86], [106, 90]]);
  const hindLeg = taper([[110, 80, 12], [100, 86, 7], [106, gy - 2, 5]]) + smooth([[100, gy - 3], [112, gy - 3], [114, gy, 0], [99, gy, 0]]);
  const fore = [[146, 1.15], [137, 0.95]].map(([x, s]) => taper([[x - 1, 80, 7 * s], [x, gy - 6, 4 * s]]) + talon(x, gy - 7, s)).join('');
  const neck = taper([[142, 74, 20], [152, 60, 14]]);
  let ruff = 'M136 80';
  for (let i = 0; i <= 8; i++) { const t = i / 8, x = 136 + t * 22, y = 80 - t * 22; ruff += `L${r1(x + (i % 2 ? 4 : 0))} ${r1(y + (i % 2 ? 3 : 0))}`; }
  ruff += 'L150 60L140 70Z';
  const tail = taper([[98, 78, 3], [88, 70, 2.2], [84, 58, 1.4]]) + 'M84 55a3 4 0 1 0 .01 0';
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 170, 30, 50, '#fff4d0', 0.7),
      sea(R, 126, '#1e4a7a'),
      pool('lamp', 83, 80, 36, '#fff4c8', 0.95),
      path(tower, '#e8e8f0'), path('M74 124H146M77 108H143', 'none', 'stroke="#a83a2a" stroke-width="5"'), path(gallery, '#3a4a6a'), path('M68 92V86M76 92V86M144 92V86M152 92V86M66 86H154', 'none', 'stroke="#3a4a6a" stroke-width="1"'),
      path(lantern, '#3a4a6a'), path('M76 90V72H90V90Z', '#fff8d8'),
      g('filter="url(#rim)"', [solid(spreadWing(124, 70, 58, 54, -1)), path(tail, SIL), path(haunch, SIL), path(body, SIL), path(hindLeg, SIL), path(fore, SIL), path(neck, SIL), path(ruff, SIL), path(birdHead(158, 52, 1.25), SIL), path('M150 46l-6-5 7 2z', SIL)]),
      eye(160, 48, 1, '#ffe080'),
      specks(R, 16, 0, 100, 200, 140, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** WU 6: a sphinx-guard angel standing on a floating island with waterfalls. */
export function wu6() {
  const R = rng(13006);
  const b = biped({ x: 100, ground: 86, h: 58, build: 1.0, robe: 1, armL: [0.6, 1.0, 1.0, 1.8], armR: [0.8, -0.6, 0.6, -1.8] });
  const u = b.unit, [hx, hy] = b.head, sh = b.shoulderY + u * 0.4;
  const island = smooth([[40, 86], [160, 86], [150, 100], [130, 112], [104, 120], [80, 114], [58, 102]]);
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 40, 80, '#fff4d0', 0.7),
      path(cloud(30, 130, 50) + cloud(170, 134, 54) + cloud(100, 144, 60), '#ffffff', 'opacity=".85"'),
      path(island, '#3a4a5a'), path('M60 100V140M78 112V146M126 114V146M144 104V136', 'none', 'stroke="#c8e8ff" stroke-width="2.4" opacity=".7"'),
      path('M40 86H160', 'none', 'stroke="#9ad08a" stroke-width="2"'),
      g('filter="url(#rim)"', [path(featherWing(hx - u * 0.6, sh, 52, 32, -1), SIL), path(featherWing(hx + u * 0.6, sh, 52, 32, 1), SIL), fig(b), path(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + 4)}V${r1(b.hands.R[1] - 26)}`, 'none', `stroke="${SIL}" stroke-width="2" stroke-linecap="round"`)]),
      pool('orb', b.hands.R[0], b.hands.R[1] - 28, 10, '#bfe8ff', 0.9), circ(b.hands.R[0], b.hands.R[1] - 28, 2.4, '#ffffff'),
      `<ellipse cx="${hx}" cy="${r1(hy - u * 1.1)}" rx="${r1(u * 0.8)}" ry="${r1(u * 0.26)}" fill="none" stroke="#fff6c0" stroke-width="1.2"/>`,
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** WU 7: a great sky-whale swimming through the clouds above a white city. */
export function wu7() {
  const R = rng(13007);
  const body = smooth([[176, 58], [180, 66], [176, 76], [164, 82], [140, 86], [110, 86], [80, 82], [56, 76], [38, 70], [24, 62, 0], [14, 52, 0], [22, 58], [26, 50, 0], [30, 60], [44, 58], [70, 50], [104, 46], [140, 46], [164, 50]]);
  const fin = 'M118 82l-10 18 20-12z';
  const jaw = 'M176 70C164 74 150 76 136 76';
  let city = 'M-6 146V128';
  let x = -6;
  while (x < 206) { const w = between(R, 6, 12), h = between(R, 6, 18); city += `H${r1(x)}V${r1(136 - h)}${R() < 0.4 ? `L${r1(x + w / 2)} ${r1(128 - h)}L${r1(x + w)} ${r1(136 - h)}` : `H${r1(x + w)}`}V136`; x += w; }
  city += 'H206V146Z';
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 160, 26, 60, '#fff4d0', 0.9),
      path(cloud(40, 30, 26), '#ffffff', 'opacity=".6" filter="url(#soft)"'),
      path(city, '#e8e8f0'), path(city, 'none', 'stroke="#a8b8c8" stroke-width=".5"'),
      path(cloud(40, 104, 40) + cloud(150, 108, 44), '#ffffff', 'opacity=".85"'),
      g('filter="url(#rim)"', [path(body, SIL), path(fin, SIL)]),
      path(jaw, 'none', 'stroke="#5a7aa8" stroke-width="1"'), path('M120 78h40M118 74h40', 'none', 'stroke="#5a7aa8" stroke-width=".6" opacity=".7"'),
      eye(160, 64, 1.1, '#bfe8ff'),
      path(cloud(30, 118, 30) + cloud(186, 120, 30), '#ffffff', 'opacity=".95"'),
      specks(R, 20, 0, 0, 200, 120, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** WU 8 and up: a colossal winged sphinx lying on a cloud sea, wings raised, towers below for scale. */
export function wu8() {
  const R = rng(13008);
  const body = smooth([[40, 122, 0], [40, 108], [50, 96], [70, 92], [100, 92], [124, 90], [136, 86], [148, 96], [150, 112], [148, 122, 0]]);
  const haunch = smooth([[38, 118], [42, 98], [58, 88], [76, 92], [80, 108], [70, 122]]);
  const hindPaw = taper([[64, 116, 9], [86, 121, 6], [96, 122, 5]]);
  const paws = taper([[140, 112, 11], [166, 117, 7], [184, 120, 6]]) + taper([[134, 116, 9], [158, 121, 6], [174, 123, 5]]);
  const chest = smooth([[128, 96], [132, 80], [142, 70], [156, 74], [158, 94], [150, 110]]);
  const nemes = smooth([[158, 44, 0], [160, 41], [156, 34], [148, 33], [140, 40], [139, 54], [134, 80, 0], [148, 82, 0], [150, 70], [154, 64], [155, 88, 0], [163, 88, 0], [161, 76], [158, 68], [156, 56]]);
  const face = smooth([[156, 43], [161, 45], [163, 49], [165, 52, 0], [169, 57, 0], [167, 59], [167, 61, 0], [165, 63], [165, 65, 0], [163, 69], [158, 71], [153, 68]]);
  const uraeus = 'M158 43l3 -6 2 5z';
  const tail = taper([[42, 112, 4], [28, 110, 2.6], [22, 98, 1.4], [26, 92, 0.6]]) + 'M26 92a2.5 3 0 1 0 .01 0';
  return svg(
    [skyWU(), rimFilter('rim', '#f0f8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 40, 90, '#fff4d0', 0.8),
      path('M178 136V112l3-6 3 6v24ZM190 136V118l2-4 2 4v18Z', '#e8e8f0', 'stroke="#a8b8c8" stroke-width=".5"'),
      g('filter="url(#rim)"', [solid(spreadWing(110, 88, 84, 70, -1, 8)), path(tail, SIL), path(body, SIL), path(haunch, SIL), path(hindPaw, SIL), path(paws, SIL), path(chest, SIL), path(nemes, SIL), path(face, SIL), path(uraeus, SIL)]),
      path('M145 50l9 3M144 58l10 2M144 66l11 1.5M156 74l6 1M156 80l6 .5', 'none', 'stroke="#3a4a6a" stroke-width=".9" opacity=".8"'),
      eye(160, 53, 1, '#bfe8ff'),
      path(cloud(30, 150, 50) + cloud(110, 156, 60) + cloud(186, 150, 40), '#ffffff', 'opacity=".95"'),
      path('M60 22l3 2 3-2M72 28l2 1.5 2-1.5M180 96l2 1.5 2-1.5', 'none', 'stroke="#3a4a6a" stroke-width=".8"'),
      specks(R, 24, 0, 0, 200, 120, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** UB 1: an eel with a ribbon fin along its back coiling in a drowned crypt, one eye glowing. */
export function ub1() {
  const R = rng(14001);
  const spine = [[46, 120, 1], [60, 108, 5], [84, 104, 8], [108, 110, 8], [126, 98, 7.5], [120, 80, 7], [106, 70, 6.5], [114, 58, 6]];
  const eel = taper(spine);
  const S = resample(spine, 48);
  let fin = '';
  const edge = S.map((p, i) => { const q = S[Math.min(i + 1, S.length - 1)], o = S[Math.max(i - 1, 0)], dx = q[0] - o[0], dy = q[1] - o[1], n = Math.hypot(dx, dy) || 1, nx = dy / n, ny = -dx / n; return { p, nx, ny }; });
  const out = edge.map(({ p, nx, ny }, i) => { const h = i < 2 || i > 44 ? 0 : 3 + 3 * Math.abs(Math.sin(i * 0.9)); return [p[0] + nx * (p[2] / 2 + h), p[1] + ny * (p[2] / 2 + h)]; });
  const base = edge.map(({ p, nx, ny }) => [p[0] + nx * (p[2] / 2 - 1), p[1] + ny * (p[2] / 2 - 1)]).reverse();
  fin = `M${out.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}L${base.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`;
  const tail = 'M47 121L36 112L38 126Z';
  const head = smooth([[110, 54], [118, 49], [128, 48], [136, 51], [140, 55, 0], [128, 57], [138, 62, 0], [124, 65], [113, 63]]);
  const teeth = 'M127 56.5l1 2 1-2M131 57l1 2 1-2M129 61l1-2 1 2M133 60.5l1-2 1 2';
  let bubbles = '';
  for (let i = 0; i < 8; i++) bubbles += `<circle cx="${r1(120 + between(R, -6, 10))}" cy="${r1(44 - i * 5)}" r="${r1(between(R, 0.6, 1.6))}" fill="none" stroke="#9ad0ff" stroke-width=".5"/>`;
  return svg(
    [skyUB(), rimFilter('rim', '#b8d8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 30, 80, '#4a6aa8', 0.5),
      path('M20 146V60h14v86ZM166 146V60h14v86ZM20 60Q100 0 180 60', '#0a0e1e', 'stroke="#0a0e1e" stroke-width="6" fill-rule="evenodd"'), path('M14 60h26v-6H14zM160 60h26v-6h-26z', '#0a0e1e'),
      path('M-6 128H206V146H-6Z', '#06080e'), path('M60 128l4 -8h60l4 8Z', '#0e1426'),
      g('filter="url(#rim)"', [path(fin, SIL), path(eel, SIL), path(tail, SIL), path(head, SIL)]),
      path(fin, 'none', 'stroke="#6a8ac8" stroke-width=".5" opacity=".7"'),
      path(teeth, 'none', 'stroke="#d8f0ff" stroke-width=".5"'), path('M116 58q1 3 0 5M119 58q1 3 0 5', 'none', 'stroke="#6a8ac8" stroke-width=".6"'),
      eye(121, 53, 1, '#9affe0'), bubbles,
      specks(R, 40, 0, 0, 200, 140, '#9ad0ff', 0.4, 1.2, 0.5),
    ],
  );
}

/** UB 2: a hooded spy crouched with a dagger on a rooftop under a dark moon. */
export function ub2() {
  const R = rng(14002);
  const b = biped({ x: 100, ground: 123, h: 56, build: 0.9, stance: 1.1, armL: [-0.8, 0.8, -1.5, 1.6], armR: [1.1, 0.6, 2.0, 0.9] });
  const u = b.unit, [hx, hy] = b.head, gy = 114;
  const hood = smooth([[hx - u * 0.95, hy + u * 0.9], [hx - u * 1.1, hy - u * 0.2], [hx - u * 1.3, hy - u * 1.6, 0], [hx + u * 0.2, hy - u * 1.05], [hx + u * 1.0, hy], [hx + u * 0.7, hy + u * 0.9]]);
  const cloak = smooth([[hx - u * 0.8, b.shoulderY], [hx - u * 3.4, b.hipY + u * 0.2], [hx - u * 4.6, b.hipY + u * 1.6, 0], [hx - u * 3.4, b.hipY + u * 1.2], [hx - u * 3.4, b.hipY + u * 2.0, 0], [hx - u * 2.2, b.hipY + u * 1.1], [hx - u * 0.6, b.waistY]]);
  const legs = [taper([[hx + u * 0.3, b.hipY, u * 0.7], [hx + u * 1.6, b.hipY + u * 0.7, u * 0.55], [hx + u * 1.3, gy - u * 0.2, u * 0.4]]) + smooth([[hx + u * 0.9, gy - u * 0.5], [hx + u * 1.7, gy - u * 0.5], [hx + u * 2.3, gy, 0], [hx + u * 0.9, gy, 0]]),
    taper([[hx - u * 0.3, b.hipY, u * 0.7], [hx - u * 0.5, gy - u * 0.3, u * 0.5], [hx - u * 2.0, gy - u * 0.3, u * 0.35]])];
  const [rx, ry] = b.hands.R;
  return svg(
    [skyUB(), rimFilter('rim', '#c8c0ff', 0.6, -0.8), blur('soft', 1.4), upperClip('ups', b)],
    [
      rect('url(#sky)'), moon(150, 30, 12, '#c8c0e8', 3),
      path('M-6 146V114H206V146Z', '#0a0a18'), path('M-6 114L30 100L70 114ZM120 114L160 96L200 114Z', '#12122a'), path('M30 100V86h6v14', '#12122a'),
      shadow(100, 115, 34),
      g('filter="url(#rim)"', [path(cloak, SIL), `<g clip-path="url(#ups)">${fig(b)}</g>`, ...legs.map((d) => path(d, SIL)), path(hood, SIL), path(`M${r1(rx)} ${r1(ry)}l10 -3`, 'none', `stroke="${SIL}" stroke-width="1.8" stroke-linecap="round"`), grip(rx, ry, -15, u * 0.5, SIL, '#000')]),
      path(`M${r1(rx + 3)} ${r1(ry - 1)}l8 -2.4`, 'none', 'stroke="#e8f0ff" stroke-width=".7"'),
      eye(hx + u * 0.35, hy, u * 0.12, '#9ad0ff'),
      specks(R, 30, 0, 0, 200, 90, '#c8c0e8', 0.2, 0.7, 0.8),
    ],
  );
}

/** UB 3: a drowned sailor in a tricorn rising waist-deep from black water, chains hanging from his shackled wrists. */
export function ub3() {
  const R = rng(14003);
  const b = biped({ x: 100, ground: 150, h: 84, build: 1.0, armL: [0.9, 0.7, 1.5, -0.4], armR: [0.9, 0.7, 1.5, -0.4] });
  const u = b.unit, [hx, hy] = b.head;
  const wy = 114;
  const hat = `M${r1(hx - u * 1.3)} ${r1(hy - u * 0.75)}L${r1(hx - u * 0.8)} ${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 0.1)} ${r1(hx + u * 0.8)} ${r1(hy - u * 0.4)}L${r1(hx + u * 1.3)} ${r1(hy - u * 0.75)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 0.95)} ${r1(hx + u * 0.4)} ${r1(hy - u * 1.6)}Q${r1(hx)} ${r1(hy - u * 1.3)} ${r1(hx - u * 0.4)} ${r1(hy - u * 1.6)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 0.95)} ${r1(hx - u * 1.3)} ${r1(hy - u * 0.75)}ZM${r1(hx - u * 0.25)} ${r1(hy - u * 0.25)}l${r1(u * 0.25)} ${r1(u * 0.45)}l${r1(u * 0.25)} ${r1(-u * 0.45)}Z`;
  const fingers = [b.hands.L, b.hands.R].map(([x, y], s) => [-1, 0, 1].map((k) => `M${r1(x)} ${r1(y)}l${r1((s ? 1 : -1) * 2.4 + k)} ${r1(-2.6 + Math.abs(k))}`).join('')).join('');
  const chains = [b.hands.L, b.hands.R].map(([x, y], s) => `<rect x="${r1(x - 2.6)}" y="${r1(y + 1)}" width="5.2" height="3.2" rx="1" fill="${SIL}"/>` + Array.from({ length: 9 }, (_, k) => `<ellipse cx="${r1(x + (s ? 1 : -1) * k * 0.4)}" cy="${r1(y + 6 + k * 3.6)}" rx="${k % 2 ? 0.9 : 1.6}" ry="2" fill="none" stroke="${SIL}" stroke-width="1"/>`).join('')).join('');
  const drips = [b.hands.L, b.hands.R].map(([x, y]) => `<circle cx="${r1(x + 3)}" cy="${r1(y + 14)}" r=".7"/><circle cx="${r1(x - 2)}" cy="${r1(y + 22)}" r=".6"/>`).join('');
  const rags = tatters(hx - u * 1.0, hx + u * 1.0, wy + 1, 4, 8);
  return svg(
    [skyUB(), rimFilter('rim', '#a8e8d8', 0, -1), blur('soft', 1.4), `<clipPath id="above"><rect x="-10" y="-10" width="220" height="${wy + 12}"/></clipPath>`],
    [
      rect('url(#sky)'), moon(40, 30, 10, '#d8f0ff', 3),
      path('M140 100L150 60L156 100ZM150 60V40M146 48h8', '#0a1424', 'stroke="#0a1424" stroke-width="1"'),
      g('filter="url(#rim)"', [`<g clip-path="url(#above)">${fig(b)}</g>`, path(hat, SIL), path(fingers, 'none', `stroke="${SIL}" stroke-width="1.1" stroke-linecap="round"`)]), chains, `<g fill="#a8e8d8" opacity=".8">${drips}</g>`,
      path('M-6 114H206V146H-6Z', '#050a14'), path(rags, '#050a14'), path('M-6 114C40 110 160 110 206 114', 'none', 'stroke="#a8e8d8" stroke-width=".8" opacity=".7"'),
      `<ellipse cx="100" cy="115" rx="30" ry="3.4" fill="none" stroke="#a8e8d8" stroke-width=".9" opacity=".8"/><ellipse cx="100" cy="116" rx="44" ry="5" fill="none" stroke="#a8e8d8" stroke-width=".6" opacity=".4"/>`,
      path('M74 113l-3 -5 1 5M126 113l3 -6 -1 6M90 112l-1 -4 2 4M110 112l1 -4 1 4', 'none', 'stroke="#a8e8d8" stroke-width=".7"'),
      eye(hx - u * 0.22, hy, u * 0.11, '#a8ffd8'), eye(hx + u * 0.22, hy, u * 0.11, '#a8ffd8', -1),
      specks(R, 20, 60, 90, 140, 112, '#a8e8d8', 0.4, 1, 0.8),
    ],
  );
}

/** UB 4: a mind-flayer horror with face tentacles, hand raised, purple glow. */
export function ub4() {
  const R = rng(14004);
  const b = biped({ x: 100, ground: 132, h: 84, build: 1.0, robe: 1, armL: [0.4, 1.2, 0.5, 2.2], armR: [1.2, -0.2, 2.2, -0.8] });
  const u = b.unit, [hx, hy] = b.head;
  const dome = smooth([[hx - u * 0.85, hy + u * 0.3], [hx - u * 1.0, hy - u * 0.6], [hx - u * 0.3, hy - u * 1.4], [hx + u * 0.5, hy - u * 1.3], [hx + u * 1.0, hy - u * 0.6], [hx + u * 0.85, hy + u * 0.3]]);
  const tents = [-0.62, -0.36, -0.12, 0.12, 0.36, 0.62].map((k, i) => taper([[hx + k * u, hy + u * 0.35, u * 0.26], [hx + k * u * 1.5, hy + u * 1.3, u * 0.2], [hx + k * u * 1.1 + (i % 2 ? 1 : -1) * u * 0.3, hy + u * 2.2 + (i % 3) * u * 0.3, u * 0.12], [hx + k * u * 1.4, hy + u * 2.7 + (i % 3) * u * 0.3, 0.4]])).join('');
  const collar = smooth([[hx - u * 1.3, b.shoulderY + u * 0.3], [hx - u * 1.4, hy - u * 0.1], [hx - u * 1.0, hy - u * 0.7], [hx + u * 1.0, hy - u * 0.7], [hx + u * 1.4, hy - u * 0.1], [hx + u * 1.3, b.shoulderY + u * 0.3]]);
  return svg(
    [skyUB(), rimFilter('rim', '#d8b8ff', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('psy', b.hands.R[0], b.hands.R[1], 40, '#b88aff', 0.6),
      path('M10 132V50h12v82ZM178 132V40h12v92Z', '#0a0a1a'),
      path('M-6 132H206V146H-6Z', '#06060e'),
      g('filter="url(#rim)"', [path(collar, SIL), fig(b), path(dome, SIL), path(tents, SIL)]),
      path(tents, 'none', 'stroke="#d8b8ff" stroke-width=".5" opacity=".85"'),
      eye(hx - u * 0.35, hy - u * 0.1, u * 0.14, '#e8d0ff'), eye(hx + u * 0.35, hy - u * 0.1, u * 0.14, '#e8d0ff', -1),
      ...[0, 1, 2].map((k) => `<ellipse cx="${r1(b.hands.R[0] + 8 + k * 8)}" cy="${r1(b.hands.R[1])}" rx="${2 + k * 3}" ry="${3 + k * 4}" fill="none" stroke="#d8b8ff" stroke-width=".8" opacity="${1 - k * 0.25}"/>`).join(''),
      specks(R, 20, 0, 0, 200, 140, '#d8b8ff', 0.3, 1, 0.7),
    ],
  );
}

/** UB 5: a vampire sorcerer floating above an open spellbook in a flooded library. */
export function ub5() {
  const R = rng(14005);
  const b = biped({ x: 100, ground: 100, h: 72, build: 0.95, robe: 1, armL: [1.2, -0.2, 2.2, -1.0], armR: [1.2, -0.2, 2.2, -1.0] });
  const u = b.unit, [hx, hy] = b.head;
  const collar = `M${r1(hx - u * 1.1)} ${r1(b.shoulderY)}L${r1(hx - u * 1.4)} ${r1(hy - u * 0.8)}L${r1(hx - u * 0.4)} ${r1(hy + u * 0.5)}ZM${r1(hx + u * 1.1)} ${r1(b.shoulderY)}L${r1(hx + u * 1.4)} ${r1(hy - u * 0.8)}L${r1(hx + u * 0.4)} ${r1(hy + u * 0.5)}Z`;
  let shelves = '';
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) shelves += `M${4 + i * 5} ${30 + r * 18}v-12h3v12zM${168 + i * 5} ${30 + r * 18}v-12h3v12z`;
  const pages = 'M100 118Q90 110 74 112L72 102Q88 99 100 107ZM100 118Q110 110 126 112L128 102Q112 99 100 107Z';
  const lines = [0, 1, 2, 3].map((k) => `M${76 + k * 0} ${105 + k * 2.4}Q88 ${103 + k * 2.4} ${97} ${109 + k * 2.2}M${124} ${105 + k * 2.4}Q112 ${103 + k * 2.4} ${103} ${109 + k * 2.2}`).join('');
  const flying = [[68, 86, -20], [134, 80, 25], [120, 66, 10]].map(([x, y, a]) => `<rect x="-4" y="-3" width="8" height="6" fill="#e8e0ff" opacity=".85" transform="translate(${x} ${y}) rotate(${a})"/>`).join('');
  return svg(
    [skyUB(), rimFilter('rim', '#c8b8ff', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), path('M0 0H36V146H0ZM164 0H200V146H164Z', '#0a0a18'), path(shelves, '#2a2a4a'),
      path('M-6 124H206V146H-6Z', '#08142a'), path('M-6 124C40 122 160 122 206 124', 'none', 'stroke="#8ab0e8" stroke-width=".7" opacity=".6"'),
      pool('bk', 100, 108, 36, '#b8a8ff', 0.7),
      path('M100 120Q88 114 70 116V106Q88 103 100 110Q112 103 130 106V116Q112 114 100 120Z', '#1a1430'),
      path(pages, '#f0eaff'), path(lines, 'none', 'stroke="#8a7ac8" stroke-width=".5"'), path('M100 107V118', 'none', 'stroke="#8a7ac8" stroke-width=".6"'),
      g('filter="url(#rim)"', [fig(b), path(collar, SIL)]),
      flying,
      eye(hx - u * 0.25, hy, u * 0.12, '#ff5a6a'), eye(hx + u * 0.25, hy, u * 0.12, '#ff5a6a', -1),
      ...[0, 1, 2, 3, 4].map((k) => path(sparkle(82 + k * 9, 96 - (k % 2) * 6 - k * 3, 1.6), '#e8e0ff')).join(''),
      specks(R, 20, 40, 10, 160, 110, '#c8b8ff', 0.3, 0.9, 0.7),
    ],
  );
}

/** UB 6: a deep-sea dread with an angler lure glowing above its huge jaws. */
export function ub6() {
  const R = rng(14006);
  const body = smooth([[20, 90], [40, 60], [80, 44], [120, 46], [150, 60], [170, 74], [178, 86, 0], [160, 84], [150, 92], [166, 100, 0], [146, 104], [120, 112], [80, 114], [50, 108], [30, 112], [10, 124, 0], [18, 104]]);
  const teeth = Array.from({ length: 9 }, (_, i) => `M${150 + i * 3} ${84 + i * 0.2}l1.4 4 1.4 -4zM${148 + i * 3} ${100 - i * 0.4}l1.4 -4 1.4 4z`).join('');
  const lure = 'M120 46C126 26 146 18 160 22';
  return svg(
    [lin('sky', [[0, '#02040a'], [0.6, '#061428'], [1, '#0a2238']]), rimFilter('rim', '#7ae8d8', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), specks(R, 50, 0, 0, 200, 146, '#7ae8d8', 0.3, 1.1, 0.5),
      g('filter="url(#rim)"', [path(body, SIL), path(lure, 'none', `stroke="${SIL}" stroke-width="2" stroke-linecap="round"`)]),
      path(teeth, '#e8f0f0'), pool('lure', 160, 22, 16, '#b8fff0', 0.95), circ(160, 22, 3, '#ffffff'),
      eye(132, 62, 1.6, '#b8fff0'),
    ],
  );
}

/** UB 7: a ghost galleon with tattered sails sailing on black water under a green moon. */
export function ub7() {
  const R = rng(14007);
  const hull = 'M30 96L36 104Q44 124 72 126H136Q162 122 172 100L178 94L160 100H60L50 92H30ZM30 96V84H50V96Z';
  const masts = 'M74 102V26M104 102V16M134 102V30M172 96L192 78';
  const sail = (x, top, h, w, seed) => { const Rr = rng(seed); let d = `M${x - w} ${top}Q${x} ${top - 3} ${x + w} ${top}`; d += `Q${x + w + 3} ${top + h * 0.5} ${x + w} ${top + h}`; for (let i = 0; i <= 6; i++) { const xx = x + w - (i * 2 * w) / 6; d += `L${r1(xx)} ${r1(top + h + (i % 2 ? -between(Rr, 3, 7) : between(Rr, 0, 2)))}`; } d += `Q${x - w + 3} ${top + h * 0.5} ${x - w} ${top}Z`; d += `M${r1(x + between(Rr, -w * 0.5, 0))} ${r1(top + h * 0.35)}l3 -2 2 4 -4 1Z`; return d; };
  const sails = [sail(74, 32, 24, 14, 1), sail(74, 62, 22, 16, 2), sail(104, 22, 26, 16, 3), sail(104, 54, 26, 18, 4), sail(134, 36, 22, 13, 5), sail(134, 64, 20, 15, 6)].join('');
  return svg(
    [lin('sky', [[0, '#040a08'], [0.6, '#0e2620'], [1, '#1e3e34']]), rimFilter('rim', '#a8ffd8', 0, -1), blur('soft', 1.6), blur('mist', 4)],
    [
      rect('url(#sky)'), moon(166, 28, 12, '#c8ffd8', 3),
      g('filter="url(#rim)"', [path(hull, SIL), path(masts, 'none', `stroke="${SIL}" stroke-width="2"`), path(sails, SIL, 'fill-rule="evenodd" opacity=".92"')]),
      path('M-6 118H206V146H-6Z', '#030806'), path('M-6 118C40 116 160 116 206 118', 'none', 'stroke="#a8ffd8" stroke-width=".8" opacity=".6"'),
      ridge(R, 120, 2, 5, '#4a8a6a', 'opacity=".4" filter="url(#mist)"'),
      ...[[64, 110], [100, 112], [136, 110]].map(([x, y]) => pool(`l${x}`, x, y, 6, '#a8ffd8', 0.7)).join(''),
      specks(R, 20, 30, 20, 170, 110, '#a8ffd8', 0.3, 0.8, 0.6),
    ],
  );
}

/** UB 8 and up: a colossal tentacled abyss-god rising from a black sea, a lighthouse beam falling on it. */
export function ub8() {
  const R = rng(14008);
  const head = smooth([[70, 120], [66, 80], [76, 46], [100, 30], [124, 46], [134, 80], [130, 120]]);
  const tents = [
    taper([[70, 110, 12], [44, 96, 8], [28, 70, 5], [36, 50, 2], [46, 46, 0.8]]), taper([[130, 108, 12], [158, 94, 8], [174, 66, 5], [166, 44, 2], [156, 42, 0.8]]),
    taper([[80, 118, 8], [60, 128, 5], [40, 124, 1]]), taper([[120, 118, 8], [144, 128, 5], [164, 122, 1]]),
    taper([[74, 100, 9], [54, 76, 6], [56, 50, 3], [66, 36, 0.8]]), taper([[126, 100, 9], [148, 78, 6], [146, 52, 3], [136, 40, 0.8]]),
    taper([[134, 114, 8], [176, 108, 5], [192, 92, 2], [188, 84, 0.6]]), taper([[66, 114, 8], [36, 112, 5], [52, 104, 0.6]]),
  ];
  const eyesAt = [[90, 62, 3], [110, 62, 3], [100, 48, 2], [84, 76, 1.8], [116, 76, 1.8], [100, 74, 2.2]];
  return svg(
    [lin('sky', [[0, '#02040a'], [0.55, '#14143a'], [1, '#2a2a5a']]), lin('beam', [[0, '#fff4c8', 0.75], [1, '#fff4c8', 0]], 1, 0), rimFilter('rim', '#c8b8ff', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), moon(176, 20, 8, '#e8e0ff', 2),
      path('M20 86L130 52L130 84Z', 'url(#beam)'),
      g('filter="url(#rim)"', [...tents.map((d) => path(d, SIL)), path(head, SIL)]),
      path('M14 122V92L18 86H22L26 92V122Z', '#d8d8e8'), path('M14 104h12', 'none', 'stroke="#a83a2a" stroke-width="3"'), pool('lh', 20, 86, 14, '#fff4c8', 0.9),
      ...eyesAt.map(([x, y, s]) => eye(x, y, s, '#d8b8ff')),
      path('M-6 122H206V146H-6Z', '#04040c'), path('M-6 122C40 120 160 120 206 122', 'none', 'stroke="#c8b8ff" stroke-width=".8" opacity=".6"'),
      specks(R, 30, 0, 100, 200, 140, '#c8b8ff', 0.3, 1, 0.7),
    ],
  );
}
