// Two-color creatures, part 5: black-green and white-red.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, grass, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, guard, batWing, horns, flames, fireGrad, membraneWing } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const skyBG = () => lin('sky', [[0, '#0a120c'], [0.55, '#2a3a1e'], [1, '#7a8a3a']]);
const skyWR = () => lin('sky', [[0, '#3a5aa0'], [0.5, '#e8b070'], [1, '#ffe8b0']]);
const bog = (R, y) => path(`M-6 ${y}H206V146H-6Z`, '#141c10') + `<path d="${Array.from({ length: 10 }, () => `M${r1(between(R, 0, 190))} ${r1(between(R, y + 4, 142))}q5 -2 10 0`).join('')}" fill="none" stroke="#8aa85a" stroke-width=".6" opacity=".5"/>`;
const deadTree = (x, y, h, s) => taper([[x, y, 5 * s], [x + 2 * s, y - h * 0.5, 3 * s], [x - 3 * s, y - h, 1 * s]]) + taper([[x + 1, y - h * 0.45, 2 * s], [x + 12 * s, y - h * 0.7, 0.6]]) + taper([[x, y - h * 0.65, 1.8 * s], [x - 10 * s, y - h * 0.85, 0.5]]);
const shrooms = (R, n, x0, x1, y, s = 1) => Array.from({ length: n }, () => { const x = between(R, x0, x1), h = between(R, 4, 9) * s, w = between(R, 4, 8) * s; return `M${r1(x - 0.8)} ${y}v${r1(-h)}h1.6v${r1(h)}ZM${r1(x - w / 2)} ${r1(y - h)}q${r1(w / 2)} ${r1(-w * 0.8)} ${w} 0Z`; }).join('');

/* ------------------------------------------------------------------ black-green */

/** BG 1: a plague rat perched on a mossy skull in a bog. */
export function bg1() {
  const R = rng(21001);
  const body = smooth([[80, 86], [88, 76], [104, 72], [118, 76], [126, 84], [122, 92], [104, 94], [86, 94]]);
  const head = smooth([[118, 76], [128, 72], [136, 76], [146, 82, 0], [136, 86], [124, 88]]);
  const ear = 'M124 74a4 5 0 1 1 6 -2Z';
  const tail = taper([[82, 88, 3], [64, 96, 2], [52, 92, 1.2], [44, 98, 0.5]]);
  const legs = taper([[118, 88, 3.4], [122, 96, 2]]) + taper([[90, 90, 5], [86, 96, 2.4], [92, 98, 2]]);
  const skull = smooth([[78, 128], [76, 108], [86, 96], [110, 94], [122, 104], [120, 128]]);
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0.4, -0.9), blur('soft', 1.4), blur('mist', 4)],
    [
      rect('url(#sky)'), moon(150, 34, 12, '#e8f0b0', 3),
      path(deadTree(30, 120, 80, 1.2) + deadTree(176, 118, 70, 1), '#141c10'),
      bog(R, 118),
      path(skull, '#2a3020'), path('M86 112a5 5 0 1 0 10 0a5 5 0 1 0 -10 0ZM104 112a5 5 0 1 0 10 0a5 5 0 1 0 -10 0ZM98 120l2 4 2 -4Z', '#0a0e08'),
      path('M80 100q8 -6 20 -4q-6 2 -8 6ZM110 96q8 0 12 8q-6 -4 -10 -4Z', '#4a6a2a'),
      g('filter="url(#rim)"', [path(tail, SIL), path(body, SIL), path(legs, SIL), path(head, SIL), path(ear, SIL)]),
      path('M144 82l6 -2M144 83l6 1', 'none', 'stroke="#d8f0a0" stroke-width=".4"'),
      eye(134, 78, 0.8, '#d8ff4a'),
      path(smooth([[-10, 120], [60, 114], [140, 118], [210, 114], [210, 126], [-10, 126]]), '#c8e0a0', 'opacity=".3" filter="url(#mist)"'),
      specks(R, 20, 0, 40, 200, 120, '#d8ff8a', 0.3, 0.8, 0.6),
    ],
  );
}

/** BG 2: a mushroom-capped fungus creature carrying a glowing spore lantern. */
export function bg2() {
  const R = rng(21002);
  const b = biped({ x: 96, ground: 124, h: 46, build: 1.0, stance: 0.8, armL: [-0.4, 1.1, -0.6, 2.0], armR: [0.8, 0.6, 1.6, 0.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const cap = smooth([[hx - u * 2.4, hy + u * 0.4, 0], [hx - u * 2.0, hy - u * 0.8], [hx - u * 0.8, hy - u * 1.8], [hx + u * 0.8, hy - u * 1.8], [hx + u * 2.0, hy - u * 0.8], [hx + u * 2.4, hy + u * 0.4, 0]]);
  const lx = rx + 2, ly = ry + 10;
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', lx, ly, 40, '#b8ff8a', 0.5),
      path(deadTree(24, 124, 90, 1.4) + deadTree(178, 124, 76, 1.1), '#141c10'),
      path('M-6 124H206V146H-6Z', '#141c10'), path(shrooms(R, 14, 0, 200, 126, 1.2), '#1e2a14'),
      shadow(96, 125, 26),
      g('filter="url(#rim)"', [fig(b), path(cap, SIL), stroke(`M${r1(rx)} ${r1(ry)}V${r1(ly - 4)}`, 0.8)]),
      `<circle cx="${r1(lx)}" cy="${r1(ly + 1)}" r="4.4" fill="#c8ff8a" stroke="${SIL}" stroke-width="1"/>`,
      ...Array.from({ length: 7 }, (_, i) => `<circle cx="${r1(hx - u * 1.6 + i * u * 0.55)}" cy="${r1(hy - u * 0.8 - Math.sin((i / 6) * Math.PI) * u * 0.7)}" r=".9" fill="#a8d870"/>`).join(''),
      eye(hx - u * 0.2, hy + u * 0.2, u * 0.12, '#d8ff4a'), eye(hx + u * 0.2, hy + u * 0.2, u * 0.12, '#d8ff4a', -1),
      specks(R, 30, 40, 40, 160, 120, '#c8ff8a', 0.3, 0.9, 0.8),
    ],
  );
}

/** BG 3: a giant spider waiting in a web strung between dead trees. */
export function bg3() {
  const R = rng(21003);
  const cx = 104, cy = 66;
  let web = '';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; web += `M${cx} ${cy}L${r1(cx + Math.cos(a) * 80)} ${r1(cy + Math.sin(a) * 60)}`; }
  for (let r = 10; r < 80; r += 9) { let d = ''; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r * 0.75)}`; } web += d; }
  const abdomen = smooth([[104, 50], [114, 52], [120, 62], [116, 74], [104, 78], [92, 74], [88, 62], [94, 52]]);
  const thorax = smooth([[96, 76], [104, 74], [112, 76], [112, 86], [104, 90], [96, 86]]);
  const legs = [-1, 1].flatMap((s) => [[-0.5, 36, -18], [-0.15, 40, -4], [0.2, 38, 12], [0.55, 32, 26]].map(([, dx, dy], i) => { const x0 = 104 + s * 6, y0 = 82 + i * 1.5, kx = x0 + s * dx * 0.5, ky = y0 + dy * 0.5 - 12, fx = x0 + s * dx, fy = y0 + dy; return taper([[x0, y0, 3], [kx, ky, 2.2], [fx, fy, 0.8]]); })).join('');
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(160, 26, 14, '#e8f0b0', 3),
      path(deadTree(18, 146, 140, 2) + deadTree(188, 146, 130, 1.8), '#141c10'),
      path(web, 'none', 'stroke="#d8e8c0" stroke-width=".4" opacity=".6"'),
      bog(R, 130),
      g('filter="url(#rim)"', [solid(legs), path(abdomen, SIL), path(thorax, SIL)]),
      path('M98 60l6 -4 6 4-6 8Z', '#8a1a1a', 'opacity=".9"'),
      ...[[-3, 0], [3, 0], [-1.5, -2], [1.5, -2]].map(([dx, dy]) => circ(104 + dx, 86 + dy, 0.9, '#ff4a4a')).join(''),
      stroke('M104 50V20', 0.5, '#d8e8c0', 'opacity=".7"'),
      specks(R, 20, 0, 0, 200, 130, '#d8ff8a', 0.2, 0.7, 0.6),
    ],
  );
}

/** BG 4: a vine-trailing zombie clawing its way out of a bog onto the bank. */
export function bg4() {
  const R = rng(21004);
  const wy = 118;
  const b = biped({ x: 78, ground: 150, h: 90, build: 1.1, armL: [1.2, 0.5, 2.4, 1.3], armR: [0.6, 0.8, 1.2, -0.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const skull = smooth([[hx - u * 0.5, hy + u * 0.2], [hx - u * 0.55, hy - u * 0.5], [hx, hy - u * 0.75], [hx + u * 0.55, hy - u * 0.5], [hx + u * 0.5, hy + u * 0.2], [hx + u * 0.3, hy + u * 0.45], [hx - u * 0.3, hy + u * 0.45]]);
  const jaw = `M${r1(hx - u * 0.3)} ${r1(hy + u * 0.75)}h${r1(u * 0.6)}l${r1(-u * 0.1)} ${r1(u * 0.35)}h${r1(-u * 0.4)}Z`;
  const rags = [-1, 1].map((s) => `M${r1(hx + s * u * 1.2)} ${r1(b.shoulderY)}l${r1(s * u * 0.5)} ${r1(u * 0.6)}l${r1(-s * u * 0.2)} ${r1(u * 0.1)}l${r1(s * u * 0.3)} ${r1(u * 0.6)}l${r1(-s * u * 0.6)} ${r1(-u * 0.4)}Z`).join('');
  const claws = [-1, 0, 1, 2].map((k) => `M${r1(lx)} ${r1(ly)}l${r1(-3 - k * 0.5)} ${r1(2 + k * 1.4)}`).join('') + [-1, 0, 1].map((k) => `M${r1(rx)} ${r1(ry)}l${r1(3 + k)} ${r1(-2 + k * 1.6)}`).join('');
  const vines = [[hx - u * 1.1, b.shoulderY], [hx + u * 1.1, b.shoulderY], b.elbows.L, b.elbows.R, [lx + 4, ly], [rx, ry]].map(([x, y], i) => { const len = 14 + (i % 3) * 6; return `M${r1(x)} ${r1(y)}q${r1(i % 2 ? 3 : -3)} ${r1(len * 0.5)} ${r1(i % 2 ? -1 : 1)} ${r1(len)}`; }).join('');
  const leaves = [[hx - u * 1.2, b.shoulderY + 12], [hx + u * 1.0, b.shoulderY + 16], [b.elbows.L[0] - 2, b.elbows.L[1] + 12], [b.elbows.R[0], b.elbows.R[1] + 14]].map(([x, y]) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="2.4" ry="1.2" transform="rotate(40 ${r1(x)} ${r1(y)})"/>`).join('');
  const bank = smooth([[-10, 146], [-10, 92], [24, 86], [52, 90, 0], [66, 100], [70, 118, 0], [70, 146]]);
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0, -1), blur('soft', 1.4), blur('mist', 4), `<clipPath id="bogc"><rect x="-10" y="-10" width="220" height="${wy + 10}"/></clipPath>`],
    [
      rect('url(#sky)'), moon(160, 30, 14, '#e8f0b0', 3),
      path(deadTree(176, 118, 90, 1.4), '#141c10'),
      path(bank, '#34421f'), path(bank, 'none', 'stroke="#a8c870" stroke-width=".7" opacity=".7"'), path('M10 88l3 -6 2 6M30 86l2 -5 2 5', 'none', 'stroke="#4a5a2a" stroke-width="1.2"'),
      `<g transform="rotate(-26 78 ${wy})">`,
      g('filter="url(#rim)"', [`<g clip-path="url(#bogc)" fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`, path(skull + jaw + rags, SIL), stroke(claws, 1.2)]),
      stroke(vines, 1.1, '#6a8a2a'), `<g fill="#7aa83a">${leaves}</g>`,
      path(`M${r1(hx - u * 0.38)} ${r1(hy - u * 0.05)}l${r1(u * 0.26)} ${r1(u * 0.06)}M${r1(hx + u * 0.12)} ${r1(hy + u * 0.01)}l${r1(u * 0.26)} ${r1(-u * 0.06)}`, 'none', 'stroke="#d8ff4a" stroke-width="1.2"'), '</g>',
      bog(R, wy), `<ellipse cx="78" cy="${wy + 1}" rx="26" ry="3" fill="none" stroke="#a8c870" stroke-width=".8" opacity=".7"/>`,
      path(smooth([[70, wy - 2], [120, wy - 6], [210, wy - 4], [210, wy + 6], [70, wy + 6]]), '#c8e0a0', 'opacity=".3" filter="url(#mist)"'),
      specks(R, 20, 0, 40, 200, 120, '#d8ff8a', 0.3, 0.8, 0.6),
    ],
  );
}

/** BG 5: a rhinoceros beetle with a forward-curving horn on a rotting log under a green moon. */
export function bg5() {
  const R = rng(21005);
  const elytra = smooth([[48, 96], [56, 78], [78, 68], [104, 68], [114, 76], [116, 96], [100, 104], [64, 104]]);
  const pronotum = smooth([[110, 74], [124, 70], [136, 76], [138, 92], [126, 100], [112, 98]]);
  const head = smooth([[134, 82], [146, 80], [152, 88], [148, 96], [136, 96]]);
  const horn = 'M146 84C154 76 158 62 156 46C164 56 166 72 154 90ZM156 46l4 -4 0 6zM124 72L128 58L132 72Z';
  const legs = [[126, 96, 12, 1], [104, 100, 2, 0], [74, 100, -10, -1]].flatMap(([x, y, dx, k]) => [taper([[x, y, 4], [x + dx * 0.6 + 6, y + 8, 2.8], [x + dx + 10, y + 16, 1.4]]), taper([[x - 3, y + 1, 3.4], [x - 4 + dx * 0.4, y + 9, 2.4], [x - 6 + dx * 0.6, y + 16, 1.2]])]).join('');
  const log = 'M6 120Q100 110 190 116V136Q100 132 6 138Z';
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(56, 30, 18, '#d8f0a0', 3),
      path(deadTree(186, 146, 110, 1.6), '#141c10'),
      bog(R, 134),
      path(log, '#2a3420'), `<ellipse cx="190" cy="126" rx="5" ry="10" fill="#3a4428" stroke="#141c10" stroke-width="1"/>`, `<ellipse cx="190" cy="126" rx="2.4" ry="5" fill="none" stroke="#141c10" stroke-width=".7"/>`,
      path('M20 124q20 -3 40 0M70 122q20 -2 40 0M120 124q20 -2 40 0', 'none', 'stroke="#141c10" stroke-width="1"'), path(shrooms(R, 6, 20, 170, 118, 1), '#3a4a24'),
      g('filter="url(#rim)"', [solid(legs), path(elytra, SIL), path(pronotum, SIL), path(head, SIL), path(horn, SIL)]),
      path('M82 68V104', 'none', 'stroke="#a8c870" stroke-width=".8" opacity=".6"'),
      eye(142, 88, 0.8, '#d8ff4a'),
      specks(R, 20, 0, 0, 200, 110, '#d8ff8a', 0.2, 0.7, 0.6),
    ],
  );
}

/** BG 6: a moss-draped rot troll wading shin-deep through a swamp with a gnarled club. */
export function bg6() {
  const R = rng(21006);
  const b = biped({ x: 92, ground: 144, h: 108, build: 1.55, stance: 1.0, armL: [-0.4, 1.4, -0.2, 2.8], armR: [1.2, 0.4, 1.4, -0.8] });
  const u = b.unit, hx = b.head[0] + u * 0.3, hy = b.head[1] + u * 0.6, [rx, ry] = b.hands.R;
  const head = smooth([[hx - u * 0.8, hy + u * 0.5], [hx - u * 0.9, hy - u * 0.4], [hx - u * 0.2, hy - u * 0.9], [hx + u * 0.7, hy - u * 0.6], [hx + u * 1.3, hy - u * 0.1], [hx + u * 1.5, hy + u * 0.3, 0], [hx + u * 0.9, hy + u * 0.6], [hx + u * 0.6, hy + u * 1.0]]);
  const brow = `M${r1(hx - u * 0.4)} ${r1(hy - u * 0.35)}h${r1(u * 1.4)}l${r1(-u * 0.3)} ${r1(-u * 0.3)}h${r1(-u * 1.0)}Z`;
  const club = taper([[rx, ry + 8, 4], [rx + 6, ry - 14, 8], [rx + 10, ry - 32, 11]]) + taper([[rx + 4, ry - 12, 2.4], [rx + 14, ry - 14, 0.6]]) + taper([[rx + 8, ry - 26, 2.4], [rx - 2, ry - 34, 0.6]]);
  const moss = [b.shoulderY, b.elbows.L[1], b.elbows.R[1]].flatMap((y, k) => { const x0 = k === 0 ? b.head[0] - u * 1.4 : k === 1 ? b.elbows.L[0] - u * 0.5 : b.elbows.R[0] - u * 0.5, w = k === 0 ? u * 2.8 : u * 1.0; return Array.from({ length: k === 0 ? 10 : 4 }, (_, i) => { const x = x0 + (i / (k === 0 ? 9 : 3)) * w; return taper([[x, y, 2], [x + between(R, -1, 1), y + between(R, 5, 10), 0.4]]); }); }).join('');
  const wy = 128;
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(160, 26, 14, '#e8f0b0', 3),
      path(deadTree(172, 124, 100, 1.6) + deadTree(14, 124, 70, 1.2), '#141c10'),
      g('filter="url(#rim)"', [`<g fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`, path(head, SIL), path(brow, SIL), solid(club), solid(moss), grip(rx, ry, -70, u * 0.6, SIL, '#000')]),
      path(`M${r1(hx + u * 0.6)} ${r1(hy + u * 0.6)}l1 -3 1 3M${r1(hx + u * 1.0)} ${r1(hy + u * 0.5)}l1 -3 1 3`, 'none', 'stroke="#e8e0c0" stroke-width=".6"'),
      eye(hx + u * 0.5, hy - u * 0.1, u * 0.12, '#d8ff4a'),
      bog(R, wy), ...[-1, 1].map((s) => `<ellipse cx="${r1(b.head[0] + s * u * 1.4)}" cy="${wy + 1}" rx="12" ry="2" fill="none" stroke="#a8c870" stroke-width=".8" opacity=".7"/>`).join(''),
      specks(R, 20, 0, 0, 200, 110, '#d8ff8a', 0.2, 0.7, 0.6),
    ],
  );
}

/** BG 7: a giant scorpion raising its stinger among the bones of a swamp graveyard. */
export function bg7() {
  const R = rng(21007);
  const body = smooth([[60, 104], [66, 94], [90, 90], [116, 92], [128, 100], [118, 108], [90, 110], [66, 110]]);
  const tail = taper([[64, 100, 10], [44, 92, 8], [36, 70, 7], [46, 48, 6], [66, 38, 5], [80, 44, 3]]) + 'M80 44C90 46 94 54 88 62C88 54 84 50 78 50Z';
  const claws = [-6, 6].map((dy, i) => taper([[124, 98 + dy * 0.3, 5], [142, 92 + dy, 4], [150, 82 + dy * 1.5, 4]]) + `M${148} ${82 + dy * 1.5}C160 ${72 + dy * 1.5} 172 ${76 + dy * 1.5} 176 ${84 + dy * 1.5}L162 ${86 + dy * 1.5}L172 ${92 + dy * 1.5}C164 ${98 + dy * 1.5} 152 ${96 + dy * 1.5} 148 ${90 + dy * 1.5}Z`).join('');
  const legs = [0, 1, 2, 3].flatMap((k) => [taper([[110 - k * 12, 104, 3], [114 - k * 12, 114, 2], [118 - k * 12, 124, 1]]), taper([[104 - k * 12, 106, 2.6], [96 - k * 12, 116, 1.8], [90 - k * 12, 124, 0.8]])]).join('');
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(150, 30, 18, '#d8f0a0', 3),
      path('M20 124V104l3 -3 3 3v20ZM14 108h18M180 124V100l3 -3 3 3v24ZM174 106h18', '#1e2614'),
      path('M-6 124H206V146H-6Z', '#141c10'), path('M40 126l10 -3 4 3M150 128q6 -4 12 0', 'none', 'stroke="#c8c0a0" stroke-width="1.4" opacity=".7"'),
      g('filter="url(#rim)"', [solid(legs), path(body, SIL), solid(tail), solid(claws)]),
      eye(124, 96, 0.8, '#d8ff4a'), eye(120, 95, 0.7, '#d8ff4a'),
      pool('st', 86, 52, 8, '#a8ff6a', 0.8),
      specks(R, 20, 0, 0, 200, 110, '#d8ff8a', 0.2, 0.7, 0.6),
    ],
  );
}

/** BG 8 and up: a colossal fungus-grown wurm rising over a drowned forest. */
export function bg8() {
  const R = rng(21008);
  const spine = 'M10 150C20 90 60 40 110 30C150 24 176 44 176 72';
  const head = smooth([[160, 66], [180, 62], [196, 76], [192, 96], [176, 100], [162, 90]]);
  const maw = 'M178 96L170 112L186 100Z';
  const bez = (p0, p1, p2, p3, t) => [0, 1].map((k) => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k]);
  let caps = '';
  [[[10, 150], [20, 90], [60, 40], [110, 30], [0.35, 0.55, 0.75, 0.92]], [[110, 30], [150, 24], [176, 44], [176, 72], [0.15, 0.4]]].forEach(([a, b1, c, d, ts]) => ts.forEach((t) => { const [x, y] = bez(a, b1, c, d, t), [x2, y2] = bez(a, b1, c, d, t + 0.01), dx = x2 - x, dy = y2 - y, n = Math.hypot(dx, dy), nx = dy / n, ny = -dx / n, cx = x + nx * 13, cy = y + ny * 13; caps += `M${r1(cx - 1)} ${r1(cy + 2)}v-6h2v6ZM${r1(cx - 6)} ${r1(cy - 4)}q6 -8 12 0Z`; }));
  return svg(
    [skyBG(), rimFilter('rim', '#d8f0a0', 0, -1), blur('soft', 1.4), blur('glow', 2)],
    [
      rect('url(#sky)'), pool('l', 110, 40, 80, '#c8e080', 0.4),
      g('', Array.from({ length: 12 }, (_, i) => path(deadTree(i * 18 + between(R, -3, 3), 134, between(R, 20, 34), 0.8), '#141c10'))),
      g('filter="url(#rim)"', [`<path d="${spine}" fill="none" stroke="${SIL}" stroke-width="30" stroke-linecap="round"/>`, path(head, SIL), path(maw, SIL), path(caps, SIL)]),
      path(caps, 'none', 'stroke="#a8d870" stroke-width=".5" opacity=".8"'),
      ...Array.from({ length: 12 }, () => circ(between(R, 30, 180), between(R, 20, 110), between(R, 0.8, 1.6), '#c8ff8a', 'opacity=".8"')).join(''),
      eye(182, 76, 1.4, '#d8ff4a'),
      bog(R, 134),
      specks(R, 20, 0, 0, 200, 110, '#d8ff8a', 0.2, 0.7, 0.6),
    ],
  );
}

/* ------------------------------------------------------------------ white-red */

/** WR 1: a young squire with a short sword and round shield before a battle banner. */
export function wr1() {
  const R = rng(22001);
  const b = biped({ x: 90, ground: 124, h: 48, build: 0.95, stance: 1.0, armL: [-0.4, 1.0, 0.2, 1.8], armR: [0.8, 0.4, 1.6, -0.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cap = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.1)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy + u * 0.1)}Z`;
  const shield = `M${r1(lx)} ${r1(ly)}m${r1(-u * 0.9)} 0a${r1(u * 0.9)} ${r1(u * 0.9)} 0 1 0 ${r1(u * 1.8)} 0a${r1(u * 0.9)} ${r1(u * 0.9)} 0 1 0 ${r1(-u * 1.8)} 0`;
  return svg(
    [skyWR(), rimFilter('rim', '#fff0c0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 70, 50, '#fff8d8', 0.9),
      ridge(R, 104, 3, 4, '#c88a5a', 'opacity=".6"'),
      path('M140 124V30', 'none', 'stroke="#3a2418" stroke-width="2"'), path('M141 32h26l-5 10 5 10h-26Z', '#c83a2a'), path(sparkle(152, 42, 3), '#ffe8a0'),
      path('M-6 124H206V146H-6Z', '#5a3a20'), grass(R, 120, 130, 30, '#3a2a14'),
      shadow(90, 125, 26),
      g('filter="url(#rim)"', [fig(b), path(cap, SIL), path(blade(rx, ry, -20, 16, 3), SIL), grip(rx, ry, -20, u * 0.5, SIL, '#000'), path(shield, SIL)]),
      `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r1(u * 0.35)}" fill="#e8c060"/>`,
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WR 2: a stocky, bearded dwarf warrior with a double axe in a mountain pass. */
export function wr2() {
  const R = rng(22002);
  const b = biped({ x: 96, ground: 128, h: 62, build: 1.9, stance: 1.0, armL: [-0.6, 0.9, -1.0, 1.4], armR: [0.9, -0.6, 1.4, -1.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const helm = `M${r1(hx - u * 0.75)} ${r1(hy + u * 0.1)}Q${r1(hx)} ${r1(hy - u * 1.3)} ${r1(hx + u * 0.75)} ${r1(hy + u * 0.1)}Z` + [-1, 1].map((s) => `M${r1(hx + s * u * 0.65)} ${r1(hy - u * 0.3)}q${r1(s * u * 0.9)} ${r1(-u * 0.2)} ${r1(s * u * 1.0)} ${r1(-u * 1.2)}q${r1(-s * u * 0.2)} ${r1(u * 0.7)} ${r1(-s * u * 0.8)} ${r1(u * 1.3)}Z`).join('');
  const beard = `M${r1(hx - u * 0.8)} ${r1(hy + u * 0.1)}Q${r1(hx - u * 1.0)} ${r1(hy + u * 1.6)} ${r1(hx - u * 0.4)} ${r1(hy + u * 2.6)}L${r1(hx)} ${r1(hy + u * 3.2)}L${r1(hx + u * 0.4)} ${r1(hy + u * 2.6)}Q${r1(hx + u * 1.0)} ${r1(hy + u * 1.6)} ${r1(hx + u * 0.8)} ${r1(hy + u * 0.1)}Z`;
  const ax = rx + 2, ay = ry - 24;
  const axe = `M${r1(ax)} ${r1(ay)}c-12 -4 -14 8 -9 14c2 -4 6 -5 9 -5ZM${r1(ax)} ${r1(ay)}c12 -4 14 8 9 14c-2 -4 -6 -5 -9 -5Z`;
  return svg(
    [skyWR(), rimFilter('rim', '#fff0c0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 60, 60, '#fff8d8', 0.9),
      path('M-6 146V20L30 30L50 80L60 126H-6ZM206 146V10L170 26L150 80L140 126H206Z', '#5a3a2a'), path('M40 60l10 4M160 50l-10 6M24 90l12 2M170 96l-10 2', 'none', 'stroke="#3a2418" stroke-width="1.4"'),
      path('M-6 126H206V146H-6Z', '#4a2e1c'),
      shadow(96, 127, 30),
      g('filter="url(#rim)"', [fig(b), path(helm, SIL), path(beard, SIL), stroke(`M${r1(rx - 1)} ${r1(ry + 16)}L${r1(ax)} ${r1(ay - 4)}`, 2.4), path(axe, SIL), grip(rx, ry, -88, u * 0.6, SIL, '#000'), grip(lx, ly, 120, u * 0.6, SIL, '#000')]),
      path(beard, '#3a2418', 'stroke="#ffe0a0" stroke-width=".7"'),
      path(`M${r1(hx - u * 0.3)} ${r1(hy + u * 1.2)}l${r1(u * 0.15)} ${r1(u * 1.2)}M${r1(hx + u * 0.3)} ${r1(hy + u * 1.2)}l${r1(-u * 0.15)} ${r1(u * 1.2)}`, 'none', 'stroke="#c8a070" stroke-width=".8"'),
      eye(hx - u * 0.25, hy - u * 0.05, u * 0.12, '#ffe8a0'), eye(hx + u * 0.25, hy - u * 0.05, u * 0.12, '#ffe8a0', -1),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WR 3: a bull-headed minotaur warrior hefting a war hammer in an arena. */
export function wr3() {
  const R = rng(22003);
  const b = biped({ x: 96, ground: 128, h: 78, build: 1.5, stance: 1.2, armL: [-0.6, 1.2, -0.6, 2.2], armR: [0.8, -0.8, 1.2, -2.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const head = smooth([[hx - u * 0.6, hy - u * 0.6], [hx + u * 0.6, hy - u * 0.6], [hx + u * 0.7, hy + u * 0.4], [hx + u * 0.4, hy + u * 1.1], [hx - u * 0.4, hy + u * 1.1], [hx - u * 0.7, hy + u * 0.4]]);
  const bullHorns = [-1, 1].map((s) => `M${r1(hx + s * u * 0.5)} ${r1(hy - u * 0.3)}C${r1(hx + s * u * 1.8)} ${r1(hy - u * 0.4)} ${r1(hx + s * u * 2.2)} ${r1(hy - u * 1.2)} ${r1(hx + s * u * 1.8)} ${r1(hy - u * 1.8)}C${r1(hx + s * u * 1.6)} ${r1(hy - u * 1.0)} ${r1(hx + s * u * 1.2)} ${r1(hy - u * 0.8)} ${r1(hx + s * u * 0.5)} ${r1(hy + u * 0.1)}Z`).join('');
  const ears = [-1, 1].map((s) => `M${r1(hx + s * u * 0.6)} ${r1(hy)}l${r1(s * u * 0.8)} ${r1(-u * 0.1)}l${r1(-s * u * 0.6)} ${r1(u * 0.4)}Z`).join('');
  const ht = ry - 30;
  const hammer = `M${r1(rx - 9)} ${r1(ht - 6)}h18v10h-18Z`;
  return svg(
    [skyWR(), rimFilter('rim', '#fff0c0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 80, 70, '#fff8d8', 0.8),
      path('M-6 128V70Q100 50 206 70V128Z', '#7a4a34', 'opacity=".55"'), path(Array.from({ length: 11 }, (_, i) => `M${i * 20} 128V${r1(72 - Math.sin((i / 10) * Math.PI) * 14)}h8V128`).join(''), 'none', 'stroke="#5a3424" stroke-width="2"'),
      path('M-6 128H206V146H-6Z', '#8a5a34'),
      shadow(96, 129, 34),
      g('filter="url(#rim)"', [fig(b), path(head, SIL), path(bullHorns, SIL), path(ears, SIL), stroke(`M${r1(rx)} ${r1(ry + 16)}V${r1(ht)}`, 2.4), path(hammer, SIL), grip(rx, ry, -90, u * 0.55, SIL, '#000')]),
      path(`M${r1(hx - u * 0.3)} ${r1(hy + u * 0.8)}a${r1(u * 0.3)} ${r1(u * 0.2)} 0 1 0 ${r1(u * 0.6)} 0`, 'none', 'stroke="#e8c060" stroke-width="1"'),
      eye(hx - u * 0.3, hy, u * 0.12, '#ff6a3a'), eye(hx + u * 0.3, hy, u * 0.12, '#ff6a3a', -1),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WR 4: a crested gladiator champion with two swords in a sunlit arena. */
export function wr4() {
  const R = rng(22004);
  const b = biped({ x: 100, ground: 128, h: 82, build: 1.25, stance: 1.4, armL: [0.8, 0.4, 1.6, -0.4], armR: [0.8, 0.4, 1.6, -0.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.65)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.65)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`;
  const crest = `M${r1(hx - u * 1.4)} ${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 2.6)} ${r1(hx + u * 1.4)} ${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 1.6)} ${r1(hx - u * 1.4)} ${r1(hy - u * 0.4)}Z`;
  const cape = smooth([[hx - u * 1.1, b.shoulderY], [hx - u * 2.2, b.hipY + u * 1.4], [hx - u * 1.6, b.hipY + u * 2.6, 0], [hx - u * 0.6, b.waistY]]);
  return svg(
    [skyWR(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 60, 80, '#fff8d8', 0.8),
      path('M-6 128V74Q100 54 206 74V128Z', '#7a4a34', 'opacity=".55"'),
      path('M-6 128H206V146H-6Z', '#8a5a34'),
      shadow(100, 129, 40),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(helm, SIL), path(crest, SIL), path(blade(lx, ly, -150, 34, 3.6), SIL), path(blade(rx, ry, -30, 34, 3.6), SIL), grip(lx, ly, -150, u * 0.5, SIL, '#000'), grip(rx, ry, -30, u * 0.5, SIL, '#000')]),
      path(crest, '#c83a2a', 'opacity=".85"'),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#ffe8a0" stroke-width="1.2"'),
      specks(R, 14, 0, 0, 200, 100, '#fff0c0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WR 5: a horned warlord raising a flaming sword on a hill of banners. */
export function wr5() {
  const R = rng(22005);
  const b = biped({ x: 100, ground: 120, h: 86, build: 1.35, stance: 1.2, armL: [-0.5, 1.2, -0.6, 2.2], armR: [0.6, -0.8, 0.6, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.65)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.65)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z` + horns(b, 0.9);
  const cape = smooth([[hx - u * 1.1, b.shoulderY], [hx - u * 3.2, b.hipY + u * 0.8], [hx - u * 3.6, b.hipY + u * 2.4, 0], [hx - u * 2.2, b.hipY + u * 1.8], [hx - u * 0.6, b.waistY]]);
  const banners = [[30, 118, -6], [56, 114, 4], [150, 114, -4], [176, 118, 6]].map(([x, y, lean]) => `M${x} ${y}L${x + lean} ${y - 40}`).join('');
  const flags = [[30, 118, -6], [56, 114, 4], [150, 114, -4], [176, 118, 6]].map(([x, y, lean]) => `M${x + lean} ${y - 40}h14l-4 5 4 5h-14Z`).join('');
  return svg(
    [skyWR(), fireGrad(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 40, 80, '#fff8d8', 0.7),
      path(smooth([[-10, 146], [10, 122], [60, 112], [140, 112], [190, 122], [210, 146]]), '#4a2e1c'),
      stroke(banners, 1.6, '#3a2418'), path(flags, '#c83a2a'),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(helm, SIL), path(blade(rx, ry, -88, 44, 4.5), SIL), stroke(`M${r1(rx - 6)} ${r1(ry - 3)}H${r1(rx + 6)}`, 2.2), grip(rx, ry, -88, u * 0.6, SIL, '#000')]),
      path(Array.from({ length: 6 }, (_, i) => flame(rx + between(R, -2, 2), ry - 8 - i * 7, 5, 12, between(R, -2, 2))).join(''), 'url(#fire)', 'opacity=".9"'),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#ffe8a0" stroke-width="1.2"'),
      specks(R, 20, 0, 0, 200, 110, '#ffd090', 0.3, 0.8, 0.8),
    ],
  );
}

/** WR 6: a fire-winged angel diving head-first with a flaming sword at a battlefield army. */
export function wr6() {
  const R = rng(22006);
  const b = biped({ x: 0, ground: 40, h: 62, build: 1.1, stance: 0.3, armL: [0.2, -1.1, -0.95, -2.3], armR: [0.2, -1.1, -0.95, -2.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, mx = (lx + rx) / 2, my = Math.min(ly, ry);
  let army = '';
  for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const x = i * 13 + r * 6 + between(R, -2, 2), y = 146 - r * 8; army += `M${r1(x)} ${y}v-11h5v11ZM${r1(x + 2.5)} ${r1(y - 13.5)}a2.6 2.6 0 1 0 .01 0ZM${r1(x + 6)} ${r1(y - 22)}v22`; }
  const flags = [24, 90, 160].map((x) => `M${x + 6} 116l9 2-9 4Z`).join('') + [24, 90, 160].map((x) => `M${x + 6} 116v14`).join('');
  return svg(
    [skyWR(), fireGrad(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 50, 90, '#fff8d8', 0.6),
      path(cloud(40, 30, 30) + cloud(170, 26, 30), '#ffe8d0', 'opacity=".6"'),
      path('M-6 138H206V146H-6Z', '#4a2e1c'), path(army, '#3a2418', 'stroke="#3a2418" stroke-width=".8"'), path(flags, '#c83a2a', 'stroke="#3a2418" stroke-width=".8"'),
      `<g transform="translate(96 58) rotate(160)">`,
      path(spreadWing(-u * 0.5, b.shoulderY + u * 0.2, 58, -44, -1, 7), 'url(#fire)', 'opacity=".92"'), path(spreadWing(u * 0.5, b.shoulderY + u * 0.2, 58, -44, 1, 7), 'url(#fire)', 'opacity=".92"'),
      g('filter="url(#rim)"', [fig(b), path(blade(mx, my - 4, -90, 44, 4.6), SIL), stroke(`M${r1(mx - 7)} ${r1(my - 4)}H${r1(mx + 7)}`, 2.4), grip(mx, my, -90, u * 0.6, SIL, '#000')]),
      path(Array.from({ length: 4 }, (_, i) => flame(mx, my - 12 - i * 8, 4.6, 12, 0)).join(''), 'url(#fire)'),
      '</g>',
      path('M50 16l24 34M78 10l16 30M140 8l-10 28', 'none', 'stroke="#ffd090" stroke-width=".8" opacity=".6"'),
      specks(R, 30, 0, 0, 200, 140, '#ffd090', 0.3, 0.9, 0.8),
    ],
  );
}

/** WR 7: a golden sun dragon roaring from the tower of a bannered fortress. */
export function wr7() {
  const R = rng(22007);
  const body = taper([[86, 100, 14], [100, 82, 16], [116, 66, 12], [126, 50, 9]]);
  const head = smooth([[122, 46], [132, 38], [146, 40], [160, 46, 0], [148, 48], [158, 56, 0], [142, 56], [128, 54]]);
  const legs = taper([[96, 96, 8], [100, 110, 5], [106, 112, 3]]) + taper([[112, 74, 6], [120, 84, 4], [126, 84, 2]]);
  const tail = taper([[86, 102, 10], [64, 108, 6], [46, 100, 3], [40, 90, 1]]);
  const fort = 'M60 146V112H74V104H80V112H92V104H98V112H110V146ZM150 146V96H156V90H162V96H168V146Z';
  const WF = membraneWing(98, 78, 64, 38, -1), WN = membraneWing(108, 74, 80, 48, -1);
  return svg(
    [skyWR(), fireGrad(), rimFilter('rim', '#fff0c0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 40, 60, '#fff8d8', 0.95), circ(150, 40, 14, '#fffbe8'),
      path('M-6 146V130H206V146Z', '#4a2e1c'), path(fort, '#3a2418'), path('M159 90V72l12 4 -12 4', '#c83a2a', 'stroke="#3a2418" stroke-width="1"'),
      g('filter="url(#rim)"', [path(WF.skin, SIL), path(tail, SIL), path(body, SIL), solid(legs), path(head, SIL), path('M130 40l-6 -12 10 8zM136 38l-2 -12 6 10z', SIL), path(WN.skin, SIL)]),
      stroke(WN.bones + WF.bones, 0.6, '#ffe0a0', 'opacity=".6"'),
      path('M158 52C170 48 186 44 200 36C194 48 196 54 204 60C190 60 176 60 160 56Z', 'url(#fire)', 'opacity=".9"'),
      eye(140, 44, 1, '#fff04a'),
      specks(R, 20, 0, 0, 200, 110, '#ffd090', 0.3, 0.8, 0.8),
    ],
  );
}

/** WR 8 and up: a colossal armored fire titan raising a sun-shield over a marching army. */
export function wr8() {
  const R = rng(22008);
  const b = biped({ x: 100, ground: 134, h: 108, build: 1.5, stance: 1.1, armL: [1.2, -0.4, 2.0, -1.0], armR: [0.8, 1.2, 1.2, 2.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.65)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.65)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`;
  const sr = u * 1.8;
  let army = '';
  for (let i = 0; i < 40; i++) { const x = i * 5.2, h = between(R, 4, 6); army += `M${r1(x)} 146V${r1(146 - h)}h2V146ZM${r1(x + 2.6)} ${r1(146 - h - 4)}v${r1(h + 4)}`; }
  let back = '';
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, x = hx + Math.cos(a) * u * 2.2, y = b.shoulderY + Math.sin(a) * u * 1.2; back += flame(x, y + 4, 8, 16 + (i % 2) * 8, Math.cos(a) * 4); }
  return svg(
    [skyWR(), fireGrad(), rimFilter('rim', '#fff0c0', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', lx, ly, 60, '#fff8d8', 0.8),
      path(back, 'url(#fire)'),
      g('filter="url(#rim)"', [fig(b), path(helm, SIL), path(blade(rx, ry, 92, 44, 5), SIL), grip(rx, ry, 92, u * 0.6, SIL, '#000')]),
      `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r1(sr)}" fill="#ffe08a" stroke="${SIL}" stroke-width="2"/>`, path(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(lx + Math.cos(a) * sr * 0.4)} ${r1(ly + Math.sin(a) * sr * 0.4)}L${r1(lx + Math.cos(a) * sr * 0.85)} ${r1(ly + Math.sin(a) * sr * 0.85)}`; }).join(''), 'none', 'stroke="#c8781a" stroke-width="1.4"'),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#ffe8a0" stroke-width="1.4"'),
      path('M-6 140H206V146H-6Z', '#4a2e1c'), path(army, '#2a1a10', 'stroke="#2a1a10" stroke-width=".5"'),
      specks(R, 20, 0, 0, 200, 120, '#ffd090', 0.3, 0.8, 0.8),
    ],
  );
}
