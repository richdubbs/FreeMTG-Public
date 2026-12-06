import { svg, lin, rad, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, shadow, eye, sparkle, moon, flame } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';

const RIM = '#d8b8ff';
const SIL = '#0b0a0c';
const dusk = (a = '#06020c', b = '#1e0c2e', c = '#3e1a4e') => lin('sky', [[0, a], [0.6, b], [1, c]]);
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const stones = (list, fill) => path(list.map(([x, h, w]) => `M${x} 120V${120 - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${120 - h + w / 2}V120Z`).join(''), fill);
const deadTree = (x, y, s, fill) => [taper([[x, y, 5 * s], [x - 2 * s, y - 20 * s, 3.4 * s], [x - 6 * s, y - 40 * s, 1.8 * s], [x - 8 * s, y - 52 * s, 0.6]]), taper([[x - 2 * s, y - 22 * s, 2.4 * s], [x + 12 * s, y - 34 * s, 1.2 * s], [x + 18 * s, y - 38 * s, 0.4]]), taper([[x - 5 * s, y - 36 * s, 1.8 * s], [x - 18 * s, y - 46 * s, 0.8 * s], [x - 22 * s, y - 50 * s, 0.3]])].map((d) => path(d, fill)).join('');
const wingBat = (x, y, span, up, dir) => smooth([[x, y], [x + dir * span * 0.3, y - up], [x + dir * span * 0.7, y - up * 1.1], [x + dir * span, y - up * 0.6, 0], [x + dir * span * 0.82, y - up * 0.05], [x + dir * span * 0.72, y + up * 0.15, 0], [x + dir * span * 0.56, y + up * 0.05], [x + dir * span * 0.44, y + up * 0.3, 0], [x + dir * span * 0.3, y + up * 0.15], [x + dir * span * 0.16, y + up * 0.4, 0], [x, y + up * 0.3]]);

/** Black 1: a rat perched on a skull in a candlelit crypt. */
export function b1() {
  const R = rng(5111);
  const skull = smooth([[86, 118], [84, 106], [88, 96], [100, 92], [112, 96], [116, 106], [114, 118], [108, 120], [92, 120]]);
  const rat = smooth([[126, 86, 0], [120, 88], [114, 89], [110, 92], [106, 92.5], [104, 95.5, 0], [100, 95], [96, 95.5, 0], [94, 92], [90, 90], [86, 84], [88, 78], [96, 75], [106, 76], [110, 72], [114, 72.5], [116, 77], [122, 82]]);
  const tail = taper([[88, 86, 2.2], [76, 92, 1.6], [66, 86, 1.2], [60, 76, 0.4]]);
  return svg(
    [dusk('#080410', '#1e1020', '#3a2028'), rimFilter('rim', '#ffd8a0', 0.8, -0.6), blur('soft', 1.4)],
    [
      rect('url(#sky)'),
      path('M-6 -6H206V40C160 30 40 30 -6 40Z', '#0a0610'), path('M30 120V40H50V120ZM150 120V40H170V120Z', '#1a1018'),
      pool('can', 150, 80, 60, '#ffb850', 0.7), path('M146 120V86h8v34Z', '#e8dcc0'), path(flame(150, 86, 5, 12, 0.5), '#ffd060'), path(flame(150, 86, 2.4, 6, 0.2), '#fffbe0'),
      path('M-6 120H206V146H-6Z', '#140c12'), path('M-6 120H206', 'none', 'stroke="#5a3a3a" stroke-width=".6"'),
      shadow(100, 121, 40),
      g('filter="url(#rim)"', [path(skull, '#1a1614'), path(tail, SIL), path(rat, SIL), path('M110 73a2.6 2.6 0 1 0 .01 0', SIL)]),
      path('M92 104a4 4 0 1 0 .01 0M106 104a4 4 0 1 0 .01 0', '#000'), path('M99 110l1-3 1 3z', '#000'), path('M92 116v3M96 116v3M100 116v3M104 116v3M108 116v3', 'none', 'stroke="#000" stroke-width=".8"'),
      eye(117, 79.5, 0.8, '#ff4a3a'),
    ],
  );
}

/** Black 2: a zombie shambling through a graveyard under a sickly moon. */
export function b2() {
  const R = rng(5222);
  const b = biped({ x: 98, ground: 124, h: 64, build: 0.95, stance: 0.8, armL: [-1.2, 0.2, -2.6, 0.4], armR: [1.4, 0.4, 2.8, 0.6] });
  const u = b.unit, [hx, hy] = b.head;
  const rags = `M${r1(hx - u * 0.9)} ${r1(b.hipY)}l2 ${r1(u * 1.2)} 2 ${r1(-u * 0.6)} 3 ${r1(u * 1.1)} 2 ${r1(-u * 0.8)} 3 ${r1(u * 1.0)} 2 ${r1(-u * 1.4)}Z`;
  return svg(
    [dusk('#040a06', '#142a18', '#3a5a2e'), rimFilter('rim', '#c8ff9a', -0.6, -0.8), blur('soft', 1.4), blur('mist', 4)],
    [
      rect('url(#sky)'), moon(150, 30, 13, '#d8ffb0', 3),
      deadTree(36, 120, 1.0, '#0a140c'),
      stones([[10, 16, 10], [60, 12, 9], [140, 14, 10], [170, 18, 12]], '#14200e'), path('M128 120V100h3v20ZM123 105h13v3h-13z', '#14200e'),
      path('M-6 118H206V146H-6Z', '#0c140a'),
      ridge(R, 120, 2, 5, '#3a5a2e', 'opacity=".45" filter="url(#mist)"'),
      shadow(98, 125, 40),
      g('filter="url(#rim)"', [fig(b), path(rags, SIL), `<g transform="rotate(14 ${hx} ${hy})">${path(`M${r1(hx)} ${r1(hy - u * 0.55)}a${r1(u * 0.55)} ${r1(u * 0.62)} 0 1 0 .01 0`, SIL)}</g>`]),
      eye(hx - u * 0.15, hy, u * 0.12, '#c8ff6a'), eye(hx + u * 0.25, hy + u * 0.05, u * 0.1, '#c8ff6a'),
      specks(R, 14, 0, 60, 200, 120, '#c8ff9a', 0.3, 0.8, 0.6),
    ],
  );
}

/** Black 3: a vampire holding his cape open like wings before a castle and a red moon. */
export function b3() {
  const R = rng(5333);
  const b = biped({ x: 100, ground: 128, h: 70, build: 0.95, stance: 0.8, armL: [1.3, -0.2, 2.6, -0.8], armR: [1.3, -0.2, 2.6, -0.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const capeSide = (dir, hx2, hy2) => smooth([[hx + dir * u * 0.9, b.shoulderY], [hx2, hy2, 0], [hx2 + dir * 2, hy2 + 14], [hx2 - dir * 2, hy2 + 20, 0], [hx2 - dir * 6, hy2 + 30], [hx + dir * u * 2.4, b.hipY + u * 1.4, 0], [hx + dir * u * 1.4, b.hipY + u * 1.8], [hx + dir * u * 0.9, b.waistY]]);
  const collar = `M${r1(hx - u * 1.0)} ${r1(b.shoulderY)}L${r1(hx - u * 1.5)} ${r1(hy - u * 1.0)}L${r1(hx - u * 0.45)} ${r1(hy + u * 0.5)}ZM${r1(hx + u * 1.0)} ${r1(b.shoulderY)}L${r1(hx + u * 1.5)} ${r1(hy - u * 1.0)}L${r1(hx + u * 0.45)} ${r1(hy + u * 0.5)}Z`;
  const peak = `M${r1(hx - u * 0.45)} ${r1(hy - u * 0.4)}L${r1(hx)} ${r1(hy - u * 0.05)}L${r1(hx + u * 0.45)} ${r1(hy - u * 0.4)}L${r1(hx)} ${r1(hy - u * 0.65)}Z`;
  const castle = 'M136 120V70h10V58l6-10 6 10v12h8V50l8-14 8 14v70ZM14 120V86h8v-8l5-8 5 8v8h8v34Z';
  return svg(
    [dusk('#0a0206', '#2a0a14', '#5a1a24'), rimFilter('rim', '#ffb0b0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(100, 44, 28, '#e84a4a', 2),
      path(castle, '#14060a'), path('M152 64h2v4h-2zM172 56h2v4h-2z', '#ffb050'),
      path('M-6 120H206V146H-6Z', '#0e0408'),
      shadow(100, 129, 40),
      g('filter="url(#rim)"', [path(capeSide(-1, lx - 2, ly - 2), SIL), path(capeSide(1, rx + 2, ry - 2), SIL), fig(b), path(collar, SIL)]),
      path(peak, '#2a0a10'),
      eye(hx - u * 0.28, hy + u * 0.05, u * 0.12, '#ff3a3a'), eye(hx + u * 0.28, hy + u * 0.05, u * 0.12, '#ff3a3a', -1),
      path('M40 30l6-3 2 2 4-3M150 20l6-3 2 2 4-3', 'none', `stroke="${SIL}" stroke-width="1.2"`),
    ],
  );
}

/** Black 4: a hooded wraith with a scythe drifting over a misty swamp. */
export function b4() {
  const R = rng(5444);
  const robe = smooth([[86, 24, 0], [102, 30], [110, 38], [114, 48], [114, 60], [120, 80], [128, 98, 0], [118, 94], [114, 106, 0], [106, 96], [100, 112, 0], [94, 96], [86, 106, 0], [82, 94], [70, 100, 0], [78, 80], [84, 60], [88, 46], [90, 34]]);
  const face = smooth([[101, 36], [108, 40], [109, 48], [104, 52], [98, 46]]);
  const fingers = 'M136 47l5-2M136.5 50l5.5 0M136 53l5 2';
  const arm = taper([[110, 50, 6], [124, 56, 4], [134, 50, 3]]);
  const hand = smooth([[132, 48], [137, 47], [139, 51], [134, 54]]);
  const scythe = `M136 106L132 18`;
  const blade = 'M132 20C150 10 172 16 182 32C166 24 150 24 134 28Z';
  return svg(
    [dusk('#04080a', '#102028', '#2a4048'), rimFilter('rim', '#b8f0e0', 0, -1), blur('soft', 1.6), blur('mist', 5)],
    [
      rect('url(#sky)'), moon(40, 30, 10, '#d8fff0', 3),
      deadTree(170, 120, 1.0, '#081014'), deadTree(16, 124, 0.8, '#081014'),
      path('M-6 116H206V146H-6Z', '#081418'), `<ellipse cx="100" cy="124" rx="70" ry="6" fill="#2a4a48" opacity=".5"/>`,
      ridge(R, 112, 3, 5, '#7aa8a0', 'opacity=".35" filter="url(#mist)"'),
      g('filter="url(#rim)"', [path(robe, SIL), path(arm, SIL), path(scythe, 'none', `stroke="${SIL}" stroke-width="2.2" stroke-linecap="round"`), path(blade, SIL), path(hand, SIL), path(fingers, 'none', `stroke="${SIL}" stroke-width="1.1" stroke-linecap="round"`)]),
      path(face, '#000'), path('M96 112c-6 6-2 12-8 18M108 108c4 8 0 14 6 20M120 100c6 6 4 12 10 16', 'none', 'stroke="#b8f0e0" stroke-width="1" opacity=".35"'),
      path('M132 20C150 10 172 16 182 32', 'none', 'stroke="#e8fff8" stroke-width=".8"'),
      path('M101 43.5L104 44.6L101 45.2ZM105.5 43.6L108 44.4L105.8 45.2Z', '#9affe0'),
      ridge(R, 124, 2, 5, '#7aa8a0', 'opacity=".3" filter="url(#mist)"'),
    ],
  );
}

/** Black 5: a crowned lich raising a staff, green soul-flames circling. */
export function b5() {
  const R = rng(5555);
  const b = biped({ x: 96, ground: 130, h: 84, build: 0.9, robe: 1, armL: [0.4, 1.2, 0.5, 2.2], armR: [1.0, -0.4, 1.4, -1.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const crown = `M${r1(hx - u * 0.8)} ${r1(hy - u * 0.6)}l${r1(u * 0.2)} ${r1(-u * 0.9)}l${r1(u * 0.3)} ${r1(u * 0.5)}l${r1(u * 0.3)} ${r1(-u * 0.9)}l${r1(u * 0.3)} ${r1(u * 0.9)}l${r1(u * 0.3)} ${r1(-u * 0.5)}l${r1(u * 0.2)} ${r1(u * 0.9)}Z`;
  const hood = smooth([[hx - u * 1.3, b.shoulderY + u * 0.4], [hx - u * 1.5, hy - u * 0.9, 0], [hx - u * 0.5, hy + u * 0.4], [hx + u * 0.5, hy + u * 0.4], [hx + u * 1.5, hy - u * 0.9, 0], [hx + u * 1.3, b.shoulderY + u * 0.4]]);
  const skull = smooth([[hx - u * 0.55, hy - u * 0.2], [hx - u * 0.5, hy - u * 0.75], [hx, hy - u * 0.95], [hx + u * 0.5, hy - u * 0.75], [hx + u * 0.55, hy - u * 0.2], [hx + u * 0.35, hy + u * 0.45], [hx + u * 0.15, hy + u * 0.75], [hx - u * 0.15, hy + u * 0.75], [hx - u * 0.35, hy + u * 0.45]]);
  let hem = `M${r1(hx - u * 1.6)} ${r1(b.hipY + u * 2.4)}`;
  for (let i = 0; i <= 8; i++) hem += `L${r1(hx - u * 1.6 + (u * 3.2 * i) / 8)} ${r1(130 + (i % 2 ? 0 : 4))}`;
  hem += `L${r1(hx + u * 1.6)} ${r1(b.hipY + u * 2.4)}Z`;
  const [lx, ly] = b.hands.L;
  const bony = [0, 1, 2, 3].map((i) => `M${r1(lx - 1.5 + i)} ${r1(ly + 1)}l${r1(-0.6 + i * 0.4)} 5`).join('');
  let souls = '';
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const x = hx + Math.cos(a) * 34, y = 80 + Math.sin(a) * 12; souls += `<path d="${flame(x, y, 5, 12, Math.cos(a) * 2)}" fill="#7aff9a" opacity=".85"/>`; }
  return svg(
    [dusk('#040a08', '#0e2a1e', '#1e4a34'), rimFilter('rim', '#b0ffc8', 0, -1), blur('soft', 1.6), blur('glow', 3)],
    [
      rect('url(#sky)'),
      path('M10 130V60h10v70ZM180 130V50h12v80Z', '#081410'), path('M6 60h18M176 50h20', 'none', 'stroke="#081410" stroke-width="4"'),
      path('M-6 130H206V146H-6Z', '#06100c'),
      `<g filter="url(#glow)">${souls}</g>`, souls,
      g('filter="url(#rim)"', [fig(b), path(hem, SIL), path(hood, SIL), path(skull, SIL), path(bony, 'none', `stroke="${SIL}" stroke-width="1" stroke-linecap="round"`), path(crown, SIL), path(`M${r1(rx)} ${r1(ry + 40)}V${r1(ry - 18)}`, 'none', `stroke="${SIL}" stroke-width="2.2" stroke-linecap="round"`)]),
      path(crown, 'none', 'stroke="#c8a040" stroke-width=".7"'),
      pool('orb', rx, ry - 20, 10, '#7aff9a', 0.95), circ(rx, ry - 20, 2.6, '#e8fff0'),
      eye(hx - u * 0.28, hy + u * 0.1, u * 0.12, '#7aff9a'), eye(hx + u * 0.28, hy + u * 0.1, u * 0.12, '#7aff9a', -1),
      specks(R, 20, 0, 0, 200, 120, '#b0ffc8', 0.3, 0.9, 0.7),
    ],
  );
}

/** Black 6: a many-eyed horror heaving out of a bog, tentacles reaching. */
export function b6() {
  const R = rng(5666);
  const mass = smooth([[50, 132], [54, 100], [66, 76], [86, 62], [110, 60], [132, 70], [146, 92], [150, 132]]);
  const tent = [taper([[60, 110, 11], [36, 100, 7], [20, 82, 4], [24, 66, 2], [32, 64, 0.8]]), taper([[142, 104, 10], [168, 98, 7], [182, 84, 4], [176, 74, 1.4]]), taper([[82, 70, 7], [66, 50, 5], [70, 30, 2.4], [80, 26, 0.8]]), taper([[124, 70, 8], [140, 54, 5.5], [150, 34, 3], [142, 22, 1.2]]), taper([[110, 66, 5], [114, 48, 3.4], [106, 38, 1]])];
  const hooks = 'M32 64l3-4 0 4zM176 74l4 3-4 1zM80 26l4-1-2 4zM142 22l-2-4 4 2z';
  const eyesAt = [[86, 78, 2.0], [102, 72, 2.8], [118, 82, 1.6], [92, 90, 1.2], [126, 92, 1.0], [74, 94, 1.0], [110, 76, 1.2]];
  return svg(
    [dusk('#040806', '#14201a', '#2e3a2a'), rimFilter('rim', '#d0ffa0', 0, -1), blur('soft', 1.6), blur('mist', 5)],
    [
      rect('url(#sky)'), pool('l', 100, 40, 90, '#a0c880', 0.25),
      deadTree(20, 130, 0.9, '#0a1008'), deadTree(186, 128, 1.0, '#0a1008'),
      g('filter="url(#rim)"', [...tent.map((d) => path(d, SIL)), path(hooks, SIL), path(mass, SIL)]),
      ...eyesAt.map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s * 0.7}" fill="#e8ff5a"/><path d="M${x} ${y - s * 0.6}v${s * 1.2}" stroke="#000" stroke-width="${r1(s * 0.35)}"/>`).join(''),
      path('M84 106Q100 116 118 106Q100 122 84 106Z', '#3a0a0a'), path('M88 108l2 3 2-2.6M94 110l2 3 2-2.8M100 111l2 3 2-3M106 110l2 3 2-2.6M112 108l2 2.6 1.6-2.6', '#e8e0c0'),
      path('M62 112v8M70 118v6M132 114v7M140 116v5', 'none', 'stroke="#0b0a0c" stroke-width="2" stroke-linecap="round"'),
      path('M-6 122C40 118 160 118 206 122V146H-6Z', '#1a2614'), ridge(R, 124, 2, 5, '#6a8a5a', 'opacity=".4" filter="url(#mist)"'),
      path('M60 126c4-3 8-3 12 0M130 128c4-3 8-3 12 0', 'none', 'stroke="#d0ffa0" stroke-width=".8" opacity=".6"'),
    ],
  );
}

/** Black 7: a horned demon with vast bat wings over burning ruins. */
export function b7() {
  const R = rng(5777);
  const b = biped({ x: 100, ground: 132, h: 92, build: 1.35, stance: 1.1, armL: [0.9, 0.6, 1.6, 1.4], armR: [0.9, 0.6, 1.6, 1.4] });
  const u = b.unit, [hx, hy] = b.head;
  const horns = `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.4)}C${r1(hx - u * 1.6)} ${r1(hy - u * 1)} ${r1(hx - u * 1.6)} ${r1(hy - u * 2)} ${r1(hx - u * 1)} ${r1(hy - u * 2.6)}C${r1(hx - u * 1.1)} ${r1(hy - u * 1.6)} ${r1(hx - u * 0.8)} ${r1(hy - u * 1.1)} ${r1(hx - u * 0.2)} ${r1(hy - u * 0.8)}ZM${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}C${r1(hx + u * 1.6)} ${r1(hy - u * 1)} ${r1(hx + u * 1.6)} ${r1(hy - u * 2)} ${r1(hx + u * 1)} ${r1(hy - u * 2.6)}C${r1(hx + u * 1.1)} ${r1(hy - u * 1.6)} ${r1(hx + u * 0.8)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.2)} ${r1(hy - u * 0.8)}Z`;
  const claws = [b.hands.L, b.hands.R].map(([x, y], i) => [0, 1, 2].map((k) => `M${r1(x - 2 + k * 2)} ${r1(y + 1)}l${i ? 1 : -1} 4 ${i ? 0.6 : -0.6} -4z`).join('')).join('');
  const tail = taper([[hx + u * 0.6, b.hipY, 4], [hx + u * 3, b.hipY + u * 1.6, 2.6], [hx + u * 4.2, b.hipY + u * 0.6, 1.4]]) + `M${r1(hx + u * 4.2)} ${r1(b.hipY + u * 0.6 - 3)}l4 1-3 4z`;
  return svg(
    [dusk('#0c0204', '#3a0a0a', '#8a2a10'), rimFilter('rim', '#ffb080', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('fire', 100, 140, 100, '#ff8a2a', 0.6),
      path('M8 132V96l8-6 8 10v32ZM160 132V90l10-8 6 12 8-4v42ZM40 132V110l6-4 6 6v20Z', '#1a0606'),
      path(Array.from({ length: 8 }, (_, i) => flame(10 + i * 26, 132, 8, 14 + (i % 3) * 6, 0)).join(''), '#ff7a2a', 'opacity=".8"'),
      path('M-6 132H206V146H-6Z', '#140404'),
      g('filter="url(#rim)"', [path(wingBat(hx - u * 0.8, b.shoulderY + u * 0.4, 86, 46, -1), SIL), path(wingBat(hx + u * 0.8, b.shoulderY + u * 0.4, 86, 46, 1), SIL), path(tail, SIL), fig(b), path(horns, SIL), path(claws, SIL)]),
      eye(hx - u * 0.3, hy, u * 0.14, '#ffd04a'), eye(hx + u * 0.3, hy, u * 0.14, '#ffd04a', -1),
      specks(R, 30, 0, 40, 200, 130, '#ffb050', 0.3, 1, 0.8),
    ],
  );
}

/** Black 8 and up: a colossal bone dragon over a ruined city, breathing green fire. */
export function b8() {
  const R = rng(5888);
  const spine = [[176, 104, 3], [160, 90, 8], [140, 82, 14], [118, 80, 16], [98, 74, 12], [84, 64, 9], [72, 52, 7]];
  const body = taper(spine);
  const tail = taper([[176, 104, 6], [190, 114, 3], [198, 126, 1]]);
  const head = smooth([[74, 50], [66, 44], [56, 44], [42, 48, 0], [52, 51], [44, 56, 0], [56, 56], [68, 58], [76, 56]]);
  const horns = 'M68 45l8-12-2 12zM72 47l12-8-6 10z';
  const ribs = Array.from({ length: 6 }, (_, i) => { const x = 104 + i * 8; return `M${x} 76q-4 14 0 22`; }).join('');
  const wing = smooth([[116, 76], [124, 40], [140, 10, 0], [142, 30], [162, 18, 0], [156, 40], [178, 36, 0], [164, 56], [150, 74]]);
  const fingers = 'M124 40L140 10M124 40L162 18M124 40L178 36';
  const legs = [taper([[104, 84, 8], [100, 100, 5], [106, 106, 3]]), taper([[150, 92, 9], [146, 108, 6], [154, 112, 3]])];
  let city = 'M-6 146V130';
  let x = -6;
  while (x < 206) { const w = between(R, 6, 12), h = between(R, 4, 16); city += `H${r1(x)}V${r1(138 - h)}l${r1(w * 0.3)} -3 ${r1(w * 0.3)} 4H${r1(x + w)}V138`; x += w; }
  city += 'H206V146Z';
  return svg(
    [dusk('#020604', '#0e2014', '#2a4a2a'), rimFilter('rim', '#b8ffb0', 0, -1), blur('soft', 1.8), lin('gfire', [[0, '#e8ffd0'], [0.5, '#7aff7a'], [1, '#1a8a3a', 0.3]], -1, 1)],
    [
      rect('url(#sky)'), moon(40, 22, 9, '#d8ffd0', 2),
      path(city, '#081008'),
      g('filter="url(#rim)"', [path(wing, SIL), path(tail, SIL), path(body, SIL), ...legs.map((d) => path(d, SIL)), path(head, SIL), path(horns, SIL)]),
      path(ribs, 'none', 'stroke="#2a4a2a" stroke-width="1.6"'), path(fingers, 'none', 'stroke="#2a4a2a" stroke-width="1"'),
      path('M44 52C34 70 24 92 16 120C28 126 40 126 46 122C44 100 46 76 50 56Z', 'url(#gfire)', 'filter="url(#soft)"'),
      pool('hit', 30, 126, 22, '#9aff9a', 0.7),
      eye(60, 47, 1.1, '#9aff9a', -1),
      specks(R, 30, 0, 0, 200, 140, '#b8ffb0', 0.3, 1, 0.7),
    ],
  );
}
