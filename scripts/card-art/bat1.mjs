// Battles, one color and colorless: an important place under siege, attackers below, defenders on the walls.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, peaks, pine, oak, specks, moon, rimFilter, smooth, solid, flame, eye, blobPath } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { pool, stroke, rays, zap, bolt, glyph, beam } from './spellkit.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const defs = (sky, rim) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
/** A small helmeted warrior with a shield and a spear, standing at (x, y), h tall; v varies the spear. */
const warrior = (x, y, h, v = 0, flip = false) => {
  const k = h / 20, spearUp = v % 2 === 0;
  const body = solid(taper([[-0.8, -9, 2.4], [-2, -4.5, 1.9], [-3, 0, 1.6]]) + taper([[0.8, -9, 2.4], [2, -4.5, 1.9], [3.2, 0, 1.6]]) + smooth([[-3, -9.5], [-3.6, -15], [-2, -16.6], [2, -16.6], [3.6, -15], [3, -9.5]]) + 'M0 -20.4a1.7 1.9 0 1 0 .01 0Z' + 'M-2.3 -18.2Q0 -22.6 2.3 -18.2Z' + taper([[-3, -15.5, 1.6], [-5, -13, 1.3], [-5.4, -11.5, 1.1]]) + 'M3 -12.5a3.2 3.2 0 1 0 .01 0Z');
  const spear = spearUp ? stroke('M-5.4 -4V-27', 0.8) + path('M-6.4 -26.6L-5.4 -30.4L-4.4 -26.6Z', SIL) : stroke('M-8 -10L-3 -26', 0.8) + path('M-3.8 -25.6L-2.4 -29.2L-2.2 -25.2Z', SIL);
  return `<g transform="translate(${r1(x)} ${y}) scale(${r1(flip ? -k : k)} ${r1(k)})">${body}${spear}</g>`;
};
const host = (R, x0, x1, y, h, flip = false) => Array.from({ length: Math.floor((x1 - x0) / (h * 0.5)) }, (_, i) => warrior(x0 + i * h * 0.5 + between(R, -1, 1), y + between(R, -1, 1), h * between(R, 0.9, 1.05), i, flip)).join('');
/** A crenellated wall from x0 to x1 standing on y, h tall. */
const wall = (x0, x1, y, h) => { let d = `M${x0} ${y}V${y - h}`; for (let x = x0; x < x1 - 4; x += 8) d += `h4v-3h4v3`; return path(`${d}H${x1}V${y}Z`, SIL); };
/** A round tower with a cone roof (roof = true) or battlements. */
const tower = (x, y, w, h, roof = true) => path(`M${x - w / 2} ${y}V${y - h}` + (roof ? `H${x - w / 2 - 2}L${x} ${y - h - w * 1.1}L${x + w / 2 + 2} ${y - h}` : `h${w * 0.2}v-3h${w * 0.2}v3h${w * 0.2}v-3h${w * 0.2}v3h${w * 0.2}`) + `H${x + w / 2}V${y}Z`, SIL);
const ladder = (x, y, h, lean) => stroke(`M${x} ${y}L${x + lean} ${y - h}M${x + 4} ${y}L${x + 4 + lean} ${y - h}` + Array.from({ length: Math.floor(h / 4) }, (_, i) => `M${r1(x + (lean * (i + 1) * 4) / h)} ${y - (i + 1) * 4}h4`).join(''), 0.7);
const banner = (x, y, h, dir = 1) => stroke(`M${x} ${y}V${y - h}`, 0.9) + path(`M${x} ${y - h}h${dir * 9}l${-dir * 2.5} 3 ${dir * 2.5} 3h${-dir * 9}Z`, SIL);
const windows = (pts, c) => pts.map(([x, y]) => path(`M${x - 1} ${y + 3}V${y}a1 1 0 0 1 2 0V${y + 3}Z`, c)).join('');

/** A robed figure (monk, druid, priest) standing at (x, y), h tall, holding a staff; c tints a lantern or staff light at its top. */
const robed = (x, y, h, c = null, flip = false) => {
  const k = h / 20, d = solid(smooth([[-3.2, 0], [-2.8, -9], [-2.4, -14], [0, -15.6], [2.4, -14], [2.8, -9], [3.2, 0]]) + 'M0 -19.4a2.2 2.4 0 1 0 .01 0Z' + smooth([[-2.4, -17.4], [-2.2, -20.6], [0, -22.4, 0], [2.2, -20.6], [2.4, -17.4]]));
  const st = stroke('M4.6 1V-24', 0.8) + stroke('M2 -12L4.6 -13', 1.2);
  const light = c ? `<circle cx="4.6" cy="-25" r="1.6" fill="${c}"/>` : '';
  return `<g transform="translate(${r1(x)} ${y}) scale(${r1(flip ? -k : k)} ${r1(k)})">${d}${st}</g>` + (c ? `<g transform="translate(${r1(x)} ${y}) scale(${r1(flip ? -k : k)} ${r1(k)})">${light}</g>` + pool(`lt${Math.round(x)}${y}`, x + (flip ? -4.6 : 4.6) * k, y - 25 * k, 6 * k, c, 0.8) : '');
};
/** A hunched shambling ghoul, arms reaching forward (facing right; flip faces left). */
const ghoul = (x, y, h, v = 0, flip = false) => {
  const k = h / 20, lean = v % 2 ? 2 : 0;
  const d = solid(smooth([[-3, -2], [-3.6, -11], [-1 + lean, -16], [3 + lean, -15], [3.4, -9], [2, -2]]) + `M${2 + lean} -17.6a2.2 2.4 0 1 0 .01 0Z` + taper([[-1.4, -3, 1.6], [-3, 0, 1.2]]) + taper([[1.4, -3, 1.6], [2.4, 0, 1.2]]) + taper([[2 + lean, -13, 1.2], [6 + lean, -12, 0.9], [8 + lean, -10, 0.6]]) + taper([[1 + lean, -11, 1.2], [5 + lean, -9, 0.9], [7 + lean, -7, 0.6]]));
  return `<g transform="translate(${r1(x)} ${y}) scale(${r1(flip ? -k : k)} ${r1(k)})">${d}</g>`;
};
/** A skeleton warrior striding right with a notched sword: bone-white on the dark, so it reads as bones. */
const skeleton = (x, y, h, v = 0, flip = false) => {
  const k = h / 20, B = '#e4dcec';
  const d = stroke('M0 -9L-2.6 0M0 -9L2.8 0M0 -9V-16M-3 -14.6L0 -15.6L3 -14.6M-3 -14.6L-4.4 -10M3 -14.6L6 -18', 1.1, B) + stroke('M-2 -14Q0 -13 2 -14M-1.8 -12.4Q0 -11.6 1.8 -12.4M-1.6 -10.8Q0 -10 1.6 -10.8', 0.6, B) + `<circle cx="0.4" cy="-18.4" r="2.2" fill="${B}"/><circle cx="1.2" cy="-18.6" r=".6" fill="#2a1a3a"/>` + stroke(v % 2 ? 'M6 -18L8 -26' : 'M6 -18L11 -24', 0.9, '#b8b0c8');
  return `<g transform="translate(${r1(x)} ${y}) scale(${r1(flip ? -k : k)} ${r1(k)})">${d}</g>`;
};
/** A merfolk warrior: torso, a fish tail curling below, a trident raised. */
const merfolk = (x, y, h, flip = false) => {
  const k = h / 20;
  const d = solid(smooth([[-2.6, -10], [-2.4, -15], [0, -16.4], [2.4, -15], [2.6, -10], [1.6, -6], [-1.6, -6]]) + 'M0 -19.4a2.2 2.4 0 1 0 .01 0Z' + taper([[0, -7, 3.2], [-2, -2, 2.6], [-6, 1, 1.6], [-9, 0, 0.6]]) + 'M-9 0l-3 -3l1 4l-2 3Z' + taper([[2.4, -14, 1.1], [5, -16, 0.9], [6, -19, 0.8]]));
  const tri = stroke('M6 -6V-27', 0.8) + stroke('M4 -27V-24M6 -28V-24M8 -27V-24M4 -24H8', 0.7);
  return `<g transform="translate(${r1(x)} ${y}) scale(${r1(flip ? -k : k)} ${r1(k)})">${d}${tri}</g>`;
};
/** A tusked war boar facing right, feet on y; its tusks and eye are drawn light so they read in silhouette. */
const boar = (x, y, s) => {
  const body = smooth([[-24, 0], [-22, -10], [-10, -16], [4, -18], [14, -14], [20, -6], [18, 4], [4, 8], [-16, 7]]) + smooth([[12, -13], [22, -10], [30, -5], [36, -3], [37.4, 0], [37, 4], [30, 6], [22, 5], [14, 2]]) + 'M18 -12l-7 -6 9 1Z'
    + taper([[12, 4, 5], [18, 10, 3.6], [22, 15, 2.8]]) + taper([[6, 6, 5], [4, 12, 3.6], [1, 16, 2.8]]) + taper([[-16, 4, 6], [-23, 10, 4], [-29, 14, 3]]) + taper([[-10, 6, 6], [-10, 12, 4], [-6, 16, 3]]);
  const bristle = Array.from({ length: 12 }, (_, i) => { const t = i / 11, bx = 16 - t * 34, by = -14 - Math.sin(t * Math.PI) * 4; return `M${r1(bx)} ${r1(by)}l-1 -4`; }).join('');
  return `<g transform="translate(${x} ${r1(y - 16 * s)}) scale(${s})"><g filter="url(#rim)">${solid(body)}${stroke(bristle, 1.1)}</g>${path('M30 5q5 1 6 -5q1 6 -5 8Z', '#f4ecd8')}${eye(26, -5, 0.9, '#ffd040')}</g>`;
};
/** A big bear facing right, feet on y = 22 in its own units. */
const bear = 'M-24 4C-24 -2 -24 -8 -24 -11C-19 -14 -15 -17 -10 -19C-5 -20 0 -20 6 -20C10 -19 14 -17 16 -15C18 -10 19 -6 19 -2C17 2 15 6 12 8C2 8 -8 8 -18 8C-20 7 -24 6 -24 4Z' + smooth([[12, -12], [15, -20], [21, -24], [28, -22], [32, -17], [37, -15], [40, -12, 0], [37, -9], [29, -7], [16, -4]]) + 'M18 -23a3.8 3.8 0 1 0 .01 0ZM25 -24a3.4 3.4 0 1 0 .01 0Z' +
  [[15, 2, 16], [5, 4, 5], [-7, 4, -7], [-17, 2, -18]].map(([x0, y0, x1]) => taper([[x0, y0, 8.4], [(x0 + x1) / 2, 12, 6.2], [x1, 20, 5.6]]) + `M${x1 - 3} 18h7q2.4 0 2.4 4h-9.4Z`).join('');
/** A ship with a curved hull, one mast, a full billowing square sail and a pennant, waterline at y; flip faces it left. */
const sailship = (x, y, s, flip = false) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(flip ? -s : s)} ${r1(s)})">${path('M-16 -4Q0 6 16 -4L20 -9H-18Z M-0.8 -8V-32h1.6V-8Z M-12 -28Q0 -24 12 -28Q14 -20 12 -12Q0 -15 -12 -12Q-10 -20 -12 -28Z M0.8 -32l9 3l-9 3Z M-16 -9l-6 -6h3l5 5Z', SIL)}</g>`;
/** An airship: a long balloon over a hull with a mast and side fins. */
const airship = (x, y, s) => path(`M${x - 16 * s} ${y - 14 * s}a${16 * s} ${6 * s} 0 1 0 ${32 * s} 0a${16 * s} ${6 * s} 0 1 0 ${-32 * s} 0Z M${x - 10 * s} ${y}Q${x} ${y + 5 * s} ${x + 10 * s} ${y}l${2 * s} ${-3 * s}H${x - 12 * s}Z M${x - 6 * s} ${y - 3 * s}L${x - 4 * s} ${y - 8 * s}M${x + 6 * s} ${y - 3 * s}L${x + 4 * s} ${y - 8 * s} M${x + 16 * s} ${y - 14 * s}l${6 * s} ${-4 * s}v${8 * s}Z`, SIL) + stroke(`M${x - 6 * s} ${y - 3 * s}L${x - 5 * s} ${y - 8.6 * s}M${x + 6 * s} ${y - 3 * s}L${x + 5 * s} ${y - 8.6 * s}`, 0.6);

/** Colorless battle 5: a brass clockwork fortress of walls and towers with great turning gears, besieged by an army with a battering ram at its gate and ladders on its walls. */
export function tc5() {
  const R = rng(93001);
  const gearD = (cx, cy, r, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 0.82; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + 'Z'; };
  const brass = (cx, cy, r, n) => path(gearD(cx, cy, r, n), '#c8963a', 'stroke="#5a3a14" stroke-width=".8"') + circ(cx, cy, r * 0.32, '#5a3a14') + circ(cx, cy, r * 0.14, '#e8c070');
  const ladder2 = (x, y, h, lean) => stroke(`M${x} ${y}L${x + lean} ${y - h}M${x + 5} ${y}L${x + 5 + lean} ${y - h}` + Array.from({ length: Math.floor(h / 5) }, (_, i) => `M${r1(x + (lean * (i + 1) * 5) / h)} ${y - (i + 1) * 5}h5`).join(''), 1, '#c89a5a');
  return svg(defs([[0, '#2a3040'], [0.5, '#8a8a90'], [1, '#d8c8a0']], '#ffe0a0'), [
    rect('url(#sky)'),
    path(cloud(132, 14, 18) + cloud(76, 18, 14), '#3a3a44', 'opacity=".7" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [
      wall(46, 154, 118, 36), tower(46, 118, 20, 62, false), tower(154, 118, 20, 66, false), tower(100, 118, 24, 74, false),
      path('M126 82h6V24h-6Z M68 82h5V32h-5Z', SIL),
      ground(118, SIL),
      host(R, 2, 58, 118, 11), host(R, 142, 198, 118, 11, true),
    ]),
    path('M90 118V96Q100 88 110 96V118Z', '#2a2018'), path('M90 118V96Q100 88 110 96V118', 'none', 'stroke="#c8963a" stroke-width="1"'),
    stroke('M56 82H146', 1, '#8a6a3a', 'opacity=".6"'), stroke('M56 100H146', 1, '#8a6a3a', 'opacity=".6"'),
    brass(100, 50, 13, 10), brass(46, 62, 8, 8), brass(154, 58, 8, 8),
    windows([[46, 76], [154, 72], [100, 66]], '#ffd070'),
    ladder2(60, 118, 40, 6), ladder2(136, 118, 40, -6),
    path('M62 118v-9l8 -6h14l6 6v9Z', '#7a5a34', 'stroke="#3a2a14" stroke-width=".8"'), stroke('M58 111H92', 3, '#a07a44'), path('M90 108l5 3l-5 3Z', '#5a5a64'), circ(68, 118, 3, '#3a2a14'), circ(84, 118, 3, '#3a2a14'),
    specks(R, 24, 30, 20, 180, 110, '#ffe0a0', 0.3, 1, 0.8),
  ]);
}

/** Colorless battle 7: a colossal vault city cut into a grey cliff, an endless stair zigzagging up the cliff face crowded with a climbing army. */
export function tc7() {
  const R = rng(93002);
  const stairs = [[10, 136, 90, 120], [90, 120, 30, 104], [30, 104, 110, 88], [110, 88, 60, 72], [60, 72, 100, 60]];
  return svg(defs([[0, '#20242e'], [0.5, '#6a7080'], [1, '#c8ccd4']], '#e8f0ff'), [
    rect('url(#sky)'),
    path('M-6 146V20Q40 10 100 14Q160 10 206 22V146Z', '#4a505c'),
    path('M70 60V30Q100 4 130 30V60Z', '#2a2e38'), path('M76 60V32Q100 12 124 32V60Z', '#e8eefc', 'opacity=".6"'), pool('vault', 100, 40, 40, '#f0f4ff', 0.7),
    ...[[146, 40], [166, 52], [150, 72], [176, 86], [30, 40], [16, 60]].map(([x, y]) => path(`M${x - 5} ${y}V${y - 10}a5 5 0 0 1 10 0V${y}Z`, '#2a2e38') + path(`M${x - 2} ${y}V${y - 6}a2 2 0 0 1 4 0V${y}Z`, '#e8eefc', 'opacity=".6"')),
    g('filter="url(#rim)"', [
      ...stairs.map(([x0, y0, x1, y1]) => path(`M${x0} ${y0}L${x1} ${y1}L${x1} ${y1 + 4}L${x0} ${y0 + 4}Z`, SIL)),
      ...stairs.map(([x0, y0, x1, y1], i) => Array.from({ length: 6 }, (_, j) => { const t = (j + 0.5) / 6; return warrior(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 7 - i * 0.6, j, x1 < x0); }).join('')),
      ground(136, SIL), host(R, 0, 200, 140, 9),
    ]),
    specks(R, 30, 0, 0, 200, 120, '#ffffff', 0.2, 0.8, 0.6),
  ]);
}

/** Black battle 4: a cursed hilltop abbey under a violet sky, skeleton warriors pouring through its broken gate. */
export function tb4() {
  const R = rng(93003);
  return svg(defs([[0, '#140a20'], [0.5, '#4a2a6a'], [1, '#8a5a9a']], '#c8a0ff'), [
    rect('url(#sky)'),
    moon(150, 32, 10, '#e8dcf8', 2.6),
    g('filter="url(#rim)"', [
      path('M30 116L56 92H144L170 116Z', SIL),
      path('M66 94V58L78 46L90 58V94Z M110 94V62L120 50L130 62V94Z M90 94V66H110V94Z', SIL),
      path('M76 46l2 -14 2 14Z', SIL),
      wall(40, 90, 104, 12), wall(110, 160, 104, 12),
      ground(116, SIL),
    ]),
    path('M92 116V96Q100 86 108 96V116Z', '#5a2a7a'), path('M92 116l4 -14l-3 -4Z M108 116l-5 -16l4 -2Z', SIL),
    windows([[78, 66], [120, 72], [100, 74]], '#b070ff'),
    path(cloud(40, 120, 26) + cloud(160, 122, 28), '#7a5aa0', 'opacity=".45" filter="url(#smoke)"'),
    ...Array.from({ length: 8 }, (_, i) => skeleton(10 + i * 9 + between(R, -1, 1), 134 - i * 2, 11, i)),
    ...Array.from({ length: 8 }, (_, i) => skeleton(190 - i * 9 + between(R, -1, 1), 134 - i * 2, 11, i, true)),
    ...Array.from({ length: 3 }, (_, i) => skeleton(94 + i * 6, 116, 9, i)),
    specks(R, 24, 20, 40, 180, 120, '#c8a0ff', 0.3, 1, 0.8),
  ]);
}

/** Black battle 5: a necropolis of black obelisks besieged by crusaders, a few hollow-eyed ghosts streaming up out of the tombs to defend it. */
export function tb5() {
  const R = rng(93004);
  const ob = (x, y, w, h) => path(`M${x - w / 2} ${y}L${x - w * 0.35} ${y - h}L${x} ${y - h - w * 0.6}L${x + w * 0.35} ${y - h}L${x + w / 2} ${y}Z`, SIL);
  const ghost = (x, y, s, dir, k) => { const d = ['M0 -10Q6 -10 6 -2Q7 6 3 12Q1 18 -2 24Q-1 14 -4 8Q-7 2 -6 -2Q-6 -10 0 -10Z', 'M0 -10Q5 -10 6 -3L10 -6L7 1Q6 8 2 14Q0 20 -4 26Q-2 16 -4 10Q-6 2 -6 -3Q-5 -10 0 -10Z', 'M0 -10Q6 -9 5 -2Q8 6 4 10Q4 18 0 26Q-2 18 -5 12L-9 8L-6 4Q-7 -9 0 -10Z'][k % 3]; return `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})"><path d="${d}" fill="#b070ff" filter="url(#glow)" opacity=".6"/><path d="${d}" fill="#e8dcff" opacity=".75"/><ellipse cx="-2" cy="-4" rx="1.2" ry="1.8" fill="#1a0828"/><ellipse cx="2" cy="-4" rx="1.2" ry="1.8" fill="#1a0828"/><ellipse cx="0" cy="1" rx="1.2" ry="2" fill="#1a0828"/></g>`; };
  return svg(defs([[0, '#0e0818'], [0.5, '#3a1a50'], [1, '#6a3a70']], '#c090ff'), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [
      ob(70, 104, 12, 50), ob(100, 104, 16, 68), ob(130, 104, 12, 46), ob(52, 106, 8, 30), ob(150, 106, 8, 34),
      path('M40 106h120v4h-120Z', SIL),
      ground(114, SIL),
      host(R, 2, 46, 114, 11), host(R, 154, 198, 114, 11, true),
    ]),
    ...[[84, 70, 0.9, 1, 0], [116, 74, 0.85, -1, 1], [60, 82, 0.75, -1, 2], [142, 80, 0.8, 1, 0]].map(([x, y, s, d, k]) => ghost(x, y, s, d, k)),
    specks(R, 20, 20, 30, 180, 110, '#d0b0ff', 0.3, 1, 0.8),
  ]);
}

/** Black battle 6: a vampire citadel of black spires on a crag under a blood moon, an army scaling the cliff with grapples as bats pour out. */
export function tb6() {
  const R = rng(93005);
  const bat = (x, y, s) => `M${x} ${y}q${-3 * s} ${-3 * s} ${-7 * s} ${-1 * s}q${2 * s} ${1 * s} ${3 * s} ${3 * s}q${2 * s} ${-1 * s} ${4 * s} ${-2 * s}q${2 * s} ${1 * s} ${4 * s} ${2 * s}q${1 * s} ${-2 * s} ${3 * s} ${-3 * s}q${-4 * s} ${-2 * s} ${-7 * s} ${1 * s}Z`;
  return svg(defs([[0, '#1a0410'], [0.5, '#5a1030'], [1, '#9a3a50']], '#ff90a0'), [
    rect('url(#sky)'),
    moon(56, 34, 14, '#ff5a5a', 2.4),
    g('filter="url(#rim)"', [
      path('M70 140L84 100L80 88L92 70H130L142 92L138 112L150 140Z', SIL),
      tower(96, 72, 8, 26), tower(112, 72, 10, 40), tower(126, 74, 8, 24), path('M92 72h40v-8h-40Z', SIL),
      ladder(140, 132, 34, -6),
      host(R, 0, 70, 134, 10), host(R, 150, 200, 134, 10, true),
      ground(136, SIL),
    ]),
    windows([[112, 44], [96, 56], [126, 58]], '#ff5050'),
    path([...Array.from({ length: 14 }, () => bat(between(R, 90, 190), between(R, 14, 60), between(R, 0.6, 1.1)))].join(''), SIL),
    specks(R, 20, 0, 0, 200, 100, '#ff9090', 0.3, 0.9, 0.7),
  ]);
}

/** Green battle 2: a small forest shrine of a carved standing stone under a sacred oak, robed druids with glowing staves holding it against axe-raiders from the treeline. */
export function tg2() {
  const R = rng(93006);
  return svg([...defs([[0, '#1e3a1a'], [0.5, '#4a8a3a'], [1, '#c8e08a']], '#d8ffa0'), lin('shaft', [[0, '#fff8c0', 0.55], [1, '#fff8c0', 0]])], [
    rect('url(#sky)'),
    path('M88 -2h20l18 148h-30Z', 'url(#shaft)'),
    g('opacity=".6"', [pine(14, 112, 60, '#1a4018'), pine(186, 112, 60, '#1a4018'), pine(34, 108, 44, '#1a4018'), pine(166, 108, 44, '#1a4018')]),
    g('filter="url(#rim)"', [oak(R, 100, 104, 62, SIL), ground(116, SIL), host(R, 2, 46, 116, 10), host(R, 154, 198, 116, 10, true)]),
    path('M92 116V92Q100 84 108 92V116Z', '#6a7a5a'), path('M97 96h6v12h-6Z', '#a8ff70'), pool('rune', 100, 102, 16, '#a8ff70', 0.7),
    g('filter="url(#rim)"', [robed(70, 116, 15, null), robed(82, 116, 14, null), robed(118, 116, 14, null, true), robed(130, 116, 15, null, true)]),
    ...[[74.6, 97.2], [86.2, 98.5], [113.8, 98.5], [125.4, 97.2]].map(([x, y]) => circ(x, y, 1.6, '#c8ff80') + pool(`st${x}`, x, y, 7, '#c8ff80', 0.8)),
    specks(R, 30, 30, 30, 170, 120, '#e8ffb0', 0.3, 1, 0.9),
  ]);
}

/** Green battle 4: a city built in the branches of one gigantic tree, lantern-lit platforms, an army hacking at its roots. */
export function tg4() {
  const R = rng(93007);
  return svg(defs([[0, '#0e2418'], [0.5, '#2e6a3a'], [1, '#a0c870']], '#d0ffa0'), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [
      path('M84 140Q90 100 86 70Q80 40 60 24Q90 30 98 52Q104 30 130 18Q110 40 112 70Q110 100 118 140Z', SIL),
      ...[[60, 30, 34], [140, 24, 30], [100, 14, 36], [40, 50, 22], [164, 46, 24]].map(([x, y, r]) => path(`M${x - r} ${y}a${r} ${r * 0.6} 0 1 0 ${2 * r} 0a${r} ${r * 0.6} 0 1 0 ${-2 * r} 0Z`, SIL)),
      path('M60 70h30v3h-30Z M110 84h32v3h-32Z M68 102h22v3h-22Z', SIL),
      stroke('M64 73v10M86 73v10M114 87v10M138 87v10', 0.7),
      path('M70 140Q80 128 86 132M130 140Q120 128 116 132', 'none', `stroke="${SIL}" stroke-width="5"`),
      ground(136, SIL),
      host(R, 0, 64, 134, 10), host(R, 138, 200, 134, 10, true),
    ]),
    ...[[68, 68], [80, 68], [120, 82], [134, 82], [76, 100]].map(([x, y]) => circ(x, y, 1.6, '#ffe080') + pool(`l${x}${y}`, x, y, 6, '#ffe080', 0.6)),
    specks(R, 30, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.9),
  ]);
}

/** Green battle 5: a sacred mountain grove guarded by two great stone statues and a huge bear, an army climbing the slopes toward it. */
export function tg5() {
  const R = rng(93008);
  const statue = (x, y, h) => path(`M${x - h * 0.16} ${y}V${y - h * 0.7}Q${x} ${y - h * 0.82} ${x + h * 0.16} ${y - h * 0.7}V${y}Z M${x} ${y - h * 0.86}a${h * 0.1} ${h * 0.11} 0 1 0 .01 0Z M${x - h * 0.22} ${y}h${h * 0.44}v${h * 0.06}h${-h * 0.44}Z`, '#8a9a8a') + path(`M${x + h * 0.16} ${y - h * 0.5}L${x + h * 0.26} ${y - h * 0.95}`, 'none', `stroke="#8a9a8a" stroke-width="${h * 0.04}"`);
  return svg(defs([[0, '#1a3a4a'], [0.5, '#5a9a6a'], [1, '#e8e0a0']], '#e0ffb0'), [
    rect('url(#sky)'),
    pool('sun', 100, 40, 50, '#fff8c0', 0.8),
    path('M-6 146L60 66Q100 54 140 66L206 146Z', '#3a5a3a'), path('M40 146L80 80H120L160 146Z', '#4a6e44'),
    g('opacity=".9"', [oak(R, 84, 66, 26, '#1e3a1a'), oak(R, 104, 62, 30, '#1e3a1a'), oak(R, 122, 66, 24, '#1e3a1a')]),
    statue(66, 74, 34), statue(134, 74, 34),
    g('filter="url(#rim)"', [
      `<g transform="translate(96 66) scale(0.62)">${solid(bear)}</g>`,
      ...[[22, 126], [32, 116], [42, 106], [52, 96], [178, 126], [168, 116], [158, 106], [148, 96]].map(([x, y], i) => warrior(x, y, 9 - (126 - y) * 0.04, i, x > 100)),
      ...[[12, 140], [24, 138], [176, 140], [188, 138]].map(([x, y], i) => warrior(x, y, 10, i, x > 100)),
    ]),
    eye(118, 52, 0.8, "#e8ff8a"),
    specks(R, 30, 20, 20, 180, 120, '#e8ffb0', 0.3, 1, 0.9),
  ]);
}

/** Red battle 2: a ramshackle goblin outpost of spiked palisades on a rocky hill, burning arrows flying both ways. */
export function tr2() {
  const R = rng(93009);
  const stake = (x, y, h) => `M${x - 1.6} ${y}V${y - h}L${x} ${y - h - 4}L${x + 1.6} ${y - h}V${y}Z`;
  return svg(defs([[0, '#3a1408'], [0.5, '#b04820'], [1, '#f0b060']], '#ffb070'), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [
      path('M30 140L60 98H140L170 140Z', SIL),
      path(Array.from({ length: 18 }, (_, i) => stake(62 + i * 4.2, 100, 14 + (i % 3) * 3)).join(''), SIL),
      path('M90 86h20v-10l-10 -8l-10 8Z', SIL), banner(100, 68, 10),
      ground(136, SIL),
      host(R, 0, 50, 134, 10), host(R, 150, 200, 134, 10, true),
    ]),
    ...Array.from({ length: 8 }, (_, i) => { const x0 = between(R, 10, 60), x1 = between(R, 70, 130), y0 = 124, y1 = 90; return stroke(`M${r1(x0)} ${y0}Q${r1((x0 + x1) / 2)} ${r1(y1 - 30)} ${r1(x1)} ${y1}`, 0.6, '#ffb040', 'opacity=".7"'); }),
    path(flames(R, 6, 70, 130, 100, 6, 14, 3, 6), 'url(#fire)'),
    specks(R, 30, 20, 40, 180, 130, '#ffd080', 0.3, 1, 0.9),
  ]);
}

/** Red battle 3: a fortified stone bridge over a lava river, its gatehouse in flames as two armies clash on the span. */
export function tr3() {
  const R = rng(93010);
  return svg(defs([[0, '#2a0808'], [0.5, '#902010'], [1, '#ff8030']], '#ffa060'), [
    rect('url(#sky)'),
    peaks(R, 90, 14, 30, 6, '#4a1010'),
    path('M-6 110H206V146H-6Z', '#ff6010'), path('M-6 118Q60 114 100 120T206 116V146H-6Z', '#ffb030'),
    g('filter="url(#rim)"', [
      path('M-6 104H206V112H-6Z', SIL),
      ...[30, 100, 170].map((x) => path(`M${x - 12} 112Q${x} 128 ${x + 12} 112Z`.replace('Q', 'L').replace(/L\S+ \S+ /, `L${x - 8} 140H${x + 8}L`), SIL)),
      tower(86, 104, 12, 30, false), tower(114, 104, 12, 30, false), path('M92 80h16v-4h-16Z', SIL),
      host(R, 6, 76, 104, 10), host(R, 124, 196, 104, 10, true),
    ]),
    path(flames(R, 7, 80, 120, 76, 8, 18, 3, 7), 'url(#fire)'),
    specks(R, 40, 0, 30, 200, 130, '#ffd080', 0.3, 1.1, 0.9),
  ]);
}

/** Red battle 4: a forge-keep sunk into a volcano's crater, lava glowing round its walls, an army bringing up a catapult to breach it. */
export function tr4() {
  const R = rng(93011);
  const catapult = (x, y) => path(`M${x - 12} ${y - 4}h24v-5h-24Z M${x - 6} ${y - 9}l6 -10l6 10Z`, SIL) + circ(x - 8, y - 2, 3, SIL) + circ(x + 8, y - 2, 3, SIL) + stroke(`M${x} ${y - 18}L${x - 18} ${y - 30}`, 1.6) + path(`M${x - 22} ${y - 34}a4 3 0 1 0 8 0Z`, SIL) + path(`M${x + 2} ${y - 18}h6v6h-6Z`, SIL);
  return svg(defs([[0, '#1a0404'], [0.5, '#7a1808'], [1, '#e86020']], '#ffa060'), [
    rect('url(#sky)'),
    path('M-6 110L40 50L64 58H136L160 50L206 110V146H-6Z', '#3a0a08'),
    path('M64 58H136L128 66H72Z', '#ff8030', 'opacity=".9"'), pool('mouth', 100, 60, 40, '#ff8030', 0.7),
    g('filter="url(#rim)"', [
      wall(70, 130, 64, 18), tower(78, 64, 12, 34, false), tower(122, 64, 12, 34, false), tower(100, 64, 18, 48, false),
      path('M106 16h4V4h-4Z', SIL),
      path('M-6 146V112Q60 104 100 110T206 108V146Z', SIL),
      catapult(46, 112), host(R, 0, 34, 112, 10), host(R, 150, 200, 112, 10, true),
    ]),
    windows([[100, 26], [78, 38], [122, 38]], '#ffb040'),
    path(cloud(108, 4, 10) + cloud(118, -2, 8), '#3a1410', 'opacity=".8" filter="url(#smoke)"'),
    stroke('M50 70Q40 90 30 110M150 70Q160 90 170 110', 2, '#ff8030', 'filter="url(#soft)"'),
    specks(R, 40, 0, 20, 200, 130, '#ffd080', 0.3, 1.1, 0.9),
  ]);
}

/** Blue battle 3: a lighthouse on a sea rock in a storm, its keepers holding the tower as raiders' longboats land below. */
export function tu3() {
  const R = rng(93012);
  const boat = (x, y, s) => path(`M${x - 12 * s} ${y}Q${x} ${y + 6 * s} ${x + 12 * s} ${y}l${2 * s} ${-3 * s}H${x - 14 * s}Z M${x - 1} ${y - 3 * s}V${y - 16 * s}h1.5V${y - 3 * s}Z M${x + 0.5} ${y - 15 * s}l${8 * s} ${6 * s}h${-8 * s}Z`, SIL);
  return svg(defs([[0, '#0a1430'], [0.5, '#2a4a7a'], [1, '#6a8ab0']], '#b0d8ff'), [
    rect('url(#sky)'),
    path(cloud(40, 24, 30) + cloud(160, 20, 32), '#1a2440', 'opacity=".9" filter="url(#soft)"'),
    beam(110, 40, 200, 20, 3, 30, '#fff4c0', 0.4), beam(110, 40, 0, 30, 3, 26, '#fff4c0', 0.3),
    path('M-6 100Q50 94 100 102T206 96V146H-6Z', '#1a3a6a'),
    g('filter="url(#rim)"', [
      path('M70 140L84 104H136L150 140Z', SIL),
      path('M102 104V46h16V104Z M100 46h20v-4h-20Z M104 42V34h12v8Z', SIL),
      boat(40, 118, 1), boat(170, 122, 0.9), host(R, 70, 98, 104, 7),
    ]),
    circ(110, 38, 3, '#fff6c0'), pool('lamp', 110, 38, 12, '#fff6c0', 0.9),
    path('M-6 124Q60 118 120 126T206 120V146H-6Z', '#24508a', 'opacity=".9"'),
    stroke('M10 130q14 -4 28 0M140 136q18 -4 36 0', 1, '#d8f0ff', 'opacity=".7"'),
    specks(R, 30, 0, 40, 200, 140, '#d8f0ff', 0.3, 0.9, 0.7),
  ]);
}

/** Blue battle 4: a sea fortress on stilts over a lagoon, two thick funnels of waterspout it has raised smashing into the besieging fleet. */
export function tu4() {
  const R = rng(93013);
  const funnel = (x, top, bot) => path(`M${x - 22} ${top}Q${x - 6} ${(top + bot) / 2} ${x - 4} ${bot}H${x + 4}Q${x + 6} ${(top + bot) / 2} ${x + 22} ${top}Z`, '#d8f4ff', 'opacity=".55"') + stroke(Array.from({ length: 4 }, (_, i) => `M${x - 18 + i * 2} ${top + 6 + i * 14}q${18 - i * 4} 4 ${36 - i * 8} 0`).join(''), 1, '#ffffff', 'opacity=".7"') + path(`M${x - 14} ${bot}Q${x} ${bot - 8} ${x + 14} ${bot}Z`, '#ffffff', 'opacity=".8"');
  return svg(defs([[0, '#123a6a'], [0.5, '#4a8ac0'], [1, '#c8e8f8']], '#d8f4ff'), [
    rect('url(#sky)'),
    path(cloud(40, 18, 30) + cloud(164, 14, 30), '#2a4a7a', 'opacity=".85" filter="url(#soft)"'),
    path('M-6 96H206V146H-6Z', '#2a70a8'),
    g('filter="url(#rim)"', [
      ...[78, 92, 108, 122].map((x) => path(`M${x - 1} 104V82h2V104Z`, SIL)),
      wall(70, 130, 82, 18), tower(80, 82, 10, 34), tower(120, 82, 10, 38), tower(100, 82, 14, 46),
      `<g transform="rotate(-14 34 118)">${sailship(34, 118, 0.9)}</g>`, `<g transform="rotate(12 172 120)">${sailship(172, 120, 0.95, true)}</g>`,
    ]),
    funnel(36, 18, 108), funnel(170, 16, 110),
    windows([[100, 50], [80, 60], [120, 58]], '#a8e0ff'),
    path('M-6 118Q60 112 120 120T206 114V146H-6Z', '#3a8ac0', 'opacity=".8"'),
    stroke('M20 126q14 -4 28 0M100 134q18 -4 36 0', 1, '#ffffff', 'opacity=".7"'),
    specks(R, 24, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Blue battle 5: a citadel floating above the clouds on a rock island, bright waterfalls pouring off its edge, a fleet of airships attacking it. */
export function tu5() {
  const R = rng(93014);
  return svg(defs([[0, '#1a4a9a'], [0.5, '#6aa8e8'], [1, '#e8f4ff']], '#e0f4ff'), [
    rect('url(#sky)'),
    path(cloud(30, 124, 30) + cloud(100, 130, 40) + cloud(170, 122, 34), '#ffffff', 'opacity=".9" filter="url(#soft)"'),
    path('M84 92h6v40h-6Z M110 90h5v38h-5Z M96 100h4v30h-4Z', '#f4fcff'), pool('falls', 100, 120, 26, '#ffffff', 0.6),
    g('filter="url(#rim)"', [
      path('M60 86H140L124 104L110 110L100 122L90 110L74 104Z', SIL),
      wall(66, 134, 86, 14), tower(78, 86, 10, 34), tower(122, 86, 10, 30), tower(100, 86, 14, 50),
      airship(28, 48, 1), airship(170, 62, 1.1), airship(152, 28, 0.7),
    ]),
    windows([[100, 50], [78, 64], [122, 66]], '#a8e8ff'),
    zap(bolt(100, 36, 160, 48, 3), 1, '#8ad0ff', '#ffffff'),
    specks(R, 24, 20, 10, 180, 100, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** White battle 2: a monastery gate in the hills at dawn, robed monks with staves standing in the gateway against a small band of raiders. */
export function tw2() {
  const R = rng(93015);
  return svg(defs([[0, '#f0b060'], [0.5, '#ffe0a0'], [1, '#fff4dc']], '#fff4c0'), [
    rect('url(#sky)'),
    pool('sun', 100, 84, 60, '#fff6d0', 0.9), circ(100, 84, 12, '#fffbea'),
    ridge(R, 96, 4, 5, '#d8b070'),
    path('M74 116V80Q100 62 126 80V116Z', '#fff6d0', 'opacity=".5"'),
    g('filter="url(#rim)"', [
      path('M50 116V58h22V116Z M128 116V58h22V116Z M44 58L100 34L156 58Z M72 116V84Q100 62 128 84V78Q100 56 72 78Z', SIL),
      wall(10, 50, 116, 16),
      ground(116, SIL),
      robed(84, 116, 16), robed(96, 116, 17), robed(108, 116, 16, null, true), robed(118, 116, 15, null, true),
      host(R, 152, 198, 116, 11, true),
    ]),
    path('M86 40h28v4h-28Z', '#ffe080'),
    specks(R, 24, 30, 40, 170, 120, '#fffbe0', 0.3, 1, 0.8),
  ]);
}

/** White battle 3: a walled cathedral town on a hill, sunlight on its spires, knights on the walls and siege towers rolling in. */
export function tw3() {
  const R = rng(93016);
  const siegeTower = (x, y, s) => path(`M${x - 7 * s} ${y}V${y - 30 * s}H${x + 7 * s}V${y}Z M${x - 9 * s} ${y - 30 * s}h${18 * s}v${-3 * s}h${-18 * s}Z`, SIL) + stroke(`M${x - 7 * s} ${y - 10 * s}h${14 * s}M${x - 7 * s} ${y - 20 * s}h${14 * s}`, 0.6, '#3a2a1a') + `<circle cx="${x - 4 * s}" cy="${y}" r="${2.5 * s}" fill="${SIL}"/><circle cx="${x + 4 * s}" cy="${y}" r="${2.5 * s}" fill="${SIL}"/>`;
  return svg(defs([[0, '#e8a050'], [0.5, '#ffdc9a'], [1, '#fff6e0']], '#fff2c0'), [
    rect('url(#sky)'),
    rays(100, 30, 10, 120, 18, '#fff4c8', 2.5, 0.3),
    g('filter="url(#rim)"', [
      path('M40 120L70 92H130L160 120Z', SIL),
      wall(56, 144, 98, 18), tower(64, 98, 10, 28), tower(136, 98, 10, 28),
      path('M88 80V54L100 40L112 54V80Z M98 40V26h4V40Z M94 30h12v3h-12Z', SIL),
      siegeTower(36, 132, 1), siegeTower(170, 132, 1),
      ground(132, SIL),
      host(R, 50, 150, 132, 9),
    ]),
    windows([[100, 60], [64, 82], [136, 82]], '#fff0a0'),
    pool('glow', 100, 40, 20, '#fff6d0', 0.6),
    specks(R, 24, 20, 20, 180, 120, '#fff6d0', 0.3, 1, 0.8),
  ]);
}

/** Black-green battle 6: a rotting fungal fortress overgrown with giant mushrooms in a bog, knights wading in to burn it as spores rain on them. */
export function tbg6() {
  const R = rng(93101);
  const shroom = (x, y, h, w) => path(`M${x - w * 0.1} ${y}V${y - h}H${x + w * 0.1}V${y}Z M${x - w / 2} ${y - h}Q${x} ${y - h - w * 0.6} ${x + w / 2} ${y - h}Z`, SIL);
  return svg(defs([[0, '#100a1a'], [0.5, '#3a2a4a'], [1, '#4a6a3a']], '#b0ff90'), [
    rect('url(#sky)'),
    pool('spore', 100, 50, 60, '#a0ff70', 0.35),
    g('filter="url(#rim)"', [
      wall(50, 150, 104, 26), tower(60, 104, 12, 44, false), tower(140, 104, 12, 40, false),
      shroom(100, 78, 28, 46), shroom(74, 78, 16, 22), shroom(130, 78, 18, 24),
      ground(118, SIL),
      host(R, 4, 52, 118, 10), host(R, 148, 196, 118, 10, true),
    ]),
    path('M-6 118H206V126H-6Z', '#1a2a14', 'opacity=".8"'),
    specks(R, 60, 10, 20, 190, 116, '#b0ff80', 0.3, 1.2, 0.9),
    specks(R, 20, 10, 20, 190, 116, '#c090ff', 0.3, 1, 0.7),
    ...[20, 40, 160, 180].map((x) => path(flame(x, 108, 3, 6, 0.5), 'url(#fire)')),
  ]);
}

/** Black-red battle 2: a bandit fort of skull-topped stakes on a scorched hill, raiders setting it alight under a red-violet sky. */
export function tbr2() {
  const R = rng(93102);
  const stake = (x, y, h) => `M${x - 1.6} ${y}V${y - h}L${x} ${y - h - 4}L${x + 1.6} ${y - h}V${y}Z`;
  return svg(defs([[0, '#1a0618'], [0.5, '#6a1430'], [1, '#e06030']], '#ff8a60'), [
    rect('url(#sky)'),
    moon(150, 34, 11, '#ff6050', 2),
    g('filter="url(#rim)"', [
      path('M30 140L60 100H140L170 140Z', SIL),
      path(Array.from({ length: 16 }, (_, i) => stake(64 + i * 4.6, 102, 16 + (i % 2) * 4)).join(''), SIL),
      ground(136, SIL),
      host(R, 0, 50, 136, 10), host(R, 150, 200, 136, 10, true),
    ]),
    ...[70, 88, 106, 124].map((x) => circ(x, 80, 2.2, '#e8dccc')),
    path(flames(R, 8, 64, 138, 102, 6, 18, 3, 7), 'url(#fire)'),
    path(cloud(100, 60, 20) + cloud(120, 46, 16), '#3a1020', 'opacity=".7" filter="url(#smoke)"'),
    specks(R, 30, 20, 40, 180, 130, '#ffb070', 0.3, 1, 0.9),
  ]);
}

/** Red-green battle 2: a jungle war-camp on a rise, tusked war boars and warriors charging its log palisade beneath a smoking peak. */
export function trg2() {
  const R = rng(93103);
  return svg(defs([[0, '#3a1a08'], [0.5, '#b0602a'], [1, '#c8d070']], '#ffd080'), [
    rect('url(#sky)'),
    path('M120 90L150 50L160 50L190 90Z', '#5a3020'),
    path(cloud(155, 38, 14) + cloud(166, 28, 12), '#4a2a22', 'opacity=".8" filter="url(#smoke)"'),
    g('opacity=".8"', [oak(R, 20, 100, 30, '#1e4418'), oak(R, 110, 98, 28, '#1e4418')]),
    g('filter="url(#rim)"', [
      path('M10 140L30 104H100L120 140Z', SIL),
      path(Array.from({ length: 16 }, (_, i) => `M${32 + i * 4.2} 106V${92 - (i % 3) * 2}a2 2 0 0 1 4 0V106Z`).join(''), SIL),
      banner(66, 90, 12),
      ground(136, SIL),
      host(R, 166, 200, 136, 10, true),
    ]),
    `<g transform="scale(-1 1) translate(-282 0)">${boar(130, 136, 0.9)}</g>`,
    `<g transform="scale(-1 1) translate(-326 0)">${boar(150, 132, 0.7)}</g>`,
    specks(R, 30, 20, 40, 180, 130, '#ffd080', 0.3, 1, 0.9),
  ]);
}

/** Blue-black battle 3: a drowned sea-keep half under black water, glowing ghost sailors rising from the waves to meet boarders in their longboats. */
export function tub3() {
  const R = rng(93104);
  const ghost = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -10Q5 -10 5 -4L6 2L3 0L4 6L0 3L-4 6L-3 0L-6 2L-5 -4Q-5 -10 0 -10Z M5 -4L10 -8L6 -2Z M-5 -4L-10 -8L-6 -2Z" fill="#9ad0ff" filter="url(#glow)" opacity=".85"/><path d="M0 -9Q4 -9 4 -4L5 1L2 0L3 5L0 2L-3 5L-2 0L-5 1L-4 -4Q-4 -9 0 -9Z" fill="#e8f6ff"/><circle cx="-1.4" cy="-5" r=".9" fill="#14305a"/><circle cx="1.4" cy="-5" r=".9" fill="#14305a"/></g>`;
  return svg(defs([[0, '#060a1e'], [0.5, '#1e2a5a'], [1, '#4a3a7a']], '#a0c0ff'), [
    rect('url(#sky)'),
    moon(150, 30, 10, '#d8e4ff', 2.4),
    g('filter="url(#rim)"', [path('M60 100V60L70 50V40l4 -4 4 4V50L90 60V100Z M104 100V70l10 -10 10 10V100Z', SIL)]),
    path('M-6 96H206V146H-6Z', '#0e1a3a', 'opacity=".95"'),
    windows([[74, 62], [114, 78]], '#80a8ff'),
    g('filter="url(#rim)"', [sailship(30, 120, 0.8), host(R, 18, 42, 112, 6), sailship(172, 124, 0.85, true), host(R, 160, 186, 116, 6, true)]),
    ...[[70, 108, 1.2], [96, 112, 1.3], [124, 106, 1.2], [148, 112, 1]].map(([x, y, s]) => ghost(x, y, s)),
    stroke('M10 132q14 -4 28 0M110 136q18 -4 36 0', 1, '#8ab0ff', 'opacity=".6"'),
    specks(R, 24, 0, 0, 200, 80, '#ffffff', 0.2, 0.7, 0.6),
  ]);
}

/** Blue-green battle 2: a living reef-fortress of branching coral towers in a shallow lagoon, merfolk with tridents defending it from a raiding longboat. */
export function tug2() {
  const R = rng(93105);
  const coral = (x, y, h, c) => { const b = (x0, y0, x1, y1, w) => stroke(`M${x0} ${y0}Q${r1((x0 + x1) / 2 + 3)} ${r1((y0 + y1) / 2)} ${x1} ${y1}`, w, c); return b(x, y, x, y - h, 6) + b(x, y - h * 0.4, x - h * 0.3, y - h * 0.8, 4) + b(x, y - h * 0.5, x + h * 0.32, y - h * 0.85, 4) + b(x - h * 0.15, y - h * 0.6, x - h * 0.4, y - h * 0.62, 2.4) + b(x + h * 0.2, y - h * 0.7, x + h * 0.42, y - h * 0.66, 2.4); };
  return svg(defs([[0, '#1a7a9a'], [0.5, '#6ad0c8'], [1, '#d8f8e8']], '#d0fff0'), [
    rect('url(#sky)'),
    path('M-6 96H206V146H-6Z', '#2aa0a8'),
    path('M64 104V70Q64 62 72 62Q80 62 80 70V104Z M92 104V48Q92 38 104 38Q116 38 116 48V104Z M128 104V66Q128 58 136 58Q144 58 144 66V104Z M60 104V84H148V104Z', '#f07a6a'),
    stroke('M66 64q-4 -6 -2 -12M78 64q4 -6 2 -12M96 40q-4 -8 -2 -16M112 40q4 -8 2 -16M104 38V22M130 60q-4 -6 -2 -12M142 60q4 -6 2 -12', 2.4, '#ff9a7a'),
    path('M70 90a2 2 0 0 1 4 0v6h-4Z M100 70a4 4 0 0 1 8 0v10h-8Z M100 92a4 4 0 0 1 8 0v12h-8Z M134 88a2 2 0 0 1 4 0v6h-4Z M84 90a2 2 0 0 1 4 0v6h-4Z M120 90a2 2 0 0 1 4 0v6h-4Z', '#5a1a2a'),
    path('M60 84h88v-3h-88Z', '#ffb09a'),
    path('M-6 108Q60 102 120 110T206 104V146H-6Z', '#3ab8b0', 'opacity=".75"'),
    g('filter="url(#rim)"', [
      merfolk(70, 116, 18, true), merfolk(88, 118, 17, true), merfolk(112, 118, 17, true), merfolk(132, 116, 18, true),
      sailship(176, 118, 0.85, true), host(R, 164, 188, 110, 6, true),
    ]),
    path('M50 120Q100 112 150 122Q100 128 50 124Z', '#a0f0d8', 'opacity=".5"'),
    specks(R, 24, 20, 20, 180, 120, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Blue-red battle 2: an inventor's harbor tower crowned with crackling lightning coils, its fire-cannons trading shots with an attacking ship. */
export function tur2() {
  const R = rng(93106);
  const coil = (x, y) => stroke(Array.from({ length: 6 }, (_, i) => `M${x - 5} ${y - i * 3}q5 -2 10 0`).join(''), 1.4, '#c89a50');
  return svg(defs([[0, '#1a2040'], [0.5, '#5a5a8a'], [1, '#e08050']], '#ffb080'), [
    rect('url(#sky)'),
    path('M-6 100H206V146H-6Z', '#24406a'),
    g('filter="url(#rim)"', [
      path('M20 100V56h8V40h-4l10 -10l10 10h-4V56h8V100Z M14 100h44v6H14Z', SIL),
      stroke('M30 30V14M38 30V14', 2),
      path('M48 82h16v5h-16Z M48 66h14v4h-14Z M62 81h3v7h-3Z M60 65h3v6h-3Z', SIL),
      sailship(160, 110, 1.1, true),
    ]),
    coil(30, 30), coil(38, 30),
    zap(bolt(30, 12, 60, 4, 5, 6, 4), 0.9, '#8ad0ff', '#ffffff'), zap(bolt(38, 12, 10, 2, 6, 6, 4), 0.9, '#8ad0ff', '#ffffff'), zap(bolt(30, 14, 38, 14, 7, 3, 2), 0.7, '#8ad0ff', '#ffffff'),
    stroke('M64 84Q110 50 150 92', 1, '#ffb040', 'stroke-dasharray="2 3"'), circ(150, 92, 4, '#ffb040'), pool('hit', 150, 92, 10, '#ffd070', 0.9),
    path(flames(R, 4, 150, 170, 104, 5, 10, 3, 5), 'url(#fire)'),
    path('M-6 112Q60 106 120 114T206 108V146H-6Z', '#30588a', 'opacity=".9"'),
    windows([[34, 70], [34, 84]], '#ffd070'),
    specks(R, 24, 0, 20, 200, 110, '#ffb070', 0.3, 0.9, 0.7),
  ]);
}

/** White-black battle 2: a hilltop chapel graveyard at dusk, priests with lanterns holding the gate against a shambling horde of ghouls. */
export function twb2() {
  const R = rng(93107);
  const grave = (x, y, s) => path(`M${x - 3 * s} ${y}V${y - 6 * s}Q${x} ${y - 10 * s} ${x + 3 * s} ${y - 6 * s}V${y}Z`, '#5a4a6a');
  return svg(defs([[0, '#2a1a40'], [0.5, '#8a5a8a'], [1, '#f0c080']], '#ffe0a0'), [
    rect('url(#sky)'),
    pool('dusk', 100, 100, 70, '#ffd080', 0.5),
    grave(60, 118, 1.4), grave(140, 118, 1.4), grave(72, 122, 1.1), grave(128, 122, 1.1),
    g('filter="url(#rim)"', [
      path('M50 140L76 106H124L150 140Z', SIL),
      path('M88 108V80L100 68L112 80V108Z M98 68V58h4v10Z M95 61h10v2h-10Z', SIL),
      ...Array.from({ length: 6 }, (_, i) => ghoul(8 + i * 9 + between(R, -1, 1), 138 - i % 2, 13, i)),
      ...Array.from({ length: 5 }, (_, i) => ghoul(192 - i * 9 + between(R, -1, 1), 138 - i % 2, 13, i, true)),
      ground(138, SIL),
      robed(82, 112, 14, '#ffe080'), robed(118, 112, 14, '#ffe080', true),
    ]),
    windows([[100, 86]], '#ffd070'),
    path(cloud(30, 136, 20) + cloud(170, 136, 22), '#a080c0', 'opacity=".35" filter="url(#smoke)"'),
    specks(R, 20, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.6),
  ]);
}

/** White-black battle 5: a gilded cathedral-fortress beset by a shadow army, holy light pouring from its rose window into the dark ranks. */
export function twb5() {
  const R = rng(93108);
  return svg(defs([[0, '#140a24'], [0.5, '#4a2a5a'], [1, '#a08060']], '#ffe8b0'), [
    rect('url(#sky)'),
    beam(100, 66, 30, 140, 6, 60, '#fff4c0', 0.35), beam(100, 66, 170, 140, 6, 60, '#fff4c0', 0.35),
    g('filter="url(#rim)"', [
      path('M60 110V64L74 50V36L78 26L82 36V50L100 40L118 50V36L122 26L126 36V50L140 64V110Z', SIL),
      wall(40, 160, 112, 12),
      ground(120, SIL),
      host(R, 0, 50, 120, 11), host(R, 150, 200, 120, 11, true),
    ]),
    circ(100, 66, 8, '#fff2c0'), pool('rose', 100, 66, 20, '#fff2c0', 0.8),
    windows([[76, 60], [124, 60]], '#ffe080'),
    path(cloud(30, 128, 26) + cloud(170, 128, 28), '#5a3a7a', 'opacity=".55" filter="url(#smoke)"'),
    specks(R, 30, 20, 40, 180, 130, '#fff2c0', 0.3, 1, 0.8),
  ]);
}

/** White-green battle 4: a walled village in a golden valley with a sacred oak at its heart, farmers and rangers defending it from raiders. */
export function twg4() {
  const R = rng(93109);
  const house = (x, y, w, h) => path(`M${x - w / 2} ${y}V${y - h}L${x} ${y - h - w * 0.45}L${x + w / 2} ${y - h}V${y}Z`, SIL);
  return svg(defs([[0, '#f0c870'], [0.5, '#e8e8a0'], [1, '#b8d888']], '#fff4c0'), [
    rect('url(#sky)'),
    pool('sun', 150, 40, 40, '#fff8d0', 0.9),
    ridge(R, 94, 3, 5, '#9ac070'),
    g('filter="url(#rim)"', [
      oak(R, 100, 100, 60, SIL),
      house(70, 104, 14, 10), house(130, 104, 16, 12), house(84, 106, 10, 8), house(116, 106, 10, 8),
      path(Array.from({ length: 24 }, (_, i) => `M${52 + i * 4} 112V${102 - (i % 2) * 2}h3V112Z`).join(''), SIL),
      ground(120, SIL),
      host(R, 0, 46, 120, 10), host(R, 154, 200, 120, 10, true),
    ]),
    windows([[70, 98], [130, 96]], '#ffe080'),
    specks(R, 30, 20, 30, 180, 120, '#fff8c0', 0.3, 1, 0.8),
  ]);
}

/** White-red battle 4: a sun-crowned fortress on a red mesa, its knights charging out of the gate under burning banners into the attackers. */
export function twr4() {
  const R = rng(93110);
  return svg(defs([[0, '#e86a30'], [0.5, '#ffc070'], [1, '#fff0d0']], '#fff0c0'), [
    rect('url(#sky)'),
    pool('sun', 100, 40, 50, '#fff4c8', 0.9), circ(100, 40, 10, '#fffbea'), rays(100, 40, 12, 90, 18, '#fff2c0', 2.5, 0.3),
    path('M40 140L50 96H150L160 140Z', '#b8502e'),
    g('filter="url(#rim)"', [
      wall(60, 140, 96, 22), tower(70, 96, 12, 36, false), tower(130, 96, 12, 36, false), tower(100, 96, 16, 46, false),
      banner(70, 60, 12), banner(130, 60, 12, -1),
      ground(136, SIL),
      host(R, 60, 98, 136, 11), host(R, 120, 196, 136, 11, true),
    ]),
    path(flames(R, 3, 72, 82, 50, 4, 8, 2, 4) + flames(R, 3, 118, 128, 50, 4, 8, 2, 4), 'url(#fire)'),
    windows([[100, 58]], '#ffe080'),
    specks(R, 24, 20, 40, 180, 130, '#fff6c0', 0.3, 1, 0.8),
  ]);
}

/** White-blue battle 2: a cliffside sea watchtower at bright morning, archers on its walls loosing arrows at a raiding ship. */
export function twu2() {
  const R = rng(93111);
  const archer = (x, y, s) => path(`M${x - 1.6 * s} ${y}V${y - 6 * s}h${3.2 * s}V${y}Z M${x} ${y - 8.4 * s}a${1.6 * s} ${1.8 * s} 0 1 0 .01 0Z`, SIL) + stroke(`M${x - 4 * s} ${y - 12 * s}Q${x - 7 * s} ${y - 6 * s} ${x - 4 * s} ${y}M${x - 4 * s} ${y - 12 * s}V${y}M${x - 1 * s} ${y - 5 * s}L${x - 4 * s} ${y - 6 * s}`, 0.6);
  return svg(defs([[0, '#5aa0e0'], [0.5, '#c8e4f8'], [1, '#fff6e0']], '#fff4d0'), [
    rect('url(#sky)'),
    pool('sun', 40, 40, 40, '#fff8d8', 0.9), circ(40, 40, 9, '#fffef4'),
    path('M-6 96Q60 92 100 98T206 94V146H-6Z', '#3a8ed0'),
    g('filter="url(#rim)"', [
      path('M206 146V64Q180 60 160 70L148 100Q142 128 148 146Z', SIL),
      path('M156 70V40h30V70Z', SIL), wall(152, 190, 40, 4),
      archer(160, 36, 1.3), archer(172, 36, 1.3), archer(184, 36, 1.3),
      sailship(76, 114, 1),
    ]),
    ...Array.from({ length: 5 }, (_, i) => stroke(`M${158 - i * 3} ${24 + i * 2}Q${124 - i * 6} ${24 + i * 4} ${86 + i * 3} ${82 + i * 3}`, 0.5, '#4a5a7a', 'opacity=".75"')),
    path('M-6 118Q60 112 120 120T206 114V146H-6Z', '#5ab0e4', 'opacity=".85"'),
    stroke('M20 126q14 -3 28 0M110 134q18 -3 36 0', 0.9, '#ffffff', 'opacity=".8"'),
    specks(R, 16, 20, 20, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** White-blue battle 4: a crystal citadel of white towers on a sea cliff, a shining ward dome shielding it from a storm-borne fleet. */
export function twu4() {
  const R = rng(93112);
  const ship = (x, y, s) => path(`M${x - 14 * s} ${y}Q${x} ${y + 7 * s} ${x + 14 * s} ${y}l${3 * s} ${-4 * s}H${x - 17 * s}Z M${x - 1} ${y - 4 * s}V${y - 22 * s}h1.6V${y - 4 * s}Z M${x - 10 * s} ${y - 20 * s}Q${x} ${y - 16 * s} ${x + 10 * s} ${y - 20 * s}V${y - 8 * s}Q${x} ${y - 4 * s} ${x - 10 * s} ${y - 8 * s}Z`, SIL);
  return svg(defs([[0, '#2a3a6a'], [0.5, '#6a8ab8'], [1, '#e8e0c8']], '#e8f4ff'), [
    rect('url(#sky)'),
    path(cloud(160, 24, 30) + cloud(190, 36, 20), '#3a4470', 'opacity=".9" filter="url(#soft)"'),
    path('M-6 100H206V146H-6Z', '#2a5a8a'),
    path('M20 100A60 56 0 0 1 140 100Z', '#fff6d0', 'opacity=".22"'), path('M20 100A60 56 0 0 1 140 100', 'none', 'stroke="#fff6d0" stroke-width="1.2" opacity=".8"'),
    ...[[50, 92, 40, 8], [66, 92, 56, 9], [80, 92, 70, 10], [94, 92, 52, 8], [108, 92, 40, 7]].map(([x, y, h, w]) => path(`M${x - w / 2} ${y}V${y - h * 0.7}L${x} ${y - h}L${x + w / 2} ${y - h * 0.7}V${y}Z`, '#e8eefc')),
    g('filter="url(#rim)"', [
      path('M-6 146V92H130L150 146Z', SIL),
      ship(170, 112, 1), ship(150, 96, 0.6), ship(192, 100, 0.55),
    ]),
    zap(bolt(176, 30, 140, 70, 9), 1, '#8ad0ff', '#ffffff'),
    path('M140 70l-4 4 6 1Z', '#ffffff'),
    specks(R, 20, 20, 30, 180, 110, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** Five-color battle 5: a great planar gate-city at the crossroads of worlds, besieged from five sides by armies under gold, blue, violet, red and green skies. */
export function twubrg5() {
  const R = rng(93113);
  return svg([...defs([[0, '#1a1a3a'], [0.5, '#5a4a7a'], [1, '#c8a880']], '#ffffff'), lin('band', [[0, '#ffe080'], [0.25, '#60a8ff'], [0.5, '#a070e0'], [0.75, '#ff6040'], [1, '#50d060']], 1, 0)], [
    rect('url(#sky)'),
    path('M-6 -2H206V80H-6Z', 'url(#band)', 'opacity=".4"'),
    path('M70 96V44Q100 10 130 44V96Z', '#fff4e0', 'opacity=".85"'), pool('gate', 100, 60, 40, '#ffffff', 0.7),
    g('filter="url(#rim)"', [
      path('M60 100V44Q100 4 140 44V100H130V48Q100 18 70 48V100Z', SIL),
      wall(20, 60, 104, 18), wall(140, 180, 104, 18), tower(24, 104, 12, 38, false), tower(176, 104, 12, 38, false),
      ground(118, SIL),
      host(R, 0, 54, 118, 10), host(R, 146, 200, 118, 10, true), host(R, 74, 126, 118, 8),
    ]),
    ...[['#ffe080', 20], ['#60a8ff', 60], ['#a070e0', 100], ['#ff6040', 140], ['#50d060', 180]].map(([c, x]) => banner(x, 140, 22).replace(new RegExp(SIL, 'g'), c)),
    specks(R, 30, 0, 0, 200, 100, '#ffffff', 0.2, 0.8, 0.7),
  ]);
}
