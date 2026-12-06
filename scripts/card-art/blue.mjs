import { svg, lin, rad, blur, rect, path, g, circ, specks, smooth, rimFilter, rng, between, r1, shadow, eye, sparkle, moon, grip } from './kit.mjs';

function wavy(R, y, amp, n, fillTo) {
  const seg = 216 / n;
  let line = `M-8 ${r1(y + between(R, -amp, amp))}`;
  for (let i = 1; i <= n; i++) line += `Q${r1(-8 + seg * (i - 0.5))} ${r1(y + between(R, -amp * 1.8, amp * 1.8))} ${r1(-8 + seg * i)} ${r1(y + between(R, -amp, amp))}`;
  return { line, area: `${line}L208 ${fillTo}L-8 ${fillTo}Z` };
}
import { biped, taper } from './anatomy.mjs';

const RIM = '#cfefff';
const SIL = '#0b0a0c';
const night = (a = '#06122a', b = '#123a6a', c = '#2a6a98') => lin('sky', [[0, a], [0.6, b], [1, c]]);
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const sea = (R, y, fill = '#0a2a50', lines = '#7ab8e8') => {
  let d = '';
  for (let i = 0; i < 10; i++) { const yy = y + 3 + i * 3.4 + between(R, -1, 1); d += `M${r1(between(R, -4, 160))} ${r1(yy)}h${r1(between(R, 10, 40))}`; }
  return path(`M-6 ${y}H206V146H-6Z`, fill) + `<path d="${d}" stroke="${lines}" stroke-width=".7" opacity=".5"/>`;
};
const waveCrest = (R, y, amp, fill) => { const w = wavy(R, y, amp, 8, 146); return path(w.area, fill) + path(w.line, 'none', `stroke="${RIM}" stroke-width=".8" opacity=".7"`); };

/** Blue 1: a tiny sprite with dragonfly wings above a moonlit pond. */
export function u1() {
  const R = rng(3111);
  const body = smooth([[100, 62], [103, 64], [103.5, 70], [102, 78], [104, 88, 0], [101.5, 88], [100, 80], [98.5, 88, 0], [96, 88, 0], [98, 78], [96.5, 70], [97, 64]]);
  const head = `M100 55.5a3.6 3.6 0 1 0 .01 0`;
  const wingD = (dx, dy, rot) => `<ellipse cx="${100 + dx}" cy="${62 + dy}" rx="13" ry="4.6" transform="rotate(${rot} ${100 + dx} ${62 + dy})"/>`;
  return svg(
    [night('#040a1e', '#0e2a52', '#1e4a78'), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), moon(150, 30, 10, '#e8f4ff', 3),
      specks(R, 40, 0, 0, 200, 90, '#dff0ff', 0.2, 0.7, 0.8),
      path('M-6 104C40 98 160 98 206 104V146H-6Z', '#06142a'), `<ellipse cx="100" cy="120" rx="80" ry="12" fill="#1a4a7a" opacity=".7"/>`,
      `<ellipse cx="150" cy="120" rx="10" ry="1.6" fill="#e8f4ff" opacity=".6"/>`,
      path('M14 104C16 90 12 80 18 70M22 104C22 92 28 84 26 74M180 104C182 92 176 84 184 72M188 104C186 94 192 86 190 78', 'none', 'stroke="#06142a" stroke-width="2" stroke-linecap="round"'),
      `<g fill="#cfefff" opacity=".35" filter="url(#soft)">${wingD(-11, -4, 20)}${wingD(11, -4, -20)}${wingD(-9, 4, -15)}${wingD(9, 4, 15)}</g>`,
      `<g fill="#cfefff" opacity=".55">${wingD(-11, -4, 20)}${wingD(11, -4, -20)}${wingD(-9, 4, -15)}${wingD(9, 4, 15)}</g>`,
      g('filter="url(#rim)"', [path(body, SIL), path(head, SIL), path('M98 52l-3-6M102 52l3-6', 'none', `stroke="${SIL}" stroke-width=".8"`)]),
      pool('glow', 100, 70, 26, '#bfefff', 0.4),
      path(sparkle(118, 80, 2) + sparkle(84, 56, 1.6) + sparkle(108, 96, 1.4), '#ffffff'),
      `<ellipse cx="100" cy="118" rx="6" ry="1" fill="#bfefff" opacity=".6"/>`,
    ],
  );
}

/** Blue 2: a merfolk with a trident on a rock in breaking waves. */
export function u2() {
  const R = rng(3222);
  const torso = smooth([[96, 66], [104, 66], [108, 72], [106, 84], [104, 92], [96, 92], [94, 84], [92, 72]]);
  const tail = smooth([[96, 90], [106, 90], [110, 100], [118, 108], [130, 110], [138, 104, 0], [136, 114], [140, 122, 0], [128, 116], [114, 112], [100, 106], [94, 98]]);
  const head = smooth([[100, 54], [105, 56], [106, 62], [103, 66], [97, 66], [94, 62], [95, 56]]);
  const hair = smooth([[95, 56], [100, 53], [106, 56], [110, 66, 0], [104, 62], [96, 62], [90, 70, 0]]);
  const arm = taper([[106, 70, 4], [116, 72, 3], [122, 64, 2.6]]);
  const arm2 = taper([[94, 70, 4], [88, 78, 3], [92, 86, 2.6]]);
  return svg(
    [lin('sky', [[0, '#0a1e3e'], [0.6, '#2a5a8a'], [1, '#7ab0d0']]), rimFilter('rim', RIM, 0.6, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 90, 60, '#d8f0ff', 0.6),
      sea(R, 100),
      path(smooth([[70, 146], [76, 116], [96, 104], [124, 106], [140, 120], [146, 146]]), '#0c1a28'),
      shadow(110, 112, 40, 0.4),
      g('filter="url(#rim)"', [path(tail, SIL), path(torso, SIL), path(arm, SIL), path(arm2, SIL), path(hair, SIL), path(head, SIL), path('M122 104V36', 'none', `stroke="${SIL}" stroke-width="2" stroke-linecap="round"`), path('M114 44V34M122 42V28M130 44V34M114 44H130', 'none', `stroke="${SIL}" stroke-width="2" stroke-linecap="round"`), circ(122, 64, 2.2, SIL)]),
      waveCrest(R, 126, 3, '#0e3a68'),
      path('M70 120c4-6 10-6 14 0M140 122c4-6 10-6 14 0', 'none', `stroke="${RIM}" stroke-width="1" opacity=".8"`),
      specks(R, 20, 60, 90, 170, 130, '#ffffff', 0.4, 1, 0.9),
      eye(103, 60, 0.7, '#9ae8ff'),
    ],
  );
}

/** Blue 3: a robed wizard reading a floating, glowing book in a tower window. */
export function u3() {
  const R = rng(3333);
  const b = biped({ x: 88, ground: 126, h: 76, build: 0.95, robe: 1, armL: [0.4, 1.2, 0.6, 2.2], armR: [1.0, 0.6, 2.0, 0.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hat = smooth([[hx - u * 1.4, hy - u * 0.4], [hx + u * 1.4, hy - u * 0.4], [hx + u * 0.6, hy - u * 0.8], [hx + u * 0.9, hy - u * 2.6, 0], [hx - u * 0.6, hy - u * 0.8]]);
  const beard = smooth([[hx - u * 0.6, hy + u * 0.1], [hx + u * 0.7, hy + u * 0.1], [hx + u * 0.4, hy + u * 1.6, 0], [hx, hy + u * 1.3], [hx - u * 0.4, hy + u * 1.5, 0]]);
  const bx = rx + 16, by = ry - 8;
  const book = `M${bx - 9} ${by}L${bx} ${by + 3}L${bx + 9} ${by}L${bx + 9} ${by - 7}L${bx} ${by - 4}L${bx - 9} ${by - 7}Z`;
  let stars = '';
  for (let i = 0; i < 14; i++) stars += sparkle(bx + between(R, -18, 18), by - between(R, 6, 30), between(R, 0.6, 1.6));
  return svg(
    [night('#081430', '#183a6a', '#3a6a9a'), rimFilter('rim', RIM, 0.8, -0.6), blur('soft', 1.6)],
    [
      rect('url(#sky)'),
      path('M118 8H186V104H118Z', '#1e4a7a'), path('M118 8H186V104H118Z', 'none', 'stroke="#0a1a30" stroke-width="5"'), path('M152 8V104M118 56H186', 'none', 'stroke="#0a1a30" stroke-width="2"'),
      moon(170, 30, 8, '#e8f4ff', 2), specks(R, 16, 120, 10, 184, 100, '#dff0ff', 0.2, 0.6, 0.8),
      path('M-6 126H206V146H-6Z', '#0a1830'), path('M-6 126H206', 'none', 'stroke="#3a6a9a" stroke-width=".8"'),
      pool('lamp', bx, by - 4, 40, '#9ae8ff', 0.6),
      shadow(88, 127, 36),
      g('filter="url(#rim)"', [fig(b), path(hat, SIL), path(beard, SIL)]),
      path(book, '#e8f4ff'), path(`M${bx} ${by + 3}V${by - 4}`, 'none', 'stroke="#7ab0d0" stroke-width=".6"'), path(stars, '#ffffff'),
      eye(hx + u * 0.3, hy - u * 0.1, u * 0.12, '#9ae8ff'),
    ],
  );
}

/** Blue 4: a drake gliding over sea cliffs, wings spread. */
export function u4() {
  const R = rng(3444);
  const body = taper([[44, 66, 3], [60, 62, 7], [80, 60, 12], [100, 58, 13], [116, 54, 8], [128, 48, 5]]);
  const tail = taper([[46, 66, 6], [30, 72, 4], [14, 70, 1.4]]);
  const head = smooth([[126, 45], [134, 42], [146, 44], [152, 47, 0], [142, 49], [132, 52], [124, 52]]);
  const horns = 'M128 44l-6-8 8 5zM132 43l-3-9 6 7z';
  const wingL = smooth([[86, 56], [78, 34], [60, 14, 0], [66, 30], [50, 24, 0], [58, 40], [42, 38, 0], [62, 52], [80, 60]]);
  const wingR = smooth([[96, 56], [104, 32], [122, 12, 0], [118, 28], [136, 22, 0], [126, 38], [142, 40, 0], [118, 52], [100, 60]]);
  return svg(
    [lin('sky', [[0, '#0e2a52'], [0.6, '#4a7aaa'], [1, '#b8d8ee']]), rimFilter('rim', RIM, 0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', 40, 110, 70, '#e8f4ff', 0.6),
      sea(R, 108, '#123a68'),
      path('M140 146V96L150 88L164 92L176 84L190 90L206 86V146Z', '#0a1a30'), path('M-6 146V112L10 104L24 110L30 146Z', '#0a1a30'),
      g('filter="url(#rim)"', [path(wingL, SIL), path(tail, SIL), path(body, SIL), path(head, SIL), path(horns, SIL), path(wingR, SIL), path(taper([[96, 64, 3], [100, 72, 2], [96, 76, 1.4]]), SIL), path(taper([[70, 64, 3], [72, 72, 2], [68, 76, 1.4]]), SIL)]),
      eye(140, 45.5, 0.9, '#9ae8ff'),
      path('M60 80l8 2M120 90l10 1', 'none', `stroke="${RIM}" stroke-width=".6" opacity=".5"`),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.7),
    ],
  );
}

/** Blue 5: a sphinx lying on a stone pedestal among moonlit ruins: lion body, human head in a headdress, wings folded. */
export function u5() {
  const R = rng(3555);
  const body = smooth([[160, 108, 0], [156, 104], [152, 106, 0], [148, 103], [138, 102], [134, 96], [134, 88], [134, 80], [128, 82], [116, 86], [96, 87.5], [76, 88], [62, 92], [55, 100], [57, 108, 0]]);
  const haunch = smooth([[60, 108], [62, 96], [72, 91], [82, 97], [80, 108]]);
  const paw2 = taper([[128, 104, 6], [146, 106, 4.4], [151, 108, 3.6]]);
  const head = smooth([[133.5, 78], [134, 68], [138, 61.5], [144, 62], [146, 66.5], [148.5, 70.5, 0], [145.5, 72], [144.5, 76], [140.5, 79.5]]);
  const nemes = smooth([[134.5, 69], [132, 58], [139, 52.5], [146.5, 57], [147.5, 63], [143, 61], [139.5, 64], [140, 74], [142, 88, 0], [134, 86, 0], [131, 78], [126, 90, 0], [126, 76]]);
  const wingD = smooth([[96, 86], [92, 72], [96, 60], [108, 54], [122, 56], [116, 60, 0], [124, 62], [116, 66, 0], [122, 70], [112, 72, 0], [116, 78], [106, 80, 0], [108, 86]]);
  const tail = taper([[56, 99, 3], [44, 97, 2], [39, 88, 1.2], [43, 83, 0.5]]);
  return svg(
    [night('#0a0e2a', '#2a2a5a', '#5a5a8a'), rimFilter('rim', RIM, 0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), moon(40, 30, 12, '#f0f0ff', 3), specks(R, 40, 0, 0, 200, 70, '#e8e8ff', 0.2, 0.7, 0.8),
      path('M8 122V60h10v62ZM26 122V72h9v50ZM172 122V52h10v70ZM188 122V66h9v56Z', '#1a1a3a'), path('M4 60h18v-5H4zM168 52h18v-5h-18z', '#1a1a3a'),
      path('M38 108H168V118H38Z', '#3a3a5a'), path('M30 118H176V126H30Z', '#2a2a48'), path('M22 126H184V146H22Z', '#1a1a32'),
      path('M38 108H168M30 118H176M22 126H184', 'none', `stroke="${RIM}" stroke-width=".6" opacity=".5"`), path('M50 112h10M70 112h8M96 112h12M126 112h10M150 112h8', 'none', 'stroke="#5a5a7a" stroke-width=".8"'),
      g('filter="url(#rim)"', [path(tail, SIL), path(wingD, SIL), path(body, SIL), path(haunch, SIL), path(paw2, SIL), path(nemes, SIL), path(head, SIL)]),
      path('M136 62l8 2M135.5 66l7 1.5', 'none', 'stroke="#5a6a9a" stroke-width=".7"'),
      eye(142.5, 66, 0.8, '#9ae8ff'),
    ],
  );
}

/** Blue 6: a kraken's arms rising from the sea to seize a ship. */
export function u6() {
  const R = rng(3666);
  const arm = (x0, pts, w) => taper([[x0, 126, w], ...pts]);
  const arms = [arm(62, [[60, 110, 8], [72, 100, 6], [92, 96, 5], [110, 100, 4], [118, 108, 3], [112, 112, 1.6]], 11), arm(152, [[162, 100, 8], [156, 70, 6], [136, 48, 4.4], [118, 40, 3], [110, 46, 2], [114, 52, 1]], 11), arm(30, [[22, 104, 5], [26, 86, 3], [36, 80, 1.4]], 7), arm(176, [[184, 106, 5], [180, 90, 3], [170, 86, 1.4]], 7)];
  const hull = 'M76 100H130L122 114H84Z';
  const masts = 'M92 100V52M114 100V44';
  const sails = 'M92 56L80 70L92 72ZM92 76L82 88L92 90ZM114 48L126 62L114 64ZM114 68L124 82L114 84Z';
  return svg(
    [lin('sky', [[0, '#0a1424'], [0.6, '#2a4a6a'], [1, '#6a8aa8']]), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 30, 80, '#c8e0f8', 0.35),
      path('M-10 40C30 30 70 44 110 34C150 24 190 38 210 30V60H-10Z', '#1a2a3a', 'opacity=".6" filter="url(#soft)"'),
      sea(R, 112, '#0a2238'),
      g('filter="url(#rim)"', [path(hull, SIL), path(masts, 'none', `stroke="${SIL}" stroke-width="1.8"`), path(sails, SIL), ...arms.map((d) => path(d, SIL))]),
      waveCrest(R, 126, 3, '#0c2a48'),
      specks(R, 24, 20, 90, 190, 130, '#ffffff', 0.3, 1, 0.9),
    ],
  );
}

/** Blue 7: a sea serpent coiling out of the waves beside a lighthouse. */
export function u7() {
  const R = rng(3777);
  const neck = taper([[60, 132, 18], [66, 104, 15], [82, 78, 12], [104, 62, 10], [122, 58, 8]]);
  const coil = taper([[130, 132, 14], [142, 112, 12], [158, 108, 10], [170, 122, 8], [176, 132, 6]]);
  const head = smooth([[120, 52], [130, 48], [144, 50], [154, 56, 0], [144, 60], [150, 64, 0], [136, 64], [124, 64]]);
  const fins = 'M84 76l-4-12 10 8zM96 66l-2-13 9 10zM108 60l2-12 6 11zM146 108l4-12 4 12z';
  return svg(
    [night('#0a1430', '#24406a', '#5a7a9a'), rimFilter('rim', RIM, -0.6, -0.8), blur('soft', 1.6)],
    [
      rect('url(#sky)'), specks(R, 30, 0, 0, 200, 60, '#e8f0ff', 0.2, 0.6, 0.7),
      path('M22 118V58L26 52H34L38 58V118Z', '#d8d8e0'), path('M22 76H38M22 96H38', 'none', 'stroke="#a83a2a" stroke-width="4"'), path('M24 52V44H36V52Z', '#3a3a4a'),
      pool('beam', 30, 48, 30, '#fff4c8', 0.9), path('M30 48L200 20V60Z', '#fff4c8', 'opacity=".15"'),
      path('M8 146V118H52V146Z', '#1a2030'),
      sea(R, 118, '#0a2240'),
      g('filter="url(#rim)"', [path(coil, SIL), path(neck, SIL), path(fins, SIL), path(head, SIL)]),
      eye(138, 54, 1.1, '#9ae8ff'),
      waveCrest(R, 130, 3, '#0c2a4a'),
      specks(R, 20, 40, 110, 190, 136, '#ffffff', 0.4, 1, 0.9),
    ],
  );
}

/** Blue 8 and up: a leviathan breaching in a storm, a tiny ship tossed beside it. */
export function u8() {
  const R = rng(3888);
  const body = smooth([[20, 146], [30, 100], [52, 66], [84, 44], [120, 36], [150, 42], [170, 56], [178, 72, 0], [160, 70], [150, 80], [164, 92, 0], [140, 88], [120, 92], [96, 104], [80, 120], [74, 146]]);
  const fin = 'M84 46l-8-22 20 14zM104 38l-2-22 14 18zM124 36l6-20 6 20z';
  const ship = 'M150 122h20l-4 6h-12zM160 122V102M160 104l-8 12h8zM160 106l8 12h-8z';
  return svg(
    [lin('sky', [[0, '#06101e'], [0.5, '#1e3450'], [1, '#4a6a88']]), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'),
      path('M-10 30C30 14 70 34 110 20C150 6 190 26 210 16V50H-10Z', '#0e1a2a', 'opacity=".8" filter="url(#soft)"'),
      path('M140 0L132 22L140 22L130 46', 'none', 'stroke="#e8f4ff" stroke-width="1.6"'), pool('fl', 136, 22, 30, '#e8f4ff', 0.3),
      sea(R, 118, '#081a30'),
      g('filter="url(#rim)"', [path(fin, SIL), path(body, SIL)]),
      eye(160, 60, 1.4, '#9ae8ff'),
      path(ship, '#2a2418', 'stroke="#2a2418" stroke-width=".8"'), path('M152 116l8-12v12zM168 118l-8-12v12z', '#c8c0a8'),
      waveCrest(R, 128, 4, '#0a2440'),
      specks(R, 40, 0, 40, 200, 140, '#dff0ff', 0.3, 1.1, 0.8),
      path('M0 20l4 30M30 10l4 30M60 24l4 30M90 12l4 30M120 26l4 30M170 14l4 30M196 28l4 30', 'none', 'stroke="#9ab8d8" stroke-width=".5" opacity=".5"'),
    ],
  );
}
