// Artifacts, part 1: colorless and white, one crafted object per cost (0-8).
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, sparkle, solid, blobPath, flame } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { SIL, pool, stroke, beam, rays, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), lin('brass', [[0, '#f6dc94'], [1, '#8a6a2a']]), lin('gold', [[0, '#fff6d0'], [1, '#c89a3a']]), ...extra];
const defsC = (extra) => base([[0, '#0e121a'], [0.55, '#3a4658'], [1, '#c8a878']], '#e8f0ff', extra);
const defsCN = (extra) => base([[0, '#06080e'], [0.6, '#1e2836'], [1, '#5a5e6a']], '#dce8ff', extra);
const defsW = (extra) => base([[0, '#2a1c0e'], [0.5, '#a07a3a'], [1, '#fff2cc']], '#fff6d8', extra);
const defsWB = (extra) => base([[0, '#3a2a12'], [0.55, '#d8b060'], [1, '#fffaf0']], '#fffbe8', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const lit = (kids) => g('filter="url(#rim)"', kids);

const BRASS = '#e0b868', STEEL = '#a8c0dc', GOLD = '#ffe08a';
/** A toothed gear outline with a hub hole. */
const gearD = (x, y, r, n = 10, hole = 0.35) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r * 1.2 : r; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return d + `ZM${r1(x + r * hole)} ${r1(y)}a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(-r * hole * 2)} 0a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(r * hole * 2)} 0Z`; };
const gearS = (x, y, r, n, fill, extra = '') => path(gearD(x, y, r, n), fill, `fill-rule="evenodd" ${extra}`);
/** A thin bright edge line on top of a silhouette (gilding, plate seams). */
const trim = (d, color, w = 0.7, op = 0.85) => stroke(d, w, color, `opacity="${op}"`);
const rivets = (pts, color = BRASS, r = 0.8) => pts.map(([x, y]) => circ(x, y, r, color)).join('');
/** A glowing gem: halo, colored body, white glint. */
const gem = (x, y, r, color) => circ(x, y, r * 2.6, color, 'opacity=".35" filter="url(#glow)"') + circ(x, y, r, color) + circ(x - r * 0.3, y - r * 0.3, r * 0.35, '#ffffff');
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

/* ------------------------------------------------------------------ colorless */

/** C artifact 0: a small ornate brass key with a glowing blue gem in its bow, glinting as it hangs in a beam of light above a workbench. */
export function ac0() {
  const R = rng(120000);
  const T = 'translate(98 74) rotate(-14) scale(1.25)';
  const lobes = [180, 125, 235].map((a) => blobPath(-30 + Math.cos((a * Math.PI) / 180) * 12, Math.sin((a * Math.PI) / 180) * 12, 5.4)).join('');
  const key = blobPath(-30, 0, 12) + lobes + 'M-20 -2.2H31V2.2H-20ZM-19 -4.4h4v8.8h-4ZM-12 -3.4h2.4v6.8h-2.4ZM20 1V13H23.6V8.6H26.6V13H31V1ZM31 -2.8a2.8 2.8 0 1 0 .01 0Z';
  return svg(defsC(), [
    rect('url(#sky)'), g('opacity=".35"', [path('M10 40h50v3H10ZM140 34h54v3h-54ZM16 40v-14h6v14ZM28 40v-10h8v10ZM44 40v-16h5v16ZM150 34v-12h7v12ZM166 34v-8h6v8ZM180 34v-15h6v15Z', '#141820')]),
    beam(40, -10, 98, 108, 6, 30, '#fff2d0', 0.25), pool('k', 98, 74, 56, '#ffe0a0', 0.4),
    ground(108, '#2a2218'), path('M-6 108H206v3H-6Z', '#4a3a28'), `<ellipse cx="100" cy="116" rx="44" ry="3" fill="#000" opacity=".4"/>`,
    path('M140 108l10 -3 2 2 -10 3ZM40 108v-5h10v5ZM38 103h14v-2H38Z', '#14161c'),
    `<g transform="${T}">${lit([solid(key)])}${trim('M-18 -1.6H30', '#ffe6a8', 0.5, 0.7)}${`<circle cx="-30" cy="0" r="10" fill="none" stroke="${BRASS}" stroke-width=".5" opacity=".7"/>`}${gem(-30, 0, 4, '#8ad0ff')}</g>`,
    path(sparkle(140, 62, 5), '#ffffff'), path(sparkle(60, 58, 3), '#ffffff', 'opacity=".8"'),
    specks(R, 24, 40, 0, 140, 104, '#fff2d0', 0.3, 0.9),
  ]);
}

/** C artifact 1: an iron lantern hanging from a scrolled wall bracket on a foggy night street, warm flame glowing through its glass panes. */
export function ac1() {
  const R = rng(120001);
  const frame = 'M86 54H114V92H86ZM89 58V70.5H98V58ZM89 73.5V88H98V73.5ZM102 58V70.5H111V58ZM102 73.5V88H111V73.5Z';
  const cap = 'M84 50L100 38L116 50ZM80 50H120V55H80ZM82 92H118V97H82ZM88 97H112L104 104H96ZM98 104h4v4h-4Z';
  return svg(defsCN(), [
    rect('url(#sky)'), moon(160, 22, 6, '#e8eef8', 2),
    g('opacity=".55"', [path('M120 140V60l14 -12 14 12V140ZM150 140V74h30V140ZM176 140V52l10 -10 10 10V140ZM-6 140V0H26V140Z', '#121620')]),
    path('M-6 0H22V140H-6Z', '#0e1118'), ...[[150, 84], [158, 96], [182, 66], [126, 74]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="4" fill="#ffc870" opacity=".7"/>`).join(''),
    pool('lg', 100, 76, 72, '#ffb050', 0.55),
    path(cloud(50, 112, 30) + cloud(150, 118, 34), '#8a96b0', 'opacity=".25" filter="url(#smoke)"'),
    ground(122, '#1a1c24'), ...Array.from({ length: 14 }, (_, i) => path(`M${i * 16 - 4} 126h12v3h-12Z`, '#2a2e3a')).join(''), `<ellipse cx="100" cy="126" rx="60" ry="5" fill="#ffb050" opacity=".18"/>`,
    path('M86 54H114V92H86Z', '#ffcc66'), path(flame(100, 84, 7, 20, 0), '#fff2b0'), path(flame(100, 84, 3.5, 11, 0), '#ffffff'),
    lit([path('M20 26H96V29H20ZM22 29Q40 44 60 29Q46 36 36 30Z', SIL), path('M28 29q4 8 12 4q-6 -1 -6 -5Z', SIL), stroke('M96 27V36', 1.4), `<circle cx="100" cy="36" r="2.4" fill="none" stroke="${SIL}" stroke-width="1.4"/>`, path(cap, SIL), path(frame, SIL, 'fill-rule="evenodd"')]),
    trim('M80 50H120M82 92H118', '#ffd890', 0.6, 0.6), circ(100, 41, 1, '#ffd890'),
    specks(R, 18, 30, 30, 180, 120, '#ffd890', 0.3, 0.9),
  ]);
}

/** C artifact 2: an open pocket watch dangling from its chain, brass gears turning behind its crystal and the numeral ticks lit around the dial. */
export function ac2() {
  const R = rng(120002);
  const cx = 104, cy = 80, ro = 30, ri = 24;
  const ticks = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(cx + Math.cos(a) * 19)} ${r1(cy + Math.sin(a) * 19)}L${r1(cx + Math.cos(a) * 22.5)} ${r1(cy + Math.sin(a) * 22.5)}`; }).join('');
  const hands = taper([[cx, cy, 2.6], [cx - 9, cy - 9, 1.8], [cx - 12, cy - 12, 0.6]]) + taper([[cx, cy, 2], [cx + 4, cy - 12, 1.4], [cx + 5, cy - 18, 0.5]]) + blobPath(cx, cy, 2.4);
  return svg(defsC(), [
    rect('url(#sky)'), g('opacity=".2" filter="url(#soft)"', [gearS(30, 40, 22, 12, '#c8a060'), gearS(176, 100, 26, 14, '#c8a060'), gearS(168, 30, 12, 9, '#c8a060')]),
    pool('w', cx, cy, 64, '#ffd890', 0.4), ground(128, '#24262e'),
    circ(cx, cy, ri, '#141820'), pool('f', cx, cy, ri, '#ffe0a0', 0.35),
    gearS(cx - 7, cy + 5, 8, 10, 'url(#brass)', 'opacity=".9"'), gearS(cx + 9, cy - 4, 6, 8, 'url(#brass)', 'opacity=".85"'), gearS(cx + 6, cy + 12, 4, 7, 'url(#brass)', 'opacity=".8"'),
    stroke(ticks, 1.2, '#e8eef8'), `<circle cx="${cx}" cy="${cy}" r="${ri}" fill="#cfe4ff" opacity=".08"/>`, path(`M${cx - 16} ${cy - 12}Q${cx - 8} ${cy - 20} ${cx + 4} ${cy - 20}`, 'none', 'stroke="#ffffff" stroke-width="1.2" opacity=".4"'),
    lit([chain(40, -6, 70, 32, cx, cy - ro - 9, 15, 2), `<circle cx="${cx}" cy="${cy - ro - 6}" r="4.4" fill="none" stroke="${SIL}" stroke-width="1.8"/>`, path(`M${cx - 3.5} ${cy - ro - 3}h7v5h-7Z`, SIL), path(blobPath(cx, cy, ro) + blobPath(cx, cy, ri), SIL, 'fill-rule="evenodd"'), path(hands, SIL)]),
    `<circle cx="${cx}" cy="${cy}" r="${ro - 1.2}" fill="none" stroke="${BRASS}" stroke-width=".6" opacity=".8"/>`, circ(cx, cy, 0.9, '#ffe6a8'),
    path(sparkle(cx + 22, cy - 22, 4), '#ffffff'), specks(R, 20, 0, 0, 200, 124, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C artifact 3: a rune-etched greatsword driven point-down into a boulder on a hilltop, its pommel gem and the runes along its blade glowing pale blue. */
export function ac3() {
  const R = rng(120003);
  const sword = blobPath(100, 23, 5) + taper([[100, 27, 5], [100, 41, 4.4]]) + smooth([[74, 45, 0], [80, 41], [100, 42], [120, 41], [126, 45, 0], [120, 48], [100, 47], [80, 48]]) + 'M94 47L106 47L105 100L100 106L95 100Z';
  const rock = smooth([[56, 126], [60, 108], [74, 98], [92, 96], [110, 95], [130, 100], [142, 112], [146, 126]]);
  const runes = 'M100 54v4M98 62l2 2 2 -2M98 70h4M100 74v5M98 84l4 3M98 91h4';
  return svg(defsC(), [
    rect('url(#sky)'), rays(100, 44, 14, 140, 24, '#ffe6b0', 1.2, 0.3), pool('s', 100, 44, 70, '#ffe0a8', 0.5),
    g('opacity=".55"', [path('M20 104V74h5v30ZM32 104V64h5v40ZM28 64h14v3H28ZM164 104V70h5v34ZM176 104V80h5v24ZM160 70h12v3h-12Z', '#2a303c')]),
    ridge(R, 106, 3, 5, '#2e3440'), ground(124, '#1c2028'),
    lit([solid(sword), path(rock, SIL)]),
    trim('M100 48V98', STEEL, 0.5, 0.5), stroke(runes, 2.2, '#8ad0ff', 'opacity=".6" filter="url(#glow)"'), stroke(runes, 0.7, '#e8f6ff'),
    gem(100, 23, 2.6, '#8ad0ff'), gem(100, 44.5, 1.6, '#cfe8ff'), trim('M80 44.5H120', BRASS, 0.5, 0.6),
    path('M70 104l6 -2 1 3ZM126 104l5 -1 -1 3ZM88 97l3 -1 1 2Z', '#3a4050'), sparkles(R, 6, 70, 10, 130, 60, '#ffffff', 2),
    specks(R, 16, 0, 0, 200, 100, '#e8f0ff', 0.3, 0.8),
  ]);
}

/** C artifact 4: a stocky clockwork golem standing in a workshop, a glowing gear turning in its chest porthole, its eye slit lit and a big wrench in its clamp hand. */
export function ac4() {
  const R = rng(120004);
  const body = smooth([[80, 56], [100, 51], [120, 56], [125, 72], [119, 88], [100, 92], [81, 88], [75, 72]]) +
    'M86 88H114V99H86Z' + taper([[92, 98, 11], [89, 111, 8], [89, 121, 9]]) + taper([[108, 98, 11], [111, 111, 8], [111, 121, 9]]) + 'M78 120H98V127H78ZM102 120H122V127H102Z' +
    blobPath(76, 59, 8) + blobPath(124, 59, 8) + taper([[75, 62, 9], [68, 76, 7]]) + blobPath(68, 77, 4.4) + taper([[68, 78, 7], [64, 92, 6.6]]) + 'M58 92h12v4l-2 6h-2v-5h-4v5h-2l-2 -6Z' +
    taper([[125, 62, 9], [134, 74, 7]]) + blobPath(134, 75, 4.4) + taper([[134, 76, 7], [142, 64, 6.4]]) + 'M138 62l-2 -6 3 -2 3 4 3 -4 3 2 -2 6Z' +
    'M95 45H105V53H95Z' + smooth([[86, 47, 0], [87, 36], [100, 27], [113, 36], [114, 47, 0]]) + 'M99.3 28V20h1.4v8Z' + blobPath(100, 19, 2.2);
  const wrench = 'M141.2 58L141.2 24L144.8 24L144.8 58ZM137 27Q135 17 139.6 12L141.2 20H144.8L146.4 12Q151 17 149 27Z';
  return svg(defsC(), [
    rect('url(#sky)'), path('M58 16H142V96H58Z', '#e8d0a0', 'opacity=".3"'), path('M64 22V96H136V22Q100 4 64 22Z', '#ffe8b8', 'opacity=".35"'), stroke('M100 10V96M64 50H136', 1.4, '#1c2028', 'opacity=".6"'),
    pool('win', 100, 50, 80, '#ffe0a0', 0.4), g('opacity=".55"', [path('M4 40h40v3H4ZM10 40l2 -10h6l2 10ZM26 40v-12h3v12ZM34 40v-8h6v8ZM160 34h36v3h-36ZM170 34v-10h5v10ZM182 34v-14h4v14Z', '#1a1e26')]),
    ground(126, '#22252c'), path('M150 126V102h44v24ZM148 98h48v4h-48Z', '#141720'), gearS(170, 94, 4, 8, '#3a3e48'), gearS(30, 122, 5, 8, '#2e323c'),
    lit([solid(body), solid(wrench)]),
    `<rect x="91" y="37" width="18" height="4" rx="1" fill="#9ae8ff" filter="url(#glow)"/><rect x="92" y="38" width="16" height="2" rx="1" fill="#e8fbff"/>`,
    pool('core', 100, 70, 16, '#ffc060', 0.8), `<circle cx="100" cy="70" r="10" fill="none" stroke="${BRASS}" stroke-width="1.6"/>`, gearS(100, 70, 6, 9, '#ffd890'),
    rivets([[84, 60], [116, 60], [80, 72], [120, 72], [84, 84], [116, 84], [90, 93], [110, 93], [76, 59], [124, 59]]), trim('M82 57Q100 52 118 57M86 99H114', STEEL, 0.6, 0.6), trim('M68 77m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M134 75m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', BRASS, 0.5, 0.7),
    specks(R, 18, 40, 10, 160, 110, '#ffe6b0', 0.3, 0.8),
  ]);
}

/** C artifact 5: a wooden trebuchet on a hilltop at dusk, its long arm flung high and a boulder sailing in a high glowing arc all the way to a distant castle while tiny soldiers stand by its wheels. */
export function ac5() {
  const R = rng(120005);
  const px = 64, py = 50, tip = [104, 8], sh = [50, 65];
  const frame = 'M22 110H106V115H22Z' + blobPath(32, 118, 6.5) + blobPath(96, 118, 6.5) +
    taper([[40, 112, 4.4], [px, py, 3.4]]) + taper([[88, 112, 4.4], [px, py, 3.4]]) + taper([[44, 100, 2.8], [84, 100, 2.8]]);
  const arm = taper([[sh[0], sh[1], 5.2], [px, py, 4.6], [tip[0], tip[1], 2.2]]) + blobPath(px, py, 5.2) + 'M49 65h2v6h-2ZM41 70H59V88H41Z';
  const sling = 'M104 8Q111 4 115 9';
  const P0 = [116, 10], C = [150, -14], P1 = [171, 82], t = 0.92;
  const q = (a, b, c, s) => (1 - s) ** 2 * a + 2 * (1 - s) * s * b + s * s * c;
  const B = [q(P0[0], C[0], P1[0], t), q(P0[1], C[1], P1[1], t)];
  const C1 = [P0[0] + t * (C[0] - P0[0]), P0[1] + t * (C[1] - P0[1])], C2 = [C[0] + t * (P1[0] - C[0]), C[1] + t * (P1[1] - C[1])];
  const trail = `M${P0[0]} ${P0[1]}Q${r1(C1[0])} ${r1(C1[1])} ${r1(B[0])} ${r1(B[1])}`;
  const spokes = [32, 96].map((x) => Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * Math.PI; return `M${r1(x + Math.cos(a) * 5)} ${r1(118 + Math.sin(a) * 5)}L${r1(x - Math.cos(a) * 5)} ${r1(118 - Math.sin(a) * 5)}`; }).join('')).join('');
  return svg(defsC(), [
    rect('url(#sky)'), pool('sun', 172, 92, 60, '#ffd890', 0.55),
    peaks(R, 104, 6, 16, 7, '#3a4252', 'opacity=".7"'), path('M150 104V90h4v-4h3v4h4V80l3 -4 3 4v10h6v-6h3v-3h3v3h3V104Z', '#262c38'),
    ...[[156, 92], [166, 86], [176, 92]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1.4" height="2" fill="#ffc870"/>`).join(''),
    stroke(trail, 3, '#fff0c8', 'opacity=".35" filter="url(#glow)"'), stroke(trail, 1, '#ffffff', 'stroke-dasharray="2.5 2.5" opacity=".9"'),
    stroke(`M${r1(B[0])} ${r1(B[1])}Q${r1(C2[0])} ${r1(C2[1])} ${P1[0]} ${P1[1]}`, 0.7, '#ffe0a8', 'stroke-dasharray="1 2.5" opacity=".7"'),
    path(sparkle(P1[0], P1[1], 3.5), '#fff0c8', 'opacity=".8"'),
    ridge(R, 112, 2, 4, '#20242e'), ground(124, '#181b22'),
    lit([solid(frame), solid(arm), stroke(sling, 1), path('M113 7h5l-1 5h-3Z', SIL), soldiers([[118, 124, 13, 1], [128, 124, 12, -1], [12, 124, 12, 1]])]),
    circ(B[0], B[1], 6, '#fff0c8', 'opacity=".35" filter="url(#glow)"'), circ(B[0], B[1], 4.5, '#3a3e48', `stroke="${SIL}" stroke-width=".8"`), circ(B[0] - 1.2, B[1] - 1.2, 1.4, '#9a9ea8'),
    stroke(spokes, 0.6, '#c8a878', 'opacity=".7"'), trim('M41 76H59M41 82H59', '#c8a878', 0.5, 0.6), circ(px, py, 1.2, BRASS), trim('M44 100H84', '#c8a878', 0.5, 0.5),
    specks(R, 16, 0, 0, 200, 100, '#e8eef8', 0.3, 0.8),
  ]);
}

/** C artifact 6: a riveted steam airship sailing above the clouds and mountain peaks, its long ribbed balloon tethered to a hull lit with warm portholes and a turning propeller. */
export function ac6() {
  const R = rng(120006);
  const balloon = smooth([[40, 42], [54, 27], [100, 21], [146, 25], [164, 40], [150, 55], [100, 61], [52, 56]]);
  const fins = 'M50 34L30 18L36 40ZM50 50L30 64L38 44Z';
  const hull = 'M64 76H138L130 90Q100 98 72 90ZM90 76V68h24v8ZM138 76l12 -3v2l-12 3Z';
  const prop = 'M60 82h-6v-2h6ZM52 70q3 0 3 11q0 11 -3 11q-3 0 -3 -11q0 -11 3 -11Z';
  const ropes = 'M72 57L78 76M100 61L100 76M128 57L122 76M72 57L100 76M128 57L100 76';
  return svg(defsC(), [
    rect('url(#sky)'), pool('sun', 150, 100, 70, '#ffe0a8', 0.5),
    peaks(R, 118, 10, 30, 6, '#4a5468'), path(cloud(30, 112, 26) + cloud(110, 118, 30) + cloud(180, 110, 24), '#c8ccd8', 'opacity=".6" filter="url(#soft)"'),
    path(cloud(160, 20, 12), '#8a96aa', 'opacity=".4" filter="url(#soft)"'),
    lit([path(balloon, SIL), path(fins, SIL), stroke(ropes, 0.9), path(hull, SIL), path(prop, SIL)]),
    trim('M54 33Q100 26 150 32M48 42Q100 36 162 41M54 51Q100 50 150 50', STEEL, 0.5, 0.45), trim('M100 22V60M76 24V58M124 23V59', STEEL, 0.4, 0.3),
    ...[80, 92, 104, 116, 126].map((x) => circ(x, 83, 1.6, '#ffc870') + circ(x, 83, 3.4, '#ffc870', 'opacity=".3"')).join(''), path('M95 70h4v4h-4ZM105 70h4v4h-4Z', '#ffd890'),
    trim('M64 76H138', BRASS, 0.6, 0.7), gem(150, 74, 1.2, '#ffe6a8'), path(cloud(30, 30, 10), '#c8ccd8', 'opacity=".25"'),
    path('M60 98q2 -2 4 0q2 -2 4 0M168 64q2 -2 4 0q2 -2 4 0', 'none', `stroke="${SIL}" stroke-width=".7"`),
    specks(R, 14, 0, 0, 200, 70, '#e8f0ff', 0.3, 0.8),
  ]);
}

/** C artifact 7: a colossal round vault gate set in a mountain wall, ringed by interlocking great gears and chains, a blinding seam of light opening down its middle over tiny soldiers on the road. */
export function ac7() {
  const R = rng(120007);
  const cx = 100, cy = 70;
  const frame = 'M36 22H164V126H36Z';
  return svg(defsC(), [
    rect('url(#sky)'), peaks(R, 40, 10, 34, 5, '#2a303c'), path('M-6 30L40 14L100 24L160 12L206 28V146H-6Z', '#1e222a'),
    pool('door', cx, cy, 70, '#fff0c8', 0.45),
    lit([path(frame, SIL), gearS(26, 46, 18, 12, SIL), gearS(174, 46, 18, 12, SIL), gearS(20, 92, 12, 9, SIL), gearS(180, 92, 12, 9, SIL), stroke('M26 64V124M174 64V124', 2)]),
    path(gearD(cx, cy, 38, 20, 0.001), '#1a1c22', `stroke="${SIL}" stroke-width="1"`),
    trim(gearD(26, 46, 18, 12) + gearD(174, 46, 18, 12) + gearD(20, 92, 12, 9) + gearD(180, 92, 12, 9), BRASS, 0.6, 0.55),
    `<circle cx="${cx}" cy="${cy}" r="38" fill="none" stroke="${BRASS}" stroke-width=".8" opacity=".7"/><circle cx="${cx}" cy="${cy}" r="28" fill="none" stroke="${BRASS}" stroke-width=".6" opacity=".5"/><circle cx="${cx}" cy="${cy}" r="10" fill="none" stroke="${BRASS}" stroke-width="1"/>`,
    trim(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2; return `M${r1(cx + Math.cos(a) * 10)} ${r1(cy + Math.sin(a) * 10)}L${r1(cx + Math.cos(a) * 28)} ${r1(cy + Math.sin(a) * 28)}`; }).join(''), BRASS, 0.6, 0.5),
    rivets(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [cx + Math.cos(a) * 33, cy + Math.sin(a) * 33]; })),
    stroke(`M${cx} ${cy - 40}V${cy + 40}`, 6, '#fff4d0', 'opacity=".75" filter="url(#glow)"'), stroke(`M${cx} ${cy - 39}V${cy + 39}`, 1.4, '#ffffff'), gem(cx, cy, 3, '#fff0c0'),
    beam(cx, cy + 36, cx, 140, 2, 34, '#fff0c8', 0.35), ground(126, '#14161c'), path('M86 126L72 146H128L114 126Z', '#3a3a3a', 'opacity=".6"'),
    lit([soldiers([[88, 132, 9, 1], [96, 134, 9.5, -1], [106, 133, 9, 1], [114, 131, 8.5, -1]])]),
    ...[[44, 30], [156, 30]].map(([x, y]) => path(flame(x, y, 3, 7, 0), '#ffb050') + pool(`t${x}`, x, y - 2, 8, '#ffb050', 0.6)).join(''),
    specks(R, 18, 0, 0, 200, 120, '#e8f0ff', 0.3, 0.8),
  ]);
}

/** C artifact 8+: a colossal iron construct striding over a city like a mountain, clouds about its waist, its furnace core and visor blazing above tiny lit towers. */
export function ac8() {
  const R = rng(120008);
  const body = smooth([[89, 28, 0], [88, 15], [100, 8], [112, 15], [111, 28, 0]]) + 'M94 27h12v8H94Z' + 'M72 34H128L120 72H80Z' + blobPath(69, 39, 12) + blobPath(131, 39, 12) +
    taper([[68, 44, 13], [60, 64, 11], [57, 82, 10]]) + blobPath(60, 64, 6) + smooth([[50, 82], [64, 82], [64, 94], [57, 97], [50, 94]]) +
    taper([[132, 44, 13], [142, 62, 11], [146, 80, 10]]) + blobPath(142, 62, 6) + smooth([[139, 80], [153, 80], [153, 92], [146, 95], [139, 92]]) +
    'M82 70H118V82H82Z' + taper([[91, 80, 15], [82, 104, 12], [74, 127, 11]]) + blobPath(82, 104, 7) + 'M60 125H86V133H60Z' + taper([[109, 80, 15], [119, 102, 12], [128, 126, 11]]) + blobPath(119, 102, 7) + 'M116 124H142V132H116Z';
  return svg(defsC(), [
    rect('url(#sky)'), pool('hz', 100, 128, 110, '#ffd090', 0.5),
    path(cloud(30, 26, 30) + cloud(176, 22, 28), '#5a6474', 'opacity=".55" filter="url(#smoke)"'),
    lit([solid(body)]),
    `<rect x="90" y="17" width="20" height="3.4" fill="#ff8a3a" filter="url(#glow)"/><rect x="91" y="17.6" width="18" height="2" fill="#ffe0b0"/>`,
    pool('core', 100, 50, 22, '#ff9a3a', 0.9), gearS(100, 50, 7, 10, '#ffd890'), circ(100, 50, 2.2, '#ffffff'),
    trim('M76 36H124M80 60H120M84 76H116', STEEL, 0.6, 0.5), rivets([[76, 40], [124, 40], [78, 50], [122, 50], [80, 60], [120, 60], [69, 39], [131, 39], [82, 104], [119, 102], [60, 64], [142, 62]], BRASS, 1),
    trim('M59 58V72M143 56V70', STEEL, 0.6, 0.5),
    path(cloud(30, 74, 18) + cloud(174, 70, 20), '#b8c0cc', 'opacity=".45" filter="url(#soft)"'),
    ground(132, '#14161c'), town(0, 133, 0.9, '#181a22'), town(36, 133, 0.7, '#181a22'), town(92, 133, 0.6, '#181a22'), town(148, 133, 0.85, '#181a22'),
    windows(R, 40, 0, 200, 112, 130, '#ffc870'),
    specks(R, 30, 0, 80, 200, 130, '#ffd090', 0.3, 0.9),
  ]);
}

/* ------------------------------------------------------------------ white */

/** W artifact 1: a golden sun amulet hanging on a fine chain, a radiant white gem glowing at its heart in a softly lit chapel. */
export function aw1() {
  const R = rng(121001);
  const cx = 100, cy = 76;
  let sun = '';
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 15 : i % 4 ? 21 : 26; sun += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; }
  return svg(defsW(), [
    rect('url(#sky)'), g('opacity=".25"', [path('M20 140V30Q20 10 40 10Q60 10 60 30V140ZM140 140V30Q140 10 160 10Q180 10 180 30V140Z', '#fff2cc')]),
    rays(cx, cy, 20, 100, 20, '#fff2c8', 1, 0.35), pool('a', cx, cy, 60, '#fff0c0', 0.6), specks(R, 30, 0, 0, 200, 140, '#fff6d8', 0.6, 2.4, 0.35),
    lit([chain(52, -4, 70, 30, cx - 2, cy - 31, 13, 1.6), chain(148, -4, 130, 30, cx + 2, cy - 31, 13, 1.6), `<circle cx="${cx}" cy="${cy - 29}" r="3" fill="none" stroke="${SIL}" stroke-width="1.6"/>`, path(sun + 'Z', SIL), path(`M${cx - 4} ${cy + 26}L${cx} ${cy + 38}L${cx + 4} ${cy + 26}Z`, SIL)]),
    `<circle cx="${cx}" cy="${cy}" r="12" fill="none" stroke="${GOLD}" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${GOLD}" stroke-width=".5" stroke-dasharray="1 1.4"/>`,
    gem(cx, cy, 5.5, '#fffbe8'), gem(cx, cy + 30, 1.4, '#ffe6a0'), path(sparkle(cx + 14, cy - 14, 5), '#ffffff'),
  ]);
}

/** W artifact 2: a small gabled reliquary on an altar between two candles, holy light streaming from its arched windows and the sun finial on its roof. */
export function aw2() {
  const R = rng(121002);
  const box = 'M74 74H126V100H74ZM70 74L100 56L130 74ZM78 100h6v4h-6ZM116 100h6v4h-6ZM98.5 56V44h3v12ZM94 48h12v3H94Z';
  const winD = 'M82 98V86Q82 80 87 80Q92 80 92 86V98ZM95 98V84Q95 78 100 78Q105 78 105 84V98ZM108 98V86Q108 80 113 80Q118 80 118 86V98Z';
  return svg(defsW(), [
    rect('url(#sky)'), path('M76 0V40Q76 18 100 14Q124 18 124 40V0Z', '#fff6d8', 'opacity=".0"'), path('M78 46V18Q78 4 100 2Q122 4 122 18V46Z', '#fff0c0', 'opacity=".35"'), stroke('M100 2V46M78 22H122', 1, '#6a4a1a', 'opacity=".4"'),
    beam(100, 0, 100, 100, 10, 40, '#fff6d8', 0.25), pool('r', 100, 80, 60, '#ffe6a0', 0.55),
    path('M40 104H160V112H40Z', '#3a2a14'), path('M46 112H154V140H46Z', '#2a1e0e'), path('M60 112H140V136H60Z', '#d8b060', 'opacity=".35"'), trim('M60 112V136H140V112', GOLD, 0.6, 0.6),
    path('M74 74H126V100H74Z', '#fff2c0'), pool('in', 100, 90, 20, '#ffffff', 0.9),
    lit([path(box, SIL), path(winD, 'none')]),
    path(winD, '#fff4c8'), stroke('M100 79V97M95 88H105', 0.6, '#c89a3a'),
    trim('M70 74L100 56L130 74M74 74H126M74 100H126', GOLD, 0.7, 0.85), circ(100, 49.5, 4, 'none', `stroke="${GOLD}" stroke-width="1"`), gem(100, 49.5, 2, '#ffffff'), rays(100, 49.5, 5, 14, 12, '#fff2c8', 0.8, 0.8),
    ...[56, 144].map((x) => path(`M${x - 3} 104V78h6V104ZM${x - 6} 104h12v-3h-12Z`, SIL) + path(flame(x, 78, 4, 10, 0), '#ffc860') + path(flame(x, 78, 2, 6, 0), '#ffffff') + pool(`c${x}`, x, 72, 12, '#ffd080', 0.7)).join(''),
    specks(R, 22, 40, 10, 160, 100, '#fff6d8', 0.4, 1),
  ]);
}

/** W artifact 3: a knight's kite shield emblazoned with a golden sun standing upright in a dawn field, a longsword planted beside it. */
export function aw3() {
  const R = rng(121003);
  const sh = 'M100 30Q124 30 132 38Q134 78 100 116Q66 78 68 38Q76 30 100 30Z';
  const sword = blobPath(140, 36, 3) + taper([[140, 39, 3.2], [140, 48, 2.8]]) + 'M130 49h20v3h-20ZM138 52h4L141 116h-2Z';
  const emb = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(100 + Math.cos(a) * 9)} ${r1(64 + Math.sin(a) * 9)}L${r1(100 + Math.cos(a) * (i % 2 ? 14 : 18))} ${r1(64 + Math.sin(a) * (i % 2 ? 14 : 18))}`; }).join('');
  return svg(defsWB(), [
    rect('url(#sky)'), moon(60, 104, 14, '#fffbe8', 3), rays(60, 104, 18, 160, 28, '#fff6d8', 1.2, 0.35),
    ridge(R, 104, 3, 5, '#a07a3a', 'opacity=".6"'), ridge(R, 112, 3, 4, '#5a4218'), ground(122, '#3a2a10'),
    lit([path(sh, SIL), solid(sword)]),
    trim('M100 33Q122 33 129 40Q131 77 100 112Q69 77 71 40Q78 33 100 33Z', GOLD, 0.8, 0.8), trim('M100 34V110M72 52H128', GOLD, 0.5, 0.35),
    `<circle cx="100" cy="64" r="8" fill="none" stroke="${GOLD}" stroke-width="1.2"/>`, stroke(emb, 1.4, GOLD), gem(100, 64, 3.2, '#fffbe8'), trim('M130 50.5H150', GOLD, 0.5, 0.6),
    path('M80 120l2 -6 1 6ZM118 120l1 -5 2 5ZM60 124l1 -4 2 4Z', '#2a1e0c'), sparkles(R, 5, 70, 20, 150, 90, '#ffffff', 2),
    specks(R, 18, 0, 0, 200, 110, '#fffbe8', 0.3, 0.8),
  ]);
}

/** W artifact 4: a jeweled golden crown resting on a tasseled cushion atop a marble pedestal, rays of light fanning out behind it between temple columns. */
export function aw4() {
  const R = rng(121004);
  const crown = 'M74 80L73 60L84 68L89 52L100 66L111 52L116 68L127 60L126 80Z' + blobPath(73, 58, 2.6) + blobPath(89, 49, 2.6) + blobPath(111, 49, 2.6) + blobPath(127, 58, 2.6) + 'M98.6 66V38h2.8v28Z' + 'M94 41h12v3H94Z';
  const ped = smooth([[64, 92], [70, 82], [100, 80], [130, 82], [136, 92], [100, 96]]) + 'M62 91l-4 8 3 1 3 -8ZM138 91l4 8 -3 1 -3 -8Z' + 'M74 96H126V101H74ZM82 101H118V130H82ZM76 128H124V134H76Z';
  return svg(defsW(), [
    rect('url(#sky)'), g('opacity=".35"', [path('M14 140V20h14V140ZM172 140V20h14V140ZM10 20h22v-6H10ZM168 20h22v-6h-22Z', '#fff2cc')]),
    rays(100, 62, 22, 130, 28, '#fff6d8', 1.3, 0.4), pool('c', 100, 66, 64, '#fff0c0', 0.65), ground(132, '#3a2a14'),
    lit([path(ped, SIL), solid(crown)]),
    trim('M74 80H126M74 74H126', GOLD, 0.8, 0.9), trim('M73 60L84 68L89 52L100 66L111 52L116 68L127 60', GOLD, 0.6, 0.7), trim('M82 101V130M118 101V130M90 101V130M110 101V130', '#fff2cc', 0.5, 0.35),
    gem(86, 77, 1.8, '#ff7a6a'), gem(100, 77, 2.2, '#fffbe8'), gem(114, 77, 1.8, '#8ac8ff'), gem(89, 49, 1.4, '#ffffff'), gem(111, 49, 1.4, '#ffffff'), gem(100, 42.5, 1.6, '#ffffff'),
    path(sparkle(124, 48, 4), '#ffffff'), specks(R, 26, 0, 0, 200, 130, '#fff6d8', 0.4, 1.2),
  ]);
}

/** W artifact 5: an empty suit of gilded plate armor on its display stand before a glowing rose window, a winged great helm, sun-marked breastplate and gauntlets trimmed in gold. */
export function aw5() {
  const R = rng(121005);
  const cx = 100, wx = 100, wy = 50;
  const seg = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(wx + Math.cos(a) * 12)} ${r1(wy + Math.sin(a) * 12)}L${r1(wx + Math.cos(a) * 40)} ${r1(wy + Math.sin(a) * 40)}`; }).join('');
  const helm = smooth([[90, 31, 0], [89, 18], [100, 11], [111, 18], [110, 31, 0], [100, 34]]);
  const wing = (d) => smooth([[9, 27], [11, 17], [18, 9], [29, 2, 0], [25, 10], [30, 11, 0], [23, 16], [27, 19, 0], [19, 21], [21, 25, 0], [12, 27]].map(([x, y, t = 1]) => [cx + d * x, y, t]));
  const parts = helm + 'M93 33h14v5H93Z' + blobPath(78, 44, 9.5) + blobPath(122, 44, 9.5) + smooth([[84, 38], [116, 38], [118, 58], [111, 75], [89, 75], [82, 58]]) +
    'M86 75H114V80H86ZM87 80H113V85H87ZM88 85H112V90H88Z' + taper([[76, 50, 9], [74, 68, 7.4], [75, 82, 7]]) + smooth([[71, 82], [79, 82], [80, 90], [76, 93], [71, 90]]) + taper([[124, 50, 9], [126, 68, 7.4], [125, 82, 7]]) + smooth([[121, 82], [129, 82], [129, 90], [124, 93], [120, 90]]) +
    taper([[93, 92, 9.5], [91, 108, 7.6], [91, 122, 7]]) + blobPath(91.5, 107, 4.2) + 'M84 121h12v5H84Z' + taper([[107, 92, 9.5], [109, 108, 7.6], [109, 122, 7]]) + blobPath(108.5, 107, 4.2) + 'M104 121h12v5h-12Z' + 'M98.8 90h2.4v38h-2.4ZM80 127h40v3H80Z';
  return svg(defsW(), [
    rect('url(#sky)'), circ(wx, wy, 42, '#fff4d0', 'opacity=".55"'), stroke(seg, 1.4, '#6a4a1a', 'opacity=".5"'), `<circle cx="${wx}" cy="${wy}" r="42" fill="none" stroke="#6a4a1a" stroke-width="2" opacity=".5"/><circle cx="${wx}" cy="${wy}" r="12" fill="none" stroke="#6a4a1a" stroke-width="1.4" opacity=".5"/>`,
    pool('rw', wx, wy, 70, '#fff0c0', 0.55), g('opacity=".35"', [path('M10 140V40h16V140ZM174 140V40h16V140Z', '#2a1c0e')]), ground(128, '#2a1e0e'),
    lit([solid(parts), path(wing(-1) + wing(1), SIL)]),
    trim(wing(-1) + wing(1), GOLD, 0.5, 0.55),
    `<rect x="91" y="22" width="18" height="2.4" fill="#fff4c0" filter="url(#glow)"/><rect x="92" y="22.4" width="16" height="1.4" fill="#ffffff"/>`, trim('M100 12V21M100 25V32', GOLD, 0.7, 0.8),
    trim('M84 38L116 38M82.5 58L89 75M117.5 58L111 75M86 80H114M87 85H113M88 90H112', GOLD, 0.7, 0.85), trim('M70 42Q78 35 86 42M114 42Q122 35 130 42', GOLD, 0.7, 0.8),
    `<circle cx="100" cy="55" r="5" fill="none" stroke="${GOLD}" stroke-width="1"/>`, stroke(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `M${r1(100 + Math.cos(a) * 6.5)} ${r1(55 + Math.sin(a) * 6.5)}L${r1(100 + Math.cos(a) * 10)} ${r1(55 + Math.sin(a) * 10)}`; }).join(''), 0.9, GOLD), gem(100, 55, 1.8, '#fffbe8'),
    trim('M71 83H79M121 83H129M85 121H95M105 121H115', GOLD, 0.6, 0.7),
    specks(R, 24, 0, 0, 200, 124, '#fff6d8', 0.4, 1),
  ]);
}

/** W artifact 6: a great bronze cathedral bell swinging in its stone belfry above the rooftops at dawn, rings of golden sound pealing out across the sky. */
export function aw6() {
  const R = rng(121006);
  const bell = 'M86 40Q100 33 114 40Q120 48 120 66Q121 84 132 94H68Q79 84 80 66Q80 48 86 40Z' + 'M66 94H134V99H66Z' + blobPath(100, 102, 4.4) + 'M95 31h10v5H95Z' + 'M99 99h2v-3h-2Z';
  const belfry = 'M24 140V40H40V140ZM160 140V40H176V140ZM18 40H182V30Q100 0 18 30ZM14 32L100 4L186 32ZM40 50Q40 34 100 30Q160 34 160 50V40H40Z' + 'M40 30H160V34H40Z' + 'M96 30h8v4h-8Z';
  return svg(defsWB(), [
    rect('url(#sky)'), moon(100, 118, 16, '#fffbe8', 3),
    ...[0, 1, 2, 3].map((k) => `<path d="M${r1(64 - k * 12)} ${r1(96 + k * 4)}A${r1(44 + k * 14)} ${r1(44 + k * 14)} 0 0 1 ${r1(136 + k * 12)} ${r1(96 + k * 4)}" fill="none" stroke="#fff4c8" stroke-width="${r1(2.2 - k * 0.4)}" opacity="${r1(0.75 - k * 0.15)}" transform="translate(0 ${-k * 4})"/>`).join(''),
    g('opacity=".75"', [town(-4, 140, 1.1, '#5a4218'), town(56, 140, 0.8, '#5a4218'), town(120, 140, 1.2, '#5a4218')]),
    lit([path(belfry, SIL), `<g transform="rotate(-10 100 34)">${solid(bell)}${stroke('M100 104V140', 0.9)}</g>`]),
    `<g transform="rotate(-10 100 34)">${trim('M82 48Q100 44 118 48M80 64Q100 60 120 64M70 92Q100 89 130 92M66 96.5H134', GOLD, 0.8, 0.85)}${`<circle cx="100" cy="78" r="5" fill="none" stroke="${GOLD}" stroke-width=".9"/>`}${rays(100, 78, 6.5, 9.5, 8, GOLD, 0.8, 0.9)}</g>`,
    ...[[30, 70], [170, 70], [46, 20], [154, 20]].map(([x, y]) => path(sparkle(x, y, 3), '#ffffff', 'opacity=".9"')).join(''),
    specks(R, 20, 40, 40, 160, 130, '#fffbe8', 0.4, 1),
  ]);
}

/** W artifact 7: a towering gilded colossus of a knight with a halo, both gauntleted hands stacked on the pommel of a huge greatsword planted point-down to the ground before it, standing guard before a city wall where tiny soldiers keep watch. */
export function aw7() {
  const R = rng(121007);
  const body = smooth([[90, 26, 0], [89, 13], [100, 6], [111, 13], [110, 26, 0], [100, 29]]) + 'M93 27h14v6H93Z' + 'M76 34H124L118 80H82Z' + 'M82 78L78 98H122L118 78Z' +
    taper([[90, 96, 13], [86, 112, 11], [84, 124, 10]]) + 'M75 122H93V128H75Z' + taper([[110, 96, 13], [114, 112, 11], [116, 124, 10]]) + 'M107 122H125V128H107Z';
  const sword = blobPath(100, 42, 3.6) + 'M98 45h4v20h-4Z' + 'M76 64h48v4.5H76ZM76 64l-4 -3v8ZM124 64l4 -3v8Z' + 'M94.5 68.5H105.5L103.5 121L100 128L96.5 121Z';
  const arms = blobPath(73, 39, 11) + blobPath(127, 39, 11) +
    taper([[73, 44, 11], [68, 60, 9.5], [91, 58.5, 8]]) + blobPath(68, 60, 5.5) + taper([[127, 44, 11], [132, 58, 9.5], [109, 51, 8]]) + blobPath(132, 58, 5.5);
  const hands = '<rect x="90" y="47" width="20" height="7.5" rx="3.2"/><rect x="90" y="55" width="20" height="7.5" rx="3.2"/>';
  return svg(defsWB(), [
    rect('url(#sky)'), rays(100, 20, 12, 150, 30, '#fff6d8', 1.4, 0.35), pool('hal', 100, 22, 60, '#fffbe8', 0.6),
    `<circle cx="100" cy="17" r="15" fill="none" stroke="#fff4c0" stroke-width="5" opacity=".5" filter="url(#glow)"/><circle cx="100" cy="17" r="15" fill="none" stroke="#ffffff" stroke-width="1.4"/>`,
    path(cloud(24, 62, 18) + cloud(178, 56, 18), '#fff2d8', 'opacity=".55" filter="url(#soft)"'),
    path('M-6 128V114h8v-5h6v5h8v-5h6v5h8v-5h6v5h8v-5h6v5h8v-5h6v5h8v-5h6v5h70v-5h6v5h8v-5h6v5h8v-5h6v5h8v-5h6v5h8v-5h6v5h20V128Z', '#5a4218'), path('M92 128V120Q100 112 108 120V128Z', '#fff2c0', 'opacity=".6"'),
    lit([soldiers([[14, 114, 7, 1], [40, 114, 7, -1], [160, 114, 7, 1], [186, 114, 7, -1]])]),
    ground(128, '#3a2a12'),
    lit([solid(body)]), lit([solid(sword)]), lit([solid(arms), `<g fill="${SIL}">${hands}</g>`]),
    `<rect x="92" y="18" width="16" height="2.4" fill="#fff4c0" filter="url(#glow)"/><rect x="93" y="18.4" width="14" height="1.4" fill="#ffffff"/>`, trim('M100 8V17M100 21V28', GOLD, 0.7, 0.8),
    trim('M76 34H124M80 92H120M78 98H122', GOLD, 0.8, 0.85), trim('M62 39Q73 26 84 39M116 39Q127 26 138 39', GOLD, 0.8, 0.85),
    trim('M95.5 69L97.6 121L100 126.5L102.4 121L104.5 69M100 70V120', GOLD, 0.7, 0.9), trim('M76 66.2H124', GOLD, 0.7, 0.9), gem(100, 66.2, 1.5, '#fffbe8'), gem(100, 42, 1.8, '#fffbe8'),
    trim('M90.5 50.7H109.5M90.5 58.7H109.5M95 47.5V54M100 47.5V54M105 47.5V54M95 55.5V62M100 55.5V62M105 55.5V62', GOLD, 0.5, 0.75),
    trim('M86 54.5L86 62.5M114 46.5L114 55', GOLD, 0.9, 0.9), trim('M68 60m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M132 58m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', GOLD, 0.6, 0.8),
    specks(R, 22, 0, 0, 200, 100, '#fffbe8', 0.4, 1),
  ]);
}

/** W artifact 8+: a vast golden sun engine of geared rings and spokes, held aloft between two great pylons, cradling a blazing sun that pours light across the land and a tiny cathedral town below. */
export function aw8() {
  const R = rng(121008);
  const cx = 100, cy = 54;
  const spokes = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return taper([[cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 2.4], [cx + Math.cos(a) * 38, cy + Math.sin(a) * 38, 3.2]]); }).join('');
  const pylon = (x, d) => `M${x - 8} 112L${x - 3} 54H${x + 3}L${x + 8} 112Z` + taper([[x, 58, 4], [cx + d * 44, cy + 6, 3]]) + `M${x - 6} 54h12v-4h-12Z` + `M${x - 1} 50l1 -8 1 8Z`;
  return svg(defsWB(), [
    rect('url(#sky)'), rays(cx, cy, 30, 180, 40, '#fffbe8', 1.6, 0.4), pool('sun', cx, cy, 100, '#fff6d0', 0.7),
    peaks(R, 108, 6, 18, 8, '#c89a4a', 'opacity=".6"'), ground(110, '#5a4218'), ridge(R, 118, 2, 5, '#3a2a10'),
    beam(cx, cy + 20, 40, 146, 4, 26, '#fffbe8', 0.25), beam(cx, cy + 20, 160, 146, 4, 26, '#fffbe8', 0.25),
    lit([path(gearD(cx, cy, 46, 28, 0.001) + blobPath(cx, cy, 38), SIL, 'fill-rule="evenodd"'), path(blobPath(cx, cy, 24) + blobPath(cx, cy, 20.5), SIL, 'fill-rule="evenodd"'), solid(spokes + pylon(30, -1) + pylon(170, 1))]),
    `<circle cx="${cx}" cy="${cy}" r="42" fill="none" stroke="${GOLD}" stroke-width=".9" opacity=".8"/>`, rivets(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [cx + Math.cos(a) * 42, cy + Math.sin(a) * 42]; }), GOLD, 0.8),
    circ(cx, cy, 20, '#fff6c8', 'filter="url(#glow)"'), circ(cx, cy, 17, '#fffbe8'), circ(cx, cy, 11, '#ffffff'),
    trim('M27 60V110M173 60V110', GOLD, 0.6, 0.6), gem(30, 46, 1.6, '#ffffff'), gem(170, 46, 1.6, '#ffffff'),
    g('opacity=".9"', [town(70, 124, 0.9, '#2a1e0c'), town(132, 126, 0.6, '#2a1e0c'), town(18, 126, 0.55, '#2a1e0c')]), windows(R, 20, 20, 170, 112, 122, '#fff0b0'),
    specks(R, 26, 0, 0, 200, 110, '#fffbe8', 0.4, 1.2),
  ]);
}
