// Artifacts, part 5: multicolored crafted objects and machines (two to five colors), one object per card.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, sparkle, solid, blobPath, flame } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, stroke, bolt, zap, beam, dome, glyph, rays, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const lit = (kids) => g('filter="url(#rim)"', kids);

const BRASS = '#e0b868', GOLD = '#ffd870', COPPER = '#e88a4a', STEEL = '#b8cce8';
const BLUE = '#6ac8ff', VIOLET = '#b070ff', RED = '#ff5a2a', GREEN = '#5ad86a', WHITE = '#fff2c0';
/** A toothed gear outline with a hub hole. */
const gearD = (x, y, r, n = 10, hole = 0.35) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r * 1.2 : r; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return d + `ZM${r1(x + r * hole)} ${r1(y)}a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(-r * hole * 2)} 0a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(r * hole * 2)} 0Z`; };
const gearS = (x, y, r, n, fill, extra = '') => path(gearD(x, y, r, n), fill, `fill-rule="evenodd" ${extra}`);
const ringD = (cx, cy, r) => `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
const spokes = (cx, cy, r0, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return `M${r1(cx + Math.cos(a) * r0)} ${r1(cy + Math.sin(a) * r0)}L${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`; }).join('');
/** A thin bright edge line on top of a silhouette (gilding, plate seams). */
const trim = (d, color, w = 0.7, op = 0.85) => stroke(d, w, color, `opacity="${op}"`);
const rivets = (pts, color = BRASS, r = 0.8) => pts.map(([x, y]) => circ(x, y, r, color)).join('');
/** A glowing gem: halo, colored body, white glint. */
const gem = (x, y, r, color) => circ(x, y, r * 2.6, color, 'opacity=".45" filter="url(#glow)"') + circ(x, y, r, color) + circ(x - r * 0.3, y - r * 0.3, r * 0.35, '#ffffff');
const glowLine = (d, w, col, core) => stroke(d, w * 3, col, 'opacity=".5" filter="url(#glow)"') + stroke(d, w, core);
/** A spoked wheel drawn as strokes (use inside the rim group). */
const wheel = (x, y, r, n = 8, w = 2.4) => stroke(ringD(x, y, r), w) + stroke(spokes(x, y, 0, r, n), w * 0.5) + circ(x, y, r * 0.24, SIL);
/** A tiny soldier for scale: helmeted head, shoulders, legs, a spear and a round shield. */
const soldier = (x, y, h, d = 1) => {
  const u = h / 8, top = y - h;
  return `M${r1(x - u)} ${r1(top + 2 * u)}h${r1(2 * u)}l${r1(0.3 * u)} ${r1(3 * u)}h${r1(-2.6 * u)}Z` +
    `M${r1(x - u * 0.9)} ${r1(top + 5 * u)}h${r1(u * 0.8)}l${r1(-0.2 * u)} ${r1(3 * u)}h${r1(-0.8 * u)}ZM${r1(x + u * 0.1)} ${r1(top + 5 * u)}h${r1(u * 0.8)}l${r1(0.2 * u)} ${r1(3 * u)}h${r1(-0.8 * u)}Z` +
    blobPath(x, top + 1.2 * u, 0.85 * u) + `M${r1(x - 1.2 * u)} ${r1(top + 1.2 * u)}h${r1(2.4 * u)}v${r1(0.4 * u)}h${r1(-2.4 * u)}ZM${r1(x - 0.35 * u)} ${r1(top + 0.5 * u)}l${r1(0.35 * u)} ${r1(-0.8 * u)}l${r1(0.35 * u)} ${r1(0.8 * u)}Z` +
    `M${r1(x + d * 1.6 * u - 0.25 * u)} ${r1(y)}V${r1(top - 1.5 * u)}h${r1(0.5 * u)}V${r1(y)}ZM${r1(x + d * 1.6 * u - 0.6 * u)} ${r1(top - 1.5 * u)}l${r1(0.6 * u)} ${r1(-1.6 * u)}l${r1(0.6 * u)} ${r1(1.6 * u)}Z` +
    blobPath(x - d * 1.0 * u, top + 3.6 * u, 1.5 * u);
};
const soldiers = (list, fill = SIL) => solid(list.map(([x, y, h, d]) => soldier(x, y, h, d)).join(''), fill);
/** Chain links along a quadratic curve. */
const chain = (x0, y0, cx, cy, x1, y1, n, s) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1; const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy); const a = (Math.atan2(dy, dx) * 180) / Math.PI + (i % 2 ? 90 : 0); return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(s * (i % 2 ? 0.6 : 1.2))}" ry="${r1(s * 0.6)}" fill="none" stroke="${SIL}" stroke-width="${r1(s * 0.45)}" transform="rotate(${r1(a)} ${r1(x)} ${r1(y)})"/>`; }).join('');
/** A small spire town on a line, for scale. */
const town = (x0, y, s, fill) => path(`M${x0} ${y}v${-8 * s}h${5 * s}v${-4 * s}l${2 * s} ${-3 * s}l${2 * s} ${3 * s}v${4 * s}h${6 * s}v${-6 * s}h${4 * s}v${-14 * s}l${2 * s} ${-6 * s}l${2 * s} ${6 * s}v${14 * s}h${5 * s}v${-9 * s}h${7 * s}v${9 * s}h${4 * s}v${-5 * s}h${5 * s}V${y}Z`, fill);
const windows = (R, n, x0, x1, y0, y1, color) => Array.from({ length: n }, () => `<rect x="${r1(between(R, x0, x1))}" y="${r1(between(R, y0, y1))}" width=".9" height="1.2" fill="${color}"/>`).join('');
/** A branching tree with a ragged leafy canopy. */
const tree = (R, x, y, h, fill) => {
  let d = taper([[x, y, h * 0.09], [x, y - h * 0.5, h * 0.06], [x - h * 0.05, y - h * 0.7, h * 0.03]]) + taper([[x, y - h * 0.45, h * 0.04], [x + h * 0.18, y - h * 0.68, h * 0.02]]) + taper([[x, y - h * 0.4, h * 0.04], [x - h * 0.2, y - h * 0.6, h * 0.02]]);
  for (let i = 0; i < 14; i++) { const a = between(R, Math.PI, Math.PI * 2.05), rr = between(R, 0.05, 0.3) * h; d += blobPath(x + Math.cos(a) * rr * 1.1, y - h * 0.68 + Math.sin(a) * rr * 0.75, h * between(R, 0.08, 0.13)); }
  return path(d, fill);
};
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}v${r1(2 * s)}h${r1(-8 * s)}v${r1(-2 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><path d="M${r1(x)} ${r1(y + 2.6 * s)}l${r1(-0.9 * s)} ${r1(1.6 * s)}h${r1(1.8 * s)}Z"/></g>`;
const candle = (x, gy, h, col = '#ffd070') => path(`M${r1(x - 1.4)} ${gy}v${-h}h2.8v${h}Z`, SIL) + `<ellipse cx="${x}" cy="${gy - h - 2.4}" rx="2.6" ry="4" fill="${col}" opacity=".5" filter="url(#glow)"/><path d="M${x} ${gy - h - 5}q1.6 2.6 0 4.4q-1.6 -1.8 0 -4.4Z" fill="#fff4d8"/>`;
const wisp = (x, y, s, col, op = 0.7) => `<path d="M${x} ${y}c${r1(-6 * s)} ${r1(-6 * s)} ${r1(6 * s)} ${r1(-10 * s)} 0 ${r1(-18 * s)}c${r1(-5 * s)} ${r1(-6 * s)} ${r1(5 * s)} ${r1(-10 * s)} ${r1(2 * s)} ${r1(-16 * s)}" fill="none" stroke="${col}" stroke-width="${r1(2.2 * s)}" stroke-linecap="round" opacity="${op}" filter="url(#soft)"/>`;

/* ------------------------------------------------------------------ blue-red */

/** UR artifact 2: a copper lightning coil on a workbench crackling blue arcs into its two brass electrodes, a red forge glowing on one side and a stormy blue window on the other. */
export function aur2() {
  const R = rng(150201);
  const dev = 'M70 104H130V114H70ZM72 114h6v4h-6ZM122 114h6v4h-6Z' + 'M92 60H108V104H92Z' + 'M73 104V80h3v24ZM124 104V80h3v24Z' + blobPath(74.5, 78, 3.4) + blobPath(125.5, 78, 3.4) + 'M98.5 52V42h3v10Z' + blobPath(100, 40, 3.2) + 'M88 102h24v3H88Z';
  const coils = Array.from({ length: 11 }, (_, i) => `M92 ${64 + i * 4}L108 ${62 + i * 4}`).join('');
  return svg(base([[0, '#ff8a3a'], [0.42, '#5a2a44'], [0.62, '#1a2a5a'], [1, '#2a6ab0']], '#dff0ff', [lin('dark', [[0, '#05060c', 0.85], [0.7, '#05060c', 0]])]), [
    rect('url(#sky)'), rect('url(#dark)'),
    path('M-6 0H58V112H-6Z', '#1a0c0c'), path('M10 112V82Q30 58 50 82V112Z', '#ff7a2a'), pool('forge', 30, 96, 52, '#ff6a20', 0.75),
    path(flames(R, 7, 14, 46, 112, 8, 20, 4, 8), 'url(#fire)'), stroke('M-6 30H58M-6 50H58M20 0V30M40 30V50M8 50V70', 1, '#2a1414'),
    path('M146 76V34Q164 16 182 34V76Z', '#3a8ad8'), pool('win', 164, 50, 34, '#6ab8ff', 0.5), stroke('M164 22V76M146 52H182', 2.2, '#0a0e18'),
    zap(bolt(176, 28, 168, 62, 3, 5, 4), 0.8, '#8ad0ff', '#ffffff'), stroke('M150 40l-3 8M158 60l-3 8M174 66l-3 8M172 42l-3 8', 0.5, '#d8f0ff', 'opacity=".6"'),
    pool('top', 100, 48, 46, '#6ac8ff', 0.55),
    ground(112, '#1a1216'), path('M-6 112H206v2H-6Z', '#4a2a22'),
    lit([solid(dev), `<ellipse cx="100" cy="56" rx="18" ry="5.6" fill="${SIL}"/>`]),
    trim(coils, COPPER, 1.3, 0.95), trim('M70 104H130', BRASS, 0.6, 0.7), trim('M83 56a17 5 0 0 1 34 0', '#bfe4ff', 0.6, 0.7),
    circ(84, 109, 2.6, '#1a1a1a', `stroke="${BRASS}" stroke-width=".6"`), stroke('M84 109l1.6 -1.6', 0.5, RED), circ(116, 109, 2.6, '#1a1a1a', `stroke="${BRASS}" stroke-width=".6"`), stroke('M116 109l-1 -2', 0.5, BLUE),
    zap(bolt(84, 57, 75, 76, 11, 5, 4), 1, '#6ab8ff', '#f4faff'), zap(bolt(116, 57, 125, 76, 12, 5, 4), 1, '#6ab8ff', '#f4faff'),
    zap(bolt(100, 37, 116, 12, 13, 6, 5), 0.9, '#6ab8ff', '#f4faff'), zap(bolt(100, 37, 82, 16, 14, 5, 5), 0.7, '#6ab8ff', '#f4faff'),
    gem(100, 40, 1.6, '#bfeaff'), gem(74.5, 78, 1.2, '#ffb070'), gem(125.5, 78, 1.2, '#ffb070'),
    specks(R, 18, 10, 60, 70, 110, '#ffc070', 0.3, 0.9), sparkles(R, 5, 70, 10, 130, 60, '#e8f6ff', 2),
  ]);
}

/** UR artifact 3: a rune-banded spell-cannon on a wheeled carriage at a sea cliff, blasting a roaring fireball wrapped in blue lightning out over the waves. */
export function aur3() {
  const R = rng(150301);
  const T = 'translate(74 90) rotate(-26)';
  const barrel = 'M-16 -9H48L56 -7.5H64V-11H72V11H64V7.5H56L48 9H-16Q-21 0 -16 -9Z' + blobPath(-22, 0, 3.4) + 'M-21 -1.4h5v2.8h-5Z';
  const carriage = 'M52 98L98 98L92 86L80 82L60 84Z' + taper([[58, 96, 7], [24, 114, 4]]) + 'M20 112h8v4h-8Z';
  return svg(base([[0, '#0c1a44'], [0.5, '#2a5aa6'], [0.82, '#e07a50'], [1, '#ffc080']], '#e4f2ff'), [
    rect('url(#sky)'), pool('sun', 160, 96, 60, '#ff9a50', 0.6),
    path('M120 100H206V146H120Z', '#1a3a70'), stroke('M130 106h20M160 112h28M140 120h30M170 104h16', 0.8, '#8ac8ff', 'opacity=".6"'),
    path(cloud(30, 26, 22) + cloud(110, 18, 16), '#3a5a9a', 'opacity=".5" filter="url(#soft)"'),
    path('M-6 108Q40 100 90 104Q124 106 136 112L146 146H-6Z', '#1a1418'),
    pool('blast', 156, 50, 54, '#ff7a30', 0.7),
    lit([solid(carriage), `<g transform="${T}">${solid(barrel)}</g>`, wheel(80, 102, 13, 10, 2.8)]),
    `<g transform="${T}">${trim('M4 -9V9M22 -8.6V8.6M40 -8.4V8.4', BLUE, 1.6, 0.9)}${stroke('M4 -9V9M22 -8.6V8.6M40 -8.4V8.4', 3.4, BLUE, 'opacity=".4" filter="url(#glow)"')}${trim('M-14 -8H46', BRASS, 0.6, 0.6)}${gem(13, 0, 1.4, '#9ae0ff')}${gem(31, 0, 1.4, '#9ae0ff')}</g>`,
    rivets([[80, 102], [70, 90], [86, 92]], BRASS, 0.9),
    rays(144, 58, 4, 16, 12, '#fff0c0', 1, 0.7),
    path('M142 62L156 44Q168 30 182 34Q192 44 184 58Q172 70 150 66Z', 'url(#fire)', 'opacity=".8"'),
    circ(170, 46, 22, '#ff8a30', 'opacity=".5" filter="url(#glow)"'), circ(170, 46, 15, 'url(#fire)'), circ(172, 44, 8, '#fff6c4'),
    `<g transform="rotate(-26 170 46)">${path(flames(R, 6, 160, 182, 34, 6, 12, 3, 6), 'url(#fire)')}</g>`,
    zap(`M144 60Q156 28 178 28Q194 32 190 50Q184 68 164 64Q150 60 160 46Q168 38 178 44`, 0.9, '#6ab8ff', '#f4faff'), zap(bolt(170, 36, 190, 18, 21, 5, 4), 0.8, '#6ab8ff', '#f4faff'), zap(bolt(168, 58, 188, 70, 22, 4, 4), 0.7, '#6ab8ff', '#f4faff'),
    specks(R, 22, 130, 20, 200, 80, '#ffc070', 0.3, 1), sparkles(R, 4, 120, 20, 196, 80, '#e8f6ff', 2),
  ]);
}

/** UR artifact 4: an inventor's clockwork ornithopter with great ribbed fan wings and a whirring propeller flies over a sunset sea, its blue core glowing in the cabin and red fire trailing from its exhaust. */
export function aur4() {
  const R = rng(150401);
  const hx = 100, hy = 70;
  const fan = (a0, a1, r, n) => { let d = `M${hx} ${hy}`; const P = []; for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; P.push([hx + Math.cos(a) * r * (i === 0 || i === n ? 0.82 : 1), hy + Math.sin(a) * r * (i === 0 || i === n ? 0.82 : 1)]); } P.forEach(([x, y], i) => { if (!i) d += `L${r1(x)} ${r1(y)}`; else { const [px, py] = P[i - 1], mx = (x + px) / 2, my = (y + py) / 2; d += `Q${r1(hx + (mx - hx) * 0.86)} ${r1(hy + (my - hy) * 0.86)} ${r1(x)} ${r1(y)}`; } }); return { d: d + 'Z', ribs: P.map(([x, y]) => `M${hx} ${hy}L${r1(x)} ${r1(y)}`).join('') }; };
  const L = fan(184, 244, 62, 6), Rw = fan(296, 356, 62, 6);
  const hull = smooth([[66, 80, 0], [84, 76], [120, 76], [140, 81, 0], [132, 92], [112, 98], [88, 98], [72, 92]]) + 'M92 76V70H108V76Z' + 'M64 82L52 72L50 78L56 86L50 94L64 88Z' + 'M74 90H56V95H76Z';
  const prop = 'M140 82h7v2h-7Z' + `M149 70q3 0 3 13q0 13 -3 13q-3 0 -3 -13q0 -13 3 -13Z`;
  return svg(base([[0, '#142a62'], [0.5, '#7a3a5a'], [0.78, '#ff7a40'], [1, '#ffd08a']], '#ffe8d0'), [
    rect('url(#sky)'), pool('sun', 150, 108, 46, '#ffd090', 0.7), circ(150, 108, 12, '#fff0c8'),
    path(cloud(30, 30, 20) + cloud(170, 26, 16), '#c06a7a', 'opacity=".45" filter="url(#soft)"'),
    path('M-6 110H206V146H-6Z', '#1c3a78'), stroke('M140 114h20M134 120h34M144 128h16M20 118h18M60 126h22', 0.9, '#ffc08a', 'opacity=".7"'),
    path('M10 110L16 96h8l6 14Z', '#141420'), path('M18 96V76h4v20ZM16 76h8l-4 -5Z', '#141420'), circ(20, 79, 4, '#ffe0a0', 'opacity=".6" filter="url(#glow)"'),
    lit([path(L.d, SIL), path(Rw.d, SIL), solid(hull), solid(prop), blobPath(hx, hy, 4)]),
    trim(L.ribs + Rw.ribs, BRASS, 0.8, 0.85), trim('M70 84H136', BRASS, 0.5, 0.6),
    ...[90, 102, 114, 124].map((x) => circ(x, 86, 2, '#8ad8ff') + circ(x, 86, 4, BLUE, 'opacity=".35" filter="url(#glow)"')).join(''),
    gem(100, 73, 2, '#9ae6ff'), path(sparkle(100, 73, 5), '#e8faff'),
    stroke('M149 70q-6 13 0 26', 0.6, '#ffffff', 'opacity=".5"'),
    path('M56 91Q46 85 32 89Q42 91 40 95Q46 93 56 95Z', 'url(#fire)'), path('M56 93Q42 91 24 95', 'none', 'stroke="#ffb060" stroke-width="3" opacity=".5" filter="url(#glow)"'),
    path(cloud(26, 96, 8) + cloud(14, 94, 6), '#6a4a5a', 'opacity=".5" filter="url(#soft)"'),
    specks(R, 14, 0, 0, 200, 100, '#ffe0c0', 0.3, 0.8),
  ]);
}

/** UR artifact 5: a towering storm engine of iron lattice and copper on a furnace hall, its crown sphere drawing blue lightning down from the storm clouds while red furnace light pours from the windows over a tiny town. */
export function aur5() {
  const R = rng(150501);
  const tower = 'M80 104L94 38H106L120 104H112L102 46H98L88 104Z' + blobPath(100, 30, 9) + 'M99 21V8h2v13Z' + 'M92 40H108V43H92Z';
  const brace = 'M86 92L114 80M114 92L86 80M89 76L111 64M111 76L89 64M92 60L108 50M108 60L92 50';
  const hall = 'M56 112V92L66 84H134L144 92V112Z' + 'M64 86V70h7v16ZM129 86V66h7v20Z';
  return svg(base([[0, '#04081c'], [0.45, '#1c3470'], [0.8, '#8a3a3a'], [1, '#ff8a3a']], '#dce8ff'), [
    rect('url(#sky)'), pool('furn', 100, 104, 80, '#ff6a2a', 0.55),
    path(cloud(30, 14, 30) + cloud(100, 8, 34) + cloud(170, 14, 30) + cloud(60, 22, 18) + cloud(140, 22, 20), '#22305a', 'opacity=".95"'),
    path(cloud(100, 12, 20), '#5a7ac8', 'opacity=".5" filter="url(#soft)"'),
    pool('crown', 100, 30, 40, '#6ac8ff', 0.6),
    path('M-6 116Q50 108 100 112Q150 108 206 114V146H-6Z', '#140e12'),
    town(4, 116, 0.6, '#1c1418'), town(160, 116, 0.6, '#1c1418'), windows(R, 10, 6, 46, 104, 114, '#ffb050'), windows(R, 10, 162, 196, 104, 114, '#ffb050'),
    path(cloud(68, 64, 12) + cloud(134, 58, 14), '#c06030', 'opacity=".45" filter="url(#smoke)"'),
    lit([solid(tower), stroke(brace, 1.6), `<ellipse cx="100" cy="66" rx="28" ry="6" fill="none" stroke="${SIL}" stroke-width="2.6"/>`, solid(hall), soldiers([[36, 128, 10, 1], [46, 129, 10, -1], [160, 128, 10, 1]])]),
    trim('M72 66a28 6 0 0 0 56 0', COPPER, 0.8, 0.85), rivets([[72, 66], [128, 66], [86, 71], [114, 71], [100, 72]], COPPER, 1),
    ...[76, 88, 112, 124].map((x) => path(`M${x - 3} 108v-8a3 3 0 0 1 6 0v8Z`, '#ff8a3a') + circ(x, 103, 6, '#ff7a2a', 'opacity=".4" filter="url(#glow)"')).join(''),
    path('M94 112v-10a6 6 0 0 1 12 0v10Z', '#ffb050'),
    trim('M56 92L66 84H134L144 92', COPPER, 0.6, 0.7), circ(100, 30, 6, '#bfeaff', 'opacity=".5"'), gem(100, 30, 3, '#d8f4ff'),
    zap(bolt(100, 8, 70, -4, 31, 5, 5), 1.1, '#6ab8ff', '#f4faff'), zap(bolt(101, 9, 140, -2, 32, 5, 5), 1.1, '#6ab8ff', '#f4faff'),
    zap(bolt(108, 30, 170, 18, 33, 6, 6), 0.8, '#6ab8ff', '#f4faff'), zap(bolt(92, 30, 26, 24, 34, 6, 6), 0.8, '#6ab8ff', '#f4faff'),
    zap('M72 66Q100 56 128 66', 0.6, '#6ab8ff', '#e8f6ff'),
    specks(R, 18, 0, 80, 200, 120, '#ffb060', 0.3, 0.9),
  ]);
}

/* ------------------------------------------------------------------ white-black */

/** WB artifact 2: a pierced silver censer swinging on its chain in a chapel, golden embers shining through its lid as gold and violet incense smoke curls up past a sunlit window. */
export function awb2() {
  const R = rng(160201);
  const cx = 100;
  const body = `M${cx - 3} 50h6v-4h-6Z` + blobPath(cx, 46, 2.6) + smooth([[cx - 17, 68, 0], [cx - 15, 58], [cx - 6, 51], [cx + 6, 51], [cx + 15, 58], [cx + 17, 68, 0]]) + `M${cx - 19} 67H${cx + 19}V72H${cx - 19}Z` + smooth([[cx - 18, 72, 0], [cx + 18, 72, 0], [cx + 12, 84], [cx, 88], [cx - 12, 84]]) + `M${cx - 3} 87h6l3 6h-12Z` + `M${cx - 20} 68h-3v3h3ZM${cx + 20} 68h3v3h-3Z`;
  const holes = [[-10, 62], [-4, 58], [4, 58], [10, 62], [0, 64], [-7, 66], [7, 66]].map(([dx, dy]) => `<path d="M${cx + dx - 1.4} ${dy + 1.6}v-1.8a1.4 1.4 0 0 1 2.8 0v1.8Z" fill="#ffe08a"/>`).join('');
  return svg(base([[0, '#ffe8a8'], [0.38, '#b0804a'], [0.62, '#4a2a52'], [1, '#14061e']], '#fff0d0', [lin('dark', [[0, '#0a0410', 0.75], [0.55, '#0a0410', 0]])]).map((d, i) => (i ? d : d.replace('x2="0" y2="1"', 'x2="1" y2="0"'))), [
    rect('url(#sky)'), rect('url(#dark)'),
    path('M20 20Q34 4 48 20V84H20Z', '#fff2c8'), stroke('M34 10V84M20 44H48', 2, '#5a3a22'), beam(34, 40, 96, 140, 14, 34, '#fff0c0', 0.25),
    path('M150 0V112H206V0Z', '#140818', 'opacity=".7"'), path('M160 112V40Q172 26 184 40V112Z', '#2a1034'),
    pool('c', cx, 66, 44, '#ffd070', 0.5), pool('v', 150, 40, 60, '#9a50e0', 0.35),
    ground(112, '#1a1018'), path('M-6 112H206v2H-6Z', '#5a3a2a'),
    candle(60, 112, 10), candle(140, 112, 8, '#c890ff'),
    lit([chain(cx, -4, cx, 20, cx, 44, 11, 1.6), solid(body)]),
    stroke(`M${cx - 6} 51L${cx - 14} 44L${cx} -4M${cx + 6} 51L${cx + 14} 44L${cx} -4`, 0.6, '#b8a898', 'opacity=".5"'),
    holes, circ(cx, 62, 16, '#ffc860', 'opacity=".25" filter="url(#glow)"'), trim(`M${cx - 19} 67H${cx + 19}M${cx - 18} 72H${cx + 18}`, GOLD, 0.6, 0.8), gem(cx, 79, 1.5, '#d090ff'),
    wisp(cx - 6, 50, 1, '#ffe8b0', 0.75), wisp(cx + 6, 50, 1.1, '#c890ff', 0.7), wisp(cx, 46, 0.8, '#ffffff', 0.5),
    path('M110 36Q130 26 126 12Q122 4 134 0', 'none', 'stroke="#b070ff" stroke-width="3" opacity=".45" filter="url(#smoke)"'), path('M90 36Q72 24 78 10Q82 2 70 -2', 'none', 'stroke="#ffd890" stroke-width="3" opacity=".45" filter="url(#smoke)"'),
    specks(R, 22, 40, 10, 170, 100, '#ffe8b0', 0.3, 0.9),
  ]);
}

/** WB artifact 3: a gilded house-shaped ossuary reliquary on a candlelit altar, a glowing skull resting behind its arched crystal window under a golden cross while violet mist pools below. */
export function awb3() {
  const R = rng(160301);
  const box = 'M70 78H130V106H70ZM88 102V88Q100 76 112 88V102Z';
  const roof = 'M66 79L74 62H126L134 79Z' + 'M98.5 62V44h3v18ZM94 49h12v3H94Z' + blobPath(74, 60, 2.4) + blobPath(126, 60, 2.4) + 'M72 106h6l-2 6h-3ZM122 106h6l1 6h-3Z';
  return svg(base([[0, '#1a0828'], [0.5, '#5a2a5a'], [0.85, '#c8925a'], [1, '#ffe0a0']], '#fff0c8'), [
    rect('url(#sky)'), rays(100, 66, 20, 140, 28, '#ffe6a0', 1.4, 0.35), pool('g', 100, 70, 70, '#ffd070', 0.55),
    path('M0 0V112H24V30Q12 14 0 30ZM176 112V30Q188 14 200 30V112Z', '#1a0a20', 'opacity=".8"'),
    path('M40 112H160V118H40Z', '#2a1428'), path('M44 118H156V146H44Z', '#1e0e1e'), stroke('M44 124H156', 1.2, GOLD, 'opacity=".5"'),
    ground(130, '#120814'), path(cloud(40, 126, 26) + cloud(160, 128, 28) + cloud(100, 136, 30), '#9a5ad0', 'opacity=".5" filter="url(#smoke)"'),
    path('M88 102V88Q100 76 112 88V102Z', '#4a2a6a'), pool('w', 100, 92, 14, '#d8a0ff', 0.9),
    path(skullD(100, 90, 1), '#1a0c22'), sockets(100, 90, 1, '#e0b0ff'),
    lit([path(box, SIL, 'fill-rule="evenodd"'), solid(roof), candle(52, 112, 14), candle(148, 112, 14)]),
    trim('M88 102V88Q100 76 112 88V102', GOLD, 0.9, 0.9), trim('M70 78H130M70 106H130M66 79L74 62H126L134 79', GOLD, 0.6, 0.75),
    trim('M74 82h10v20h-10ZM116 82h10v20h-10Z', GOLD, 0.5, 0.55), gem(79, 92, 1.4, VIOLET), gem(121, 92, 1.4, VIOLET), gem(100, 70, 1.6, '#ffe8a0'),
    gem(100, 50.5, 1.4, '#fff4d0'), path(sparkle(100, 50, 6), '#ffffff'),
    stroke('M88 98l24 -10', 0.4, '#ffffff', 'opacity=".3"'),
    specks(R, 20, 30, 20, 170, 110, '#ffe8b0', 0.3, 0.9), specks(R, 10, 30, 110, 170, 136, '#d8a0ff', 0.4, 1),
  ]);
}

/** WB artifact 7: a colossal cathedral-crypt engine rolling on great treads, twin spires and a golden gear rose window above an open crypt door that pours violet ghosts over tiny soldiers. */
export function awb7() {
  const R = rng(160701);
  const nave = 'M64 108V50L100 30L136 50V108Z' + 'M40 108V40L51 12L62 40V108Z' + 'M138 108V40L149 12L160 40V108Z' + 'M50.5 12V4h1v8ZM148.5 12V4h1v8Z' + 'M99 30V20h2v10ZM96 23h8v2h-8Z' + 'M30 108V78L40 70V108ZM170 108V78L160 70V108Z' + 'M70 52V36h6v12ZM124 48V34h6v18Z' + 'M28 82V54h7v28ZM165 82V54h7v28ZM26 52h11v3H26ZM163 52h11v3h-11Z';
  const tread = 'M26 106H174Q182 106 182 114Q182 122 174 122H26Q18 122 18 114Q18 106 26 106Z';
  return svg(base([[0, '#120620'], [0.45, '#4a2058'], [0.78, '#c07a5a'], [1, '#ffd890']], '#fff0d0'), [
    rect('url(#sky)'), pool('sun', 100, 72, 90, '#ffd890', 0.45),
    peaks(R, 116, 6, 18, 7, '#3a1e3a', 'opacity=".75"'), town(150, 120, 0.5, '#24122a'), town(4, 120, 0.45, '#24122a'),
    path(cloud(73, 30, 12) + cloud(127, 26, 12), '#9a5ad0', 'opacity=".45" filter="url(#smoke)"'),
    ground(124, '#140a16'),
    lit([solid(nave), path(tread, SIL), ...[34, 58, 82, 106, 130, 154, 170].map((x) => wheel(x, 114, 6.5, 6, 1.8)).join('')]),
    stroke(tread, 0.7, '#c8a0e0', 'opacity=".6" stroke-dasharray="2 2"'), ...[34, 58, 82, 106, 130, 154, 170].map((x) => stroke(ringD(x, 114, 6.5) + spokes(x, 114, 1.6, 6.5, 6), 0.6, x % 2 ? GOLD : '#c8a0e0', 'opacity=".75"')).join(''),
    path(cloud(31, 40, 12) + cloud(22, 26, 14) + cloud(169, 40, 12) + cloud(180, 24, 14), '#a860e0', 'opacity=".55" filter="url(#smoke)"'), stroke('M32 82L40 104M168 82L160 104', 1.6, '#c8a0e0', 'opacity=".7"'),
    circ(100, 64, 20, '#ffd070', 'opacity=".5" filter="url(#glow)"'), gearS(100, 64, 14, 12, '#ffd070'), circ(100, 64, 5, '#fff6d0'), trim(spokes(100, 64, 5, 14, 8), '#a06a20', 0.8, 0.8),
    path('M88 108V90Q100 76 112 90V108Z', '#6a2a9a'), pool('door', 100, 98, 22, '#c070ff', 0.9),
    ...[[46, 70], [46, 90], [154, 70], [154, 90]].map(([x, y]) => path(`M${x - 2.4} ${y + 8}v-6a2.4 2.4 0 0 1 4.8 0v6Z`, '#ffd070')).join(''),
    ...[[76, 66], [124, 66], [76, 86], [124, 86]].map(([x, y]) => path(`M${x - 2} ${y + 8}v-6a2 2 0 0 1 4 0v6Z`, '#c890ff')).join(''),
    trim('M64 50L100 30L136 50M40 40L51 12L62 40M138 40L149 12L160 40', GOLD, 0.6, 0.6),
    wisp(94, 104, 1.2, '#d8a8ff', 0.7), wisp(104, 106, 1.4, '#e0b8ff', 0.6),
    path('M88 108Q70 116 50 130Q70 126 80 132Q92 120 100 116Q110 122 120 134Q130 124 150 130Q128 116 112 108Z', '#b070ff', 'opacity=".4" filter="url(#smoke)"'),
    lit([soldiers([[62, 138, 9, 1], [72, 139, 9, -1], [128, 138, 9, 1], [138, 139, 9, -1], [146, 137, 8.5, 1]])]),
    specks(R, 20, 0, 0, 200, 100, '#ffe8c0', 0.3, 0.9),
  ]);
}

/* ------------------------------------------------------------------ white-green */

/** WG artifact 2: a blessed harvest sickle, its crescent blade gleaming with golden runes and its handle wound in green vine, propped beside a bound sheaf of wheat in a golden evening field. */
export function awg2() {
  const R = rng(170201);
  const sx = 82;
  let stalks = '', ears = '';
  for (let i = 0; i < 19; i++) {
    const t = i / 18 - 0.5, bx = sx + t * 20, tx = sx + t * 56, ty = 56 + Math.abs(t) * 18 + between(R, -2, 2);
    stalks += `M${r1(bx)} 120Q${r1(sx + t * 5)} 96 ${r1(tx)} ${r1(ty)}`;
    const a = t * 70 - 90, ex = tx + Math.cos((a * Math.PI) / 180) * 5, ey = ty + Math.sin((a * Math.PI) / 180) * 5;
    ears += `<ellipse cx="${r1(ex)}" cy="${r1(ey)}" rx="2" ry="5.4" fill="${SIL}" transform="rotate(${r1(a + 90)} ${r1(ex)} ${r1(ey)})"/>`;
  }
  const blade = smooth([[134, 92], [146, 76], [146, 58], [134, 46], [116, 46, 0], [131, 53], [138, 62], [138, 76], [130, 90]]);
  const handle = taper([[132, 90, 3.8], [140, 106, 4], [146, 121, 4.2]]) + 'M128 88l9 -1 1 6 -9 1Z';
  return svg(base([[0, '#1e4a52'], [0.45, '#a8a050'], [0.8, '#ffcf70'], [1, '#fff2c0']], '#fff6d0'), [
    rect('url(#sky)'), circ(40, 92, 14, '#fff6d0'), pool('sun', 40, 92, 70, '#ffe6a0', 0.6), rays(40, 92, 18, 120, 22, '#fff0b0', 1, 0.3),
    ridge(R, 98, 4, 4, '#4a7a3a'), ridge(R, 106, 3, 5, '#2e5a26'),
    tree(R, 14, 102, 30, '#244a22'), tree(R, 180, 104, 34, '#244a22'), tree(R, 194, 104, 24, '#2a5226'),
    ...[[166, 108], [20, 110]].map(([x, y]) => path(`M${x - 4} ${y}L${x - 1} ${y - 9}L${x - 5} ${y - 14}h10L${x + 1} ${y - 9}L${x + 4} ${y}Z`, '#3a5a2a')).join(''),
    ground(118, '#1a3a18'), path('M-6 118H206v2H-6Z', '#6a8a3a'),
    lit([stroke(stalks, 1.3), ears, path(`M${sx - 8} 96h16v5h-16Z`, SIL), solid(blade), solid(handle)]),
    trim(`M${sx - 8} 98.5h16`, GREEN, 1.4, 0.95), path(`M${sx + 8} 98q5 -4 8 0q-4 4 -8 0Z`, GREEN),
    stroke('M131 53Q138 62 138 76Q138 84 130 90', 1.2, '#fff6d8', 'opacity=".9"'), stroke('M131 53Q138 62 138 76Q138 84 130 90', 3, GOLD, 'opacity=".45" filter="url(#glow)"'),
    stroke('M141 76l2 -2M141 68l2 -1M138 59l1 -2M131 52l1 -2', 2.6, GOLD, 'opacity=".55" filter="url(#glow)"'), stroke('M141 76l2 -2M141 68l2 -1M138 59l1 -2M131 52l1 -2', 0.8, '#fff8d8'),
    stroke('M135 96l4 1M137 101l4 1M139 106l4 1M141 111l4 1', 1, GREEN), path('M142 98q4 -3 6 0q-3 3 -6 0ZM138 108q-4 -2 -6 1q3 2 6 -1Z', GREEN),
    path(sparkle(120, 46, 5), '#ffffff'), sparkles(R, 4, 60, 26, 150, 60, '#fff6d0', 2),
    specks(R, 22, 0, 40, 200, 116, '#fff0b0', 0.3, 0.9),
  ]);
}

/** WG artifact 3: a druid's lantern woven from living branches hangs from an old oak bough, a golden seed of light glowing inside its leafy cage and lighting the green forest path. */
export function awg3() {
  const R = rng(170301);
  const lx = 112, top = 42, bot = 98;
  const bough = taper([[-8, 18, 9], [40, 22, 7], [90, 22, 5], [130, 18, 3.4], [150, 12, 1.6]]) + taper([[60, 22, 3], [74, 10, 1.6]]) + taper([[100, 21, 2.4], [108, 30, 1.2]]);
  const ribs = [-1, -0.45, 0.45, 1].map((k) => `M${lx} ${top + 2}C${r1(lx + k * 22)} ${top + 10} ${r1(lx + k * 22)} ${bot - 16} ${lx} ${bot - 4}`).join('');
  const leaves = [[96, 60, -40], [128, 58, 40], [94, 82, -20], [130, 80, 30], [108, 46, -60], [118, 96, 120], [70, 14, -30], [140, 10, 20], [30, 14, -10]].map(([x, y, a]) => `<path d="M${x} ${y}q4 -5 9 0q-5 5 -9 0Z" fill="${SIL}" transform="rotate(${a} ${x} ${y})"/>`).join('');
  return svg(base([[0, '#06140e'], [0.5, '#1e4a2a'], [0.85, '#7a8a3a'], [1, '#d8c070']], '#f0ffd0'), [
    rect('url(#sky)'), rays(lx, 72, 20, 130, 24, '#fff0a0', 1.2, 0.25),
    tree(R, 20, 120, 80, '#0e2a16'), tree(R, 182, 118, 86, '#0e2a16'), tree(R, 150, 116, 50, '#163a1e'), tree(R, 50, 116, 46, '#163a1e'),
    path('M60 140Q90 118 104 114Q116 112 130 114Q150 118 170 140Z', '#6a6a2a', 'opacity=".55"'), pool('path', 112, 116, 40, '#ffe08a', 0.4),
    ground(116, '#0e2210'), path('M-6 116Q100 108 206 116V122H-6Z', '#1a3a1a'),
    pool('lamp', lx, 72, 50, '#e8f070', 0.75),
    circ(lx, 72, 11, '#ffe890', 'opacity=".8" filter="url(#glow)"'), circ(lx, 72, 6.5, '#fff8d0'), path(`M${lx} 65q4 6 0 12q-4 -6 0 -12Z`, GREEN),
    lit([solid(bough), stroke(`M108 30Q110 36 ${lx} ${top}`, 1.2), stroke(ribs, 2.2), stroke(`M${lx - 14} ${top + 14}Q${lx} ${top + 18} ${lx + 14} ${top + 14}M${lx - 15} ${bot - 22}Q${lx} ${bot - 18} ${lx + 15} ${bot - 22}`, 1.4), blobPath(lx, top + 1, 3.4), taper([[lx, bot - 5, 3], [lx + 1, bot + 6, 1]]), leaves]),
    trim(ribs, '#c8e070', 0.4, 0.6),
    ...[[20, 40], [40, 80], [70, 100], [150, 50], [170, 90], [140, 104], [60, 60], [180, 30]].map(([x, y]) => circ(x, y, 2.6, '#d8ff80', 'opacity=".5" filter="url(#glow)"') + circ(x, y, 0.8, '#f8ffd0')).join(''),
    specks(R, 18, 60, 40, 170, 110, '#fff0a0', 0.3, 0.8),
  ]);
}

/* ------------------------------------------------------------------ white-red */

/** WR artifact 2: a great curved war horn bound in gold bands rests on a carved wooden stand atop a battlement, its call rolling out in rings of gold and red toward the dawn. */
export function awr2() {
  const R = rng(180201);
  const horn = taper([[52, 66, 2.4], [62, 80, 5], [82, 90, 8], [108, 86, 11], [128, 72, 14], [140, 56, 17]]) + `M44 60h10v4l-2 3h-6l-2 -3Z`;
  const stand = 'M80 118V98h5v20ZM112 118V96h5v22Z' + 'M76 100Q82 104 89 100L90 90H87L86 98Q82 100 79 98L78 90H75Z' + 'M108 98Q114 102 121 98L122 86H119L118 96Q114 98 111 96L110 86H107Z' + 'M70 116H130V121H70Z' + 'M84 108H113V111H84Z';
  const wall = 'M-6 121H206V146H-6ZM-6 121V108h18v13ZM24 121V108h18v13ZM158 121V108h18v13ZM188 121V108h18v13Z';
  return svg(base([[0, '#2a0a10'], [0.45, '#a8301c'], [0.78, '#ff9a40'], [1, '#ffe6a0']], '#fff0d0'), [
    rect('url(#sky)'), circ(176, 98, 13, '#fff4d0'), pool('sun', 176, 98, 70, '#ffd890', 0.6),
    peaks(R, 110, 6, 20, 6, '#5a1e1a', 'opacity=".8"'),
    ...[[20, 108, 1], [180, 108, -1]].map(([x, y, d]) => stroke(`M${x} ${y}V70`, 1.4, '#1a0a0a') + path(`M${x} 70h${d * 16}l${-d * 4} 6l${d * 4} 6h${-d * 16}Z`, '#8a1a14')).join(''),
    lit([path(wall, SIL), solid(horn), solid(stand)]),
    ...[[0, 1], [1, 1.6], [2, 2.2]].map(([i, s]) => `<ellipse cx="${150 + i * 10}" cy="${48 - i * 6}" rx="${r1(6 * s)}" ry="${r1(11 * s)}" transform="rotate(-38 ${150 + i * 10} ${48 - i * 6})" fill="none" stroke="${i % 2 ? RED : GOLD}" stroke-width="1.4" opacity="${r1(0.85 - i * 0.2)}" stroke-dasharray="${i ? '4 3' : ''}"/>`).join(''),
    `<ellipse cx="140" cy="56" rx="4.5" ry="9" transform="rotate(-38 140 56)" fill="#ffb050"/>`, circ(140, 56, 10, '#ffb050', 'opacity=".4" filter="url(#glow)"'),
    trim('M60 76l4 -3M78 88l2 -4M101 90l0 -6M124 80l-3 -6', GOLD, 2.2, 0.95), trim('M80 98V118M117 96V118M70 116H130', '#ffd0a0', 0.5, 0.6), trim('M54 68Q80 94 110 88Q128 80 136 62', '#fff0c0', 0.5, 0.6),
    gem(90, 90, 1.4, RED), gem(115, 84, 1.4, RED), stroke('M66 82Q84 108 104 92', 0.9, '#6a3a1a'),
    specks(R, 18, 100, 10, 200, 100, '#ffe0a0', 0.3, 0.9),
  ]);
}

/** WR artifact 3: a war standard planted on a battle-scarred hill, its golden sunburst finial blazing and its tattered banner burning along the edges against a red and gold sky. */
export function awr3() {
  const R = rng(180301);
  const pole = 'M98.6 22V124h2.8V22Z' + 'M78 30H122V33H78Z' + blobPath(78, 31.5, 2) + blobPath(122, 31.5, 2);
  const banner = 'M81 33H119V82Q116 92 112 90L106 98L100 88L94 98L88 90Q84 92 81 82Z';
  const sun = blobPath(100, 16, 5.5) + Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(100 + Math.cos(a - 0.15) * 5)} ${r1(16 + Math.sin(a - 0.15) * 5)}L${r1(100 + Math.cos(a) * 10)} ${r1(16 + Math.sin(a) * 10)}L${r1(100 + Math.cos(a + 0.15) * 5)} ${r1(16 + Math.sin(a + 0.15) * 5)}Z`; }).join('');
  const debris = taper([[40, 124, 2], [56, 104, 1.4]]) + 'M54 106l4 -6 1 5Z' + taper([[156, 124, 2], [146, 108, 1.4]]) + 'M147 110l-3 -6 4 2Z' + `M60 126a7 4.5 -20 1 1 14 -3a7 4.5 -20 1 1 -14 3Z` + `M134 127a6 4 15 1 1 12 2a6 4 15 1 1 -12 -2Z` + taper([[170, 126, 1.6], [180, 112, 1.2]]);
  return svg(base([[0, '#2a0808'], [0.5, '#b83a1a'], [0.8, '#ffa040'], [1, '#fff0b0']], '#fff0d0'), [
    rect('url(#sky)'), rays(100, 16, 12, 150, 30, '#fff0b0', 1.4, 0.35), pool('sun', 100, 18, 50, '#ffe0a0', 0.7),
    path(cloud(30, 60, 30) + cloud(176, 70, 32), '#4a1410', 'opacity=".6" filter="url(#smoke)"'),
    ridge(R, 112, 4, 4, '#4a1a14'), path('M-6 140Q30 118 100 116Q170 118 206 132V146H-6Z', '#1a0c0c'),
    lit([solid(pole), path(banner, SIL), solid(sun), solid(debris)]),
    path(blobPath(100, 16, 4), '#fff4c8'), circ(100, 16, 9, GOLD, 'opacity=".5" filter="url(#glow)"'),
    path(blobPath(100, 56, 9), 'none', `stroke="${GOLD}" stroke-width="1.6"`), stroke(spokes(100, 56, 10.5, 15, 8), 1.2, GOLD), circ(100, 56, 4, RED),
    trim('M81 33H119', GOLD, 0.8, 0.9),
    circ(114, 84, 18, '#ff7a2a', 'opacity=".5" filter="url(#glow)"'),
    path(flames(R, 5, 108, 120, 92, 10, 20, 4, 7) + flames(R, 4, 92, 106, 100, 8, 16, 4, 6) + flames(R, 4, 116, 122, 82, 8, 16, 3, 6) + flames(R, 3, 117, 122, 64, 6, 12, 3, 5), 'url(#fire)'),
    path(flames(R, 3, 110, 118, 94, 6, 10, 2, 3), '#fff6c4'), circ(68, 124, 1.6, GOLD), circ(140, 125, 1.4, GOLD),
    path(cloud(130, 46, 10), '#3a1010', 'opacity=".55" filter="url(#smoke)"'),
    specks(R, 26, 100, 20, 180, 100, '#ffb050', 0.3, 1),
  ]);
}

/** WR artifact 4: a suit of sun-forged plate armor on its stand before a roaring forge, a golden sun blazing on the breastplate and its seams still glowing red-hot beside the anvil and hammer. */
export function awr4() {
  const R = rng(180401);
  const armor = smooth([[92, 40, 0], [91, 28], [100, 20], [109, 28], [108, 40, 0]]) + 'M93 40H107V46H93Z' +
    smooth([[80, 50], [100, 46], [120, 50], [118, 70], [112, 86], [100, 90], [88, 86], [82, 70]]) + blobPath(77, 54, 8) + blobPath(123, 54, 8) +
    'M86 88H114L116 100H84Z' + taper([[74, 58, 7], [72, 74, 5.6], [74, 88, 5]]) + blobPath(74, 92, 3.6) + taper([[126, 58, 7], [128, 74, 5.6], [126, 88, 5]]) + blobPath(126, 92, 3.6) +
    'M98.6 100V118h2.8V100Z' + 'M84 118H116V122H84Z';
  const anvil = 'M18 92H52L60 88V92L54 96H46L42 104H48V110H22V104H28L24 96H18Z';
  const hammer = 'M56 108L68 94L70 96L58 110Z' + 'M64 90l8 -4 4 6 -8 4Z';
  return svg(base([[0, '#1a0806'], [0.5, '#7a2a10'], [0.85, '#e8803a'], [1, '#ffd890']], '#fff0d0'), [
    rect('url(#sky)'),
    path('M140 24H206V118H140Z', '#2a120c'), path('M150 118V76Q172 54 194 76V118Z', '#ff7a2a'), pool('forge', 172, 94, 60, '#ff7a2a', 0.8),
    path(flames(R, 8, 154, 190, 118, 10, 26, 5, 10), 'url(#fire)'), stroke('M140 44H206M140 64H206M160 24V44M184 44V64', 1, '#3a1a10'),
    pool('sun', 100, 68, 60, '#ffd070', 0.5), rays(100, 66, 12, 70, 18, '#fff0b0', 1, 0.3),
    ground(118, '#1a0e0a'), path('M-6 118H206v2H-6Z', '#6a3a1a'),
    lit([solid(armor), solid(anvil), solid(hammer)]),
    `<rect x="93" y="30" width="14" height="2.4" rx="1" fill="#ff8a3a"/>`, circ(100, 31, 6, '#ff6a2a', 'opacity=".45" filter="url(#glow)"'), trim('M100 21V40', GOLD, 0.6, 0.7),
    circ(100, 66, 13, GOLD, 'opacity=".55" filter="url(#glow)"'), stroke(spokes(100, 66, 6, 11, 12), 1.2, GOLD), circ(100, 66, 5.5, '#fff0b0'),
    stroke('M82 70Q90 84 100 88Q110 84 118 70M86 88H114M84 100H116M77 47Q77 60 84 62M123 47Q123 60 116 62', 1.4, '#ff6a2a', 'opacity=".55" filter="url(#glow)"'),
    trim('M82 70Q90 84 100 88Q110 84 118 70M86 88H114M84 100H116M77 47Q77 60 84 62M123 47Q123 60 116 62', '#ffb060', 0.7, 0.95),
    trim('M18 92H52L60 88', '#ffd0a0', 0.6, 0.7), path('M60 112q6 -4 14 -2', 'none', 'stroke="#ff8a3a" stroke-width=".6"'),
    specks(R, 30, 130, 40, 200, 116, '#ffc070', 0.3, 1), sparkles(R, 4, 70, 20, 130, 50, '#fff6d0', 2),
  ]);
}

/* ------------------------------------------------------------------ white-blue */

/** WU artifact 2: a crystal scepter with a glowing blue gem head held in golden claws, standing in its cradle on a marble pedestal in a sunlit throne hall. */
export function awu2() {
  const R = rng(190201);
  const scep = 'M98.4 42V96h3.2V42Z' + blobPath(100, 60, 3) + blobPath(100, 78, 2.6) + 'M95 96H105L103 102H97Z' +
    'M93 40Q92 32 96 28L98 34ZM107 40Q108 32 104 28L102 34Z' + 'M94 40H106V44H94Z' + 'M94 42Q86 40 82 32Q90 36 96 38ZM106 42Q114 40 118 32Q110 36 104 38Z';
  const ped = 'M86 102H114L110 108H90Z' + 'M92 108H108V124H92Z' + 'M84 124H116V130H84Z' + 'M90 102Q100 96 110 102Z';
  const crystal = 'M100 6L107 18L105 36L100 40L95 36L93 18Z';
  return svg(base([[0, '#0e2a5a'], [0.5, '#4a8acc'], [0.82, '#e8d4a0'], [1, '#fff6d8']], '#f4f8ff'), [
    rect('url(#sky)'),
    ...[20, 160].map((x) => path(`M${x} 112V36Q${x + 10} 20 ${x + 20} 36V112Z`, '#bfe0ff', 'opacity=".55"') + stroke(`M${x + 10} 26V112M${x} 64H${x + 20}`, 1.4, '#2a4a78')).join(''),
    path('M-6 0H14V130H-6ZM46 0H60V130H46ZM140 0H154V130H140ZM186 0H206V130H186Z', '#1a2c4a', 'opacity=".8"'),
    beam(100, -10, 100, 130, 10, 40, '#fff4d0', 0.25), pool('g', 100, 26, 50, '#bfe6ff', 0.7),
    ground(130, '#14203a'), path('M-6 130H206v2H-6Z', '#c8b080', 'opacity=".6"'),
    lit([solid(scep), solid(ped)]),
    path(crystal, '#5ab8ff'), path('M100 6L107 18L100 22L93 18Z', '#c8ecff'), path('M100 22V40L95 36L93 18Z', '#3a8ae0'), circ(100, 22, 16, BLUE, 'opacity=".45" filter="url(#glow)"'), path(sparkle(102, 14, 6), '#ffffff'),
    trim('M98.4 46V94', GOLD, 0.6, 0.8), trim('M94 40H106M90 102Q100 96 110 102M84 124H116', GOLD, 0.7, 0.85), gem(100, 60, 1.3, GOLD), gem(100, 78, 1.1, '#9ae0ff'),
    sparkles(R, 6, 60, 10, 140, 70, '#ffffff', 2.4), specks(R, 20, 40, 0, 160, 120, '#fff6d8', 0.3, 0.9),
  ]);
}

/** WU artifact 3: a golden astrolabe held upright in the ring cradle of an ornate swan-necked brass stand on a desk, its star-map plate glowing blue before a great arched observatory window where a telescope points out at the dawn. */
export function awu3() {
  const R = rng(190301);
  const cx = 100, cy = 54, ro = 23, ri = 18, rc = 27;
  const arch = 'M30 112V40Q30 6 100 4Q170 6 170 40V112Z';
  const wall = 'M-6 -6H206V146H-6Z' + 'M36 106V42Q36 12 100 10Q164 12 164 42V106Z';
  const frame = 'M30 112V40Q30 4 100 2Q170 4 170 40V112H164V42Q164 12 100 10Q36 12 36 42V112Z' + 'M74 12h3v94h-3ZM123 12h3v94h-3ZM36 62H164V65H36Z' + 'M26 104H174V110H26Z';
  const scope = taper([[138, 92, 5], [172, 46, 4], [186, 24, 3.4]]) + 'M134 96l6 -8 5 4 -6 8Z' + taper([[146, 82, 1.6], [134, 112, 1.4]]) + taper([[146, 82, 1.6], [156, 112, 1.4]]) + taper([[146, 82, 1.6], [146, 112, 1.4]]) + 'M144 78h6v6h-6Z';
  const stand = `<ellipse cx="${cx}" cy="111" rx="17" ry="3.6" fill="${SIL}"/>` + path(`M${cx - 12} 110Q${cx} 100 ${cx + 12} 110Z`, SIL) +
    path(taper([[cx, 104, 4.4], [cx + 9, 99, 3.4], [cx + 10, 92, 2.8], [cx + 3, 87, 2.6], [cx, rc + cy - 1, 3]]) + blobPath(cx + 11, 95, 2.4), SIL) +
    `<path d="M${r1(cx - rc * 0.98)} ${r1(cy - rc * 0.2)}A${rc} ${rc} 0 1 0 ${r1(cx + rc * 0.98)} ${r1(cy - rc * 0.2)}" fill="none" stroke="${SIL}" stroke-width="3.2"/>` +
    path(blobPath(cx - rc * 0.98, cy - rc * 0.2 - 2, 2.6) + blobPath(cx + rc * 0.98, cy - rc * 0.2 - 2, 2.6) + `M${cx - rc - 2} ${cy - 1.5}h6v3h-6ZM${cx + rc - 4} ${cy - 1.5}h6v3h-6Z`, SIL);
  const mater = ringD(cx, cy, ro) + ringD(cx, cy, ri) + `M${cx - 3.5} ${cy - ro + 1}h7l-1 -5h-5Z`;
  const rete = `<circle cx="${cx}" cy="${cy - 3}" r="11" fill="none" stroke="${SIL}" stroke-width="1.8"/><circle cx="${cx}" cy="${cy}" r="${ri}" fill="none" stroke="${SIL}" stroke-width="1.4"/>` + stroke(spokes(cx, cy, 3, ri, 6, 0.3), 1.2) + stroke(`M${cx - 21} ${cy + 8}L${cx + 21} ${cy - 8}`, 2.4) + `<circle cx="${cx}" cy="${cy - ro - 7}" r="3.2" fill="none" stroke="${SIL}" stroke-width="1.6"/>`;
  return svg(base([[0, '#06143a'], [0.5, '#2a5a9a'], [0.75, '#e0b878'], [1, '#ffe6a8']], '#f4f0ff'), [
    rect('url(#sky)'), specks(R, 50, 36, 10, 164, 60, '#e8f4ff', 0.3, 1),
    stroke('M42 24L54 32L64 26M136 20L150 30L158 24', 0.4, '#bfeaff', 'opacity=".5"'),
    pool('dawn', 100, 104, 70, '#ffd890', 0.7), circ(100, 106, 9, '#fff4d0'), ridge(R, 100, 3, 6, '#2a3a5a'),
    path(wall, '#0e1630', 'fill-rule="evenodd"'), pool('room', 100, 70, 110, '#ffd890', 0.18),
    ground(112, '#2a1c14'), path('M-6 112H206v2H-6Z', '#a07a4a'), stroke('M-6 124H206', 0.6, '#4a3424'),
    circ(cx, cy, ri, '#1a4a8a'), pool('plate', cx, cy, ri, '#6ac8ff', 0.95), specks(R, 16, cx - 14, cy - 14, cx + 14, cy + 14, '#ffffff', 0.3, 0.8),
    lit([solid(frame), solid(scope), stand, path(mater, SIL, 'fill-rule="evenodd"'), rete]),
    trim('M30 40Q30 4 100 2Q170 4 170 40M26 104H174', '#c8a868', 0.6, 0.5), trim('M140 90L172 47', BRASS, 0.6, 0.8), circ(186, 24, 3, '#bfeaff', 'opacity=".6" filter="url(#glow)"'),
    stroke(spokes(cx, cy, ri + 1.2, ro - 1.2, 40), 0.5, GOLD, 'opacity=".9"'), `<circle cx="${cx}" cy="${cy}" r="${ro}" fill="none" stroke="${GOLD}" stroke-width=".7"/>`,
    `<path d="M${r1(cx - rc * 0.98)} ${r1(cy - rc * 0.2)}A${rc} ${rc} 0 1 0 ${r1(cx + rc * 0.98)} ${r1(cy - rc * 0.2)}" fill="none" stroke="${BRASS}" stroke-width=".8" opacity=".9"/>`,
    trim(`M${cx} 104Q${cx + 9} 99 ${cx + 10} 92Q${cx + 9} 88 ${cx + 2} 86`, BRASS, 0.6, 0.8), `<ellipse cx="${cx}" cy="110" rx="16" ry="3" fill="none" stroke="${BRASS}" stroke-width=".6" opacity=".8"/>`,
    ...[[cx - 8, cy - 11], [cx + 10, cy - 2], [cx - 3, cy + 11], [cx + 5, cy - 15], [cx - 13, cy + 2]].map(([x, y]) => gem(x, y, 0.8, '#d8f4ff')).join(''),
    gem(cx, cy, 1.5, GOLD), trim(`M${cx - 21} ${cy + 8}L${cx + 21} ${cy - 8}`, GOLD, 0.5, 0.8), gem(cx - rc * 0.98, cy - rc * 0.2 - 2, 1, GOLD), gem(cx + rc * 0.98, cy - rc * 0.2 - 2, 1, GOLD),
    sparkles(R, 3, 120, 14, 160, 50, '#ffffff', 2.2),
  ]);
}

/** WU artifact 4: a small sky-skiff with a white sail and swept brass wings glides among sunlit clouds, a blue keel crystal holding it aloft above the open sky. */
export function awu4() {
  const R = rng(190401);
  const hull = smooth([[54, 76, 0], [100, 78], [146, 74, 0], [138, 86], [120, 94], [86, 94], [66, 88]]) + 'M146 74L158 70L150 78Z' + 'M98.8 78V24h2.4v54Z' + 'M80 34H122V36H80ZM84 66H118V68H84Z' + 'M56 76L48 64L52 64L60 74Z';
  const wingL = smooth([[80, 80, 0], [62, 64], [28, 44, 0], [46, 58], [32, 58, 0], [52, 68], [40, 70, 0], [64, 80]]);
  const wingR = smooth([[120, 80, 0], [138, 64], [172, 44, 0], [154, 58], [168, 58, 0], [148, 68], [160, 70, 0], [136, 80]]);
  return svg(base([[0, '#1a4a9a'], [0.5, '#5aa0e0'], [0.85, '#f0dca0'], [1, '#fff4d0']], '#f8fbff'), [
    rect('url(#sky)'), circ(160, 30, 11, '#fff8e0'), pool('sun', 160, 30, 60, '#fff0c0', 0.7),
    path(cloud(30, 120, 34) + cloud(110, 128, 40) + cloud(186, 118, 30), '#ffffff', 'opacity=".85"'), path(cloud(60, 132, 30) + cloud(150, 136, 34), '#e8ecf4'),
    path(cloud(20, 40, 14) + cloud(70, 22, 10), '#ffffff', 'opacity=".5" filter="url(#soft)"'),
    beam(100, 96, 100, 126, 3, 16, '#9ad8ff', 0.4),
    lit([solid(hull), path(wingL, SIL), path(wingR, SIL)]),
    path('M82 37Q100 32 120 37Q126 52 118 65Q100 60 84 65Q78 52 82 37Z', '#fff8e8'), path('M82 37Q100 32 120 37Q126 52 118 65Q100 60 84 65Q78 52 82 37Z', 'none', `stroke="${GOLD}" stroke-width=".8"`),
    path('M100 40l3 6 6 1 -4 4 1 6 -6 -3 -6 3 1 -6 -4 -4 6 -1Z', '#5ab0f0'), path('M101 24l10 3 -10 3Z', '#5ab0f0'),
    trim('M80 80Q60 62 30 45M120 80Q140 62 170 45M60 70L44 62M140 70L156 62', BRASS, 0.7, 0.9), trim('M56 78H144', GOLD, 0.6, 0.7),
    ...[76, 92, 108, 124].map((x) => circ(x, 84, 1.4, '#fff0c0')).join(''),
    path('M100 94l-4 6 4 8 4 -8Z', '#8ad8ff'), circ(100, 100, 7, BLUE, 'opacity=".55" filter="url(#glow)"'),
    path('M40 80q2 -2 4 0q2 -2 4 0M170 56q2 -2 4 0q2 -2 4 0', 'none', `stroke="${SIL}" stroke-width=".7"`),
    sparkles(R, 4, 120, 10, 190, 60, '#ffffff', 2), specks(R, 12, 0, 0, 200, 100, '#ffffff', 0.3, 0.8),
  ]);
}

/** WU artifact 5: a rune-carved wardstone obelisk turns within golden gyroscope rings on a stepped dais, projecting a shimmering blue shield dome over the tiny town around it. */
export function awu5() {
  const R = rng(190501);
  const ob = 'M92 104L94 44L100 34L106 44L108 104Z' + 'M78 104H122V109H78ZM72 109H128V114H72Z';
  const runes = 'M100 50v6M98 60l2 2 2 -2M98 68h4M100 74v5M97 84l3 3 3 -3M98 92h4';
  return svg(base([[0, '#081a44'], [0.55, '#2a5a9a'], [0.85, '#c8b07a'], [1, '#ffe6a8']], '#f4f8ff'), [
    rect('url(#sky)'), specks(R, 30, 0, 0, 200, 50, '#e8f4ff', 0.3, 0.9),
    peaks(R, 108, 8, 24, 6, '#1e3a68', 'opacity=".8"'),
    pool('core', 100, 66, 60, '#ffe6a0', 0.5),
    path('M2 114H198V140H2Z', '#3a5a8a', 'opacity=".25"'),
    ground(114, '#142038'),
    town(8, 116, 0.55, SIL), town(150, 116, 0.55, SIL), windows(R, 10, 10, 50, 104, 113, '#ffd890'), windows(R, 10, 152, 192, 104, 113, '#ffd890'),
    dome(100, 116, 96, 98, '#8ad8ff'), path('M4 116A96 98 0 0 1 196 116Z', '#6ac8ff', 'opacity=".08"'),
    lit([solid(ob), `<ellipse cx="100" cy="68" rx="30" ry="30" fill="none" stroke="${SIL}" stroke-width="2.6"/>`, `<ellipse cx="100" cy="68" rx="30" ry="9" fill="none" stroke="${SIL}" stroke-width="2.4" transform="rotate(-20 100 68)"/>`, `<ellipse cx="100" cy="68" rx="11" ry="30" fill="none" stroke="${SIL}" stroke-width="2.2" transform="rotate(24 100 68)"/>`, `M98 98h4v6h-4Z`.replace(/.*/, (d) => path(d, SIL))]),
    `<ellipse cx="100" cy="68" rx="30" ry="30" fill="none" stroke="${GOLD}" stroke-width=".8"/>`, `<ellipse cx="100" cy="68" rx="30" ry="9" fill="none" stroke="${GOLD}" stroke-width=".7" transform="rotate(-20 100 68)"/>`, `<ellipse cx="100" cy="68" rx="11" ry="30" fill="none" stroke="${GOLD}" stroke-width=".6" transform="rotate(24 100 68)"/>`,
    stroke(runes, 2.4, BLUE, 'opacity=".6" filter="url(#glow)"'), stroke(runes, 0.8, '#e8f8ff'),
    gem(100, 36, 2.2, '#fff4c8'), rays(100, 36, 4, 18, 10, '#fff4c8', 0.8, 0.7), trim('M78 104H122M72 109H128', GOLD, 0.6, 0.7),
    sparkles(R, 8, 20, 30, 180, 100, '#bfeaff', 2), specks(R, 16, 10, 40, 190, 110, '#bfeaff', 0.3, 0.8),
  ]);
}

/** WU artifact 6: a towering celestial clock rises above the clouds, its great astronomical dial turning a golden sun hand and a silver moon hand while day blazes on one side of the sky and starry night falls on the other. */
export function awu6() {
  const R = rng(190601);
  const cx = 100, cy = 58;
  const tower = 'M72 140V34H128V140Z' + 'M68 34L100 4L132 34Z' + 'M99.4 4V-2h1.2V4Z' + 'M66 84H134V88H66ZM80 140V100h40v40Z' + 'M60 140V96h12v44ZM128 140V96h12v44Z' + 'M58 96l8 -10 8 10ZM126 96l8 -10 8 10Z';
  const dialHole = ringD(cx, cy, 24);
  return svg(base([[0, '#ffe8b0'], [0.42, '#e0b870'], [0.58, '#2a4a8a'], [1, '#061232']], '#f8f4ff').map((d, i) => (i ? d : d.replace('x2="0" y2="1"', 'x2="1" y2="0"'))), [
    rect('url(#sky)'), circ(28, 30, 12, '#fff8e0'), pool('sun', 28, 30, 60, '#fff0b0', 0.7), rays(28, 30, 14, 60, 16, '#fff6d0', 1, 0.4),
    moon(176, 24, 8, '#e8f0ff', 3), specks(R, 40, 120, 0, 200, 90, '#e8f4ff', 0.3, 1),
    path(cloud(20, 116, 34) + cloud(80, 124, 30) + cloud(150, 120, 36) + cloud(196, 112, 26), '#e8e0d0', 'opacity=".9"'),
    path(cloud(150, 120, 36) + cloud(196, 112, 26), '#6a7aa8', 'opacity=".6"'),
    circ(cx, cy, 24, '#f4ead0'), pool('dial', cx, cy, 24, '#ffffff', 0.6),
    path(`M${cx} ${cy}L${cx} ${cy - 24}A24 24 0 0 1 ${cx} ${cy + 24}Z`, '#2a4a8a', 'opacity=".55"'),
    lit([path(tower + dialHole, SIL, 'fill-rule="evenodd"')]),
    `<circle cx="${cx}" cy="${cy}" r="20" fill="none" stroke="#8a6a2a" stroke-width=".6"/>`, stroke(spokes(cx, cy, 20.5, 23.5, 24), 0.8, '#5a4a2a'),
    ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return circ(cx + Math.cos(a) * 16.5, cy + Math.sin(a) * 16.5, 1, i % 2 ? '#3a6ab0' : '#c89a3a'); }).join(''),
    stroke(`M${cx} ${cy}L${cx - 12} ${cy - 10}`, 1.4, '#b8862a'), circ(cx - 13, cy - 11, 3.2, GOLD, `stroke="#a8761a" stroke-width=".5"`),
    stroke(`M${cx} ${cy}L${cx + 9} ${cy + 12}`, 1.2, '#3a5a9a'), path(`M${cx + 11} ${cy + 11}a3 3 0 1 0 1 5a2.2 2.2 0 1 1 -1 -5Z`, '#3a5a9a'), circ(cx, cy, 2, '#1a1a1a'),
    `<circle cx="${cx}" cy="${cy}" r="25" fill="none" stroke="${GOLD}" stroke-width="1"/>`,
    ...[[86, 92], [96, 92], [104, 92], [114, 92], [84, 46], [116, 46]].map(([x, y]) => path(`M${x - 1.6} ${y + 5}v-3.4a1.6 1.6 0 0 1 3.2 0v3.4Z`, '#ffe0a0')).join(''),
    path('M95 122v-10a5 5 0 0 1 10 0v10Z', '#9ad0ff', 'opacity=".8"'), trim('M68 34L100 4L132 34M66 84H134', GOLD, 0.6, 0.7),
    path('M40 70q2 -2 4 0q2 -2 4 0M50 78q2 -2 4 0q2 -2 4 0', 'none', `stroke="${SIL}" stroke-width=".7"`),
  ]);
}

/* ------------------------------------------------------------------ three and five colors */

/** BRG artifact 4: a savage war-totem of stacked beast skulls with great curved horns and boar tusks, bound in green vines and bone spikes between two blazing braziers in a dusky jungle. */
export function abrg4() {
  const R = rng(200401);
  const pole = 'M96 124V40h8v84Z';
  const top = smooth([[86, 30], [92, 22], [108, 22], [114, 30], [110, 42], [106, 54, 0], [94, 54, 0], [90, 42]]);
  const hornsD = taper([[88, 28, 5], [72, 24, 4], [64, 16, 2.6], [64, 8, 0.6]]) + taper([[112, 28, 5], [128, 24, 4], [136, 16, 2.6], [136, 8, 0.6]]);
  const boar = smooth([[82, 66], [90, 60], [110, 60], [118, 66], [114, 80], [106, 86], [94, 86], [86, 80]]) + 'M84 66L76 60L80 70ZM116 66L124 60L120 70Z';
  const spikes = taper([[96, 94, 3], [74, 88, 0.6]]) + taper([[104, 94, 3], [126, 88, 0.6]]) + taper([[96, 102, 2.6], [78, 108, 0.6]]) + taper([[104, 102, 2.6], [122, 108, 0.6]]);
  const hides = 'M90 86L88 100L92 98L93 106L96 96ZM110 86L112 102L108 99L107 108L104 96Z';
  const braz = (x) => `M${x - 8} 96H${x + 8}L${x + 5} 104H${x - 5}Z` + taper([[x - 3, 104, 1.6], [x - 6, 124, 1.4]]) + taper([[x + 3, 104, 1.6], [x + 6, 124, 1.4]]) + taper([[x, 104, 1.6], [x, 124, 1.4]]);
  return svg(base([[0, '#1a0a2a'], [0.45, '#4a1e4a'], [0.75, '#8a3a2a'], [1, '#2a4a1e']], '#ffe0c0'), [
    rect('url(#sky)'), pool('green', 100, 120, 100, '#3a8a2a', 0.45), pool('violet', 100, 10, 70, '#8a40c0', 0.45),
    tree(R, 14, 124, 90, '#0e2a12'), tree(R, 188, 124, 96, '#0e2a12'), tree(R, 160, 124, 56, '#1a3a14'), tree(R, 40, 124, 50, '#1a3a14'),
    path('M-6 124Q30 116 50 124M150 124Q170 116 206 124', 'none', 'stroke="#2a5a1e" stroke-width="6"'),
    ...[50, 150].map((x) => pool(`b${x}`, x, 88, 36, '#ff6a2a', 0.7)).join(''),
    ground(124, '#140c0a'),
    lit([solid(pole), solid(hornsD), path(top, SIL), solid(boar), solid(spikes), solid(hides), solid(braz(50)), solid(braz(150))]),
    path(flames(R, 6, 44, 56, 96, 10, 22, 4, 7) + flames(R, 6, 144, 156, 96, 10, 22, 4, 7), 'url(#fire)'),
    `<g fill="#ff6a2a"><ellipse cx="94" cy="34" rx="2.6" ry="3.2"/><ellipse cx="106" cy="34" rx="2.6" ry="3.2"/></g>`, circ(100, 34, 10, '#ff5a2a', 'opacity=".35" filter="url(#glow)"'), path('M98 44h4l-2 4Z', '#ff8a3a'),
    `<g fill="#b070ff"><ellipse cx="94" cy="70" rx="2.4" ry="2"/><ellipse cx="106" cy="70" rx="2.4" ry="2"/></g>`,
    path('M90 80Q84 74 86 62Q88 72 92 78ZM110 80Q116 74 114 62Q112 72 108 78Z', '#fff0d8'),
    trim('M64 16Q72 24 88 28M136 16Q128 24 112 28', '#ffd0a0', 0.6, 0.7),
    stroke('M96 50Q104 56 96 62M104 88Q96 94 104 100M96 106Q104 112 96 118M104 112Q96 118 104 124', 1.4, GREEN), path('M104 56q4 -2 6 1q-4 2 -6 -1ZM94 96q-4 -2 -6 1q4 2 6 -1ZM104 116q4 -2 6 1q-4 2 -6 -1Z', GREEN),
    specks(R, 20, 30, 50, 170, 100, '#ffb060', 0.3, 1),
  ]);
}

/** UBR artifact 4: a tyrant's spiked iron storm engine with a horned demon-face furnace roaring red, blue lightning leaping between its coil horns and up into the violet storm clouds over tiny soldiers. */
export function aubr4() {
  const R = rng(200501);
  const body = 'M70 116L82 52H118L130 116Z' + 'M80 52L84 44H116L120 52Z' + 'M82 44l3 -8 3 8ZM96 44l4 -10 4 10ZM112 44l3 -8 3 8Z' + 'M74 90L62 86L72 96ZM126 90L138 86L128 96ZM78 66L66 62L76 72ZM122 66L134 62L124 72Z' + 'M64 116H136V122H64Z';
  const hornsD = taper([[86, 46, 6], [74, 34, 4.4], [70, 20, 3], [74, 12, 2]]) + taper([[114, 46, 6], [126, 34, 4.4], [130, 20, 3], [126, 12, 2]]) + blobPath(74, 11, 3.6) + blobPath(126, 11, 3.6);
  const chains = chain(70, 112, 48, 112, 30, 126, 10, 1.6) + chain(130, 112, 152, 112, 170, 126, 10, 1.6);
  return svg(base([[0, '#0e0620'], [0.4, '#3a1a5a'], [0.7, '#6a2a5a'], [1, '#c0402a']], '#d8e4ff'), [
    rect('url(#sky)'), path(cloud(30, 14, 30) + cloud(100, 6, 36) + cloud(170, 14, 30), '#2a1640'), path(cloud(60, 20, 20) + cloud(140, 22, 22), '#5a3a8a', 'opacity=".6" filter="url(#soft)"'),
    pool('furn', 100, 96, 70, '#ff5a1a', 0.6), pool('lt', 100, 12, 50, '#6ab8ff', 0.5),
    peaks(R, 118, 6, 20, 6, '#2a1028', 'opacity=".8"'), ground(122, '#120810'),
    lit([solid(body), solid(hornsD), chains, soldiers([[22, 136, 9, 1], [32, 137, 9, -1], [168, 136, 9, 1], [178, 137, 9, -1]])]),
    path('M86 92Q100 84 114 92L110 110H90Z', '#ff7a2a'), path(flames(R, 7, 90, 110, 110, 6, 16, 3, 6), 'url(#fire)'), stroke('M92 96V110M98 94V110M104 94V110M110 96V108', 1.4, SIL),
    path('M84 72L94 68L95 74ZM116 72L106 68L105 74Z', '#ff5a2a'), circ(89, 72, 5, '#ff5a2a', 'opacity=".5" filter="url(#glow)"'), circ(111, 72, 5, '#ff5a2a', 'opacity=".5" filter="url(#glow)"'),
    trim('M82 52H118M70 116H130', '#c890ff', 0.6, 0.7), rivets([[78, 80], [122, 80], [76, 100], [124, 100], [84, 58], [116, 58]], '#c890ff', 0.9),
    trim('M74 34Q70 22 74 12M126 34Q130 22 126 12', COPPER, 1.2, 0.85),
    zap(bolt(77, 11, 123, 11, 51, 6, 5), 1.2, '#6ab8ff', '#f4faff'), zap(bolt(74, 8, 50, -2, 52, 5, 5), 1, '#6ab8ff', '#f4faff'), zap(bolt(126, 8, 156, -2, 53, 5, 5), 1, '#6ab8ff', '#f4faff'),
    zap(bolt(100, 10, 104, -4, 54, 3, 3), 0.8, '#6ab8ff', '#f4faff'), zap(bolt(126, 14, 186, 40, 55, 6, 6), 0.7, '#6ab8ff', '#f4faff'),
    path(cloud(76, 40, 8) + cloud(124, 38, 8), '#5a3a6a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 22, 40, 60, 160, 120, '#ffa050', 0.3, 1),
  ]);
}

/** WUB artifact 2: a heavy gold signet ring stands on a wax-sealed letter by candlelight, a blue sapphire set in its engraved seal face and a violet wax seal pressed beside it. */
export function awub2() {
  const R = rng(210201);
  const cx = 104, cy = 84;
  const ring = ringD(cx, cy, 21) + ringD(cx, cy, 14.5);
  const bezel = smooth([[cx - 14, 66], [cx - 12, 56], [cx, 52], [cx + 12, 56], [cx + 14, 66], [cx, 70]]);
  return svg(base([[0, '#0c0a24'], [0.5, '#2a2a5a'], [0.8, '#5a3a6a'], [1, '#c89a5a']], '#fff0d0'), [
    rect('url(#sky)'), pool('candle', 34, 50, 70, '#ffd070', 0.55), pool('vio', 170, 90, 50, '#9a50e0', 0.45), pool('blue', cx, 60, 40, '#5ab0ff', 0.4),
    path('M30 112V62h8v50Z', '#1a1418'), `<ellipse cx="34" cy="54" rx="5" ry="8" fill="#ffd070" opacity=".6" filter="url(#glow)"/>`, path('M34 46q3 5 0 9q-3 -4 0 -9Z', '#fff4d8'),
    ground(110, '#160e18'),
    path('M40 104L150 98L172 118L56 126Z', '#d8c8a0'), stroke('M64 108l80 -4M66 114l80 -4M68 120l60 -3', 0.6, '#6a5a4a', 'opacity=".6"'),
    path(blobPath(150, 112, 9), '#7a2aa8'), path(blobPath(150, 112, 6), 'none', 'stroke="#c890ff" stroke-width=".8"'), path('M147 112l3 -3 3 3 -3 3Z', '#c890ff'), path('M144 118l-3 6 4 -2 2 4 1 -6Z', '#7a2aa8'),
    lit([path(ring, SIL, 'fill-rule="evenodd"'), path(bezel, SIL)]),
    `<circle cx="${cx}" cy="${cy}" r="21" fill="none" stroke="${GOLD}" stroke-width="1.4"/><circle cx="${cx}" cy="${cy}" r="14.5" fill="none" stroke="#c8962a" stroke-width=".8"/>`,
    trim(`M${cx - 14} 66Q${cx} 72 ${cx + 14} 66M${cx - 12} 56Q${cx} 50 ${cx + 12} 56`, GOLD, 0.9, 0.9),
    `<ellipse cx="${cx}" cy="61" rx="9" ry="5.6" fill="none" stroke="${GOLD}" stroke-width=".7"/>`, stroke(`M${cx - 6} 61h-1.6M${cx + 6} 61h1.6M${cx} 56v-1.4M${cx} 66v1.4`, 0.6, GOLD),
    gem(cx, 61, 3.4, '#4aa8ff'), circ(cx, 61, 1.2, '#d8f0ff'),
    path(sparkle(cx + 16, 52, 4), '#ffffff'), specks(R, 16, 20, 20, 190, 100, '#ffe0b0', 0.3, 0.8),
  ]);
}

/** WUB artifact 4: a round panopticon tower of law crowned by a giant all-seeing lens, its blue searchlights sweeping a violet night city while gold light burns in its tiers of windows. */
export function awub4() {
  const R = rng(210401);
  const tower = 'M80 124V54H120V124Z' + 'M74 54H126V58H74Z' + 'M84 54V40Q100 26 116 40V54Z' + 'M76 80H124V84H76ZM76 104H124V108H76Z' + 'M70 124H130V128H70Z' + 'M99.4 26V18h1.2v8Z';
  return svg(base([[0, '#0a0620'], [0.5, '#3a1e5a'], [0.8, '#6a3a7a'], [1, '#d8a060']], '#e8f0ff'), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 60, '#e8e0ff', 0.3, 0.9), moon(30, 22, 6, '#f0e8ff', 2),
    beam(100, 44, 6, 120, 2, 18, '#9ad8ff', 0.35), beam(100, 44, 196, 112, 2, 16, '#9ad8ff', 0.3),
    pool('halo', 100, 44, 40, '#ffe0a0', 0.55),
    town(-2, 124, 0.9, '#1e1230'), town(130, 124, 0.9, '#1e1230'), windows(R, 16, 2, 70, 100, 122, '#c890ff'), windows(R, 16, 132, 196, 100, 122, '#c890ff'),
    `<ellipse cx="20" cy="120" rx="16" ry="5" fill="#9ad8ff" opacity=".3"/><ellipse cx="180" cy="114" rx="14" ry="4" fill="#9ad8ff" opacity=".3"/>`,
    ground(128, '#120a1c'),
    lit([solid(tower), soldiers([[46, 138, 8, 1], [56, 139, 8, -1], [150, 138, 8, 1]])]),
    ...[60, 70, 92, 116].flatMap((y) => [86, 94, 102, 110].map((x) => path(`M${x - 1.4} ${y + 4}v-3a1.4 1.4 0 0 1 2.8 0v3Z`, y < 80 ? '#ffd070' : '#ffc060'))).join(''),
    circ(100, 42, 13, '#6ac8ff', 'opacity=".5" filter="url(#glow)"'), circ(100, 42, 9, '#bfeaff'), circ(100, 42, 5, '#2a6ac0'), circ(100, 42, 2.4, '#0a0a1a'), circ(98.6, 40.6, 1, '#ffffff'),
    trim('M74 54H126M76 80H124M76 104H124M84 40Q100 26 116 40', GOLD, 0.6, 0.75), gem(100, 17, 1.4, GOLD),
    sparkles(R, 4, 120, 10, 190, 50, '#e8f0ff', 2),
  ]);
}

/** WUR artifact 3: a mage-knight's spellblade lies glowing red-hot across an anvil beside its hammer, a blue rune circle above pouring arcane light into the steel as golden sparks fly from the forge. */
export function awur3() {
  const R = rng(210301);
  const anvil = 'M58 82H132L146 78V82L136 90H120L114 100H124V108H76V100H86L80 90H64Z' + 'M84 108H116V124H84Z' + 'M78 122H122V126H78Z';
  const hilt = 'M132 72H136V90H132Z' + 'M136 79H150V83H136Z' + blobPath(152, 81, 2.6);
  const hammer = taper([[150, 124, 2.6], [140, 98, 2.2]]) + 'M132 92l12 -6 4 8 -12 6Z';
  return svg(base([[0, '#0a1838'], [0.45, '#3a3a7a'], [0.8, '#c05a3a'], [1, '#ffc070']], '#fff0d8'), [
    rect('url(#sky)'),
    path('M-6 40H50V124H-6Z', '#1e0e0e'), path('M2 124V84Q22 64 42 84V124Z', '#ff7a2a'), pool('forge', 22, 104, 54, '#ff7a2a', 0.8), path(flames(R, 7, 6, 38, 124, 10, 24, 4, 9), 'url(#fire)'),
    glyph(100, 34, 18, '#8ad8ff', 8), circ(100, 34, 20, '#6ac8ff', 'opacity=".3" filter="url(#glow)"'), beam(100, 46, 100, 80, 10, 30, '#8ad8ff', 0.3),
    pool('gold', 100, 80, 50, '#ffd070', 0.4),
    ground(124, '#140c10'), path('M-6 124H206v2H-6Z', '#5a3a2a'),
    lit([solid(anvil), solid(hilt), solid(hammer)]),
    path('M60 79.4L66 77H132V84H66Z', '#ff7a2a'), stroke('M64 80.5H132', 6, '#ff6a2a', 'opacity=".45" filter="url(#glow)"'), path('M64 79.6L68 78.6H132V82.4H68Z', '#ffe0a0'),
    stroke('M76 80.5h4M86 80.5l2 -1.4 2 1.4M98 80.5h4M108 79.4v2.4M116 80.5l2 1 2 -1', 0.9, '#2a6ad0'),
    stroke('M100 46L84 76M100 46L116 76M100 46L100 76', 0.5, '#bfeaff', 'opacity=".7"'),
    trim('M136 79H150', GOLD, 0.7, 0.9), gem(152, 81, 1.3, BLUE), gem(134, 81, 1, GOLD),
    trim('M58 82H132L146 78', '#ffd0a0', 0.5, 0.6),
    specks(R, 26, 60, 50, 150, 80, GOLD, 0.3, 1), sparkles(R, 5, 70, 20, 130, 60, '#e8f6ff', 2),
  ]);
}

/** WUBRG artifact 5: a golden five-pointed relic engine on a pedestal, a gem of gold, blue, violet, red and green set at each point around a blazing prism heart, five colored beams streaming out into a sky of all five colors. */
export function awubrg5() {
  const R = rng(220501);
  const cx = 100, cy = 60, r = 30;
  const cols = [['#ffe680', 'W'], ['#4aa8ff', 'U'], ['#b060ff', 'B'], ['#ff4a2a', 'R'], ['#4ad860', 'G']];
  const P = cols.map((_, i) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a]; });
  const star = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.5 : r + 4; return `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; }).join('') + 'Z';
  const ped = 'M96 84H104L106 104H94Z' + 'M86 104H114L118 112H82Z' + 'M78 112H122V118H78Z';
  return svg(base([[0, '#120a26'], [0.5, '#2a1e44'], [1, '#3a2a2a']], '#fff4d8'), [
    rect('url(#sky)'),
    ...P.map(([x, y, a], i) => pool(`p${i}`, cx + Math.cos(a) * 80, cy + Math.sin(a) * 70, 70, cols[i][0], 0.55)).join(''),
    ...P.map(([x, y, a], i) => beam(x, y, cx + Math.cos(a) * 130, cy + Math.sin(a) * 130, 2, 14, cols[i][0], 0.35)).join(''),
    ground(118, '#140e16'), path('M-6 118H206v2H-6Z', '#4a3a3a'),
    lit([path(star, SIL), path(ringD(cx, cy, 13), SIL), solid(ped)]),
    path(star, 'none', `stroke="${GOLD}" stroke-width="1.2"`), `<circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${GOLD}" stroke-width=".8"/>`,
    stroke(P.map(([x, y]) => `M${cx} ${cy}L${r1(cx + (x - cx) * 0.62)} ${r1(cy + (y - cy) * 0.62)}`).join(''), 0.8, GOLD, 'opacity=".8"'),
    ...P.map(([x, y], i) => gem(cx + (x - cx) * 0.84, cy + (y - cy) * 0.84, 5.2, cols[i][0])).join(''),
    circ(cx, cy, 14, '#ffffff', 'opacity=".5" filter="url(#glow)"'), path(`M${cx} ${cy - 9}L${cx + 7} ${cy}L${cx} ${cy + 9}L${cx - 7} ${cy}Z`, '#fff8e8'), path(`M${cx} ${cy - 9}L${cx + 7} ${cy}L${cx} ${cy}Z`, '#bfe6ff'), path(`M${cx - 7} ${cy}L${cx} ${cy + 9}L${cx} ${cy}Z`, '#ffd0e0'), path(sparkle(cx, cy, 13), '#ffffff'),
    trim('M86 104H114M78 112H122', GOLD, 0.7, 0.85), gem(100, 94, 1.4, GOLD),
    specks(R, 30, 0, 0, 200, 116, '#fff4d8', 0.3, 0.9),
  ]);
}
