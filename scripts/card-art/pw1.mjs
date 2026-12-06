// Planeswalkers, part 1: colorless, white and blue heroes who walk between worlds, one champion per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, glyph, vortex, wave, rays, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsC = (stops, extra) => base(stops ?? [[0, '#14181e'], [0.55, '#5a6470'], [1, '#c8d0d8']], '#eef4fa', extra);
const defsW = (stops, extra) => base(stops ?? [[0, '#1c2250'], [0.55, '#b0805a'], [1, '#ffe6a8']], '#fff0c0', extra);
const defsU = (stops, extra) => base(stops ?? [[0, '#06122e'], [0.55, '#1e5a8e'], [1, '#8ad0f0']], '#c4ecff', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/* ------------------------------------------------------------------ hero parts */

const hero = (x, gy, h, o = {}) => biped({ x, ground: gy, h, build: 1, stance: 0.8, ...o });
/** A small cowl hugging the head. */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
/** A cape hanging from the shoulders and sweeping out toward dir. */
const cape = (b, dir = -1, spread = 1, lift = 0) => {
  const u = b.unit, x = b.head[0], s = b.shoulderY + u * 0.1, gy = b.ground, m = (s + gy) / 2;
  const out = (k) => dir * spread * u * k;
  return smooth([[x - u * 0.9, s], [x - u * 1.3 + Math.min(0, out(1.2)), m - lift * u * 0.5], [x - u * 1.4 + Math.min(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + out(1.2), gy - lift * u * 1.4], [x + u * 1.4 + Math.max(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + u * 1.3 + Math.max(0, out(1.2)), m - lift * u * 0.5], [x + u * 0.9, s]]);
};
/** Rounded helm dome sitting on the head. */
const dome = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.48)} ${r1(hy + u * 0.3)}V${r1(hy - u * 0.15)}Q${r1(hx)} ${r1(hy - u * 0.95 * k)} ${r1(hx + u * 0.48)} ${r1(hy - u * 0.15)}V${r1(hy + u * 0.3)}Z`; };
const plume = (b) => { const u = b.unit, [hx, hy] = b.head; return dome(b) + taper([[hx, hy - u * 0.6, u * 0.35], [hx - u * 0.7, hy - u * 1.15, u * 0.4], [hx - u * 1.4, hy - u * 0.9, u * 0.3], [hx - u * 1.8, hy - u * 0.2, u * 0.08]]); };
const wingHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return dome(b) + [-1, 1].map((d) => `M${r1(hx + d * u * 0.4)} ${r1(hy - u * 0.1)}Q${r1(hx + d * u * 1.0)} ${r1(hy - u * 0.5)} ${r1(hx + d * u * 1.2)} ${r1(hy - u * 1.4)}Q${r1(hx + d * u * 0.8)} ${r1(hy - u * 0.9)} ${r1(hx + d * u * 0.45)} ${r1(hy - u * 0.55)}Z`).join(''); };
const crownHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return dome(b) + `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.4)}L${r1(hx - u * 0.55)} ${r1(hy - u * 1.05)}L${r1(hx - u * 0.28)} ${r1(hy - u * 0.75)}L${r1(hx)} ${r1(hy - u * 1.2)}L${r1(hx + u * 0.28)} ${r1(hy - u * 0.75)}L${r1(hx + u * 0.55)} ${r1(hy - u * 1.05)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.4)}Z`; };
const crestHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return dome(b, 1.1) + [-1, 1].map((d) => `M${r1(hx + d * u * 0.2)} ${r1(hy - u * 0.5)}C${r1(hx + d * u * 0.6)} ${r1(hy - u * 1.2)} ${r1(hx + d * u * 1.2)} ${r1(hy - u * 1.6)} ${r1(hx + d * u * 1.7)} ${r1(hy - u * 2.4)}C${r1(hx + d * u * 1.2)} ${r1(hy - u * 1.1)} ${r1(hx + d * u * 0.8)} ${r1(hy - u * 0.5)} ${r1(hx + d * u * 0.45)} ${r1(hy - u * 0.1)}Z`).join(''); };
const mitre = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.46)} ${r1(hy - u * 0.15)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 1.1)} ${r1(hx)} ${r1(hy - u * 1.75)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.46)} ${r1(hy - u * 0.15)}Z`; };
const wizHat = (b, lean = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 1.5)} ${r1(hy - u * 0.25)}Q${r1(hx)} ${r1(hy - u * 0.75)} ${r1(hx + u * 1.5)} ${r1(hy - u * 0.25)}Q${r1(hx)} ${r1(hy - u * 0.05)} ${r1(hx - u * 1.5)} ${r1(hy - u * 0.25)}Z` + `M${r1(hx - u * 0.55)} ${r1(hy - u * 0.4)}Q${r1(hx - u * 0.3)} ${r1(hy - u * 1.6)} ${r1(hx + lean * u * 1.2)} ${r1(hy - u * 2.5)}Q${r1(hx + u * 0.3)} ${r1(hy - u * 1.4)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}Z`; };
const hair = (b, dir = -1, len = 2, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.45, hy - u * 0.1], [hx - u * 0.2, hy - u * 0.6], [hx + u * 0.3, hy - u * 0.58], [hx + u * 0.5, hy - u * 0.1], [hx + u * 0.45 + dir * u * 0.3 * k, hy + u * len * 0.6], [hx + dir * u * 1.4 * k, hy + u * len, 0], [hx + dir * u * 0.9 * k, hy + u * len * 0.5], [hx - u * 0.5, hy + u * 0.5]]); };
const sunCrown = (b) => { const u = b.unit, [hx, hy] = b.head; let d = ''; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.08 + i * 0.105), L = i % 2 ? 1.05 : 1.45; d += `M${r1(hx + Math.cos(a - 0.12) * u * 0.42)} ${r1(hy + Math.sin(a - 0.12) * u * 0.5)}L${r1(hx + Math.cos(a) * u * L)} ${r1(hy + Math.sin(a) * u * L)}L${r1(hx + Math.cos(a + 0.12) * u * 0.42)} ${r1(hy + Math.sin(a + 0.12) * u * 0.5)}Z`; } return d; };
const shardCrown = (b) => { const u = b.unit, [hx, hy] = b.head; return [[-0.4, 1.0, -14], [-0.15, 1.6, -5], [0.15, 1.9, 4], [0.4, 1.2, 14]].map(([dx, L, a]) => `<path d="M${r1(-u * 0.14)} 0L0 ${r1(-u * L)}L${r1(u * 0.14)} 0Z" transform="translate(${r1(hx + dx * u)} ${r1(hy - u * 0.35)}) rotate(${a})"/>`).join(''); };
const goggleCap = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.48)} ${r1(hy - u * 0.05)}Q${r1(hx - u * 0.45)} ${r1(hy - u * 0.75)} ${r1(hx)} ${r1(hy - u * 0.72)}Q${r1(hx + u * 0.45)} ${r1(hy - u * 0.75)} ${r1(hx + u * 0.48)} ${r1(hy - u * 0.2)}L${r1(hx + u * 1.0)} ${r1(hy - u * 0.05)}L${r1(hx + u * 0.45)} ${r1(hy + u * 0.02)}Z`; };
/** A straight shaft through point p at angle deg (toward the top end), reaching `up` beyond and `down` behind. */
const shaft = (p, deg, up, down) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { d: `M${r1(p[0] - c * down)} ${r1(p[1] - s * down)}L${r1(p[0] + c * up)} ${r1(p[1] + s * up)}`, top: [p[0] + c * up, p[1] + s * up], low: [p[0] - c * down, p[1] - s * down] }; };
const gearD = (cx, cy, r, n) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.8; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + `ZM${r1(cx + r * 0.35)} ${r1(cy)}a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(-r * 0.7)} 0a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(r * 0.7)} 0Z`; };
const gear = (cx, cy, r, n, fill, extra = '') => path(gearD(cx, cy, r, n), fill, `fill-rule="evenodd" ${extra}`);
/** A tiny soldier with a helmet, a shield and a spear, for scale. */
const soldier = (x, gy, h) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.5, armL: [0.3, 1.0, 0.7, 1.6], armR: [0.4, 0.4, 0.7, -0.4] }); const u = b.unit; return fig(b) + path(helmOf(b), SIL) + stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + u * 1.6)}V${r1(b.hands.R[1] - u * 2.6)}`, Math.max(0.5, u * 0.18)) + circ(b.hands.L[0] - u * 0.2, b.hands.L[1] - u * 0.3, u * 0.75, SIL); };
const ghostOf = (b, c, op = 0.35) => `<g fill="${c}" opacity="${op}">${b.far}${b.near}</g><g fill="none" stroke="${c}" stroke-width=".6" opacity=".8">${b.near}</g>`;
const shard = (x, y, w, hgt, a, fill, extra = '') => path(`M${r1(-w / 2)} 0L${r1(-w * 0.3)} ${r1(-hgt * 0.75)}L0 ${r1(-hgt)}L${r1(w * 0.35)} ${r1(-hgt * 0.7)}L${r1(w / 2)} 0Z`, fill, `transform="translate(${r1(x)} ${r1(y)}) rotate(${a})" ${extra}`);
const isle = (x, y, w, fill) => path(`M${r1(x - w / 2)} ${r1(y)}Q${r1(x)} ${r1(y - w * 0.12)} ${r1(x + w / 2)} ${r1(y)}L${r1(x + w * 0.2)} ${r1(y + w * 0.25)}L${r1(x)} ${r1(y + w * 0.5)}L${r1(x - w * 0.22)} ${r1(y + w * 0.22)}Z`, fill);

/* ------------------------------------------------------------------ colorless */

/** C planeswalker 3: a young artificer in a fitted, belted work coat with goggles pushed up on her cap stands in her gear-filled workshop, a smith's hammer raised in one fist while a little clockwork thopter with a gear body, rigid gear wings and a tail fin hovers just above her open upturned palm. */
export function pc3() {
  const R = rng(97003);
  const b = hero(84, 128, 94, { build: 0.72, stance: 0.5, armL: [0.35, 1.45, 1.75, 0.75], armR: [1.05, -0.35, 0.75, -2.15] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, sw = u * 1.15 * 0.72 * 0.92, sy = b.shoulderY + u * 0.25;
  const arm = (s, E, Hd) => { const S0 = [x + s * sw, sy]; return taper([[S0[0], S0[1], u * 0.6], [(S0[0] + E[0]) / 2, (S0[1] + E[1]) / 2, u * 0.5], [E[0], E[1], u * 0.4], [E[0] + (Hd[0] - E[0]) * 0.3, E[1] + (Hd[1] - E[1]) * 0.3, u * 0.44], [Hd[0], Hd[1], u * 0.25]]); };
  const coat = smooth([[x - u * 0.46, b.waistY - u * 0.25], [x - u * 0.98, b.hipY + u * 0.35], [x - u * 0.9, b.hipY + u * 1.25], [x - u * 0.1, b.hipY + u * 1.1, 0], [x + u * 0.1, b.hipY + u * 1.1, 0], [x + u * 0.9, b.hipY + u * 1.25], [x + u * 0.98, b.hipY + u * 0.35], [x + u * 0.46, b.waistY - u * 0.25]]);
  const pads = [-1, 1].map((d) => `M${r1(x + d * u * 0.85 - u * 0.36)} ${r1(b.shoulderY + u * 0.3)}a${r1(u * 0.36)} ${r1(u * 0.32)} 0 1 0 ${r1(u * 0.72)} 0a${r1(u * 0.36)} ${r1(u * 0.32)} 0 1 0 ${r1(-u * 0.72)} 0Z`).join('');
  const cap = smooth([[hx - u * 0.52, hy - u * 0.05], [hx - u * 0.62, hy - u * 0.55], [hx - u * 0.1, hy - u * 0.86], [hx + u * 0.55, hy - u * 0.7], [hx + u * 0.56, hy - u * 0.2]]) + `M${r1(hx + u * 0.3)} ${r1(hy - u * 0.32)}L${r1(hx + u * 1.0)} ${r1(hy - u * 0.16)}L${r1(hx + u * 0.4)} ${r1(hy - u * 0.04)}Z`;
  const gog = [[hx - u * 0.1, hy - u * 0.6], [hx + u * 0.28, hy - u * 0.57]];
  // open, upturned palm: fingers pointing outward, thumb up
  const palm = `M${r1(lx + 1.5)} ${r1(ly - 1.2)}h-6.5q-1.4 0 -1.4 1.2q0 1.2 1.4 1.2h6.5ZM${r1(lx + 1.5)} ${r1(ly + 0.6)}h-6q-1.4 0 -1.4 1.1q0 1.1 1.4 1.1h6ZM${r1(lx + 1)} ${r1(ly - 1.2)}l-2 -3.6q-0.6 -1 0.4 -1.3q1 -0.2 1.6 0.8l2 3.6Z` + `M${r1(lx - 1)} ${r1(ly)}a2.4 2.1 0 1 0 4.8 0a2.4 2.1 0 1 0 -4.8 0Z`;
  // smith's hammer: short wooden handle, block head with a flat face (right) and a wedge peen (left)
  const hTop = ry - u * 1.35, hBot = ry + u * 0.75;
  const head = `M${r1(rx - u * 0.35)} ${r1(hTop - u * 0.42)}H${r1(rx + u * 0.85)}V${r1(hTop + u * 0.42)}H${r1(rx - u * 0.35)}L${r1(rx - u * 1.1)} ${r1(hTop + u * 0.12)}V${r1(hTop - u * 0.12)}Z`;
  const fist = `M${r1(rx - u * 0.34)} ${r1(ry - u * 0.3)}h${r1(u * 0.68)}v${r1(u * 0.62)}q0 ${r1(u * 0.2)} ${r1(-u * 0.2)} ${r1(u * 0.2)}h${r1(-u * 0.28)}q${r1(-u * 0.2)} 0 ${r1(-u * 0.2)} ${r1(-u * 0.2)}Z`;
  const tx = lx - 2, ty = ly - 15;
  const at = (a, rr) => `L${r1(tx + Math.cos((a * Math.PI) / 180) * rr)} ${r1(ty + Math.sin((a * Math.PI) / 180) * rr)}`;
  const wing = (a0, a1) => { let d = `M${tx} ${ty}`; const st = (a1 - a0) / 5; for (let j = 0; j < 5; j++) { const rr = j % 2 ? 15 : 12.5; d += at(a0 + j * st, rr) + at(a0 + (j + 1) * st, rr); } return d + 'Z'; };
  const body = gearD(tx, ty, 5.5, 8).split('ZM')[0] + 'Z';
  const thop = wing(-168, -128) + wing(-52, -12) + body + taper([[tx - 4, ty + 2, 3], [tx - 11, ty + 4, 2], [tx - 16, ty + 4, 1.4]]) + `M${tx - 15} ${ty + 4}l-3 -6l-2 1l1 6l1 5l2 1Z` + `M${tx + 5} ${ty - 1}l4 1.5l-4 1.5Z`;
  return svg(defsC([[0, '#1a1c22'], [0.6, '#4e5662'], [1, '#9aa4ae']], [lin('steel', [[0, '#e4eaf0'], [0.45, '#9aa4ae'], [1, '#4a525c']]), lin('wood', [[0, '#9a6a3a'], [1, '#5a3a1e']], 1, 0)]), [
    rect('url(#sky)'), gear(40, 50, 30, 10, '#3a4049', 'opacity=".9"'), gear(158, 40, 24, 8, '#424a54'), gear(176, 92, 16, 7, '#4a525c'), gear(14, 104, 18, 7, '#38404a'),
    path('M60 128V30h4v98ZM140 128V24h4v104Z', '#2a2f36'), pool('w', 100, 80, 70, '#dfe8f0', 0.35), ground(128, '#2a2c30'), path('M-6 128H206', 'none', 'stroke="#6a727c" stroke-width="1"'),
    pool('th', tx, ty, 20, '#e8f0ff', 0.55),
    g('filter="url(#rim)"', [fig(b), path(arm(-1, b.elbows.L, b.hands.L) + arm(1, b.elbows.R, b.hands.R), SIL), path(coat + pads, SIL), path(cap, SIL), path(smooth([[hx - u * 0.5, hy + u * 0.1], [hx - u * 0.75, hy + u * 0.7], [hx - u * 0.35, hy + u * 0.5]]), SIL), path(`M${r1(hx - u * 0.36)} ${r1(hy - u * 0.74)}h${r1(u * 0.9)}v${r1(u * 0.34)}h${r1(-u * 0.9)}Z`, SIL),
      path(palm, SIL), path(thop, SIL)]),
    path(`M${r1(rx - u * 0.13)} ${r1(hBot)}V${r1(hTop)}h${r1(u * 0.26)}V${r1(hBot)}Z`, 'url(#wood)', `stroke="${SIL}" stroke-width=".6"`),
    path(head, 'url(#steel)', `stroke="${SIL}" stroke-width=".8"`), path(`M${r1(rx + u * 0.85)} ${r1(hTop - u * 0.42)}h${r1(u * 0.14)}v${r1(u * 0.84)}h${r1(-u * 0.14)}Z`, '#f4f8fc', `stroke="${SIL}" stroke-width=".6"`), stroke(`M${r1(rx - u * 0.3)} ${r1(hTop - u * 0.3)}H${r1(rx + u * 0.75)}`, 0.6, '#ffffff', 'opacity=".7"'),
    path(fist, SIL), stroke(`M${r1(rx - u * 0.34)} ${r1(ry - u * 0.05)}h${r1(u * 0.5)}M${r1(rx - u * 0.34)} ${r1(ry + u * 0.15)}h${r1(u * 0.5)}`, 0.4, '#6a727c'),
    ...gog.map(([gx, gy]) => `<ellipse cx="${r1(gx)}" cy="${r1(gy - u * 0.04)}" rx="${r1(u * 0.15)}" ry="${r1(u * 0.1)}" fill="#4a5866" stroke="#dfe8f0" stroke-width=".7"/>`).join(''), stroke(`M${r1(x - u * 0.6)} ${r1(b.waistY - u * 0.15)}h${r1(u * 1.2)}`, 0.8, '#8a96a2'),
    stroke([0, 60, 120].map((a) => { const c = Math.cos((a * Math.PI) / 180) * 3.6, s = Math.sin((a * Math.PI) / 180) * 3.6; return `M${r1(tx - c)} ${r1(ty - s)}L${r1(tx + c)} ${r1(ty + s)}`; }).join(''), 0.6, '#c8d2dc', 'opacity=".8"'),
    stroke(`M${tx + 1} ${ty + 6}v${r1(ly - ty - 10)}`, 0.6, '#e8f0ff', 'opacity=".6" stroke-dasharray="1 1.5"'),
    sparkles(R, 6, rx + 6, hTop - 10, rx + 30, hTop + 20, '#ffffff', 1.4), specks(R, 30, 10, 20, 190, 126, '#eef4fa', 0.3, 1),
  ]);
}

/** C planeswalker 4: a hooded golem-master plants his gear-headed staff and points forward, commanding the hulking stone golem that strides beside him with glowing eyes. */
export function pc4() {
  const R = rng(97004);
  const b = hero(64, 128, 90, { build: 1.0, robe: 1, armL: [0.3, 1.0, 0.7, 1.9], armR: [1.2, 0.0, 2.6, -0.2] });
  const golemHead = smooth([[-0.9, -0.9, 0], [0.9, -0.9, 0], [1.0, 0.7, 0], [-1.0, 0.7, 0]]);
  const gm = biped({ x: 148, ground: 128, h: 96, build: 1.7, stance: 1.1, head: golemHead, armL: [0.6, 1.0, 0.9, 2.2], armR: [0.5, 0.9, 1.1, 2.0] });
  const u = b.unit, st = shaft(b.hands.L, -90, 42, 20), gu = gm.unit, [gx, gyh] = gm.head;
  return svg(defsC([[0, '#16191e'], [0.55, '#5c6066'], [1, '#c0c4c8']]), [
    rect('url(#sky)'), peaks(R, 112, 10, 34, 6, '#4a5058'), ridge(R, 118, 3, 6, '#3a3e44'), ground(128, '#2a2c30'),
    pool('gm', 148, 80, 50, '#e8eef4', 0.3), pool('top', st.top[0], st.top[1], 20, '#ffffff', 0.55),
    g('filter="url(#rim)"', [fig(gm), path(`M${r1(gx - gu * 1.6)} ${r1(gm.shoulderY - gu * 0.1)}l${r1(gu * 0.4)} ${r1(-gu * 0.7)}h${r1(gu * 2.4)}l${r1(gu * 0.4)} ${r1(gu * 0.7)}Z`, SIL),
      path(cape(b, -1, 0.7), SIL), fig(b), path(cowl(b, 1), SIL), stroke(st.d, 2.6), gear(st.top[0], st.top[1], 6, 7, SIL)]),
    circ(gx - gu * 0.35, gyh - gu * 0.05, 1.6, '#ffffff', 'filter="url(#glow)"'), circ(gx + gu * 0.35, gyh - gu * 0.05, 1.6, '#ffffff', 'filter="url(#glow)"'), circ(gx - gu * 0.35, gyh - gu * 0.05, 0.9, '#ffffff'), circ(gx + gu * 0.35, gyh - gu * 0.05, 0.9, '#ffffff'),
    stroke(`M${r1(gx - gu * 0.6)} ${r1(gm.shoulderY + gu * 0.9)}l${r1(gu * 0.5)} ${r1(gu * 0.6)}l${r1(gu * 0.4)} ${r1(-gu * 0.3)}l${r1(gu * 0.4)} ${r1(gu * 0.9)}`, 0.8, '#dfe8f0', 'opacity=".7"'),
    circ(st.top[0], st.top[1], 1.8, '#ffffff'), stroke(`M${r1(b.hands.R[0] + 2)} ${r1(b.hands.R[1])}Q${r1(b.hands.R[0] + 20)} ${r1(b.hands.R[1] - 10)} ${r1(gx - gu)} ${r1(gyh)}`, 0.8, '#eef4fa', 'opacity=".6" stroke-dasharray="1.5 2"'),
    sparkles(R, 10, 20, 20, 120, 110, '#ffffff', 1.6), specks(R, 24, 0, 10, 200, 120, '#e8eef4', 0.3, 1),
  ]);
}

/** C planeswalker 6: a cowled wanderer of the void strides across a drifting rock between worlds, tattered cloak streaming behind, a long curved blade held low and a silver portal tearing open at his back. */
export function pc6() {
  const R = rng(97006);
  const b = hero(96, 124, 92, { build: 1.0, stance: 1.5, armL: [1.0, 0.5, 2.0, -0.6], armR: [0.8, 1.1, 1.8, 1.9] });
  const u = b.unit, sw = blade(b.hands.R[0], b.hands.R[1], 20, 44, 3.2);
  const cl = smooth([[b.head[0] - u * 0.6, b.shoulderY], [b.head[0] - u * 3, b.shoulderY + u * 1], [b.head[0] - u * 5.2, b.shoulderY + u * 1.6, 0], [b.head[0] - u * 4.2, b.shoulderY + u * 2.6], [b.head[0] - u * 5.6, b.shoulderY + u * 3.4, 0], [b.head[0] - u * 4.0, b.shoulderY + u * 4.0], [b.head[0] - u * 4.6, b.shoulderY + u * 5.0, 0], [b.head[0] - u * 1.4, b.shoulderY + u * 4.2], [b.head[0] + u * 0.4, b.shoulderY + u * 0.8]]);
  return svg(defsC([[0, '#06070c'], [0.6, '#1c2230'], [1, '#3a4252']]), [
    rect('url(#sky)'), specks(R, 90, 0, 0, 200, 140, '#ffffff', 0.2, 0.9),
    `<ellipse cx="70" cy="64" rx="34" ry="52" fill="#dfe8f2" opacity=".25" filter="url(#smoke)"/>`, `<ellipse cx="70" cy="64" rx="26" ry="44" fill="#0c1018" stroke="#eef4fa" stroke-width="2.4" filter="url(#glow)"/>`, `<ellipse cx="70" cy="64" rx="26" ry="44" fill="none" stroke="#ffffff" stroke-width="1"/>`,
    `<ellipse cx="70" cy="64" rx="18" ry="34" fill="#2a3446"/>`,
    vortex(70, 64, 30, '#c8d4e4', 5, 0.8), isle(26, 30, 18, '#3a4250'), isle(176, 46, 24, '#3a4250'), isle(160, 100, 14, '#30384a'),
    path('M30 124Q100 116 176 124L150 132L120 140L80 140L48 132Z', '#2c323e'), stroke('M30 124Q100 116 176 124', 1, '#8a96a8'),
    g('filter="url(#rim)"', [path(cl, SIL), fig(b), path(cowl(b, 1), SIL), path(sw, SIL)]),
    stroke(`M${r1(b.hands.R[0] + 6)} ${r1(b.hands.R[1] + 2)}L${r1(b.hands.R[0] + 40)} ${r1(b.hands.R[1] + 15)}`, 0.7, '#ffffff', 'opacity=".8"'),
    pool('lh', b.hands.L[0], b.hands.L[1] - 4, 10, '#eef4fa', 0.8), path(sparkle(b.hands.L[0], b.hands.L[1] - 5, 4), '#ffffff'),
    sparkles(R, 12, 40, 10, 190, 110, '#ffffff', 1.6),
  ]);
}

/** C planeswalker 7: a crystal-bodied being with a crown of shards rises over a field of giant crystals, a crystal spear in one hand and a blazing prism in the other casting pale beams across the sky. */
export function pc7() {
  const R = rng(97007);
  const b = hero(100, 120, 90, { build: 1.1, stance: 0.9, armL: [1.0, 0.4, 1.4, 1.6], armR: [1.2, -0.6, 2.2, -1.6] });
  const u = b.unit, sp = shaft(b.hands.L, -82, 44, 34), [px, py] = [b.hands.R[0] + 3, b.hands.R[1] - 7];
  const shoulders = [-1, 1].map((d) => shard(b.head[0] + d * u * 1.0, b.shoulderY + u * 0.2, u * 0.45, u * 1.4, d * 30, SIL)).join('');
  const facets = `M${r1(b.head[0])} ${r1(b.shoulderY + u * 0.3)}L${r1(b.head[0] - u * 0.6)} ${r1(b.waistY)}L${r1(b.head[0])} ${r1(b.hipY + u * 0.2)}L${r1(b.head[0] + u * 0.6)} ${r1(b.waistY)}ZM${r1(b.head[0] - u * 0.9)} ${r1(b.shoulderY + u * 0.4)}L${r1(b.head[0] - u * 0.6)} ${r1(b.waistY)}M${r1(b.head[0] + u * 0.9)} ${r1(b.shoulderY + u * 0.4)}L${r1(b.head[0] + u * 0.6)} ${r1(b.waistY)}`;
  return svg(defsC([[0, '#20242c'], [0.5, '#7a8898'], [1, '#e6eef4']], [lin('cry', [[0, '#ffffff', 0.9], [1, '#8a9aac', 0.8]])]), [
    rect('url(#sky)'), ...[[-30, 0.5], [-10, 0.35], [15, 0.35], [38, 0.5]].map(([a, op]) => beam(px, py, px + Math.sin((a * Math.PI) / 180) * -260, py - Math.cos((a * Math.PI) / 180) * 260, 1, 18, '#ffffff', op * 0.5)).join(''),
    pool('aura', 100, 70, 60, '#f0f6ff', 0.45),
    ...[[18, 126, 16, 54, -10], [40, 126, 12, 36, 8], [166, 126, 18, 60, 8], [186, 126, 10, 34, -6], [140, 128, 10, 26, 18], [62, 128, 8, 22, -16]].map(([x, y, w, h, a]) => shard(x, y, w, h, a, 'url(#cry)', 'stroke="#ffffff" stroke-width=".6"')).join(''),
    ground(124, '#5a6474'), path('M-6 124L20 118L44 124L70 120L100 124L130 118L160 124L190 119L206 124V130H-6Z', '#8a96a6'),
    g('filter="url(#rim)"', [fig(b), shoulders, `<g fill="${SIL}">${shardCrown(b)}</g>`, stroke(sp.d, 2.4), shard(sp.top[0], sp.top[1] + 6, 5, 14, 8, SIL)]),
    stroke(facets, 0.7, '#dfe8f2', 'opacity=".55"'),
    pool('pr', px, py, 22, '#ffffff', 0.95), path(`M${px} ${py - 6}L${px + 5} ${py + 3}L${px - 5} ${py + 3}Z`, '#ffffff'), rays(px, py, 7, 16, 10, '#ffffff', 0.8, 0.8),
    sparkles(R, 18, 10, 10, 190, 120, '#ffffff', 2),
  ]);
}

/** C planeswalker 8+: a legend in a small-crested helm stands on a peak, one arm thrown up to the sky and his staff held high and wide in the other, as huge mountains rip loose from the earth and rise into a cracked silver sky trailing falling rocks above the tiny towns below. */
export function pc8() {
  const R = rng(97008);
  const b = hero(100, 120, 70, { build: 1.05, stance: 1.0, armL: [1.0, -0.9, 1.6, -2.2], armR: [1.2, -0.4, 2.4, -1.1] });
  const u = b.unit, [hx, hy] = b.head, st = shaft(b.hands.R, -58, 30, 12), [lx, ly] = b.hands.L;
  const helm = dome(b, 1.05) + `M${r1(hx - u * 0.42)} ${r1(hy - u * 0.5)}Q${r1(hx - u * 0.15)} ${r1(hy - u * 1.25)} ${r1(hx + u * 0.55)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.25)} ${r1(hy - u * 0.62)}Z`;
  const town = (x, y) => path(`M${x} ${y}v-5h3v-3l2 -2 2 2v3h4v-4h2v7Z`, '#3a404a');
  const mtn = (x, base, w, h) => { const x0 = x - w / 2, P = (a, k) => `${r1(x0 + w * a)} ${r1(base + h * k)}`; return path(`M${P(0, 0)}L${P(0.12, -0.42)}L${P(0.24, -0.55)}L${P(0.4, -1)}L${P(0.52, -0.7)}L${P(0.63, -0.86)}L${P(0.8, -0.45)}L${P(1, 0)}L${P(0.88, 0.22)}L${P(0.72, 0.3)}L${P(0.6, 0.58)}L${P(0.48, 0.42)}L${P(0.36, 0.7)}L${P(0.24, 0.36)}L${P(0.1, 0.2)}Z`, '#353c48', 'stroke="#cfd8e2" stroke-width=".7"') + path(`M${P(0.4, -1)}L${P(0.33, -0.7)}L${P(0.4, -0.76)}L${P(0.46, -0.62)}L${P(0.52, -0.7)}Z`, '#e8eef4', 'opacity=".8"') + pine(x0 + w * 0.2, base - h * 0.44, 5, '#1e232b') + pine(x0 + w * 0.72, base - h * 0.5, 5, '#1e232b') + pine(x0 + w * 0.8, base - h * 0.4, 4, '#1e232b'); };
  const trail = (x, y0, y1, seed) => { const Q = rng(seed); let s = stroke(`M${x - 6} ${y0}L${x - 10} ${y1}M${x + 4} ${y0}L${x + 8} ${y1}M${x} ${y0}V${y1}`, 3, '#c8d0da', 'opacity=".22" filter="url(#smoke)"'); for (let i = 0; i < 9; i++) { const t = i / 9, yy = y0 + (y1 - y0) * t, s2 = 4 - t * 2.6; s += path(`M${r1(-s2)} 0L0 ${r1(-s2)}L${r1(s2)} ${r1(-s2 * 0.3)}L${r1(s2 * 0.6)} ${r1(s2)}Z`, '#353c48', `transform="translate(${r1(x + between(Q, -12, 12))} ${r1(yy)}) rotate(${r1(between(Q, 0, 90))})" stroke="#cfd8e2" stroke-width=".4"`); } return s; };
  return svg(defsC([[0, '#0a0c12'], [0.5, '#4a5262'], [1, '#d6dde6']]), [
    rect('url(#sky)'), pool('sky', 100, 40, 110, '#e8eef6', 0.4), rays(lx, ly, 10, 140, 26, '#ffffff', 0.8, 0.35),
    stroke('M0 14L30 22L46 10M150 8L172 22L200 16M86 4L100 18L118 6', 1, '#ffffff', 'opacity=".6"'),
    trail(36, 76, 128, 97081), trail(168, 66, 128, 97082), trail(100, 34, 70, 97083),
    mtn(100, 30, 44, 24), mtn(36, 62, 76, 56), mtn(168, 54, 68, 48),
    path('M8 136Q36 124 60 136ZM140 136Q168 124 196 136Z', '#15181d'), ground(134, '#22262c'), path('M62 140L82 120H118L138 140Z', '#2a3038'),
    town(4, 136), town(66, 137), town(122, 137), town(188, 136), specks(R, 12, 4, 130, 196, 137, '#ffe8b0', 0.3, 0.7),
    g('filter="url(#rim)"', [path(cape(b, 1, 0.8, 0.3), SIL), fig(b), path(helm, SIL), stroke(st.d, 2.4)]),
    pool('st', st.top[0], st.top[1], 16, '#ffffff', 0.9), circ(st.top[0], st.top[1], 2, '#ffffff'), pool('lh', lx, ly, 14, '#ffffff', 0.9),
    sparkles(R, 22, 0, 0, 200, 110, '#ffffff', 2),
  ]);
}

/* ------------------------------------------------------------------ white */

/** W planeswalker 2: a young paladin in a plumed helm stands on a dawn hillside, round shield on one arm and her sword lifted in salute, a soft gold glow along the blade. */
export function pw2() {
  const R = rng(97102);
  const b = hero(96, 128, 90, { build: 1.1, stance: 0.9, armL: [0.7, 1.0, 0.5, 1.9], armR: [0.9, 0.5, 0.8, -0.7] });
  const u = b.unit, [sx, sy] = b.hands.L, sw = blade(b.hands.R[0], b.hands.R[1], -86, 38, 3);
  return svg(defsW([[0, '#2a3060'], [0.55, '#d09a6a'], [1, '#ffe8b0']]), [
    rect('url(#sky)'), circ(150, 104, 18, '#fff4c8', 'filter="url(#glow)"'), circ(150, 104, 12, '#fffbe8'), ridge(R, 112, 3, 5, '#8a6a58'),
    path('M-6 140Q60 118 100 120Q150 122 206 136V146H-6Z', '#5a4636'), pool('g', b.hands.R[0], b.hands.R[1] - 20, 22, '#fff0c0', 0.6),
    g('filter="url(#rim)"', [fig(b), path(plume(b), SIL), path(sw, SIL), path(`M${r1(b.hands.R[0] - 4)} ${r1(b.hands.R[1] - 1)}h8v2h-8Z`, SIL), circ(sx - u * 0.3, sy - u * 0.4, u * 1.15, SIL)]),
    circ(sx - u * 0.3, sy - u * 0.4, u * 0.85, 'none', 'stroke="#e8b850" stroke-width="1"'), path(sparkle(sx - u * 0.3, sy - u * 0.4, u * 0.55), '#e8b850'),
    stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] - 3)}V${r1(b.hands.R[1] - 36)}`, 0.8, '#fffbe8', 'opacity=".85"'),
    sparkles(R, 10, 50, 10, 160, 90, '#ffffff', 1.8),
  ]);
}

/** W planeswalker 3: a sun-priestess wearing a radiant crown of rays raises her sun-disc staff before a white temple, her other palm open and shedding golden light. */
export function pw3() {
  const R = rng(97103);
  const b = hero(92, 128, 88, { build: 0.95, robe: 1, armL: [1.1, 0.6, 2.0, 0.2], armR: [0.9, -0.5, 1.0, -1.6] });
  const u = b.unit, st = shaft(b.hands.R, -90, 26, 50), [lx, ly] = b.hands.L;
  return svg(defsW([[0, '#3a2a48'], [0.55, '#d0905a'], [1, '#fff0c0']]), [
    rect('url(#sky)'), path('M28 128V56h16v72ZM56 128V56h16v72ZM128 128V56h16v72ZM156 128V56h16v72ZM20 56L100 24L180 56Z', '#e8d8b8', 'opacity=".55"'),
    pool('head', b.head[0], b.head[1], 30, '#fff0b0', 0.8), ground(128, '#8a6a4a'), path('M-6 128H206V132H-6Z', '#c8a878'),
    g('filter="url(#rim)"', [fig(b), path(cowl(b, 1), SIL), path(sunCrown(b), SIL), stroke(st.d, 2.2), circ(st.top[0], st.top[1] - 4, 5, SIL)]),
    pool('sd', st.top[0], st.top[1] - 4, 18, '#ffe890', 0.9), circ(st.top[0], st.top[1] - 4, 3.4, '#fff8d0'), rays(st.top[0], st.top[1] - 4, 6, 12, 12, '#ffe890', 0.9, 0.9),
    pool('pl', lx - 4, ly - 2, 16, '#fff4c8', 0.85), beam(lx - 3, ly, lx - 40, ly + 8, 1, 10, '#fff0b0', 0.35),
    sparkles(R, 14, 20, 30, 120, 110, '#ffffff', 1.8),
  ]);
}

/** W planeswalker 4: an angel-blooded knight in a winged helm stands on a cloud-ringed cliff with great feathered wings spread, a tall spear upright in one hand and a sword held low in the other. */
export function pw4() {
  const R = rng(97104);
  const b = hero(100, 126, 86, { build: 1.1, stance: 1.0, armL: [0.8, 1.0, 1.0, 2.0], armR: [1.0, 0.6, 1.4, -0.2] });
  const u = b.unit, sp = shaft(b.hands.R, -90, 34, 44), sw = blade(b.hands.L[0], b.hands.L[1], 110, 26, 2.6);
  return svg(defsW([[0, '#2a3468'], [0.55, '#c8a07a'], [1, '#fff2c8']]), [
    rect('url(#sky)'), pool('sun', 100, 46, 70, '#fff4d0', 0.6), rays(100, 46, 30, 120, 22, '#fff0c0', 1, 0.4),
    path(cloud(20, 112, 30) + cloud(180, 110, 34) + cloud(100, 136, 40), '#f4e8d8', 'opacity=".75"'),
    path('M40 140L56 126H150L168 140Z', '#5a4a40'),
    g('filter="url(#rim)"', [solid(spreadWing(b.head[0] - 6, b.shoulderY + 6, 62, 40, -1, 6) + spreadWing(b.head[0] + 6, b.shoulderY + 6, 62, 40, 1, 6), SIL), fig(b), path(wingHelm(b), SIL), stroke(sp.d, 2.2), shard(sp.top[0], sp.top[1] + 2, 4, 9, 0, SIL), path(sw, SIL)]),
    pool('tip', sp.top[0], sp.top[1] - 2, 10, '#ffffff', 0.85),
    sparkles(R, 16, 10, 10, 190, 120, '#ffffff', 2),
  ]);
}

/** W planeswalker 5: a mitred lawgiver lifts a glowing stone tablet of law high in one hand and plants a scepter with the other, a vast golden rune circle of judgment shining behind him over a pillared forum. */
export function pw5() {
  const R = rng(97105);
  const b = hero(100, 128, 90, { build: 1.05, robe: 1, armL: [0.9, -0.6, 1.2, -1.9], armR: [1.1, 0.6, 1.6, 1.4] });
  const u = b.unit, [lx, ly] = b.hands.L, sc = shaft(b.hands.R, -90, 18, 34);
  const tab = `M${r1(lx - 9)} ${r1(ly + 1)}V${r1(ly - 14)}a9 7 0 0 1 18 0V${r1(ly + 1)}Z`;
  return svg(defsW([[0, '#241c40'], [0.55, '#a87850'], [1, '#ffe2a0']]), [
    rect('url(#sky)'), `<g filter="url(#glow)" opacity=".7">${glyph(100, 56, 50, '#ffe080', 12)}</g>`, glyph(100, 56, 50, '#fff0b8', 12), glyph(100, 56, 32, '#ffe890', 8),
    path('M14 128V74h10v54ZM36 128V74h10v54ZM154 128V74h10v54ZM176 128V74h10v54ZM8 74h44v-6H8ZM148 74h44v-6H148Z', '#d8c4a0', 'opacity=".7"'),
    ground(128, '#6a5038'), path('M-6 128H206V133H-6Z', '#a8885a'),
    g('filter="url(#rim)"', [fig(b), path(mitre(b), SIL), path(tab, SIL), stroke(sc.d, 2.2), circ(sc.top[0], sc.top[1], 3, SIL)]),
    pool('tb', lx, ly - 8, 22, '#fff0b0', 0.8), path(`M${r1(lx - 7)} ${r1(ly - 1)}V${r1(ly - 13)}a7 5.5 0 0 1 14 0V${r1(ly - 1)}Z`, '#fff4c8'), stroke(`M${r1(lx - 4)} ${r1(ly - 13)}h8M${r1(lx - 4)} ${r1(ly - 9)}h8M${r1(lx - 4)} ${r1(ly - 5)}h6M${r1(lx)} ${r1(ly - 16)}v15`, 0.6, '#b08030'),
    pool('sc', sc.top[0], sc.top[1], 8, '#ffe890', 0.9),
    sparkles(R, 16, 30, 10, 170, 110, '#ffffff', 1.8),
  ]);
}

/** W planeswalker 6: a crowned champion stands on a rocky outcrop thrusting a greatsword high into the sky with his other arm flung wide, cape billowing, as a blazing sunburst breaks the clouds above the small spear-carrying army gathered below. */
export function pw6() {
  const R = rng(97106);
  const b = hero(100, 116, 74, { build: 1.2, stance: 1.1, armL: [1.2, 0.3, 2.1, 0.9], armR: [0.7, -1.1, 0.7, -2.5] });
  const u = b.unit, hx = b.hands.R[0], hy = b.hands.R[1], sw = blade(hx, hy, -76, 31, 4), ta = (-76 * Math.PI) / 180, tip = [hx + Math.cos(ta) * 29, hy + Math.sin(ta) * 29];
  const army = [[14, 134], [26, 136], [38, 134], [50, 137], [150, 136], [162, 134], [174, 137], [186, 134]].map(([x, y]) => soldier(x, y, 13)).join('');
  return svg(defsW([[0, '#2a2a58'], [0.5, '#c08860'], [1, '#ffe8b0']]), [
    rect('url(#sky)'), path(cloud(30, 30, 40) + cloud(170, 26, 44), '#5a4a60', 'opacity=".8"'),
    pool('sun', tip[0], tip[1], 80, '#fff6d0', 0.9), rays(tip[0], tip[1], 16, 150, 32, '#fff0c0', 1.4, 0.55),
    path('M60 140L74 120L88 114H114L128 120L142 140Z', '#4a3a34'), ground(134, '#6a5440'),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.3, 0.6), SIL), fig(b), path(crownHelm(b), SIL), path(sw, SIL), `<path d="M-6 -1.5h12v3h-12Z" transform="translate(${r1(hx)} ${r1(hy)}) rotate(14)"/>`, army]),
    stroke(`M${r1(hx + Math.cos(ta) * 6)} ${r1(hy + Math.sin(ta) * 6)}L${r1(tip[0])} ${r1(tip[1])}`, 1, '#ffffff', 'opacity=".9"'), pool('tip', tip[0], tip[1], 12, '#ffffff', 0.9),
    sparkles(R, 24, 0, 0, 200, 120, '#ffffff', 2.2),
  ]);
}

/* ------------------------------------------------------------------ blue */

/** U planeswalker 2: a young mind-mage with a hair bun and flowing hair, in a fitted coat flaring at the hips, presses two fingers to her temple while a glowing eye of thought hovers over her open palm, invented arcane glyphs drifting around her. */
export function pu2() {
  const R = rng(97202);
  const b = hero(96, 128, 90, { build: 0.72, stance: 0.5, armL: [1.45, -0.2, 0.1, -1.3], armR: [1.0, 0.8, 1.9, 0.5] });
  const u = b.unit, x = b.head[0], [hx, hy] = b.head, [lx, ly] = b.hands.L, [ox, oy] = [b.hands.R[0] + 2, b.hands.R[1] - 12];
  const coat = smooth([[x - u * 0.46, b.waistY - u * 0.25], [x - u * 1.0, b.hipY + u * 0.35], [x - u * 1.05, b.hipY + u * 1.9, 0], [x - u * 0.15, b.hipY + u * 1.6, 0], [x + u * 0.15, b.hipY + u * 1.6, 0], [x + u * 1.05, b.hipY + u * 1.9, 0], [x + u * 1.0, b.hipY + u * 0.35], [x + u * 0.46, b.waistY - u * 0.25]]);
  const pads = [-1, 1].map((d) => `M${r1(x + d * u * 0.85 - u * 0.34)} ${r1(b.shoulderY + u * 0.3)}a${r1(u * 0.34)} ${r1(u * 0.3)} 0 1 0 ${r1(u * 0.68)} 0a${r1(u * 0.34)} ${r1(u * 0.3)} 0 1 0 ${r1(-u * 0.68)} 0Z`).join('');
  const fingers = taper([[lx + u * 0.15, ly - u * 0.08, u * 0.2], [hx - u * 0.42, hy - u * 0.22, u * 0.15]]) + taper([[lx + u * 0.15, ly + u * 0.1, u * 0.2], [hx - u * 0.42, hy + u * 0.0, u * 0.15]]);
  const locks = [0, 1, 2].map((k) => taper([[hx + u * 0.25, hy - u * 0.3 + k * u * 0.22, u * 0.3], [hx + u * 0.75, hy + u * (0.1 + k * 0.25), u * 0.3], [hx + u * (1.15 + k * 0.15), hy + u * (0.6 + k * 0.4), u * 0.22], [hx + u * (1.6 + k * 0.3), hy + u * (1.0 + k * 0.55), u * 0.06]])).join('');
  const glyphs = [
    'M0 0m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5',
    'M-4 -3A5 5 0 0 0 4 -3M0 -5V5M-4 5h8',
    'M0 -6L5 3H-5ZM0 0m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    'M-5 2A5 5 0 0 1 5 2M-3 2A3 3 0 0 1 3 2M0 -6V6',
    'M0 0m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M0 -5V-8M0 5V8M-5 0H-8M5 0H8',
    'M-5 -4Q0 2 5 -4M-5 4Q0 -2 5 4',
  ];
  const dots = [[0, 0], [5, 0], [0, -4], [0, -7], [0, 0], [0, 0]];
  return svg(defsU([[0, '#081430'], [0.6, '#1e4a7e'], [1, '#5a9ac8']]), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 80, '#ffffff', 0.2, 0.8), ridge(R, 116, 4, 5, '#123a5e'), ground(128, '#0c1c30'),
    pool('m', hx, hy, 18, '#8ad0ff', 0.6),
    g('filter="url(#rim)"', [path(locks, SIL), fig(b), path(coat + pads, SIL), path(fingers, SIL), circ(hx - u * 0.12, hy - u * 0.62, u * 0.32, SIL)]),
    stroke(`M${r1(x - u * 0.6)} ${r1(b.waistY - u * 0.15)}h${r1(u * 1.2)}`, 0.8, '#5a8ab8'),
    pool('t', hx - u * 0.55, hy - u * 0.1, 5, '#c8ecff', 0.7),
    pool('o', ox, oy, 18, '#8ad0ff', 0.9), `<ellipse cx="${r1(ox)}" cy="${r1(oy)}" rx="6" ry="3.6" fill="#e8f6ff"/>`, circ(ox, oy, 2, '#1e5a8e'), circ(ox, oy, 0.8, '#ffffff'), rays(ox, oy, 7, 11, 8, '#c8ecff', 0.6, 0.8),
    ...[[44, 46, 1], [150, 34, 0.9], [36, 92, 0.8], [158, 84, 1], [70, 22, 0.7], [128, 104, 0.7]].map(([gx, gy, s], i) => `<g transform="translate(${gx} ${gy}) scale(${s})">${stroke(glyphs[i], 3, '#8ac8ff', 'opacity=".5" filter="url(#glow)"')}${stroke(glyphs[i], 0.9, '#e8f4ff')}${circ(dots[i][0], dots[i][1], 0.9, '#ffffff')}</g>`).join(''),
    sparkles(R, 8, 70, 20, 160, 110, '#ffffff', 1.6),
  ]);
}

/** U planeswalker 3: a tide-caller with long hair streaming in the wind stands on a sea rock with her trident planted, her other hand raised to pull a thick glowing spiral of seawater up out of the waves and around her body. */
export function pu3() {
  const R = rng(97203);
  const b = hero(104, 120, 84, { build: 0.9, stance: 0.8, armL: [1.0, -0.7, 1.3, -2.1], armR: [1.0, 0.7, 1.5, 0.4] });
  const u = b.unit, [hx, hy] = b.head, tr = shaft(b.hands.R, -88, 30, 44), [lx, ly] = b.hands.L, [tx, ty] = tr.top;
  const fork = `M${r1(tx - 6)} ${r1(ty - 8)}L${r1(tx - 6)} ${r1(ty + 1)}H${r1(tx + 6)}V${r1(ty - 8)}L${r1(tx + 4.6)} ${r1(ty - 1)}H${r1(tx + 0.8)}V${r1(ty - 10)}H${r1(tx - 0.8)}V${r1(ty - 1)}H${r1(tx - 4.6)}Z`;
  const locks = [0, 1, 2, 3].map((k) => taper([[hx + u * 0.2, hy - u * 0.3 + k * u * 0.18, u * 0.34], [hx + u * 0.9, hy - u * 0.1 + k * u * 0.24, u * 0.32], [hx + u * (1.6 + k * 0.1), hy + u * (0.3 + k * 0.34), u * 0.24], [hx + u * (2.3 + k * 0.25), hy + u * (0.7 + k * 0.5), u * 0.06]])).join('') + smooth([[hx - u * 0.42, hy + u * 0.1], [hx - u * 0.36, hy - u * 0.45], [hx + u * 0.1, hy - u * 0.58], [hx + u * 0.44, hy - u * 0.3], [hx + u * 0.2, hy - u * 0.35], [hx - u * 0.2, hy - u * 0.1]]);
  const front = [], back = [];
  let run = [], side = null;
  for (let i = 0; i <= 120; i++) {
    const t = i / 120, cx = 104 + (lx - 104) * Math.pow(t, 1.6), cy = 116 + (ly - 6 - 116) * t, r = 40 * (1 - t) + 5, a = Math.PI + t * Math.PI * 4;
    const p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.32, Math.min(1, t * 8) * 9 * (1 - t) + 1.6], s = Math.sin(a) > 0;
    if (side !== null && s !== side) { (side ? front : back).push([...run, p]); run = [run[run.length - 1]]; }
    run.push(p); side = s;
  }
  (side ? front : back).push(run);
  const water = (runs, op) => runs.filter((rr) => rr.length > 1).map((rr) => { const d = taper(rr); return path(d, '#5ab4f0', `opacity="${op * 0.6}" filter="url(#glow)"`) + path(d, '#a8dcff', `opacity="${op}"`) + stroke(smooth(rr.map(([a, c]) => [a, c]), false), 0.7, '#ffffff', `opacity="${op}"`); }).join('');
  return svg(defsU([[0, '#0a1a3a'], [0.55, '#2a6a9e'], [1, '#a0dcf4']]), [
    rect('url(#sky)'), circ(170, 26, 9, '#e8f6ff', 'filter="url(#glow)"'), ridge(R, 100, 3, 5, '#2a5a80', 'opacity=".7"'),
    path('M-6 104H206V146H-6Z', '#124a78'), wave(150, 206, 108, 22, '#2a7ab0'), stroke('M-6 112q30 -4 60 0M150 116q30 -4 56 0', 1, '#c8ecff', 'opacity=".5"'),
    path('M50 118Q60 104 70 112Q78 100 92 110Q104 98 116 110Q130 100 140 112Q150 106 158 118Z', '#6ac0f0', 'opacity=".8"'), pool('up', 104, 112, 46, '#8ad0ff', 0.5),
    water(back, 0.7),
    path('M66 140L78 122L94 118H116L130 124L142 140Z', '#1a2a3a'),
    g('filter="url(#rim)"', [path(locks, SIL), fig(b), stroke(tr.d, 2.2), path(fork, SIL)]),
    water(front, 0.95),
    pool('h', lx, ly - 4, 14, '#c8ecff', 0.95), specks(R, 40, 50, ly - 6, 160, 120, '#ffffff', 0.4, 1.3),
  ]);
}

/** U planeswalker 4: an illusionist in a wide-brimmed pointed hat and cape flicks a wand, two shimmering see-through copies of himself in other poses standing at either side to confuse the eye. */
export function pu4() {
  const R = rng(97204);
  const b = hero(100, 128, 88, { build: 1.0, stance: 0.9, armL: [1.0, 0.8, 1.0, 1.8], armR: [1.1, -0.2, 2.0, -1.0] });
  const g1 = hero(40, 124, 74, { build: 1.0, stance: 1.2, armL: [1.0, -0.8, 1.4, -2.0], armR: [0.6, 1.0, 1.0, 2.0] });
  const g2 = hero(160, 124, 74, { build: 1.0, stance: 0.5, armL: [0.9, 0.6, 1.8, 0.2], armR: [1.0, -0.6, 1.6, -2.0] });
  const u = b.unit, wd = shaft(b.hands.R, -40, 16, 2);
  const ghostHat = (gb) => path(wizHat(gb, -1), '#9ad8ff', 'opacity=".4"');
  return svg(defsU([[0, '#0a0c30'], [0.55, '#2a3a8a'], [1, '#6ab0e0']]), [
    rect('url(#sky)'), vortex(100, 64, 80, '#6ab0ff', 6, 0.8), ground(128, '#10183a'),
    `<g filter="url(#soft)">${ghostOf(g1, '#9ad8ff', 0.3)}${ghostOf(g2, '#9ad8ff', 0.3)}</g>`, ghostHat(g1), ghostHat(g2),
    g('filter="url(#rim)"', [path(cape(b, 1, 1.0, 0.2), SIL), fig(b), path(wizHat(b, 1), SIL), stroke(wd.d, 1.6)]),
    pool('w', wd.top[0], wd.top[1], 14, '#c8ecff', 0.9), path(sparkle(wd.top[0], wd.top[1], 5), '#ffffff'),
    stroke(`M${r1(wd.top[0])} ${r1(wd.top[1])}C${r1(wd.top[0] + 20)} ${r1(wd.top[1] - 20)} 170 30 ${r1(g2.head[0])} ${r1(g2.head[1] + 10)}`, 0.7, '#c8ecff', 'opacity=".6" stroke-dasharray="1.5 2"'),
    sparkles(R, 20, 10, 10, 190, 120, '#e8f6ff', 1.8),
  ]);
}

/** U planeswalker 5: a cowled time-mage raises an hourglass of glowing sand in one hand and holds a tall staff in the other before a giant clock-rune of stopped time, broken gears hanging frozen in the air. */
export function pu5() {
  const R = rng(97205);
  const b = hero(100, 128, 88, { build: 1.0, robe: 1, armL: [1.1, -0.4, 1.5, -1.7], armR: [1.1, 0.6, 1.5, 1.4] });
  const u = b.unit, [lx, ly] = b.hands.L, st = shaft(b.hands.R, -90, 30, 32), hgY = ly - 11;
  const hg = `M${r1(lx - 6)} ${r1(hgY - 9)}h12v2h-1.4Q${r1(lx + 4)} ${r1(hgY - 2)} ${r1(lx + 1)} ${r1(hgY)}Q${r1(lx + 4)} ${r1(hgY + 2)} ${r1(lx + 4.6)} ${r1(hgY + 7)}H${r1(lx + 6)}v2h-12v-2h1.4Q${r1(lx - 4)} ${r1(hgY + 2)} ${r1(lx - 1)} ${r1(hgY)}Q${r1(lx - 4)} ${r1(hgY - 2)} ${r1(lx - 4.6)} ${r1(hgY - 7)}H${r1(lx - 6)}Z`;
  const ticks = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(100 + Math.cos(a) * 44)} ${r1(54 + Math.sin(a) * 44)}L${r1(100 + Math.cos(a) * 52)} ${r1(54 + Math.sin(a) * 52)}`; }).join('');
  return svg(defsU([[0, '#060e28'], [0.55, '#1a4a7e'], [1, '#70b4dc']]), [
    rect('url(#sky)'), `<circle cx="100" cy="54" r="56" fill="#2a6aa8" opacity=".25"/>`, `<circle cx="100" cy="54" r="54" fill="none" stroke="#c8ecff" stroke-width="2" filter="url(#glow)"/>`, `<circle cx="100" cy="54" r="54" fill="none" stroke="#e8f6ff" stroke-width="1"/>`,
    stroke(ticks, 1.6, '#e8f6ff'), stroke('M100 54L130 30M100 54L72 70', 2, '#c8ecff', 'opacity=".8"'),
    gear(28, 34, 12, 8, '#2a5a8a', 'stroke="#c8ecff" stroke-width=".6"'), gear(174, 30, 10, 7, '#2a5a8a', 'stroke="#c8ecff" stroke-width=".6"'), gear(176, 96, 14, 9, '#2a5a8a', 'stroke="#c8ecff" stroke-width=".6"'), gear(22, 92, 9, 6, '#2a5a8a', 'stroke="#c8ecff" stroke-width=".6"'),
    ground(128, '#0c1a30'), path('M-6 128H206V131H-6Z', '#2a4a6a'),
    g('filter="url(#rim)"', [fig(b), path(cowl(b, 1), SIL), stroke(st.d, 2.2), circ(st.top[0], st.top[1], 3.2, SIL), path(hg, SIL)]),
    pool('hg', lx, hgY, 16, '#8ad0ff', 0.8), path(`M${r1(lx - 3.6)} ${r1(hgY - 6)}h7.2Q${r1(lx + 2)} ${r1(hgY - 2)} ${r1(lx)} ${r1(hgY - 0.6)}Q${r1(lx - 2)} ${r1(hgY - 2)} ${r1(lx - 3.6)} ${r1(hgY - 6)}ZM${r1(lx - 3.6)} ${r1(hgY + 7)}Q${r1(lx)} ${r1(hgY + 2)} ${r1(lx + 3.6)} ${r1(hgY + 7)}Z`, '#e8f6ff'),
    pool('st', st.top[0], st.top[1], 10, '#c8ecff', 0.8),
    specks(R, 30, 10, 10, 190, 120, '#e8f6ff', 0.3, 1.1),
  ]);
}

/** U planeswalker 6: a sky sorcerer floats high above the clouds with his cloak streaming, arms flung wide, calling lightning down through his staff as a storm vortex wheels overhead between floating islands. */
export function pu6() {
  const R = rng(97206);
  const b = hero(100, 112, 84, { build: 1.0, stance: 0.35, armL: [1.2, -0.7, 2.4, -1.3], armR: [1.2, -0.7, 2.3, -1.5] });
  const u = b.unit, st = shaft(b.hands.R, -70, 22, 14), [lx, ly] = b.hands.L;
  const cl = smooth([[b.head[0] - u * 0.9, b.shoulderY + u * 0.1], [b.head[0] + u * 0.9, b.shoulderY + u * 0.1], [b.head[0] + u * 1.8, b.hipY + u * 1.0], [b.head[0] + u * 3.0, b.ground + u * 0.4, 0], [b.head[0] + u * 1.4, b.ground - u * 0.2], [b.head[0] + u * 0.5, b.ground + u * 0.9, 0], [b.head[0] - u * 0.8, b.ground - u * 0.3], [b.head[0] - u * 1.4, b.hipY + u * 0.6]]);
  return svg(defsU([[0, '#040a20'], [0.5, '#1a3e78'], [1, '#78b8e0']]), [
    rect('url(#sky)'), vortex(100, 24, 90, '#8ac8ff', 8, 1.4), path(cloud(30, 16, 46) + cloud(170, 12, 50) + cloud(100, 0, 40), '#1a2a4a', 'opacity=".85"'),
    zap(bolt(st.top[0], st.top[1], 168, 6, 97261, 6, 8), 1.6), zap(bolt(st.top[0], st.top[1], 196, 40, 97262, 5, 6), 1.1), zap(bolt(lx, ly, 26, 10, 97263, 6, 8), 1.3),
    isle(26, 68, 30, '#1e3456'), isle(176, 76, 34, '#1e3456'), path('M18 66l3 -6 3 3 3 -5 3 8ZM166 74l4 -7 3 4 4 -6 4 9Z', '#2a4a6a'),
    path(cloud(20, 132, 40) + cloud(100, 140, 50) + cloud(180, 132, 40), '#c8e0f0', 'opacity=".8"'),
    g('filter="url(#rim)"', [path(cl, SIL), fig(b), path(hair(b, 1, 1.4, 1.2), SIL), stroke(st.d, 2.2)]),
    pool('st', st.top[0], st.top[1], 14, '#e8f6ff', 0.95), pool('lh', lx, ly, 12, '#c8ecff', 0.9),
    sparkles(R, 14, 10, 30, 190, 120, '#ffffff', 1.8),
  ]);
}
