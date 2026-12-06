import { svg, lin, rad, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, shadow, eye, sparkle, blobPath } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';

const RIM = '#ffe6b0';
const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const gear = (cx, cy, outer, inner, teeth, hole) => {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step, w = step * 0.2;
    const at = (ang, rr) => `${r1(cx + Math.cos(ang) * rr)} ${r1(cy + Math.sin(ang) * rr)}`;
    pts.push(at(a - step * 0.5 + w * 0.4, inner), at(a - w, outer), at(a + w, outer), at(a + step * 0.5 - w * 0.4, inner));
  }
  return `M${pts.join('L')}Z` + blobPath(cx, cy, hole);
};
const workshop = () => lin('sky', [[0, '#16141a'], [0.6, '#3a2e24'], [1, '#6a5034']]);
const dusty = () => lin('sky', [[0, '#2a2420'], [0.55, '#6a5a48'], [1, '#c8a878']]);
const bgGears = (list, op = 0.22) => g(`opacity="${op}" filter="url(#soft)"`, list.map(([x, y, r, t]) => path(gear(x, y, r, r * 0.8, t, r * 0.28), '#8a6a3a', 'fill-rule="evenodd"')));
const glowEye = (x, y, s, color = '#9ae8ff') => `${circ(x, y, s * 2.4, color, 'opacity=".25"')}${circ(x, y, s, color)}${circ(x, y, s * 0.4, '#ffffff')}`;

/** Colorless 0: a tiny clockwork beetle crawling over a workbench. */
export function c0() {
  const R = rng(7000);
  const shell = smooth([[84, 112], [86, 100], [96, 92], [110, 92], [120, 100], [122, 112]]);
  const head = smooth([[120, 106], [126, 101], [132, 104], [130, 112], [122, 113]]);
  const legs = [[90, 112, -1], [102, 113, -1], [114, 112, 1]].map(([x, y, d]) => taper([[x, y, 2], [x + d * 4 - 4, y + 5, 1.4], [x - 6, y + 8, 0.8]]) + taper([[x + 4, y, 2], [x + 10, y + 5, 1.4], [x + 12, y + 8, 0.8]])).join('');
  return svg(
    [workshop(), rimFilter('rim', RIM, -0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), bgGears([[30, 40, 28, 14], [176, 30, 22, 12], [160, 90, 14, 10]]),
      pool('lamp', 104, 60, 80, '#ffe0a0', 0.6),
      path('M-6 120H206V146H-6Z', '#3a2618'), path('M-6 120H206', 'none', 'stroke="#ffd89a" stroke-opacity=".4"'),
      path('M20 128h40M120 132h60', 'none', 'stroke="#2a1a0e" stroke-width=".8"'),
      shadow(106, 121, 44, 0.5),
      g('filter="url(#rim)"', [path(legs, SIL), path(shell, SIL), path(head, SIL), path('M128 103l8-6M130 105l9-2', 'none', `stroke="${SIL}" stroke-width="1"`)]),
      path(gear(103, 103, 6, 4.6, 8, 1.6), '#c89a48', 'fill-rule="evenodd" opacity=".9"'), path('M103 92V114', 'none', 'stroke="#c89a48" stroke-width=".6" opacity=".7"'),
      glowEye(127, 105, 0.9),
      path('M150 126l14-4 2 2-14 4z', '#8a8a90'), circ(40, 130, 2, '#c89a48'), circ(48, 132, 1.4, '#c89a48'),
      specks(R, 16, 40, 30, 170, 110, '#ffe6a8', 0.3, 0.8),
    ],
  );
}

/** Colorless 1: a small clockwork scout on spindly legs, one glowing eye. */
export function c1() {
  const R = rng(7111);
  const b = biped({ x: 100, ground: 122, h: 46, build: 0.7, stance: 0.9, armL: [0.5, 1.2, 0.3, 2.2], armR: [0.8, 0.8, 1.6, 0.6], head: smooth([[0, -1.2], [0.9, -0.9], [1.1, 0], [0.9, 0.8], [0, 1], [-0.9, 0.8], [-1.1, 0], [-0.9, -0.9]]) });
  const [hx, hy] = b.head, u = b.unit;
  return svg(
    [workshop(), rimFilter('rim', RIM, 0.6, -0.8), blur('soft', 1.6)],
    [
      rect('url(#sky)'), bgGears([[34, 36, 26, 14], [170, 44, 30, 16]]),
      pool('lamp', 130, 50, 70, '#ffe0a0', 0.6),
      path('M-6 122H206V146H-6Z', '#3a2618'), path('M-6 122H206', 'none', 'stroke="#ffd89a" stroke-opacity=".4"'),
      shadow(100, 123, 30, 0.5),
      g('filter="url(#rim)"', [fig(b), path(`M${r1(hx)} ${r1(hy - u * 0.6)}V${r1(hy - u * 1.6)}`, 'none', `stroke="${SIL}" stroke-width="1"`), circ(hx, hy - u * 1.7, 1.2, SIL)]),
      glowEye(hx + u * 0.1, hy, u * 0.3),
      path(gear(hx, b.waistY - u * 0.6, u * 0.6, u * 0.46, 8, u * 0.16), '#c89a48', 'fill-rule="evenodd" opacity=".85"'),
      specks(R, 16, 30, 20, 180, 110, '#ffe6a8', 0.3, 0.8),
    ],
  );
}

/** Colorless 2: a clockwork hound with a gear-shaped collar trotting through a foundry. */
export function c2() {
  const R = rng(7222);
  const hound = smooth([[156, 84, 0], [150, 87], [148, 90, 0], [154, 92, 0], [144, 93], [137, 95], [133, 102], [134, 112], [133, 119], [136, 124, 0], [128, 124, 0], [126, 116], [124, 104], [112, 98], [98, 98], [86, 100], [82, 106], [86, 113], [82, 119], [84, 124, 0], [76, 124, 0], [75.5, 118], [78, 112], [72, 104], [68, 94], [70, 84], [84, 80], [104, 81], [120, 79], [128, 75], [130, 66, 0], [136, 73], [140, 66, 0], [142, 76], [148, 80]]);
  const tailSeg = [0, 1, 2, 3, 4].map((i) => `<circle cx="${r1(66 - i * 5)}" cy="${r1(86 - i * 4 + i * i * 0.6)}" r="${r1(3.2 - i * 0.4)}"/>`).join('');
  const farLegs = [taper([[122, 104, 6], [122, 114, 4], [124, 124, 3.6]]), taper([[90, 100, 8], [94, 110, 4], [90, 116, 3.4], [92, 124, 3.2]])];
  return svg(
    [lin('sky', [[0, '#1a0e0a'], [0.6, '#5a2a14'], [1, '#c8642a']]), rimFilter('rim', '#ffd08a', -0.4, -0.9), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('furn', 40, 100, 70, '#ffb04a', 0.8),
      path('M10 124V60h40v64Z', '#2a140a'), path('M18 124V84h24v40Z', '#ff9a3a'), path('M18 84h24', 'none', 'stroke="#fff0b0" stroke-width="1"'),
      bgGears([[150, 40, 30, 16], [184, 80, 18, 10]], 0.3),
      path('M-6 124H206V146H-6Z', '#1e0e08'),
      shadow(100, 125, 70, 0.5),
      g('filter="url(#rim)"', [...farLegs.map((d) => path(d, SIL)), `<g fill="${SIL}">${tailSeg}</g>`, path(hound, SIL)]),
      path('M148 90l1.4 2 1-2M151 90.5l1 1.8 1-1.8', '#ffe0a0'), path('M76 96l8 -6M90 92l8 -4', 'none', 'stroke="#5a3a1a" stroke-width=".8"'),
      path(gear(131, 86, 5.4, 4.2, 10, 1.6), '#c89a48', 'fill-rule="evenodd"'),
      path('M96 90h20M100 94h14', 'none', 'stroke="#5a3a1a" stroke-width=".8"'),
      glowEye(146, 82, 0.9, '#ffcf6a'),
      specks(R, 30, 0, 20, 200, 120, '#ffcf8a', 0.3, 1),
    ],
  );
}

/** Colorless 3: a stone golem sentinel at a ruined gate, runes glowing on its chest. */
export function c3() {
  const R = rng(7333);
  const b = biped({ x: 100, ground: 128, h: 74, build: 1.6, stance: 0.7, armL: [0.3, 1.4, 0.2, 2.6], armR: [0.3, 1.4, 0.2, 2.6] });
  const u = b.unit, [hx, hy] = b.head;
  const chunks = [[hx - u * 1.6, b.shoulderY], [hx + u * 1.6, b.shoulderY]].map(([x, y]) => smooth([[x - u * 0.7, y + u * 0.4], [x - u * 0.6, y - u * 0.5], [x + u * 0.6, y - u * 0.5], [x + u * 0.7, y + u * 0.4]])).join('');
  const headBlock = `M${r1(hx - u * 0.7)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.6)}H${r1(hx + u * 0.7)}V${r1(hy + u * 0.6)}Z`;
  return svg(
    [dusty(), rimFilter('rim', RIM, 0.5, -0.8), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', 150, 60, 70, '#ffe8b0', 0.7),
      path('M20 128V40h18v88ZM162 128V40h18v88Z', '#3a3028'), path('M16 40h26v-8H16zM158 40h26v-8h-26zM38 46H162V54H38Z', '#3a3028'),
      path('M-6 128H206V146H-6Z', '#2a2018'), path('M-6 128H206', 'none', 'stroke="#ffe0a0" stroke-opacity=".35"'),
      shadow(100, 129, 60, 0.5),
      g('filter="url(#rim)"', [fig(b), path(chunks, SIL), path(headBlock, SIL)]),
      path(`M${r1(hx - u * 0.4)} ${r1(b.shoulderY + u * 1.2)}l${r1(u * 0.4)} ${r1(u * 0.8)}l${r1(u * 0.4)} ${r1(-u * 0.8)}M${r1(hx)} ${r1(b.shoulderY + u * 2.0)}v${r1(u * 0.8)}`, 'none', 'stroke="#9ae8ff" stroke-width="1.4"'),
      pool('rune', hx, b.shoulderY + u * 1.6, 12, '#9ae8ff', 0.5),
      path(`M${r1(hx - u * 0.45)} ${r1(hy)}h${r1(u * 0.9)}`, 'none', 'stroke="#9ae8ff" stroke-width="1.6"'),
      specks(R, 16, 0, 20, 200, 120, '#ffe6a8', 0.3, 0.8),
    ],
  );
}

/** Colorless 4: an armored iron juggernaut charging a fortress gate at sunset, battering ram out front. */
export function c4() {
  const R = rng(7444);
  const hull = 'M24 110L26 88L42 70L80 58L120 60L144 72L156 90L156 110Z';
  const plates = Array.from({ length: 8 }, (_, k) => { const t = k / 7, x = 36 + t * 108, y = 82 - Math.sin(t * Math.PI) * 24 - 4; return `M${(x - 6).toFixed(1)} ${(y + 6).toFixed(1)}L${x.toFixed(1)} ${(y - 10).toFixed(1)}L${(x + 6).toFixed(1)} ${(y + 6).toFixed(1)}Z`; }).join('');
  const ram = 'M152 78L170 74L178 84L180 96L170 106L152 104ZM178 84l10 -4 -6 8zM180 96l10 4 -9 2z';
  const skirt = 'M24 104H156V114H24Z';
  const wheels = [46, 90, 134].map((x) => blobPath(x, 116, 14)).join('');
  let rivets = '';
  for (let i = 0; i < 9; i++) rivets += `M${42 + i * 12} 92a1.1 1.1 0 1 0 .01 0`;
  return svg(
    [lin('sky', [[0, '#2a1410'], [0.55, '#a8501e'], [1, '#ffc070']]), rimFilter('rim', RIM, 0.6, -0.8), blur('soft', 1.6), blur('smoke', 5)],
    [
      rect('url(#sky)'), pool('sun', 176, 70, 50, '#ffe8b0', 0.8),
      path('M176 128V60h6v-8h6v8h6v-8h6v8h8v68Z', '#2a1410'), path('M182 128V104l-6 -6 8 -4 -4 -8 10 2V128Z', '#ff9a4a', 'opacity=".5"'),
      path('M-6 128H206V146H-6Z', '#2a1810'),
      path(smooth([[-10, 96], [6, 80], [24, 88], [28, 104], [14, 118], [-10, 120]]), '#a87850', 'opacity=".6" filter="url(#smoke)"'),
      path('M6 104h18M0 112h22M10 96h12', 'none', 'stroke="#ffd8a0" stroke-width="1" opacity=".6"'),
      shadow(96, 129, 140, 0.5),
      g('filter="url(#rim)"', [path(hull, SIL), path(plates, SIL), path(ram, SIL), path(skirt, SIL), path(wheels, SIL)]),
      ...[46, 90, 134].map((x) => path(gear(x, 116, 9.5, 7.5, 12, 2.6), '#c89a48', 'fill-rule="evenodd" opacity=".85"')).join(''),
      path(rivets, '#c89a48'),
      path('M156 86h16', 'none', 'stroke="#ffcf6a" stroke-width="2.2"'), pool('eye', 164, 86, 10, '#ffcf6a', 0.7),
      path('M184 62l6 -6 4 4-5 5ZM190 80l8 -2 1 6-7 1ZM180 50l4 -3 2 3-4 2ZM196 100l6 2-2 5-5-2Z', '#2a1410'),
      ...[[10, 104, 16], [0, 94, 12], [22, 116, 10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.6}" fill="#c8986a" opacity=".55" filter="url(#smoke)"/>`).join(''),
    ],
  );
}

/** Colorless 5: an ancient stone guardian rising from one knee in a temple, light pouring from its cracks. */
export function c5() {
  const R = rng(7555);
  const torso = smooth([[84, 48], [116, 48], [126, 56], [124, 78], [116, 92], [86, 92], [76, 78], [74, 56]]);
  const head = 'M88 48V28L94 22H106L112 28V48Z';
  const brow = 'M86 32H114V36H86Z';
  const knee = taper([[110, 90, 14], [132, 98, 11], [134, 126, 9]]);
  const backLeg = taper([[90, 90, 14], [80, 112, 11], [56, 124, 9]]);
  const foot = 'M126 124H146V130H124Z';
  const shin = 'M42 120H70V130H40Z';
  const armR = taper([[122, 58, 11], [134, 78, 8], [130, 96, 7]]);
  const fistR = 'M124 94a8 7 0 1 0 .01 0';
  const armL = taper([[78, 58, 11], [62, 84, 8], [60, 118, 7]]);
  const fistL = 'M52 118H68V130H52Z';
  let cracks = '';
  for (const [x0, y0] of [[100, 56], [92, 66], [108, 70], [98, 80], [126, 104], [70, 100]]) { let x = x0, y = y0; cracks += `M${x} ${y}`; for (let k = 0; k < 3; k++) { x += between(R, -4, 4); y += between(R, 3, 6); cracks += `L${r1(x)} ${r1(y)}`; } }
  const debris = 'M120 30l3-2 2 3-3 2zM132 22l2-1 1 2-2 1zM78 26l3-1 1 3-3 1zM70 18l2-1 1 2-2 1z';
  return svg(
    [lin('sky', [[0, '#1a1428'], [0.55, '#5a3a6a'], [1, '#d8a060']]), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6), blur('glow', 2.5)],
    [
      rect('url(#sky)'), pool('l', 100, 30, 90, '#ffe8b0', 0.55),
      path('M8 130V20h16v110ZM176 130V20h16v110Z', '#2a2030'), path('M4 20h24v-6H4zM172 20h24v-6h-24z', '#2a2030'),
      path('M-6 130H206V146H-6Z', '#1e1622'),
      g('filter="url(#rim)"', [path(backLeg, SIL), path(shin, SIL), path(armL, SIL), path(fistL, SIL), path(torso, SIL), path(knee, SIL), path(foot, SIL), path(armR, SIL), path(fistR, SIL), path(head, SIL), path(brow, SIL), path(debris, SIL)]),
      path(cracks, 'none', 'stroke="#ffe8a0" stroke-width="2.4" stroke-linecap="round" filter="url(#glow)" opacity=".8"'), path(cracks, 'none', 'stroke="#fffbe0" stroke-width=".9" stroke-linecap="round"'),
      path('M93 40h5M102 40h5', 'none', 'stroke="#ffe8a0" stroke-width="2"'),
      specks(R, 30, 20, 10, 180, 130, '#ffe8b0', 0.3, 1),
    ],
  );
}

/** Colorless 6: a crystal golem in a glittering cave, faceted shards on its shoulders. */
export function c6() {
  const R = rng(7666);
  const b = biped({ x: 100, ground: 132, h: 100, build: 1.45, stance: 0.9, armL: [0.8, 0.9, 1.6, 1.6], armR: [0.8, 0.9, 1.6, 1.6] });
  const u = b.unit, [hx, hy] = b.head;
  const shard = (x, y, h, lean) => `M${r1(x - 3)} ${r1(y)}L${r1(x + lean)} ${r1(y - h)}L${r1(x + 3)} ${r1(y)}Z`;
  const shards = [shard(hx - u * 1.4, b.shoulderY, 16, -4), shard(hx - u * 1.0, b.shoulderY - 1, 22, -2), shard(hx + u * 1.0, b.shoulderY - 1, 22, 2), shard(hx + u * 1.4, b.shoulderY, 16, 4), shard(hx, hy - u * 0.6, 12, 0)].join('');
  let cave = '';
  for (let i = 0; i < 10; i++) { const x = between(R, -6, 206), h = between(R, 10, 28); cave += shard(x, 146, h, between(R, -3, 3)) + shard(between(R, -6, 206), -2 + 0.01, -h * 0.8, between(R, -3, 3)); }
  return svg(
    [lin('sky', [[0, '#0a0e1e'], [0.6, '#24306a'], [1, '#5a6aa8']]), rimFilter('rim', '#d8f4ff', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 70, 90, '#bfe8ff', 0.45),
      path(cave, '#3a4a8a', 'opacity=".8"'),
      path('M-6 132H206V146H-6Z', '#141a36'),
      shadow(100, 133, 70, 0.5),
      g('filter="url(#rim)"', [fig(b), path(shards, SIL)]),
      path(shards, 'none', 'stroke="#bfe8ff" stroke-width=".8"'),
      glowEye(hx - u * 0.3, hy, u * 0.14, '#bfe8ff'), glowEye(hx + u * 0.3, hy, u * 0.14, '#bfe8ff'),
      path(sparkle(40, 40, 3) + sparkle(160, 60, 2.4) + sparkle(70, 100, 2) + sparkle(150, 110, 2.6), '#ffffff'),
      specks(R, 30, 0, 0, 200, 140, '#d8f4ff', 0.3, 1),
    ],
  );
}

/** Colorless 7: a many-eyed void horror forcing its way through a vast tear in the sky. */
export function c7() {
  const R = rng(7777);
  const rift = 'M24 8L50 30L36 52L68 64L56 90L96 100L108 82L134 94L144 70L170 76L160 50L184 30L160 12L132 22L114 2L90 16L66 0Z';
  const head = smooth([[92, 30], [112, 30], [128, 46], [130, 66], [118, 86], [96, 92], [78, 84], [70, 64], [74, 44]]);
  const tents = [taper([[80, 80, 12], [58, 98, 8], [34, 104, 5], [12, 96, 2.4], [-4, 82, 0.6]]), taper([[94, 90, 12], [88, 112, 8], [70, 130, 5], [64, 150, 1.4]]), taper([[116, 86, 11], [128, 110, 7], [150, 124, 4], [176, 122, 2], [204, 108, 0.6]]), taper([[126, 64, 9], [152, 68, 6], [174, 58, 3.4], [194, 42, 1]]), taper([[74, 60, 8], [48, 58, 5], [28, 48, 2], [18, 34, 0.6]]), taper([[108, 92, 8], [116, 118, 5], [112, 140, 2], [120, 152, 0.6]])];
  const eyesAt = [[100, 52, 5], [116, 62, 2.2], [86, 66, 2.0], [104, 74, 1.6], [120, 46, 1.2], [84, 46, 1.0], [96, 84, 1.0], [114, 78, 0.9]];
  return svg(
    [lin('sky', [[0, '#14061e'], [0.55, '#4a1a5a'], [1, '#a83a7a']]), rimFilter('rim', '#f0d8ff', 0, -1), blur('soft', 2), blur('glow', 4)],
    [
      rect('url(#sky)'),
      path(rift, '#f0c8ff', 'filter="url(#glow)"'), path(rift, '#05030a'), path(rift, 'none', 'stroke="#ffe8ff" stroke-width="1.6"'),
      specks(R, 30, 50, 6, 150, 70, '#ffffff', 0.3, 0.8, 1),
      path('M-6 132L30 122L60 130L90 120L130 128L170 118L206 126V146H-6Z', '#1a0a1e'),
      g('filter="url(#rim)"', [...tents.map((d) => path(d, SIL)), path(head, SIL)]),
      ...eyesAt.map(([x, y, sz]) => `<ellipse cx="${x}" cy="${y}" rx="${sz}" ry="${r1(sz * 0.7)}" fill="#ffb8f0"/><ellipse cx="${x}" cy="${y}" rx="${r1(sz * 0.28)}" ry="${r1(sz * 0.6)}" fill="#000"/>`).join(''),
      specks(R, 40, 0, 40, 200, 140, '#f0d8ff', 0.3, 1),
    ],
  );
}

/** Colorless 8 and up: a colossal plated iron titan striding over a walled city, steam venting. */
export function c8() {
  const R = rng(7888);
  const b = biped({ x: 100, ground: 138, h: 112, build: 1.55, stance: 1.0, armL: [0.8, 1.0, 1.2, 2.2], armR: [0.9, 0.6, 1.4, 1.6] });
  const u = b.unit, [hx, hy] = b.head;
  const pauldrons = [-1, 1].map((d) => `M${r1(hx + d * u * 0.9)} ${r1(b.shoulderY - u * 0.3)}L${r1(hx + d * u * 2.4)} ${r1(b.shoulderY - u * 0.5)}L${r1(hx + d * u * 2.6)} ${r1(b.shoulderY + u * 0.7)}L${r1(hx + d * u * 1.2)} ${r1(b.shoulderY + u * 0.9)}Z`).join('');
  const helm = `M${r1(hx - u * 0.75)} ${r1(hy + u * 0.7)}V${r1(hy - u * 0.5)}L${r1(hx)} ${r1(hy - u * 1.1)}L${r1(hx + u * 0.75)} ${r1(hy - u * 0.5)}V${r1(hy + u * 0.7)}Z`;
  const vents = [-1, 1].map((d) => `M${r1(hx + d * u * 1.6)} ${r1(b.shoulderY - u * 0.5)}h${r1(d * u * 0.4)}v${r1(-u * 0.8)}h${r1(-d * u * 0.4)}Z`).join('');
  let rivets = '';
  for (let i = 0; i < 5; i++) rivets += `M${r1(hx - u * 0.8 + i * u * 0.4)} ${r1(b.shoulderY + u * 1.2)}a.9 .9 0 1 0 .01 0M${r1(hx - u * 0.8 + i * u * 0.4)} ${r1(b.waistY)}a.9 .9 0 1 0 .01 0`;
  let city = 'M-6 146V124';
  let x = -6;
  while (x < 206) { const w = between(R, 7, 12), h = between(R, 8, 22); city += `H${r1(x)}V${r1(136 - h)}${R() < 0.4 ? `L${r1(x + w / 2)} ${r1(130 - h)}L${r1(x + w)} ${r1(136 - h)}` : `H${r1(x + w)}`}V136`; x += w; }
  city += 'H206V146Z';
  let windows = '';
  for (let i = 0; i < 24; i++) windows += `M${r1(between(R, 0, 200))} ${r1(between(R, 124, 134))}h1.4v1.6h-1.4z`;
  return svg(
    [dusty(), rimFilter('rim', RIM, 0.6, -0.8), blur('soft', 1.6), blur('smoke', 5)],
    [
      rect('url(#sky)'), pool('sun', 160, 50, 70, '#ffe8b0', 0.7),
      path(smooth([[hx + u * 1.8, b.shoulderY - u * 1.4], [hx + u * 2.6, b.shoulderY - u * 3], [hx + u * 4.4, b.shoulderY - u * 4], [hx + u * 5, b.shoulderY - u * 2]]), '#c8b8a0', 'opacity=".55" filter="url(#smoke)"'),
      g('filter="url(#rim)"', [fig(b), path(pauldrons, SIL), path(vents, SIL), path(helm, SIL)]),
      path(rivets, '#8a7050'), path(`M${r1(hx - u * 1.0)} ${r1(b.shoulderY + u * 0.9)}h${r1(u * 2)}M${r1(hx - u * 1.0)} ${r1(b.shoulderY + u * 1.9)}h${r1(u * 2)}`, 'none', 'stroke="#3a3028" stroke-width="1"'),
      path(`M${r1(hx - u * 0.5)} ${r1(hy)}h${r1(u)}`, 'none', 'stroke="#ffcf6a" stroke-width="2"'), pool('visor', hx, hy, 8, '#ffcf6a', 0.6),
      path(city, '#2a2018'), path(windows, '#ffcf6a'),
    ],
  );
}
