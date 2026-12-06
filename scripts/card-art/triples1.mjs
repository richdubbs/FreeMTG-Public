// Three-color creatures, part 1: white-blue-black and white-blue-red.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing, featherWing, birdHead } from './pairs1.mjs';
import { blade, membraneWing, fireGrad } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const skyEsper = () => lin('sky', [[0, '#0c1028'], [0.55, '#4a5a8a'], [1, '#d8e0f0']]);
const skyJeskai = () => lin('sky', [[0, '#3a5a9a'], [0.5, '#e8a878'], [1, '#fff0d0']]);
const hood = (b, peak = 1.3) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.95, hy + u * 1.0], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.4, hy - u * peak, 0], [hx + u * 0.6, hy - u * 0.9], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]); };
const glyphRing = (cx, cy, r, color) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="none" stroke="${color}" stroke-width=".8"/><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 0.8)}" fill="none" stroke="${color}" stroke-width=".4" stroke-dasharray="1.5 2"/>` + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<rect x="${r1(cx + Math.cos(a) * r * 0.9 - 0.8)}" y="${r1(cy + Math.sin(a) * r * 0.9 - 0.8)}" width="1.6" height="1.6" fill="${color}" transform="rotate(45 ${r1(cx + Math.cos(a) * r * 0.9)} ${r1(cy + Math.sin(a) * r * 0.9)})"/>`; }).join('');
const seams = (b, R) => { const u = b.unit, x = b.head[0]; let d = ''; for (let i = 0; i < 6; i++) { const y = b.shoulderY + u * (0.4 + i * 0.5); d += `M${r1(x - u * (1.0 - i * 0.05))} ${r1(y)}q${r1(u)} ${r1(between(R, -0.4, 0.4) * u)} ${r1(u * (2.0 - i * 0.1))} 0`; } return d; };
const floatCity = (R, y) => Array.from({ length: 5 }, (_, i) => { const x = 20 + i * 40 + between(R, -6, 6), w = between(R, 16, 24), h = between(R, 8, 16); const rock = `M${r1(x - w / 2)} ${r1(y)}h${r1(w)}l${r1(-w * 0.12)} ${r1(w * 0.25)}l${r1(-w * 0.18)} ${r1(w * 0.1)}l${r1(-w * 0.12)} ${r1(w * 0.3)}l${r1(-w * 0.1)} ${r1(-w * 0.2)}l${r1(-w * 0.14)} ${r1(w * 0.12)}l${r1(-w * 0.14)} ${r1(-w * 0.3)}Z`; const towers = `M${r1(x - w * 0.35)} ${r1(y)}v${r1(-h * 0.6)}h${r1(w * 0.22)}v${r1(h * 0.6)}ZM${r1(x - 2)} ${r1(y)}v${r1(-h)}l2 -5 2 5v${r1(h)}ZM${r1(x + w * 0.15)} ${r1(y)}v${r1(-h * 0.75)}h${r1(w * 0.2)}v${r1(h * 0.75)}Z`; return rock + towers; }).join('');

const gear = (cx, cy, r, teeth) => { let d = ''; for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.25; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + `ZM${r1(cx + r * 0.4)} ${r1(cy)}a${r1(r * 0.4)} ${r1(r * 0.4)} 0 1 0 ${r1(-r * 0.8)} 0a${r1(r * 0.4)} ${r1(r * 0.4)} 0 1 0 ${r1(r * 0.8)} 0Z`; };
const sphinxHead = (x, y) => ({
  nemes: smooth([[x + 4, y - 6, 0], [x + 6, y - 9], [x + 2, y - 15], [x - 6, y - 16], [x - 13, y - 10], [x - 15, y + 2], [x - 22, y + 18, 0], [x - 6, y + 20, 0], [x - 6, y + 10], [x - 2, y + 6], [x - 1, y + 22, 0], [x + 6, y + 22, 0], [x + 4, y + 12], [x + 2, y + 4], [x, y - 2]]),
  face: smooth([[x + 2, y - 7], [x + 7, y - 5], [x + 9, y - 1], [x + 11, y + 2, 0], [x + 15, y + 7, 0], [x + 13, y + 9], [x + 13, y + 11, 0], [x + 11, y + 13], [x + 11, y + 15, 0], [x + 9, y + 19], [x + 4, y + 21], [x - 1, y + 18]]),
  stripes: `M${x - 12} ${y - 6}l8 2M${x - 13} ${y + 2}l9 1.5M${x - 14} ${y + 10}l9 1M${x - 1} ${y + 14}l6 .5M${x} ${y + 18}l6 .3`,
  eye: [x + 5, y + 2],
});

/* ------------------------------------------------------------------ white-blue-black */

/** WUB 2: a small full-masked artificer with a cog pack, lifting a glowing orb over a floating glyph disc. */
export function wub2() {
  const R = rng(30002);
  const b = biped({ x: 92, ground: 122, h: 52, build: 0.95, robe: 0.6, armL: [0.6, 0.8, 0.9, 1.8], armR: [0.6, -0.6, 0.7, -2.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const cogs = gear(hx - u * 1.5, b.shoulderY - u * 0.9, u * 0.95, 10) + gear(hx - u * 2.4, b.shoulderY + u * 0.3, u * 0.6, 8) + gear(hx + u * 1.4, b.shoulderY - u * 0.7, u * 0.5, 7);
  const straps = `M${r1(hx - u * 0.9)} ${r1(b.shoulderY - u * 0.2)}L${r1(hx + u * 0.7)} ${r1(b.waistY)}`;
  const mask = `M${r1(hx - u * 0.48)} ${r1(hy - u * 0.5)}h${r1(u * 0.96)}v${r1(u * 0.9)}l${r1(-u * 0.48)} ${r1(u * 0.45)}l${r1(-u * 0.48)} ${r1(-u * 0.45)}Z`;
  const ox = rx, oy = ry - 6, dx = hx + u * 0.2, dy = b.waistY + u * 0.4;
  return svg(
    [skyEsper(), rimFilter('rim', '#d8e8ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 150, 50, 50, '#e8f0ff', 0.6),
      path(floatCity(R, 76), '#2a3458', 'opacity=".75"'),
      path('M-6 122H206V146H-6Z', '#141a2e'),
      shadow(92, 123, 26),
      g('filter="url(#rim)"', [path(cogs, SIL, 'fill-rule="evenodd"'), fig(b), path(hood(b, 1.0), SIL), path([-1, 0, 1, 2].map((k) => `M${r1(lx)} ${r1(ly)}l${r1(3 + k * 0.4)} ${r1(-2 + k * 1.4)}`).join(''), 'none', `stroke="${SIL}" stroke-width="1.1" stroke-linecap="round"`)]),
      stroke(straps, 1.2, '#8a9ab8'),
      path(mask, '#b8c8e0', 'stroke="#5a6a8a" stroke-width=".6"'), path(`M${r1(hx - u * 0.36)} ${r1(hy - u * 0.05)}h${r1(u * 0.28)}M${r1(hx + u * 0.08)} ${r1(hy - u * 0.05)}h${r1(u * 0.28)}`, 'none', 'stroke="#3a6aff" stroke-width="1.4"'),
      `<ellipse cx="${r1(dx)}" cy="${r1(dy)}" rx="16" ry="3.4" fill="#9ab8ff" fill-opacity=".25" stroke="#9ab8ff" stroke-width="1"/><ellipse cx="${r1(dx)}" cy="${r1(dy)}" rx="10" ry="2.1" fill="none" stroke="#cfe0ff" stroke-width=".6" stroke-dasharray="1.2 1.6"/>`, path(`M${r1(dx)} ${r1(dy - 2)}L${r1(ox)} ${r1(oy + 4)}`, 'none', 'stroke="#9ab8ff" stroke-width=".6" stroke-dasharray="1 2" opacity=".7"'),
      pool('orb', ox, oy, 13, '#bfe0ff', 0.95), circ(ox, oy, 3.2, '#ffffff'),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUB 3: a masked vizier with a tall staff inside a turning ring of glyphs. */
export function wub3() {
  const R = rng(30003);
  const b = biped({ x: 100, ground: 128, h: 70, build: 1.0, robe: 1, armL: [-0.4, 1.2, -0.5, 2.3], armR: [0.6, 0.6, 1.1, 0.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const collar = [-1, 1].map((s) => `M${r1(hx + s * u * 0.9)} ${r1(b.shoulderY + u * 0.2)}L${r1(hx + s * u * 1.6)} ${r1(hy - u * 1.2)}L${r1(hx + s * u * 0.5)} ${r1(hy + u * 0.4)}Z`).join('');
  const top = ry - 60;
  return svg(
    [skyEsper(), rimFilter('rim', '#d8e8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 60, 70, '#e8f0ff', 0.5),
      path('M20 128V40L30 30L40 40V128ZM160 128V40L170 30L180 40V128Z', '#1e2640'),
      path('M-6 128H206V146H-6Z', '#141a2e'),
      glyphRing(100, 80, 44, '#9ab8ff'),
      g('filter="url(#rim)"', [fig(b), path(collar, SIL), stroke(`M${r1(rx)} ${r1(ry + 40)}V${r1(top)}`, 1.8), path(`M${r1(rx)} ${r1(top)}l-5 -5 5 -8 5 8Z`, SIL), grip(rx, ry, -90, u * 0.5, SIL, '#000')]),
      path(`M${r1(hx - u * 0.45)} ${r1(hy - u * 0.4)}h${r1(u * 0.9)}v${r1(u * 0.9)}l${r1(-u * 0.45)} ${r1(u * 0.4)}l${r1(-u * 0.45)} ${r1(-u * 0.4)}Z`, '#c8d0e0'), eye(hx - u * 0.18, hy, u * 0.09, '#5a8aff'), eye(hx + u * 0.18, hy, u * 0.09, '#5a8aff', -1),
      pool('gem', rx, top - 5, 8, '#bfe0ff', 0.95),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUB 4: a knight in etched metal plate with a crystal shield and a long blade. */
export function wub4() {
  const R = rng(30004);
  const b = biped({ x: 96, ground: 128, h: 78, build: 1.25, stance: 1.1, armL: [-0.3, 1.2, 0.3, 2.0], armR: [0.8, 0.6, 1.5, 0.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}L${r1(hx)} ${r1(hy - u * 1.4)}L${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`;
  const shield = `M${r1(lx)} ${r1(ly - u * 1.6)}L${r1(lx + u * 1.1)} ${r1(ly - u * 0.4)}L${r1(lx)} ${r1(ly + u * 1.8)}L${r1(lx - u * 1.1)} ${r1(ly - u * 0.4)}Z`;
  return svg(
    [skyEsper(), rimFilter('rim', '#d8e8ff', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 140, 50, 60, '#e8f0ff', 0.6),
      path(floatCity(R, 80), '#2a3458', 'opacity=".7"'),
      path('M-6 128H206V146H-6Z', '#141a2e'),
      shadow(96, 129, 34),
      g('filter="url(#rim)"', [fig(b), path(helm, SIL), path(blade(rx, ry, -10, 44, 4), SIL), grip(rx, ry, -10, u * 0.55, SIL, '#000')]),
      path(shield, '#8ab0e8', 'opacity=".85" stroke="#0b0a0c" stroke-width="1.2"'), path(`M${r1(lx)} ${r1(ly - u * 1.6)}V${r1(ly + u * 1.8)}M${r1(lx - u * 1.1)} ${r1(ly - u * 0.4)}H${r1(lx + u * 1.1)}`, 'none', 'stroke="#e8f4ff" stroke-width=".6"'),
      path(seams(b, R), 'none', 'stroke="#8ab0e8" stroke-width=".6" opacity=".7"'),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#8ab0ff" stroke-width="1.2"'),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUB 5: a dark-winged sphinx lying on a cliff above a city on floating rocks. */
export function wub5() {
  const R = rng(30005);
  const body = smooth([[58, 112, 0], [60, 96], [76, 88], [104, 86], [128, 86], [140, 96], [142, 112, 0]]);
  const haunch = smooth([[54, 112], [58, 92], [72, 84], [90, 90], [92, 106], [84, 112]]);
  const hindPaw = taper([[80, 108, 7], [96, 111, 5], [102, 112, 4]]);
  const paws = taper([[132, 104, 9], [154, 110, 6.5], [164, 112, 5.5]]) + taper([[128, 106, 8], [148, 112, 6], [158, 114, 5]]);
  const chest = smooth([[120, 100], [122, 82], [134, 74], [148, 78], [150, 96], [140, 106]]);
  const H = sphinxHead(144, 60);
  const tail = taper([[56, 104, 4], [42, 100, 2.6], [38, 88, 1.4]]) + 'M38 88a2.5 3 0 1 0 .01 0';
  const isles = [[24, 118, 22], [70, 128, 16], [176, 124, 20]].map(([x, y, w]) => `M${x - w / 2} ${y}h${w}l${-w * 0.25} ${w * 0.6}l${-w * 0.25} ${w * 0.3}l${-w * 0.25} ${-w * 0.4}Z`).join('');
  return svg(
    [skyEsper(), rimFilter('rim', '#d8e8ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 60, 40, 60, '#e8f0ff', 0.6),
      path(isles, '#2a3458'), path(floatCity(R, 118).replace(/NaN/g, '0'), '#2a3458', 'opacity=".75"'),
      path('M44 146V112H188L180 124L194 132L186 146Z', '#141a2e'),
      g('filter="url(#rim)"', [solid(spreadWing(96, 88, 70, 62, -1, 7)), path(tail, SIL), path(body, SIL), path(haunch, SIL), path(hindPaw, SIL), path(paws, SIL), path(chest, SIL), path(H.nemes, SIL), path(H.face, SIL)]),
      path(H.stripes, 'none', 'stroke="#5a7ac8" stroke-width=".9" opacity=".8"'),
      eye(H.eye[0], H.eye[1], 1, '#9ab8ff'),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUB 6: an archangel of etched metal with blade-feathered wings above a city of spires. */
export function wub6() {
  const R = rng(30006);
  const b = biped({ x: 100, ground: 110, h: 70, build: 1.1, robe: 0.7, armL: [-0.5, 1.0, -0.8, 1.9], armR: [0.6, -0.6, 0.6, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.55)} ${r1(hy + u * 0.5)}V${r1(hy - u * 0.3)}L${r1(hx)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.55)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.5)}Z`;
  let spires = '';
  for (let i = 0; i < 10; i++) { const x = i * 21 + between(R, -3, 3), h = between(R, 14, 34); spires += `M${r1(x)} 146V${r1(146 - h)}L${r1(x + 5)} ${r1(140 - h - 8)}L${r1(x + 10)} ${r1(146 - h)}V146Z`; }
  return svg(
    [skyEsper(), rimFilter('rim', '#e8f0ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 40, 80, '#e8f0ff', 0.6),
      path(spires, '#1e2640'),
      g('filter="url(#rim)"', [solid(spreadWing(hx - u * 0.6, b.shoulderY + u * 0.4, 70, 40, -1, 8)), solid(spreadWing(hx + u * 0.6, b.shoulderY + u * 0.4, 70, 40, 1, 8)), fig(b), path(helm, SIL), path(blade(rx, ry, -88, 42, 4.5), SIL), grip(rx, ry, -88, u * 0.55, SIL, '#000')]),
      path(seams(b, R), 'none', 'stroke="#8ab0e8" stroke-width=".6" opacity=".7"'),
      path(`M${r1(hx - u * 0.35)} ${r1(hy)}h${r1(u * 0.7)}`, 'none', 'stroke="#9ab8ff" stroke-width="1.2"'),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUB 7: a colossal golem of metal and glass, its seams glowing blue, in a ruined plaza. */
export function wub7() {
  const R = rng(30007);
  const b = biped({ x: 100, ground: 140, h: 104, build: 1.6, stance: 1.0, armL: [-0.4, 1.4, -0.3, 2.6], armR: [0.6, 1.2, 1.0, 2.4] });
  const u = b.unit, [hx, hy] = b.head;
  const crown = `M${r1(hx - u * 0.7)} ${r1(hy - u * 0.3)}l${r1(u * 0.2)} ${r1(-u * 1.0)}l${r1(u * 0.5)} ${r1(u * 0.5)}l${r1(u * 0.5)} ${r1(-u * 0.9)}l${r1(u * 0.5)} ${r1(u * 0.9)}l${r1(u * 0.5)} ${r1(-u * 0.5)}l${r1(u * 0.2)} ${r1(u * 1.0)}Z`;
  const pauldrons = [-1, 1].map((s) => smooth([[hx + s * u * 1.0, b.shoulderY - u * 0.2], [hx + s * u * 2.2, b.shoulderY - u * 0.6], [hx + s * u * 2.4, b.shoulderY + u * 0.6], [hx + s * u * 1.2, b.shoulderY + u * 0.6]])).join('');
  return svg(
    [skyEsper(), rimFilter('rim', '#d8e8ff', 0, -1), blur('soft', 1.6), blur('glow', 1.8)],
    [
      rect('url(#sky)'), pool('l', 100, 40, 80, '#e8f0ff', 0.5),
      path('M10 140V90h12v50ZM170 140V80h14v60ZM30 140V110l6 -6 6 6v30Z', '#1e2640'),
      path('M-6 140H206V146H-6Z', '#141a2e'),
      g('filter="url(#rim)"', [fig(b), path(crown, SIL), path(pauldrons, SIL)]),
      path(seams(b, R), 'none', 'stroke="#5a9aff" stroke-width="2" filter="url(#glow)" opacity=".8"'), path(seams(b, R), 'none', 'stroke="#e8f4ff" stroke-width=".6"'),
      `<rect x="${r1(hx - u * 0.5)}" y="${r1(hy - u * 0.1)}" width="${r1(u)}" height="${r1(u * 0.25)}" fill="#8ab8ff"/>`,
      ...[[24, 136], [60, 138], [150, 138]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 9 }).near}</g>`).join(''),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUB 8 and up: a colossal dark sphinx in flight, wings breaking the frame, far above a city on floating rocks. */
export function wub8() {
  const R = rng(30008);
  const body = smooth([[44, 90], [54, 78], [80, 72], [108, 70], [126, 74], [138, 86], [136, 102], [118, 110], [86, 106], [60, 104], [48, 98]]);
  const chest = smooth([[118, 96], [122, 74], [134, 66], [146, 70], [146, 88], [136, 100]]);
  const fore = taper([[126, 96, 14], [142, 104, 10], [160, 104, 8]]) + taper([[118, 100, 12], [134, 112, 9], [150, 114, 7]]);
  const hind = taper([[56, 94, 20], [40, 102, 11], [28, 98, 7], [14, 102, 6]]) + 'M14 99a4 4 0 1 0 .01 0' + taper([[68, 98, 18], [52, 110, 10], [40, 108, 6.5], [28, 114, 5.5]]) + 'M28 111a3.6 3.6 0 1 0 .01 0';
  const H = sphinxHead(142, 52);
  const tail = taper([[42, 90, 4], [24, 80, 2.6], [12, 70, 1.4]]) + 'M12 70a2.5 3 0 1 0 .01 0';
  return svg(
    [skyEsper(), rimFilter('rim', '#d8e8ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 40, 90, '#e8f0ff', 0.6),
      `<g transform="translate(40 100) scale(.6)">${path(floatCity(R, 60), '#2a3458', 'opacity=".8"')}</g>`, path(cloud(40, 146, 34) + cloud(150, 148, 40), '#c8d0e8', 'opacity=".6"'),
      g('filter="url(#rim)"', [solid(spreadWing(92, 76, 96, 70, -1, 9)), path(tail, SIL), path(hind, SIL), path(body, SIL), path(fore, SIL), path(chest, SIL), path(H.nemes, SIL), path(H.face, SIL), solid(spreadWing(100, 78, 70, 30, -1, 7))]),
      path(H.stripes, 'none', 'stroke="#5a7ac8" stroke-width=".7" opacity=".6"'), path(H.face, 'none', 'stroke="#e8f0ff" stroke-width=".7" opacity=".9"'),
      eye(H.eye[0], H.eye[1], 1, '#9ab8ff'),
      specks(R, 20, 0, 0, 200, 110, '#d8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/* ------------------------------------------------------------------ white-blue-red */

/** WUR 3: a monk in a flying kick above a mountain monastery. */
export function wur3() {
  const R = rng(31003);
  const b = biped({ x: 0, ground: 30, h: 56, build: 1.0, armL: [1.2, -0.2, 2.0, -0.8], armR: [1.0, 0.6, 1.4, 1.6] });
  const u = b.unit;
  const legs = taper([[u * 0.3, b.hipY, u * 0.75], [u * 2.0, b.hipY + u * 0.4, u * 0.55], [u * 3.4, b.hipY + u * 0.6, u * 0.42]]) + taper([[-u * 0.3, b.hipY, u * 0.75], [-u * 1.0, b.hipY + u * 1.4, u * 0.55], [u * 0.2, b.hipY + u * 2.2, u * 0.4]]);
  const sash = `M${r1(-u * 0.7)} ${r1(b.waistY)}q${r1(-u * 2)} ${r1(u * 0.4)} ${r1(-u * 3.4)} ${r1(-u * 0.6)}l${r1(u * 0.3)} ${r1(u * 0.6)}q${r1(u * 1.4)} ${r1(u * 0.6)} ${r1(u * 3.1)} ${r1(u * 0.4)}Z`;
  return svg(
    [skyJeskai(), rimFilter('rim', '#fff0d0', 0.5, -0.8), blur('soft', 1.4), blur('wind', 2)],
    [
      rect('url(#sky)'), pool('sun', 150, 60, 50, '#fff8e0', 0.9),
      peaks(R, 130, 30, 70, 5, '#7a5a6a', 'opacity=".7"'),
      path('M140 130V106L150 96L160 106V130ZM136 106L150 92L164 106ZM144 96L150 86L156 96Z', '#3a2a3a'),
      path('M-6 130H206V146H-6Z', '#3a2a3a'),
      `<g transform="translate(86 50) rotate(-14)">`, g(`filter="url(#rim)" fill="${SIL}"`, [`<clipPath id="mk"><rect x="-40" y="-40" width="80" height="${r1(b.hipY + 40 + u * 0.3)}"/></clipPath><g clip-path="url(#mk)">${fig(b)}</g>`, path(legs, SIL)]), path(sash, '#c83a2a'), '</g>',
      path('M20 70q20 -6 40 0M10 84q24 -6 48 0M26 98q18 -4 36 0', 'none', 'stroke="#ffffff" stroke-width="1" opacity=".6" filter="url(#wind)"'),
      specks(R, 16, 0, 0, 200, 110, '#fff0d0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WUR 4: a staff-wielding monk mid-spin on one foot inside a bright ribbon of wind on a cliff path. */
export function wur4() {
  const R = rng(31004);
  const b = biped({ x: 96, ground: 126, h: 66, build: 1.0, stance: 0.6, armL: [0.9, 0.5, 1.6, 0.0], armR: [0.4, -0.6, 1.3, -1.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const dx = rx - lx, dy = ry - ly, n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
  const staff = `M${r1(lx - ux * 26)} ${r1(ly - uy * 26)}L${r1(rx + ux * 26)} ${r1(ry + uy * 26)}`;
  const legs = taper([[hx - u * 0.3, b.hipY, u * 0.72], [hx - u * 0.5, b.hipY + u * 1.6, u * 0.55], [hx - u * 0.4, b.ground - u * 0.2, u * 0.42]]) + smooth([[hx - u * 0.9, b.ground - u * 0.5], [hx, b.ground - u * 0.5], [hx + u * 0.3, b.ground, 0], [hx - u * 1.0, b.ground, 0]]) + taper([[hx + u * 0.3, b.hipY, u * 0.72], [hx + u * 1.6, b.hipY + u * 0.4, u * 0.55], [hx + u * 1.3, b.hipY + u * 1.8, u * 0.4]]);
  const topknot = `M${r1(hx)} ${r1(hy - u * 0.9)}a${r1(u * 0.35)} ${r1(u * 0.35)} 0 1 0 .01 0`;
  const ribbon = (rx0, ry0, rot, w, col, op) => `<path d="M${96 - rx0} 92a${rx0} ${ry0} 0 1 0 ${rx0 * 2} 0a${rx0} ${ry0} 0 1 0 ${-rx0 * 2} 0" fill="none" stroke="${col}" stroke-width="${w}" opacity="${op}" stroke-dasharray="${rx0 * 2.2} ${rx0 * 0.9}" transform="rotate(${rot} 96 92)"/>`;
  return svg(
    [skyJeskai(), rimFilter('rim', '#fff0d0', 0.5, -0.8), blur('soft', 1.4), blur('wind', 1.2)],
    [
      rect('url(#sky)'), pool('sun', 40, 50, 50, '#fff8e0', 0.9),
      peaks(R, 110, 20, 50, 5, '#8a6a7a', 'opacity=".6"'),
      path('M-6 146V126H140L150 134L160 146Z', '#3a2a3a'), path('M160 146L150 134L140 126', 'none', 'stroke="#5a4a5a" stroke-width="1"'),
      ribbon(52, 12, -16, 3.4, '#ffffff', 0.75), ribbon(40, 9, 12, 2.4, '#bfe0ff', 0.7),
      shadow(92, 127, 24),
      g('filter="url(#rim)"', [`<clipPath id="spin"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 10 + u * 0.3)}"/></clipPath><g clip-path="url(#spin)">${fig(b)}</g>`, path(legs, SIL), stroke(staff, 2.4), path(topknot, SIL), grip(lx, ly, Math.atan2(dy, dx) * 57.3, u * 0.5, SIL, '#000'), grip(rx, ry, Math.atan2(dy, dx) * 57.3, u * 0.5, SIL, '#000')]),
      ribbon(46, 10, 4, 2, '#ffffff', 0.6),
      path(`M${r1(hx - u * 0.8)} ${r1(b.waistY)}h${r1(u * 1.6)}l2 3h${r1(-u * 1.6 - 4)}Z`, '#c83a2a'), path(`M${r1(hx - u * 0.8)} ${r1(b.waistY + 1)}q-8 4 -14 2l2 3q8 0 12 -3Z`, '#c83a2a'),
      specks(R, 16, 0, 0, 200, 110, '#fff0d0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WUR 5: a crane-winged spirit warrior with a glaive gliding over a misty lake. */
export function wur5() {
  const R = rng(31005);
  const b = biped({ x: 100, ground: 104, h: 68, build: 1.0, robe: 0.8, armL: [-0.5, 1.0, -0.8, 1.9], armR: [0.8, -0.2, 1.4, -0.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hat = `M${r1(hx - u * 1.6)} ${r1(hy - u * 0.2)}L${r1(hx)} ${r1(hy - u * 1.3)}L${r1(hx + u * 1.6)} ${r1(hy - u * 0.2)}Z`;
  const glaive = `M${r1(rx - 18)} ${r1(ry + 30)}L${r1(rx + 14)} ${r1(ry - 26)}`;
  const gb = `M${r1(rx + 14)} ${r1(ry - 26)}q6 -10 2 -20q-2 10 -8 14Z`;
  return svg(
    [skyJeskai(), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.4), blur('mist', 4)],
    [
      rect('url(#sky)'), pool('sun', 100, 50, 70, '#fff8e0', 0.8),
      peaks(R, 116, 20, 50, 6, '#8a6a7a', 'opacity=".5"'),
      path('M-6 120H206V146H-6Z', '#5a7a9a'), path('M20 128q10 -2 20 0M140 132q14 -2 28 0', 'none', 'stroke="#ffffff" stroke-width=".7" opacity=".6"'),
      g('filter="url(#rim)"', [solid(spreadWing(hx - u * 0.6, b.shoulderY + u * 0.4, 66, 24, -1, 8)), solid(spreadWing(hx + u * 0.6, b.shoulderY + u * 0.4, 66, 24, 1, 8)), fig(b), path(hat, SIL), stroke(glaive, 1.8), path(gb, SIL), grip(rx, ry, -60, u * 0.5, SIL, '#000')]),
      path(smooth([[-10, 116], [60, 110], [140, 114], [210, 110], [210, 124], [-10, 124]]), '#ffffff', 'opacity=".35" filter="url(#mist)"'),
      eye(hx - u * 0.2, hy + u * 0.1, u * 0.1, '#ffe8a0'), eye(hx + u * 0.2, hy + u * 0.1, u * 0.1, '#ffe8a0', -1),
      specks(R, 16, 0, 0, 200, 110, '#fff0d0', 0.3, 0.8, 0.7),
    ],
  );
}

/** WUR 6: a long whiskered sky dragon coiling around a mountain pagoda. */
export function wur6() {
  const R = rng(31006);
  const spine = [[10, 120, 2], [30, 104, 8], [60, 112, 12], [90, 96, 13], [96, 70, 12], [120, 54, 11], [148, 60, 10], [160, 44, 9]];
  const body = taper(spine);
  const head = smooth([[154, 40], [164, 32], [178, 34], [194, 40, 0], [180, 44], [192, 50, 0], [174, 52], [160, 50]]);
  const antlers = 'M162 36L154 22L160 30L158 18L166 32ZM168 34L166 20L172 30Z';
  const whiskers = 'M190 46C198 50 200 60 194 66M186 50C190 60 186 66 180 70';
  let fins = '';
  for (let i = 1; i < spine.length - 1; i++) { const [x, y, w] = spine[i]; fins += `M${r1(x - 3)} ${r1(y - w / 2)}l3 -7 3 7Z`; }
  const claws = taper([[90, 96, 5], [80, 106, 3], [76, 110, 1.6]]) + taper([[124, 56, 5], [132, 68, 3], [136, 70, 1.6]]);
  const pagoda = 'M70 146V130H130V146ZM66 130L100 118L134 130ZM76 118V108H124V118ZM72 108L100 98L128 108ZM84 98V90H116V98ZM80 90L100 80L120 90ZM99 80V70h2v10Z';
  return svg(
    [skyJeskai(), rimFilter('rim', '#fff0d0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 50, 40, 60, '#fff8e0', 0.9),
      peaks(R, 130, 30, 60, 5, '#8a6a7a', 'opacity=".6"'),
      path(pagoda, '#3a2a3a'), path('M96 136h8v4h-8z', '#ffd070'),
      g('filter="url(#rim)"', [path(body, SIL), path(fins, SIL), path(claws, SIL), path(head, SIL), path(antlers, SIL), stroke(whiskers, 1)]),
      eye(172, 40, 1, '#ffe04a'),
      path(cloud(30, 126, 30) + cloud(176, 130, 30), '#fff0e0', 'opacity=".75"'),
      specks(R, 16, 0, 0, 200, 110, '#fff0d0', 0.3, 0.8, 0.7),
    ],
  );
}
