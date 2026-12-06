// Three-color creatures, part 3: blue-black-red, blue-black-green and blue-red-green.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, grass, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, membraneWing, fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const noHead = (b) => `<g fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const skyGrixis = () => lin('sky', [[0, '#08040e'], [0.55, '#3a1438'], [1, '#a8382a']]);
const skySultai = () => lin('sky', [[0, '#061410'], [0.55, '#1e4a3a'], [1, '#8ab07a']]);
const skyTemur = () => lin('sky', [[0, '#2a4a7a'], [0.55, '#a8c8e0'], [1, '#ffd8b0']]);
const hoodOf = (b, peak = 1.3) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.95, hy + u * 1.0], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.4, hy - u * peak, 0], [hx + u * 0.6, hy - u * 0.9], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]); };
const skull = (x, y, s) => `M${r1(x - 4 * s)} ${r1(y + 2 * s)}a${r1(4 * s)} ${r1(4.2 * s)} 0 1 1 ${r1(8 * s)} 0v${r1(3 * s)}h${r1(-8 * s)}Z`;
const graves = (R, y) => Array.from({ length: 7 }, (_, i) => { const x = 8 + i * 30 + between(R, -4, 4), h = between(R, 8, 14); return i % 2 ? `M${r1(x)} ${y}V${r1(y - h + 4)}a4 4 0 0 1 8 0V${y}Z` : `M${r1(x + 3)} ${y}V${r1(y - h)}h2V${y}ZM${r1(x)} ${r1(y - h + 3)}h8v2h-8Z`; }).join('');
const snow = (R, n) => Array.from({ length: n }, () => `<circle cx="${r1(between(R, 0, 200))}" cy="${r1(between(R, 0, 140))}" r="${r1(between(R, 0.4, 1.2))}" fill="#ffffff" opacity="${r1(between(R, 0.4, 0.9))}"/>`).join('');
const frostBreath = (x, y, dx, dy) => `M${x} ${y}C${x + dx * 0.3} ${y + dy * 0.2 - 6} ${x + dx * 0.7} ${y + dy * 0.6 - 10} ${x + dx} ${y + dy - 8}C${x + dx + 4} ${y + dy + 4} ${x + dx - 2} ${y + dy + 10} ${x + dx * 0.9} ${y + dy + 14}C${x + dx * 0.6} ${y + dy * 0.6 + 8} ${x + dx * 0.3} ${y + dy * 0.2 + 6} ${x} ${y + 4}Z`;

const caged = (x, y, s) => { const sk = `M${r1(x - 4 * s)} ${r1(y + 1 * s)}a${r1(4 * s)} ${r1(4.4 * s)} 0 1 1 ${r1(8 * s)} 0v${r1(2 * s)}l${r1(-1 * s)} ${r1(2 * s)}h${r1(-6 * s)}l${r1(-1 * s)} ${r1(-2 * s)}Z`; const holes = `<circle cx="${r1(x - 1.7 * s)}" cy="${r1(y + 0.6 * s)}" r="${r1(1.2 * s)}"/><circle cx="${r1(x + 1.7 * s)}" cy="${r1(y + 0.6 * s)}" r="${r1(1.2 * s)}"/><path d="M${r1(x)} ${r1(y + 2.2 * s)}l${r1(-0.7 * s)} ${r1(1.2 * s)}h${r1(1.4 * s)}Z"/>`; const teeth = `M${r1(x - 2.4 * s)} ${r1(y + 3.6 * s)}v${r1(1.2 * s)}M${r1(x - 0.8 * s)} ${r1(y + 3.6 * s)}v${r1(1.2 * s)}M${r1(x + 0.8 * s)} ${r1(y + 3.6 * s)}v${r1(1.2 * s)}M${r1(x + 2.4 * s)} ${r1(y + 3.6 * s)}v${r1(1.2 * s)}`; const cage = `M${r1(x - 6 * s)} ${r1(y + 7 * s)}h${r1(12 * s)}M${r1(x - 5.5 * s)} ${r1(y + 7 * s)}Q${r1(x - 7 * s)} ${r1(y - 2 * s)} ${r1(x)} ${r1(y - 6 * s)}Q${r1(x + 7 * s)} ${r1(y - 2 * s)} ${r1(x + 5.5 * s)} ${r1(y + 7 * s)}M${r1(x)} ${r1(y - 6 * s)}v${r1(13 * s)}`; return { sk, holes, teeth, cage }; };

/* ------------------------------------------------------------------ blue-black-red */

/** UBR 2: a hooded necromancer's apprentice holding up a caged skull lantern in a graveyard. */
export function ubr2() {
  const R = rng(35002);
  const b = biped({ x: 90, ground: 124, h: 54, build: 0.9, robe: 0.7, armL: [-0.4, 1.1, -0.6, 2.1], armR: [0.8, 0.0, 1.6, -0.5] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const cowl = smooth([[hx - u * 0.95, hy + u * 1.1], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.1, hy - u * 1.7, 0], [hx + u * 0.7, hy - u * 0.8], [hx + u * 1.05, hy], [hx + u * 0.9, hy + u * 1.1]]);
  const sleeve = smooth([[b.elbows.R[0] - u * 0.3, b.elbows.R[1] - u * 0.4], [rx - u * 0.2, ry - u * 0.5], [rx + u * 0.2, ry + u * 1.0, 0], [b.elbows.R[0] + u * 0.4, b.elbows.R[1] + u * 0.6]]);
  const lx = rx + 2, ly = ry + 14;
  const L = caged(lx, ly, 1.3);
  return svg(
    [skyGrixis(), rimFilter('rim', '#d8a8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(156, 30, 12, '#e8c8d8', 3),
      path(graves(R, 126), '#1e0e1e'),
      path('M-6 124H206V146H-6Z', '#140814'),
      pool('lan', lx, ly, 30, '#c88aff', 0.65),
      shadow(90, 125, 26),
      g('filter="url(#rim)"', [fig(b), path(cowl + sleeve, SIL), stroke(`M${r1(rx)} ${r1(ry)}L${r1(lx)} ${r1(ly - 8)}`, 0.8)]),
      path(L.sk, '#e8d8c8'), `<g fill="#6a2a8a">${L.holes}</g>`, path(L.teeth, 'none', 'stroke="#6a2a8a" stroke-width=".5"'), stroke(L.cage, 0.9, SIL),
      eye(hx - u * 0.2, hy + u * 0.1, u * 0.1, '#ff6a6a'), eye(hx + u * 0.2, hy + u * 0.1, u * 0.1, '#ff6a6a', -1),
      specks(R, 20, 0, 0, 200, 110, '#d8a8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** UBR 3: a long-clawed ghoul crouched on top of a crypt under a red moon. */
export function ubr3() {
  const R = rng(35003);
  const gy = 86;
  const b = biped({ x: 100, ground: gy + 22, h: 52, build: 0.85, armL: [0.9, 0.9, 1.3, 2.1], armR: [0.9, 0.9, 1.3, 2.1] });
  const u = b.unit, [hx, hy] = b.head;
  const legs = [-1, 1].map((s) => taper([[hx + s * u * 0.35, b.hipY, u * 0.6], [hx + s * u * 1.6, b.hipY - u * 0.6, u * 0.45], [hx + s * u * 1.2, gy, u * 0.32]]) + `M${r1(hx + s * u * 0.8)} ${gy}h${r1(s * u * 1.2)}l${r1(-s * 1)} -2h${r1(-s * u * 0.9)}Z`).join('');
  const claws = [b.hands.L, b.hands.R].map(([x, y], s) => [-1, 0, 1].map((k) => `M${r1(x)} ${r1(y)}q${r1((s ? 1 : -1) * 3)} ${r1(4)} ${r1((s ? 1 : -1) * (2 + k * 2))} ${r1(8)}`).join('')).join('');
  const crypt = 'M50 146V86H150V146ZM44 86L100 58L156 86ZM86 146V112a14 14 0 0 1 28 0V146Z';
  return svg(
    [skyGrixis(), rimFilter('rim', '#ffb0a0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(100, 36, 26, '#c83a3a', 3),
      path(crypt, '#1e0e1e', 'fill-rule="evenodd"'), path('M88 146V114a12 12 0 0 1 24 0V146Z', '#4a1a2a'),
      path(graves(R, 146), '#140814'),
      g('filter="url(#rim)"', [`<clipPath id="crc"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 10 + u * 0.3)}"/></clipPath><g clip-path="url(#crc)">${noHead(b)}</g>`, path(legs, SIL), path(smooth([[hx - u * 0.55, hy + u * 0.6], [hx - u * 0.6, hy - u * 0.4], [hx, hy - u * 0.8], [hx + u * 0.6, hy - u * 0.4], [hx + u * 0.55, hy + u * 0.6], [hx, hy + u * 1.1]]), SIL), stroke(claws, 1.2), path([-1, 1].map((s) => `M${r1(hx + s * u * 0.5)} ${r1(hy - u * 0.2)}l${r1(s * u * 1.1)} ${r1(-u * 0.6)}l${r1(-s * u * 0.7)} ${r1(u * 0.8)}Z`).join(''), SIL)]),
      eye(hx - u * 0.22, hy, u * 0.13, '#ffe04a'), eye(hx + u * 0.22, hy, u * 0.13, '#ffe04a', -1),
      specks(R, 20, 0, 0, 200, 110, '#ffb0a0', 0.2, 0.7, 0.7),
    ],
  );
}

/** UBR 4: a crowned lich sorcerer with a staff crackling purple fire over a graveyard. */
export function ubr4() {
  const R = rng(35004);
  const b = biped({ x: 96, ground: 128, h: 76, build: 0.9, robe: 1, armL: [0.8, 0.0, 1.6, -0.6], armR: [0.5, 0.8, 0.9, 1.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const crown = `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.5)}l${r1(u * 0.15)} ${r1(-u * 0.9)}l${r1(u * 0.3)} ${r1(u * 0.5)}l${r1(u * 0.15)} ${r1(-u * 0.9)}l${r1(u * 0.15)} ${r1(u * 0.9)}l${r1(u * 0.3)} ${r1(-u * 0.5)}l${r1(u * 0.15)} ${r1(u * 0.9)}Z`;
  const top = ry - 56;
  const fingers = [-1, 0, 1, 2].map((k) => `M${r1(lx)} ${r1(ly)}l${r1(-3 - k * 0.4)} ${r1(-1 + k * 1.4)}`).join('');
  return svg(
    [skyGrixis(), fireGrad(), lin('vio', [[0, '#ffffff'], [0.4, '#d88aff'], [1, '#6a1aa8']]), rimFilter('rim', '#d8a8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(40, 30, 10, '#e8c8d8', 2),
      path(graves(R, 130), '#1e0e1e'), path('M-6 128H206V146H-6Z', '#140814'),
      pool('st', rx, top, 30, '#c88aff', 0.7), pool('hand', lx - 6, ly, 20, '#ff6a3a', 0.6),
      g('filter="url(#rim)"', [fig(b), path(crown, SIL), stroke(`M${r1(rx)} ${r1(ry + 40)}V${r1(top)}`, 1.8), path(skull(rx, top - 4, 1.2), SIL), grip(rx, ry, -90, u * 0.5, SIL, '#000'), stroke(fingers, 1)]),
      path(flame(rx, top - 8, 7, 18, 1) + flame(rx - 3, top - 6, 4, 12, -2), 'url(#vio)'), path(flame(lx - 6, ly + 2, 6, 14, -2), 'url(#fire)'),
      path(`M${r1(hx - u * 0.3)} ${r1(hy + u * 0.2)}h${r1(u * 0.6)}`, 'none', 'stroke="#e8d8c8" stroke-width=".6"'),
      eye(hx - u * 0.2, hy - u * 0.05, u * 0.12, '#d88aff'), eye(hx + u * 0.2, hy - u * 0.05, u * 0.12, '#d88aff', -1),
      specks(R, 24, 0, 0, 200, 120, '#d8a8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** UBR 5: a skeletal sea serpent rising from a blood-red sea, open-jawed skull and curved ribs. */
export function ubr5() {
  const R = rng(35005);
  const spine = [[40, 122, 6], [54, 98, 7], [76, 88, 7], [100, 100, 6.5], [120, 84, 6], [132, 62, 5], [146, 48, 4.5]];
  const sp = taper(spine.map(([x, y, w]) => [x, y, w * 0.6]));
  let ribs = '';
  for (let i = 1; i < spine.length - 1; i++) { const [x0, y0] = spine[i], [x1, y1] = spine[i + 1]; for (let k = 0; k < 3; k++) { const t = k / 3, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, len = 12 - i * 1.2; ribs += `M${r1(x)} ${r1(y)}q${r1(-len * 0.5)} ${r1(len * 0.3)} ${r1(-len * 0.3)} ${r1(len)}M${r1(x)} ${r1(y)}q${r1(len * 0.5)} ${r1(len * 0.3)} ${r1(len * 0.3)} ${r1(len)}`; } }
  const upper = 'M140 44L150 34L168 32L186 38L190 44L170 44L152 48Z';
  const lower = 'M150 52L170 50L186 58L184 62L166 58L148 58Z';
  const teeth = 'M172 44l1.4 3 1.4 -3M178 44l1.4 3 1.4 -3M184 44l1.2 2.4 1.2 -2.4M170 52l1.4 -3 1.4 3M176 53l1.4 -3 1.4 3';
  return svg(
    [lin('sky', [[0, '#0a0410'], [0.55, '#3a1020'], [1, '#6a2028']]), rimFilter('rim', '#ffb0a0', 0.4, -0.9), blur('soft', 1.4), blur('glow', 2)],
    [
      rect('url(#sky)'), path(cloud(60, 16, 44) + cloud(170, 12, 40), '#1e0a18'),
      stroke('M110 4L104 22L112 24L100 46', 2.4, '#ffb0c0', 'opacity=".5" filter="url(#glow)"'), stroke('M110 4L104 22L112 24L100 46', 0.8, '#ffffff'),
      g('filter="url(#rim)"', [path(sp, SIL), stroke(ribs, 1.6), path(upper + lower, SIL)]),
      stroke(ribs, 0.5, '#e8d8c8', 'opacity=".7"'), path(upper + lower, 'none', 'stroke="#e8d8c8" stroke-width=".5" opacity=".6"'), path(teeth, 'none', 'stroke="#e8d8c8" stroke-width=".6"'),
      `<circle cx="162" cy="38" r="2.6" fill="#140814"/><circle cx="162" cy="38" r="1.2" fill="#ff4a3a"/>`,
      path('M-6 112H206V146H-6Z', '#4a0a10'),
      ...[[40, 113, 10], [100, 113, 12], [52, 113, 6]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="2.4" fill="none" stroke="#ff8a7a" stroke-width=".8" opacity=".8"/>`).join(''),
      `<path d="${Array.from({ length: 10 }, () => `M${r1(between(R, 0, 190))} ${r1(between(R, 118, 142))}h${r1(between(R, 10, 30))}`).join('')}" stroke="#ff6a5a" stroke-width=".6" opacity=".5"/>`,
      specks(R, 20, 0, 0, 200, 110, '#ffb0a0', 0.2, 0.7, 0.7),
    ],
  );
}

/** UBR 6: a horned demon sorcerer holding fire in one hand and lightning in the other. */
export function ubr6() {
  const R = rng(35006);
  const b = biped({ x: 100, ground: 132, h: 96, build: 1.4, stance: 1.2, armL: [1.0, 0.2, 2.0, -0.6], armR: [1.0, 0.2, 2.0, -0.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const robe = smooth([[hx - u * 1.1, b.waistY], [hx - u * 2.0, b.ground - u * 0.2], [hx + u * 2.0, b.ground - u * 0.2], [hx + u * 1.1, b.waistY]]);
  let zap = `M${r1(rx)} ${r1(ry)}`;
  for (let i = 1; i < 7; i++) zap += `L${r1(rx + i * 4 + between(R, -3, 3))} ${r1(ry - i * 5 + between(R, -3, 3))}`;
  return svg(
    [skyGrixis(), fireGrad(), rimFilter('rim', '#ffb0a0', 0, -1), blur('soft', 1.4), blur('glow', 2.4)],
    [
      rect('url(#sky)'), pool('l', 100, 60, 90, '#a83a6a', 0.45),
      path('M-6 132H206V146H-6Z', '#140814'), path(graves(R, 134), '#1e0e1e'),
      pool('fl', lx, ly, 26, '#ff6a2a', 0.8), pool('zl', rx, ry, 26, '#8ac8ff', 0.8),
      g('filter="url(#rim)"', [fig(b), path(robe, SIL), path(horns(b, 1.3), SIL)]),
      path(flame(lx, ly - 2, 10, 24, -2) + flame(lx + 3, ly - 2, 5, 14, 1), 'url(#fire)'),
      stroke(zap, 3.6, '#8ac8ff', 'opacity=".5" filter="url(#glow)"'), stroke(zap, 1.3, '#f4faff'),
      eye(hx - u * 0.22, hy, u * 0.12, '#ffe04a'), eye(hx + u * 0.22, hy, u * 0.12, '#ffe04a', -1),
      specks(R, 24, 0, 0, 200, 120, '#ffb0a0', 0.2, 0.7, 0.7),
    ],
  );
}

/** UBR 7: a bone dragon gripping the broken battlements of a ruined tower against a burning sky. */
export function ubr7() {
  const R = rng(35007);
  const tx = 80, ty = 96;
  const body = taper([[tx - 4, ty - 8, 12], [tx + 12, ty - 24, 15], [tx + 28, ty - 42, 11], [tx + 38, ty - 56, 8]]);
  const head = 'M114 38L124 30L138 32L154 38L142 41L152 46L136 48L120 46Z';
  const hind = [-1, 1].map((s) => taper([[tx + s * 6, ty - 10, 8], [tx + s * 10, ty - 2, 5], [tx + s * 6, ty, 3.4]]) + `M${r1(tx + s * 6 - 4)} ${ty}l2 4M${r1(tx + s * 6)} ${ty}l1 4M${r1(tx + s * 6 + 4)} ${ty}l0 4`).join('');
  const fore = taper([[tx + 26, ty - 36, 5], [tx + 36, ty - 26, 3.4], [tx + 40, ty - 28, 2]]);
  const tail = taper([[tx - 6, ty - 6, 9], [tx - 26, ty + 4, 5], [tx - 42, ty - 4, 3], [tx - 50, ty - 18, 1]]);
  let vert = '';
  for (let i = 0; i < 8; i++) { const t = i / 7, x = tx - 6 - t * 44, y = ty - 6 + Math.sin(t * Math.PI) * 10 - t * 12; vert += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(3.4 - t * 2)}"/>`; }
  const W = membraneWing(tx + 20, ty - 34, 78, 46, -1);
  let holes = '';
  for (let i = 0; i < 5; i++) holes += `<ellipse cx="${r1(between(R, 40, 90))}" cy="${r1(between(R, 20, 60))}" rx="${r1(between(R, 2, 4))}" ry="${r1(between(R, 1.4, 2.6))}"/>`;
  const tower = `M${tx - 18} 146V${ty + 4}H${tx - 14}V${ty - 2}H${tx - 8}V${ty + 4}H${tx - 2}V${ty - 4}H${tx + 4}V${ty + 4}H${tx + 10}V${ty}L${tx + 14} ${ty + 6}L${tx + 18} ${ty + 10}V146Z`;
  let spines = '';
  for (let i = 0; i < 6; i++) { const t = i / 5, x = tx - 2 + t * 40, y = ty - 12 - t * 46; spines += `M${r1(x - 2)} ${r1(y - 4)}l2 -5 2 5`; }
  return svg(
    [skyGrixis(), fireGrad(), rimFilter('rim', '#ffb0a0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('f', 150, 120, 80, '#ff6a2a', 0.6),
      path(flames(R, 12, 110, 206, 146, 10, 28, 6, 10), 'url(#fire)', 'opacity=".8"'),
      path(tower, '#1e0e1e'),
      `<mask id="wh"><rect x="0" y="0" width="200" height="140" fill="white"/><g fill="black">${holes}</g></mask>`,
      g('filter="url(#rim)"', [`<g mask="url(#wh)">${path(W.skin, SIL)}</g>`, path(tail, SIL), `<g fill="${SIL}">${vert}</g>`, path(body, SIL), path(hind + fore, SIL), path(head, SIL), path(spines, SIL), path('M124 32l-8 -10 12 6zM130 31l-4 -10 8 8z', SIL)]),
      stroke(W.bones, 0.9, '#e8d8c8', 'opacity=".7"'), stroke(Array.from({ length: 6 }, (_, i) => `M${tx + 4 + i * 4} ${ty - 16 - i * 5}q6 4 3 10`).join(''), 0.9, '#e8d8c8', 'opacity=".75"'),
      `<circle cx="132" cy="36" r="2.4" fill="#140814"/><circle cx="132" cy="36" r="1.1" fill="#ff4a3a"/>`,
      specks(R, 24, 0, 0, 200, 120, '#ffb050', 0.3, 1),
    ],
  );
}

/** UBR 8 and up: a colossal fire-crowned demon straining against chains above a burning city. */
export function ubr8() {
  const R = rng(35008);
  const b = biped({ x: 100, ground: 170, h: 132, build: 1.6, armL: [1.4, 0.8, 2.6, 1.6], armR: [1.4, 0.8, 2.6, 1.6] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const head = smooth([[hx - u * 0.75, hy + u * 0.6], [hx - u * 0.8, hy - u * 0.4], [hx, hy - u * 0.9], [hx + u * 0.8, hy - u * 0.4], [hx + u * 0.75, hy + u * 0.6], [hx + u * 0.4, hy + u * 1.1], [hx - u * 0.4, hy + u * 1.1]]);
  let crown = '';
  for (let i = 0; i < 5; i++) { const x = hx - u * 0.6 + i * u * 0.3; crown += flame(x, hy - u * 0.6, 5, 12 + (i % 2) * 6, (i - 2) * 1.2); }
  const chain = (x0, y0, x1, y1) => Array.from({ length: 12 }, (_, k) => { const t = k / 11, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 6; return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="1.8" ry="1.2" fill="none" stroke="#c8b8a8" stroke-width="1"/>`; }).join('');
  const WL = membraneWing(hx - u * 0.6, b.shoulderY - u * 0.4, 70, 44, -1), WR = membraneWing(hx + u * 0.6, b.shoulderY - u * 0.4, 70, 44, 1);
  const cuffs = [b.hands.L, b.hands.R].map(([x, y]) => `<rect x="${r1(x - 3.5)}" y="${r1(y - 5)}" width="7" height="4" rx="1" fill="#6a5a4a"/>`).join('');
  let city = '';
  for (let i = 0; i < 22; i++) { const x = i * 9.5, h = between(R, 8, 20); city += `M${r1(x)} 146V${r1(146 - h)}h7V146Z`; }
  return svg(
    [skyGrixis(), fireGrad(), rimFilter('rim', '#ffb0a0', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 100, '#ff6a2a', 0.45),
      g('filter="url(#rim)"', [path(WL.skin + WR.skin, SIL), noHead(b), path(head, SIL), path(horns(b, 1.2), SIL), grip(lx, ly, 200, u * 0.6, SIL, '#000'), grip(rx, ry, -20, u * 0.6, SIL, '#000')]),
      stroke(WL.bones + WR.bones, 0.6, '#ffb0a0', 'opacity=".5"'), path(crown, 'url(#fire)'), cuffs,
      chain(lx, ly, -4, 120), chain(rx, ry, 204, 120),
      eye(hx - u * 0.25, hy, u * 0.12, '#ffe04a'), eye(hx + u * 0.25, hy, u * 0.12, '#ffe04a', -1),
      path(city, '#140814'), path(flames(R, 16, -4, 204, 146, 8, 22, 4, 8), 'url(#fire)'),
      specks(R, 24, 0, 0, 200, 120, '#ffb050', 0.3, 1),
    ],
  );
}

/* ------------------------------------------------------------------ blue-black-green */

/** UBG 3: a hooded cobra rearing out of a jungle river. */
export function ubg3() {
  const R = rng(36003);
  const neck = taper([[96, 128, 14], [100, 104, 12], [106, 78, 11], [104, 62, 10]]);
  const hood = smooth([[104, 46], [118, 52], [124, 68], [116, 84], [104, 88], [92, 84], [84, 68], [90, 52]]);
  const head = smooth([[96, 46], [104, 40], [114, 42], [118, 48], [112, 54], [100, 54]]);
  const coil = 'M60 126C70 118 90 118 100 126Z';
  return svg(
    [skySultai(), rimFilter('rim', '#c8ffd8', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 104, 60, 60, '#c8f0a8', 0.5),
      path('M-6 0H40V30Q20 50 -6 40ZM160 0H206V40Q180 50 160 30Z', '#0a1a12'), path('M10 30C14 60 6 90 12 128M188 30C184 70 192 100 186 128', 'none', 'stroke="#0a1a12" stroke-width="3"'),
      g('filter="url(#rim)"', [path(neck, SIL), path(hood, SIL), path(head, SIL), path(coil, SIL)]),
      path('M98 64q6 6 12 0M96 72q8 6 16 0', 'none', 'stroke="#8ad8a8" stroke-width=".8" opacity=".7"'),
      path('M114 50l6 2 -6 1', 'none', 'stroke="#ff6a6a" stroke-width=".8"'),
      eye(108, 45, 0.9, '#ffe04a'),
      path('M-6 126H206V146H-6Z', '#1e3a2e', 'opacity=".95"'), path('M60 127q20 -4 40 0M120 132q16 -2 30 0', 'none', 'stroke="#c8e8c0" stroke-width=".8" opacity=".6"'),
      specks(R, 16, 0, 0, 200, 120, '#c8ffd8', 0.2, 0.7, 0.6),
    ],
  );
}

/** UBG 4: a serpent-tailed naga sorceress with a staff in a flooded jungle temple. */
export function ubg4() {
  const R = rng(36004);
  const b = biped({ x: 100, ground: 140, h: 84, build: 0.95, armL: [-0.4, 1.0, -0.7, 2.0], armR: [0.8, -0.4, 1.0, -1.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const tail = taper([[hx, b.hipY - u * 0.2, u * 1.6], [hx + u * 1.6, b.hipY + u * 1.4, u * 1.4], [hx - u * 1.0, b.hipY + u * 2.4, u * 1.1], [hx - u * 3.4, b.hipY + u * 2.0, u * 0.7], [hx - u * 4.2, b.hipY + u * 0.8, 0.5]]);
  const hair = smooth([[hx - u * 0.6, hy - u * 0.4], [hx, hy - u * 0.9], [hx + u * 0.6, hy - u * 0.4], [hx + u * 0.9, hy + u * 1.6], [hx + u * 0.5, hy + u * 1.4], [hx + u * 0.5, hy + u * 0.4], [hx - u * 0.5, hy + u * 0.4], [hx - u * 0.5, hy + u * 1.4], [hx - u * 0.9, hy + u * 1.6]]);
  const top = ry - 30;
  const temple = 'M20 120V70H40V120ZM160 120V60H180V120ZM14 70H46V64H14ZM154 60H186V54H154Z';
  return svg(
    [skySultai(), rimFilter('rim', '#c8ffd8', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 70, '#c8f0a8', 0.5),
      path(temple, '#0e2018'), path('M30 80v8M170 72v8', 'none', 'stroke="#1e3a2e" stroke-width="2"'),
      path('M-6 120H206V146H-6Z', '#1e3a2e', 'opacity=".9"'),
      g('filter="url(#rim)"', [`<clipPath id="ng"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 10)}"/></clipPath><g clip-path="url(#ng)">${noHead(b)}</g>`, path(tail, SIL), path(hair, SIL), stroke(`M${r1(rx)} ${r1(ry + 34)}V${r1(top)}`, 1.8), path(`M${r1(rx - 5)} ${r1(top)}q5 -10 10 0q-5 -4 -10 0Z`, SIL), grip(rx, ry, -90, u * 0.5, SIL, '#000')]),
      pool('gem', rx, top - 3, 8, '#8affc8', 0.9),
      path(Array.from({ length: 8 }, (_, i) => `M${r1(hx - u * 3 + i * u * 0.8)} ${r1(b.hipY + u * 2.0 - Math.sin(i * 0.8) * u * 0.6)}l2 -2 2 2`).join(''), 'none', 'stroke="#8ad8a8" stroke-width=".6" opacity=".7"'),
      eye(hx - u * 0.2, hy, u * 0.11, '#8affc8'), eye(hx + u * 0.2, hy, u * 0.11, '#8affc8', -1),
      specks(R, 16, 0, 0, 200, 120, '#c8ffd8', 0.2, 0.7, 0.6),
    ],
  );
}

/** UBG 5: a crooked swamp hag with a skull staff among mangrove roots. */
export function ubg5() {
  const R = rng(36005);
  const b = biped({ x: 96, ground: 124, h: 70, build: 0.85, robe: 0.8, armL: [-0.6, 0.8, -1.2, 1.4], armR: [0.6, 0.6, 1.0, 1.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const hoodD = smooth([[hx - u * 0.9, hy + u * 1.1], [hx - u * 1.0, hy - u * 0.2], [hx - u * 0.2, hy - u * 1.0], [hx + u * 0.9, hy - u * 0.4], [hx + u * 1.5, hy + u * 0.3, 0], [hx + u * 0.9, hy + u * 0.5], [hx + u * 0.7, hy + u * 1.1]]);
  const nose = `M${r1(hx + u * 0.6)} ${r1(hy + u * 0.1)}l${r1(u * 0.7)} ${r1(u * 0.4)}l${r1(-u * 0.6)} ${r1(u * 0.1)}Z`;
  const top = ry - 52;
  const staff = `M${r1(rx)} ${r1(ry + 34)}Q${r1(rx + 6)} ${r1(ry - 20)} ${r1(rx)} ${r1(top)}`;
  const fingers = [-1, 0, 1, 2].map((k) => `M${r1(lx)} ${r1(ly)}l${r1(-3 - k * 0.6)} ${r1(-2 + k * 1.6)}`).join('');
  let roots = '';
  for (let i = 0; i < 5; i++) { const x = 150 + i * 10; roots += `M${x} 20C${x - 8} 60 ${x + 6} 90 ${x - 12} 124`; }
  return svg(
    [skySultai(), rimFilter('rim', '#c8ffd8', 0.4, -0.9), blur('soft', 1.4), blur('mist', 4)],
    [
      rect('url(#sky)'), moon(50, 30, 12, '#e8f0c8', 3),
      path('M140 0H206V30Q170 40 140 20Z', '#0a1a12'), stroke(roots, 3, '#0a1a12'),
      path('M-6 124H206V146H-6Z', '#1e3a2e'),
      g('filter="url(#rim)"', [fig(b), path(hoodD + nose, SIL), stroke(staff, 1.8), path(skull(rx, top - 2, 1.2), SIL), grip(rx, ry, -90, u * 0.5, SIL, '#000'), stroke(fingers, 1)]),
      `<circle cx="${r1(rx - 1.6)}" cy="${r1(top)}" r="1" fill="#8affc8"/><circle cx="${r1(rx + 1.6)}" cy="${r1(top)}" r="1" fill="#8affc8"/>`, pool('sk', rx, top, 12, '#8affc8', 0.5),
      eye(hx + u * 0.3, hy - u * 0.05, u * 0.12, '#d8ff4a'),
      path(smooth([[-10, 122], [60, 116], [140, 120], [210, 116], [210, 128], [-10, 128]]), '#c8e0c0', 'opacity=".3" filter="url(#mist)"'),
      specks(R, 16, 0, 0, 200, 120, '#c8ffd8', 0.2, 0.7, 0.6),
    ],
  );
}

/** UBG 6: a crowned crocodile king rising from the pool of a ruined jungle temple. */
export function ubg6() {
  const R = rng(36006);
  const b = biped({ x: 96, ground: 160, h: 120, build: 1.5, armL: [-0.4, 1.2, -0.6, 2.1], armR: [0.8, 0.4, 1.4, 0.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const head = smooth([[hx - u * 0.7, hy + u * 0.6], [hx - u * 0.6, hy - u * 0.5], [hx + u * 0.2, hy - u * 0.7], [hx + u * 1.0, hy - u * 0.4], [hx + u * 2.6, hy + u * 0.0, 0], [hx + u * 2.4, hy + u * 0.4], [hx + u * 1.0, hy + u * 0.5], [hx + u * 2.4, hy + u * 0.8, 0], [hx + u * 0.6, hy + u * 1.1]]);
  const teeth = Array.from({ length: 5 }, (_, i) => `M${r1(hx + u * (1.0 + i * 0.3))} ${r1(hy + u * 0.42)}l1 2 1 -2`).join('');
  const crown = `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.5)}l${r1(u * 0.2)} ${r1(-u * 0.8)}l${r1(u * 0.3)} ${r1(u * 0.4)}l${r1(u * 0.3)} ${r1(-u * 0.8)}l${r1(u * 0.3)} ${r1(u * 0.8)}l${r1(u * 0.2)} ${r1(-u * 0.4)}l${r1(u * 0.1)} ${r1(u * 0.8)}Z`;
  let scutes = '';
  for (let i = 0; i < 8; i++) scutes += `M${r1(hx - u * 1.2 + i * u * 0.35)} ${r1(b.shoulderY - u * 0.1)}l2 -4 2 4`;
  const wy = 116;
  return svg(
    [skySultai(), rimFilter('rim', '#c8ffd8', 0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 80, '#c8f0a8', 0.5),
      path('M10 116V40L20 30L30 40V116ZM170 116V36L180 26L190 40V116ZM0 40H40V34H0ZM160 36H200V30H160Z', '#0e2018'), path('M40 60l30 -6M130 56l30 4', 'none', 'stroke="#0e2018" stroke-width="3"'),
      g('filter="url(#rim)"', [`<clipPath id="cw"><rect x="-10" y="-10" width="220" height="${wy + 10}"/></clipPath><g clip-path="url(#cw)">${noHead(b)}</g>`, path(head, SIL), path(crown, SIL), path(scutes, SIL), stroke(`M${r1(rx)} ${r1(ry + 30)}V${r1(ry - 40)}`, 2), grip(rx, ry, -90, u * 0.55, SIL, '#000')]),
      path(crown, '#c8a040', 'opacity=".9"'), path(teeth, 'none', 'stroke="#e8e0c0" stroke-width=".6"'),
      eye(hx + u * 0.4, hy - u * 0.2, u * 0.12, '#ffe04a'),
      path(`M-6 ${wy}H206V146H-6Z`, '#1e3a2e', 'opacity=".95"'), `<ellipse cx="96" cy="${wy + 1}" rx="40" ry="3.4" fill="none" stroke="#c8e8c0" stroke-width=".8" opacity=".7"/>`,
      specks(R, 16, 0, 0, 200, 120, '#c8ffd8', 0.2, 0.7, 0.6),
    ],
  );
}

/** UBG 7: a colossal sea snake coiled around a sunken jungle temple. */
export function ubg7() {
  const R = rng(36007);
  const temple = 'M50 146V96H150V146ZM60 96V76H140V96ZM72 76V58H128V76ZM86 58V40H114V58ZM96 40V30H104V40Z';
  const coil = 'M26 146C20 110 40 92 72 100C110 110 150 96 170 80C190 64 186 40 166 34';
  const coil2 = 'M60 140C90 128 130 130 160 118';
  const head = smooth([[160, 28], [172, 22], [188, 26], [194, 34], [180, 38], [164, 38]]);
  return svg(
    [skySultai(), rimFilter('rim', '#c8ffd8', 0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 80, '#c8f0a8', 0.5),
      path(temple, '#1e3a2e'), path('M80 146v-14a8 8 0 0 1 16 0V146ZM104 146v-14a8 8 0 0 1 16 0V146Z', '#0e2018'),
      g('filter="url(#rim)"', [`<path d="${coil}" fill="none" stroke="${SIL}" stroke-width="16" stroke-linecap="round"/>`, `<path d="${coil2}" fill="none" stroke="${SIL}" stroke-width="12" stroke-linecap="round"/>`, path(head, SIL)]),
      `<path d="${coil}" fill="none" stroke="#2a4a3a" stroke-width="14" stroke-dasharray="2 6" opacity=".7"/>`,
      eye(180, 29, 1.2, '#ffe04a'), path('M194 34l6 2 -6 1', 'none', 'stroke="#ff6a6a" stroke-width=".8"'),
      path('M-6 128H206V146H-6Z', '#1e3a2e', 'opacity=".55"'),
      specks(R, 24, 0, 0, 200, 140, '#c8ffd8', 0.2, 0.7, 0.6),
    ],
  );
}

/* ------------------------------------------------------------------ blue-red-green */

/** URG 3: a fur-cloaked shaman holding a staff of fire and frost on a snowy cliff. */
export function urg3() {
  const R = rng(37003);
  const b = biped({ x: 96, ground: 124, h: 64, build: 1.15, stance: 1.0, armL: [-0.4, 1.1, -0.6, 2.1], armR: [0.6, -0.6, 0.6, -2.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const cloak = smooth([[hx - u * 1.3, b.shoulderY - u * 0.2], [hx - u * 2.4, b.hipY + u * 1.2], [hx - u * 1.8, b.ground - u * 0.6, 0], [hx + u * 1.6, b.ground - u * 1.2, 0], [hx + u * 1.3, b.shoulderY - u * 0.2]]);
  const pelt = `M${r1(hx - u * 1.0)} ${r1(hy - u * 0.2)}Q${r1(hx)} ${r1(hy - u * 1.6)} ${r1(hx + u * 1.0)} ${r1(hy - u * 0.2)}l${r1(-u * 0.2)} ${r1(-u * 0.6)}l${r1(-u * 0.3)} ${r1(u * 0.2)}Z`;
  const top = ry - 26;
  return svg(
    [skyTemur(), fireGrad(), lin('ice', [[0, '#ffffff'], [0.5, '#bfe8ff'], [1, '#4a9ae8']]), rimFilter('rim', '#fff0e0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 70, 50, '#ffe8c0', 0.8),
      peaks(R, 116, 30, 60, 5, '#8aa0c0', 'opacity=".7"'),
      path('M-6 146V124H150L170 146Z', '#e8f0f8'), path('M150 124L170 146', 'none', 'stroke="#8aa0c0" stroke-width="1"'),
      g('filter="url(#rim)"', [path(cloak, SIL), fig(b), path(pelt, SIL), stroke(`M${r1(rx)} ${r1(ry + 36)}V${r1(top)}`, 1.8), grip(rx, ry, -90, u * 0.5, SIL, '#000')]),
      path(flame(rx - 3, top, 6, 16, -2), 'url(#fire)'), path(`M${r1(rx + 2)} ${r1(top)}l3 -14 2 8 3 -6 -1 12Z`, 'url(#ice)'), pool('tp', rx, top - 6, 16, '#ffe8c0', 0.5),
      eye(hx - u * 0.2, hy, u * 0.1, '#bfe8ff'), eye(hx + u * 0.2, hy, u * 0.1, '#bfe8ff', -1),
      snow(R, 40),
    ],
  );
}

/** URG 4: a sabre-toothed cat crouched on an icy ridge at sunset. */
export function urg4() {
  const R = rng(37004);
  const body = smooth([[56, 98], [66, 86], [92, 82], [116, 80], [130, 86], [134, 98], [124, 106], [96, 106], [70, 106], [58, 104]]);
  const head = smooth([[126, 84], [136, 78], [148, 80], [156, 86], [152, 94], [138, 96], [128, 92]]);
  const fang = 'M146 92l2 10 2 -9Z';
  const ear = 'M132 80l2 -7 5 6z';
  const legs = [taper([[128, 100, 9], [136, 110, 6], [142, 114, 5]]), taper([[118, 102, 9], [120, 112, 6], [126, 116, 5]]), taper([[64, 100, 13], [70, 112, 7], [62, 116, 5]]), taper([[76, 102, 12], [84, 112, 6.5], [78, 116, 5]])];
  const tail = taper([[58, 96, 3.4], [42, 100, 2.2], [36, 108, 1.4]]);
  const ridgeD = 'M-6 146V116L30 108L70 114L110 112L150 116L206 108V146Z';
  return svg(
    [skyTemur(), rimFilter('rim', '#fff0e0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 50, 80, 50, '#ffd8a0', 0.9), circ(50, 80, 14, '#fff0d8'),
      peaks(R, 112, 30, 60, 5, '#8aa0c0', 'opacity=".6"'),
      path(ridgeD, '#e8f0f8'), path('M30 108l10 6M110 112l12 4', 'none', 'stroke="#8aa0c0" stroke-width="1"'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(tail, SIL), path(body, SIL), path(head, SIL), path(ear, SIL)]),
      path(fang, '#f8f4e8'), eye(144, 84, 0.9, '#ffe04a'),
      snow(R, 30),
    ],
  );
}

/** URG 5: a two-horned frost giant resting a great jagged ice log over its shoulder, both hands on the haft, a hunter among pines at its feet. */
export function urg5() {
  const R = rng(37005);
  const b = biped({ x: 86, ground: 138, h: 90, build: 1.75, stance: 1.2, armL: [-0.6, 0.2, -1.6, -0.6], armR: [0.6, 0.6, 0.0, -0.9] });
  const u = b.unit, hx = b.head[0], hy = b.head[1] + u * 0.2, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const head = smooth([[hx - u * 0.75, hy + u * 0.5], [hx - u * 0.8, hy - u * 0.5], [hx, hy - u * 0.85], [hx + u * 0.8, hy - u * 0.5], [hx + u * 0.75, hy + u * 0.5]]);
  const helmHorns = [-1, 1].map((s) => `M${r1(hx + s * u * 0.6)} ${r1(hy - u * 0.4)}q${r1(s * u * 1.2)} ${r1(-u * 0.2)} ${r1(s * u * 1.3)} ${r1(-u * 1.4)}q${r1(-s * u * 0.3)} ${r1(u * 0.9)} ${r1(-s * u * 1.0)} ${r1(u * 1.5)}Z`).join('');
  const beard = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.35)}L${r1(hx - u * 0.4)} ${r1(hy + u * 1.5)}L${r1(hx - u * 0.15)} ${r1(hy + u * 1.1)}L${r1(hx)} ${r1(hy + u * 2.0)}L${r1(hx + u * 0.15)} ${r1(hy + u * 1.1)}L${r1(hx + u * 0.4)} ${r1(hy + u * 1.5)}L${r1(hx + u * 0.6)} ${r1(hy + u * 0.35)}Z`;
  const x0 = lx - 4, y0 = ly + 4, x1 = rx + 54, y1 = ry - 34;
  const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n;
  let log = `M${r1(x0 + nx * 3)} ${r1(y0 + ny * 3)}`;
  for (let i = 1; i <= 10; i++) { const t = i / 10, w = 3 + t * 9, jag = i % 2 ? 4 : 0; log += `L${r1(x0 + dx * t + nx * (w + jag))} ${r1(y0 + dy * t + ny * (w + jag))}`; }
  for (let i = 10; i >= 0; i--) { const t = i / 10, w = 3 + t * 9, jag = i % 2 ? 0 : 3; log += `L${r1(x0 + dx * t - nx * (w + jag))} ${r1(y0 + dy * t - ny * (w + jag))}`; }
  log += 'Z';
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return svg(
    [skyTemur(), lin('ice', [[0, '#ffffff'], [0.5, '#bfe8ff'], [1, '#4a9ae8']]), rimFilter('rim', '#e8f4ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 160, 60, 50, '#ffe8c0', 0.7),
      peaks(R, 120, 40, 70, 4, '#a8c0d8', 'opacity=".7"'),
      path('M-6 138H206V146H-6Z', '#e8f0f8'),
      g('filter="url(#rim)"', [noHead(b), path(head + helmHorns, SIL)]),
      path(log, 'url(#ice)', `stroke="${SIL}" stroke-width=".8"`), pool('ice2', x1 - 10, y1 + 6, 22, '#bfe8ff', 0.45),
      `<g fill="${SIL}">${grip(lx, ly, ang, u * 0.62, SIL, '#000')}${grip(rx, ry, ang, u * 0.62, SIL, '#000')}</g>`,
      path(beard, SIL, 'stroke="#dff2ff" stroke-width=".8"'),
      path(`M${r1(hx - u * 1.6)} ${r1(b.shoulderY)}l-2 -5 4 2zM${r1(hx + u * 1.6)} ${r1(b.shoulderY)}l2 -5 -4 2z`, '#dff2ff'),
      eye(hx - u * 0.22, hy - u * 0.1, u * 0.1, '#bfe8ff'), eye(hx + u * 0.22, hy - u * 0.1, u * 0.1, '#bfe8ff', -1),
      g('', [148, 158, 176, 188].map((x, i) => pine(x, 140, 14 + (i % 2) * 6, '#2a4a3a'))), `<g fill="${SIL}">${biped({ x: 166, ground: 138, h: 10 }).near}</g>`, stroke('M170 130l6 -8', 0.6),
      snow(R, 40),
    ],
  );
}

/** URG 6: an ice dragon perched on a glacier spire breathing a cone of frost. */
export function urg6() {
  const R = rng(37006);
  const body = taper([[70, 100, 14], [86, 84, 16], [102, 68, 12], [112, 54, 9]]);
  const head = 'M108 50L118 42L132 44L148 50L136 53L146 58L130 60L114 58Z';
  const legs = taper([[80, 96, 8], [84, 110, 5], [90, 112, 3]]) + taper([[96, 76, 6], [104, 86, 4], [110, 86, 2]]);
  const tail = taper([[72, 102, 10], [52, 110, 6], [34, 104, 3], [28, 94, 1]]);
  const W = membraneWing(90, 76, 72, 44, -1);
  const spire = 'M50 146L64 110L74 116L86 104L96 146Z';
  return svg(
    [skyTemur(), lin('ice', [[0, '#ffffff', 0.9], [1, '#8ad0ff', 0]], 1, 0), rimFilter('rim', '#e8f4ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 40, 50, 50, '#ffe8c0', 0.8),
      peaks(R, 130, 30, 60, 5, '#a8c0d8', 'opacity=".7"'),
      path(spire, '#e8f0f8'), path('M-6 140H206V146H-6Z', '#e8f0f8'),
      g('filter="url(#rim)"', [path(W.skin, SIL), path(tail, SIL), path(body, SIL), path(legs, SIL), path(head, SIL), path('M118 44l-8 -10 12 6zM124 43l-4 -10 8 8z', SIL)]),
      stroke(W.bones, 0.6, '#bfe8ff', 'opacity=".6"'),
      path(frostBreath(146, 54, 52, 20), 'url(#ice)'),
      eye(126, 48, 1, '#bfe8ff'),
      snow(R, 40),
    ],
  );
}

/** URG 7: a great horned yeti roaring on a mountain pass in a blizzard. */
export function urg7() {
  const R = rng(37007);
  const b = biped({ x: 96, ground: 138, h: 94, build: 1.7, stance: 1.2, armL: [0.9, 0.6, 1.6, -0.8], armR: [0.9, 0.6, 1.6, -0.8] });
  const u = b.unit, [hx, hy] = b.head;
  let fur = '';
  for (let i = 0; i < 48; i++) { const t = i / 47, side = i % 2 ? 1 : -1, y = b.shoulderY + t * (b.hipY - b.shoulderY + u * 2), x = hx + side * (u * 1.2 - t * u * 0.3); fur += `M${r1(x)} ${r1(y)}l${r1(side * 4)} ${r1(3)}l${r1(-side * 3)} ${r1(1)}Z`; }
  const mouth = `M${r1(hx - u * 0.35)} ${r1(hy + u * 0.3)}h${r1(u * 0.7)}l${r1(-u * 0.1)} ${r1(u * 0.4)}h${r1(-u * 0.5)}Z`;
  return svg(
    [lin('sky', [[0, '#3a4a6a'], [0.55, '#a8b8d0'], [1, '#e8f0f8']]), rimFilter('rim', '#ffffff', 0, -1), blur('soft', 1.4), blur('snow', 3)],
    [
      rect('url(#sky)'), peaks(R, 130, 40, 80, 4, '#8aa0b8', 'opacity=".7"'),
      path('M-6 136H206V146H-6Z', '#e8f0f8'),
      g('filter="url(#rim)"', [fig(b), path(fur, SIL), path(horns(b, 1.2), SIL)]),
      path(mouth, '#e85a4a'), path(`M${r1(hx - u * 0.25)} ${r1(hy + u * 0.3)}l1 2 1 -2M${r1(hx + u * 0.1)} ${r1(hy + u * 0.3)}l1 2 1 -2`, 'none', 'stroke="#ffffff" stroke-width=".6"'),
      eye(hx - u * 0.25, hy - u * 0.1, u * 0.12, '#8ad8ff'), eye(hx + u * 0.25, hy - u * 0.1, u * 0.12, '#8ad8ff', -1),
      path(Array.from({ length: 30 }, () => `M${r1(between(R, 0, 200))} ${r1(between(R, 0, 140))}l-8 3`).join(''), 'none', 'stroke="#ffffff" stroke-width=".8" opacity=".7"'),
      snow(R, 50),
    ],
  );
}

/** URG 8 and up: a colossal frost wurm bursting out of a glacier, ice shards flying. */
export function urg8() {
  const R = rng(37008);
  const spine = 'M30 150C30 100 50 60 100 40C140 24 172 40 176 70';
  const head = smooth([[160, 64], [182, 58], [198, 72], [194, 92], [178, 98], [162, 88]]);
  const jaw = 'M176 98L190 112L192 96Z';
  let shards = '';
  for (let i = 0; i < 12; i++) { const x = between(R, 10, 70), y = between(R, 100, 140), s = between(R, 3, 8); shards += `M${r1(x)} ${r1(y)}l${r1(s)} ${r1(-s * 1.4)}l${r1(s * 0.6)} ${r1(s * 1.6)}Z`; }
  return svg(
    [skyTemur(), lin('ice', [[0, '#ffffff'], [0.5, '#bfe8ff'], [1, '#4a9ae8']]), rimFilter('rim', '#e8f4ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 120, 40, 70, '#ffe8c0', 0.7),
      peaks(R, 126, 40, 80, 4, '#a8c0d8', 'opacity=".7"'),
      g('filter="url(#rim)"', [`<path d="${spine}" fill="none" stroke="${SIL}" stroke-width="30" stroke-linecap="round"/>`, path(head, SIL), path(jaw, SIL)]),
      `<path d="${spine}" fill="none" stroke="#bfe8ff" stroke-width="28" stroke-dasharray="2 9" opacity=".35"/>`,
      path('M-6 146V128L20 118L40 132L60 116L80 128L206 124V146Z', '#e8f0f8'), path(shards, 'url(#ice)', `stroke="${SIL}" stroke-width=".4"`),
      path('M184 98l2 4 2 -4M178 96l2 4 2 -4', 'none', 'stroke="#ffffff" stroke-width=".6"'),
      eye(184, 72, 1.4, '#8ad8ff'),
      ...[[110, 140], [126, 140]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 8 }).near}</g>`).join(''),
      snow(R, 50),
    ],
  );
}
