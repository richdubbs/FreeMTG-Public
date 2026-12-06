import { svg, lin, rad, blur, rect, path, g, circ, ridge, pine, oak, blobPath, fern, grass, specks, shafts, smooth, rimFilter, rng, between, r1, shadow, moon, eye, ramp } from './kit.mjs';
import { quadruped, taper, HEADS } from './anatomy.mjs';
import { beast } from './beasts.mjs';

/** Turn template points of the head (x beyond `from`) about a pivot: lifts or lowers the head. */
const turnHead = (pts, from, [cx, cy], deg) => pts.map(([x, y, t]) => { if (x < from) return [x, y, t]; const r = (deg * Math.PI) / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r), t]; });

const GLOW = '#eaffb0';
const skyG = (top, mid, bot) => lin('sky', [[0, top], [0.58, mid], [1, bot]]);
/** Fur colored top to bottom in picture space: light back, body color, darker belly, dark lower legs. */
const fur = (id, y0, y1, c) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset=".7" stop-color="${c[2]}"/><stop offset=".78" stop-color="${c[3]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>`;
const trunk = (x, w, top, fill, lean = 0) => path(`M${x - w / 2} 142C${x - w * 0.4} 100 ${x - w * 0.35 + lean} 40 ${x - w * 0.3 + lean} ${top}H${x + w * 0.3 + lean}C${x + w * 0.35 + lean} 40 ${x + w * 0.4} 100 ${x + w / 2} 142Z`, fill);

/** 1: a squirrel holding an acorn on a toadstool, forest floor close up. */
export function g1() {
  const R = rng(101);
  const body = smooth([[110, 68, 0], [108, 71.5], [104.5, 73.5], [104, 77], [106.5, 82], [105, 88], [107, 92.5, 0], [97, 93.5], [89.5, 92], [87, 86], [88.5, 78], [91.5, 71], [94.5, 65], [94.5, 60], [95.5, 55.5], [95.5, 49.5, 0], [98.5, 55.5], [101.5, 57], [102.5, 51.5, 0], [104.5, 58.5], [107.5, 62], [109, 65]]);
  const tail = smooth([[90, 91], [81, 88], [75, 80], [73, 70], [76, 60], [81, 52], [88, 46], [95, 43], [101, 45], [100, 50], [94, 53], [90, 60], [88, 70], [90, 79], [93, 86]]);
  return svg(
    [skyG('#0b2014', '#24502b', '#6f9437'), rad('sun', [[0, GLOW, 0.85], [1, GLOW, 0]], 0.72, 0.12, 0.55), lin('ray', [[0, GLOW, 0.45], [1, GLOW, 0]]), rimFilter('rim', GLOW, -0.5, -0.7, 1.4, 0.7), blur('soft', 1.4), lin('sq', [[0, '#c8682a'], [1, '#6a2a10']]), lin('sqt', [[0, '#d8783a'], [1, '#7a3414']], 1, 0), lin('stem', [[0, '#e4d6ac'], [0.6, '#c2ad80'], [1, '#8a7650']], 1, 0), rad('cap', [[0, '#d0482a'], [0.7, '#9a2a18'], [1, '#5a160c']], 0.4, 0.3, 0.8)],
    [
      rect('url(#sky)'), rect('url(#sun)'), shafts([[128, 14], [156, 7], [104, 5]], 'ray', -36),
      g('opacity=".75" filter="url(#soft)"', [trunk(16, 12, -2, '#173521'), trunk(58, 8, -2, '#173521'), trunk(176, 14, -2, '#173521')]),
      ridge(R, 118, 3, 5, '#132a17'),
      path('M30 122Q38 110 46 122Q38 124 30 122ZM36 122h4v12h-4zM152 124Q158 115 164 124Q158 126 152 124ZM156 124h3v10h-3z', '#2c5a2c'),
      shadow(100, 136, 40, 0.5),
      path('M94 101C92 112 93 124 89 136H111C107 124 108 112 106 101Z', 'url(#stem)'),
      path('M93 108C97 111 103 111 107 108L108 112C103 115 97 115 92 112Z', '#f2e8c8'),
      path('M70 101C76 84 124 84 130 101C118 105 82 105 70 101Z', 'url(#cap)'),
      path('M74 101C90 104 110 104 126 101C112 107 88 107 74 101Z', '#3a120a', 'opacity=".6"'),
      circ(80, 96, 2, '#f3e3c0'), circ(97, 89.5, 2.4, '#f3e3c0'), circ(113, 92, 2, '#f3e3c0'), circ(123, 98, 1.3, '#f3e3c0'), circ(88, 92, 1.2, '#f3e3c0'),
      `<g transform="translate(100 93) scale(1.22) translate(-100 -93)">`, g('filter="url(#rim)"', [path(tail, 'url(#sqt)'), path(body, 'url(#sq)'), `<path d="${taper([[103, 76, 3.6], [107, 76, 2.8], [109, 73.5, 2.2]])}" fill="#000"/>`, `<path d="${taper([[101, 78, 3.2], [105, 79, 2.6], [108.5, 76.5, 2]])}" fill="#000"/>`, `<path d="${smooth([[90, 92.5], [92, 84], [99, 81], [104, 86], [104, 91], [112, 92, 0], [112, 94, 0], [92, 94]])}" fill="#000"/>`, `<path d="M96 51l-1.6-4 2.6 3zM102.5 52l.2-4.6 1.4 4z" fill="#000"/>`]),
      
      circ(109.8, 67.8, 0.9, '#1a0a04'),
      
      `<ellipse cx="110.5" cy="74" rx="4.6" ry="5.4" fill="#d8964e"/><ellipse cx="109.4" cy="72.6" rx="1.4" ry="2" fill="#f8d8a0" opacity=".7"/><path d="M105.6 71.4Q110.5 65.8 115.4 71.4Z" fill="#5a3418"/><path d="M110.5 66.4v-2" stroke="#5a3418" stroke-width="1"/>`, `<path d="${taper([[107, 77, 2.4], [108.8, 75.6, 1.8]])}" fill="#0b0a0c"/>`,
      eye(104.3, 62.6, 1.3, '#1a0a04'),
      circ(104.6, 62.2, 0.4, '#ffffff'), '</g>',
      grass(R, 128, 142, 70, '#0e2412', 6, 14),
      fern(-2, 142, 64, -1.0, 0.06, '#0f2a16', 14), fern(202, 142, 60, -2.15, -0.06, '#0f2a16', 14),
      specks(R, 22, 0, 10, 200, 120, GLOW, 0.4, 1.2),
    ],
  );
}

/** 2: a red fox stalking through a glade: head low, one paw raised, brush straight out. */
export function g2() {
  const R = rng(202);
  const fox = smooth([[160, 104, 0], [152, 107], [146, 108], [140, 108.5], [135, 111.5], [133, 114.5], [137, 115.5], [139.5, 118], [139, 121, 0], [135, 121.5], [131.5, 118.5], [127, 116.5], [120, 116], [112, 115], [107, 114], [105.5, 118], [104.5, 122.5, 0], [97, 122.5, 0], [94, 117, 0], [91, 108], [91, 100], [88, 101.5], [76, 104.5], [62, 106], [50, 102], [42, 96, 0], [52, 89.5], [66, 89.5], [80, 94], [88, 96.5], [94, 92.5], [106, 88.5], [120, 85.5], [128, 85.5], [134, 90], [137.5, 94], [136.5, 89.5], [135.5, 83, 0], [140.5, 90], [143, 89.5], [143.5, 83, 0], [146, 92.5], [149.5, 97], [156, 101]]);
  const farLegs = [taper([[127, 110, 6.5], [127.5, 117, 4.4], [130, 122.5, 3.8]]), taper([[97, 104, 9.5], [95, 115, 4.4], [97.5, 122.5, 3.6]])];
  return svg(
    [skyG('#102a1c', '#2e5f33', '#a7c060'), rad('sun', [[0, '#fff6c0', 0.9], [1, '#fff6c0', 0]], 0.3, 0.45, 0.45), rimFilter('rim', '#fff2c0', -0.5, -0.6), blur('soft', 1.6), blur('mist', 4), ramp('fox', 10, 100, ['#f49040', '#d8641e', '#c0521a', '#b04a1a', '#b04a1a', '#2a140c', '#1a0c06'])],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      g('filter="url(#soft)" opacity=".5"', [trunk(40, 6, -2, '#2a5a32'), trunk(70, 5, -2, '#2a5a32'), trunk(150, 7, -2, '#2a5a32'), oak(R, 40, 40, 70, '#2a5a32'), oak(R, 152, 36, 76, '#2a5a32')]),
      ridge(R, 106, 3, 4, '#4f8a4a', 'opacity=".45" filter="url(#mist)"'),
      trunk(8, 16, -2, '#122e1a'), trunk(188, 18, -2, '#122e1a'),
      path(smooth([[-6, 124], [40, 120], [100, 122], [160, 119], [206, 124], [206, 146], [-6, 146]]), '#1a3a1f'),
      shadow(100, 123, 76),
      `<g transform="translate(100 123) scale(1.22) translate(-100 -122)">`, g('filter="url(#rim)"', [...farLegs.map((d) => path(d, '#000')), path(fox, '#000')]), eye(147.5, 99.5, 1.0, '#ffd040'), '</g>',
      grass(R, 126, 142, 70, '#10291a', 6, 15),
      fern(-4, 142, 50, -0.8, 0.05, '#0c2414', 12), fern(150, 142, 34, -1.9, -0.05, '#0c2414', 10), fern(60, 142, 26, -1.3, 0.04, '#0c2414', 9),
      specks(R, 16, 0, 20, 200, 110, GLOW, 0.4, 1),
    ],
  );
}

/** 3: a grey wolf on an outcrop, head thrown back, howling at a full moon. */
export function g3() {
  const R = rng(303);
  const lift = (p) => turnHead(p, 66, [70, 42], -50);
  const ruff = smooth([[62, 34], [64, 28, 0], [67, 33], [71, 30, 0], [71, 37], [77, 37, 0], [74, 42], [80, 46, 0], [75, 49], [80, 55, 0], [74, 56], [77, 62, 0], [70, 60], [60, 50]]);
  const tail = [[13, 47], [4, 50], [-3, 60], [-5, 72], [-1, 84, 0], [3, 80], [6, 86, 0], [8, 74], [10, 62], [15, 53]];
  const b = beast({ kind: 'canine', x: 96, ground: 114, s: 1.0, legs: { fn: 6, ff: -6, hn: -8, hf: 8 }, fill: 'url(#wolf)', farFill: '#3a4442', bodyEdit: lift, tail, open: 1, extra: `<path d="${smooth(turnHead([[70, 24], [69, 8, 0], [76, 20]], 66, [70, 42], -50))}"/><path d="${ruff}"/><path d="${smooth([[20, 43], [34, 41], [50, 43], [60, 39], [56, 48], [40, 50], [24, 50]])}" fill="#4a5654" opacity=".8"/>` });
  const eyeP = turnHead([[86, 26]], 66, [70, 42], -50)[0];
  return svg(
    [skyG('#06141a', '#183a36', '#3e6a52'), rimFilter('rim', '#f2ffd8', 0.5, -0.7), blur('soft', 1.2), ramp('wolf', 0, 100, ['#d8e0dc', '#a8b4b0', '#8a9692', '#7a8682', '#5a6462'])],
    [
      rect('url(#sky)'), moon(162, 24, 15, '#f2ffd8', 4),
      specks(R, 30, 0, 0, 200, 60, '#f2ffd8', 0.2, 0.6, 0.7),
      g('filter="url(#soft)" opacity=".7"', Array.from({ length: 14 }, (_, i) => pine(i * 15 + between(R, -4, 4), 118, between(R, 26, 40), '#1d4232'))),
      g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + between(R, -6, 6) + (i > 3 ? 20 : -20), 140, between(R, 44, 60), '#0d241b'))),
      path(smooth([[40, 146], [48, 120], [66, 114], [110, 112], [138, 116], [154, 128], [160, 146]]), '#16271f'),
      path('M66 114.5C82 112 112 111.5 138 116', 'none', 'stroke="#f2ffd8" stroke-opacity=".4" stroke-width="1"'),
      shadow(100, 115, 66),
      g('filter="url(#rim)"', [b.svg]),
      eye(b.at(...eyeP)[0], b.at(...eyeP)[1], 1.2, '#e8ff9a'),
      specks(R, 10, 0, 80, 200, 135, '#d8ff8a', 0.4, 1),
    ],
  );
}

/** 4: a brown bear wading a stream as a fish leaps clear of the water. */
export function g4() {
  const R = rng(404);
  const bear = smooth([[161, 78, 0], [157.5, 82], [151, 83], [146, 85.5], [140, 87.5], [135, 90], [133.5, 96], [134.5, 106], [134.5, 116], [137, 124.5, 0], [118, 124.5, 0], [118, 114], [117, 104], [112, 102], [96, 103], [86, 101], [83, 106], [83, 114], [86, 124.5, 0], [63, 124.5, 0], [62, 114], [59, 104], [55, 94], [53, 82], [57, 72], [70, 66], [86, 64], [100, 60], [110, 52], [118, 48], [125, 53], [129, 60], [129.5, 55], [133, 52.5], [136.5, 55], [139.5, 54], [143, 57], [145, 63], [150, 67.5], [156, 71], [159.5, 74.5]]);
  const farLegs = [taper([[110, 98, 15], [109, 112, 13], [110, 124, 12.5]]), taper([[92, 98, 15], [95, 112, 12.5], [97, 124, 12]])];
  const fmx = 152, fmy = 84;
  return svg(
    [skyG('#0a1d16', '#23452f', '#7a9850'), rad('sun', [[0, '#fff2b0', 0.75], [1, '#fff2b0', 0]], 0.78, 0.45, 0.5), rimFilter('rim', '#fff4c0', 0.6, -0.7), blur('soft', 1.8), blur('mist', 5), fur('bear', 28, 100, ['#b07c44', '#7a4c28', '#5a3820', '#4a2e1a']), lin('water', [[0, '#4a8a98'], [1, '#123a48']])],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      g('filter="url(#soft)" opacity=".6"', Array.from({ length: 12 }, (_, i) => pine(i * 18 + between(R, -5, 5), 104, between(R, 40, 60), '#2b5238'))),
      ridge(R, 98, 2, 3, '#a6c27a', 'opacity=".25" filter="url(#mist)"'),
      pine(6, 140, 110, '#0e2619'), pine(196, 140, 104, '#0e2619'),
      path('M-6 108C40 104 150 104 206 108V146H-6Z', '#18301f'),
      g('filter="url(#rim)"', [...farLegs.map((d) => path(d, '#000')), path(bear, '#000')]),
      eye(147, 66, 0.9, '#ffd060'),
      path('M-6 121C40 119 150 119 206 122V146H-6Z', 'url(#water)'),
      path('M8 124h26M52 130h20M150 128h34M30 136h40M110 138h46', 'none', 'stroke="#d8f0f0" stroke-opacity=".55" stroke-width=".7"'),
      ...[[127, 121.5, 11], [74, 121.5, 12]].map(([x, y, w]) => `<ellipse cx="${r1(x)}" cy="${y}" rx="${w}" ry="2.2" fill="none" stroke="#e8ffff" stroke-width=".9" opacity=".75"/>`).join(''),
      `<g transform="translate(${r1(fmx)} ${r1(fmy)}) rotate(-6) scale(1.05)"><path d="M-10 0C-6-5 4-5 8 0C4 4-6 4-10 0ZM8 0L14-4L13 4Z" fill="#c8dce4"/><path d="M-8 0C-4-2 2-2 6 0" fill="none" stroke="#ffffff" stroke-width=".6"/><path d="M-4.5-1.2a1 1 0 1 0 .01 0" fill="#122"/></g>`,
      ...[[fmx - 2, 112, 1.6], [fmx + 2, 106, 1.3], [fmx + 8, 110, 1.5], [fmx + 12, 114, 1.2], [fmx + 5, 100, 1]].map(([x, y, r]) => path(`M${x} ${y - r * 1.8}Q${x + r} ${y} ${x} ${y + r}Q${x - r} ${y} ${x} ${y - r * 1.8}Z`, '#e8ffff', 'opacity=".85"')).join(''),
      `<ellipse cx="${r1(fmx + 4)}" cy="117" rx="10" ry="2" fill="none" stroke="#e8ffff" stroke-width=".9" opacity=".8"/>`,
      specks(R, 18, 0, 30, 200, 100, GLOW, 0.4, 1),
    ],
  );
}

/** 5: a great stag seen from low down, head high, antlers catching the light, in a misty clearing. */
export function g5() {
  const R = rng(505);
  const thick = (p) => p.map(([x, y, t]) => (x > 64 && x < 82 && y > 26 && y < 54 ? [x + (x > 74 ? 2.5 : -1.5), y, t] : [x, y, t]));
  const beam = (bx, by, dir) => {
    const B = [[bx, by, 2.6], [bx + dir * 4, by - 7, 2.1], [bx + dir * 10, by - 13, 1.6], [bx + dir * 14, by - 19, 1], [bx + dir * 13, by - 24, 0.5]];
    const tines = [[1, 7, -1], [2, 6.5, 1], [3, 5, -1]].map(([i, l, sd]) => { const [px, py] = B[i]; return taper([[px, py, 1.5], [px + dir * sd * 3 + dir * 1, py - l * 0.6, 1], [px + dir * sd * 5 + dir * 2, py - l, 0.4]]); });
    return [taper(B), ...tines].map((d) => `<path d="${d}"/>`).join('');
  };
  const antlers = (fill, farFill = fill) => `<g transform="translate(77 15) scale(1.7) translate(-77 -15)"><g fill="${farFill}">${beam(78, 15, 1)}</g><g fill="${fill}">${beam(76, 15, -1)}</g></g>`;
  const b = beast({ kind: 'deer', x: 96, ground: 138, s: 1.0, legs: { fn: 6, ff: -6, hn: -6, hf: 8 }, fill: 'url(#deer)', farFill: '#3a2614', bodyEdit: thick,
    extra: `${antlers('#7a5434', '#4a3420')}<path d="${smooth([[72, 30], [78, 40], [79, 50], [74, 56, 0], [72, 46]])}" fill="#6a4628"/><path d="M66 99h7v1.5h-7zM20 99h7v1.5h-7z" fill="#1a0e06"/><path d="${smooth([[16, 44], [21, 43], [20, 52], [15, 50]])}" fill="#f0e6d4"/><circle cx="98" cy="24.6" r="1.2" fill="#120804"/>` });
  return svg(
    [skyG('#0e2a22', '#3a6a4c', '#c8dc9a'), rad('sun', [[0, '#fffbe0', 1], [1, '#fffbe0', 0]], 0.6, 0.85, 0.6), lin('ray', [[0, '#fffbe0', 0.5], [1, '#fffbe0', 0]]), rimFilter('rim', '#fffbe0', 0.3, -0.8), blur('soft', 2), blur('mist', 6), blur('glowA', 2.5), fur('deer', 8, 100, ['#d09a60', '#9a6838', '#7a4e2a', '#5a3820'])],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      shafts([[80, 10], [108, 16], [142, 9]], 'ray', 10),
      g('filter="url(#soft)" opacity=".5"', [trunk(30, 7, -2, '#2a5440'), trunk(60, 5, -2, '#2a5440'), trunk(170, 7, -2, '#2a5440'), oak(R, 30, 46, 80, '#2a5440'), oak(R, 172, 44, 80, '#2a5440')]),
      trunk(4, 18, -2, '#0d241b'), trunk(196, 20, -2, '#0d241b'),
      ridge(R, 120, 2, 4, '#e8f2c8', 'opacity=".35" filter="url(#mist)"'),
      ridge(R, 128, 1.5, 4, '#1c3a28'),
      shadow(96, 139, 66),
      `<g filter="url(#glowA)" opacity=".75" transform="translate(${r1(b.at(0, 0)[0])} ${r1(b.at(0, 0)[1])}) scale(1)">${antlers('#f4ffc0')}</g>`,
      g('filter="url(#rim)"', [b.svg]),
      eye(b.eye[0], b.eye[1], 1.1, '#1a0e06'),
      ridge(R, 132, 1.5, 6, '#e8f2c8', 'opacity=".35" filter="url(#mist)"'),
      grass(R, 128, 142, 110, '#11291c', 6, 16),
      fern(-4, 142, 46, -0.9, 0.05, '#0c2216', 12), fern(204, 142, 50, -2.2, -0.05, '#0c2216', 12),
      specks(R, 24, 0, 10, 200, 120, '#fffbe0', 0.3, 0.9),
    ],
  );
}

/** 6: an ancient treefolk striding through a forest that reaches only its knees. */
export function g6() {
  const R = rng(606);
  const trunk = smooth([[90, 100], [88, 88, 0], [85, 84], [87, 76], [85, 62], [82, 56, 0], [86, 52], [88, 42], [94, 36], [108, 35], [114, 42], [118, 50, 0], [115, 54], [117, 64], [114, 72, 0], [118, 76], [116, 88], [114, 100]]);
  const legs = [taper([[92, 96, 15], [84, 108, 13], [80, 120, 12], [74, 130, 11]]), taper([[110, 96, 15], [120, 108, 12.5], [130, 118, 11], [138, 128, 9.5]])];
  const toes = 'M62 134C64 128 74 126 84 130L88 134ZM64 132L54 137L64 134.5ZM78 131L80 138L84 133ZM128 130C132 124 142 122 150 128L152 131ZM146 127L158 131L148 130ZM132 128L130 134L136 129Z';
  const limb = (pts) => taper(pts);
  const arms = [limb([[90, 52, 10], [76, 42, 8], [64, 30, 6], [56, 18, 4]]), limb([[66, 32, 3], [58, 30, 2], [50, 26, 1]]), limb([[60, 24, 2.6], [52, 14, 1.2]]), limb([[58, 20, 2.4], [62, 8, 1]]),
    limb([[112, 56, 10], [128, 60, 8], [142, 56, 6], [154, 48, 4]]), limb([[146, 54, 3], [156, 60, 2], [164, 60, 1]]), limb([[152, 50, 2.6], [162, 44, 1.2]]), limb([[150, 50, 2.4], [154, 38, 1]])];
  const crownBranches = [limb([[96, 38, 6], [90, 26, 4], [84, 16, 2]]), limb([[102, 36, 6], [102, 22, 4], [100, 10, 2]]), limb([[108, 38, 6], [114, 26, 4], [122, 18, 2]]), limb([[92, 32, 3], [80, 28, 2], [74, 24, 1]]), limb([[112, 32, 3], [126, 30, 2], [132, 26, 1]])];
  let leaves = '';
  for (const [cx, cy, r] of [[84, 14, 9], [100, 9, 10], [122, 16, 9], [74, 22, 7], [132, 24, 7], [92, 20, 7], [111, 19, 7], [52, 11, 5], [62, 6, 4], [164, 42, 5], [166, 58, 4], [156, 36, 4]]) {
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + between(R, 0, 0.5); leaves += blobPath(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.45, r * between(R, 0.35, 0.5)); }
  }
  return svg(
    [skyG('#0a2018', '#2f5a3a', '#a2b86a'), rad('sun', [[0, '#f8ffd0', 0.8], [1, '#f8ffd0', 0]], 0.5, 0.25, 0.6), rimFilter('rim', GLOW, -0.6, -0.9), blur('soft', 1.6), blur('mist', 5)],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      g('filter="url(#soft)" opacity=".55"', Array.from({ length: 16 }, (_, i) => pine(i * 13 + between(R, -4, 4), 118, between(R, 20, 30), '#30603e'))),
      ridge(R, 112, 2, 3, '#d8ecb0', 'opacity=".3" filter="url(#mist)"'),
      shadow(104, 135, 96, 0.4),
      g('filter="url(#rim)"', [path(leaves, '#000'), ...crownBranches.map((d) => path(d, '#000')), ...arms.map((d) => path(d, '#000')), ...legs.map((d) => path(d, '#000')), path(toes, '#000'), path(trunk, '#000')]),
      path('M93 58L99 56.6L99.4 58.6ZM109 58L103 56.6L102.6 58.6Z', '#e6ff70'),
      g('', Array.from({ length: 14 }, (_, i) => (i > 3 && i < 9 ? '' : pine(i * 15 + between(R, -4, 4), 142, between(R, 22, 32), '#0c2416')))),
      specks(R, 30, 0, 0, 200, 120, GLOW, 0.4, 1.1),
    ],
  );
}

/** 7: a vast wurm bursting out of a crater, maw toward the viewer, tiny houses for scale. */
export function g7() {
  const R = rng(707);
  const curve = (t) => {
    const p0 = [40, 132], p1 = [44, 40], p2 = [130, 10], p3 = [150, 66];
    const u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  };
  let segs = '';
  const N = 26;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), [x, y] = curve(t), r = 19 - t * 7 + Math.sin(t * Math.PI) * 2;
    const [x2, y2] = curve(Math.min(1, t + 0.01)), [x0, y0] = curve(Math.max(0, t - 0.01)), nx0 = -(y2 - y0), ny0 = x2 - x0, nn = Math.hypot(nx0, ny0) || 1;
    segs += `<circle cx="${r1(x + (nx0 / nn) * r * 0.92)}" cy="${r1(y + (ny0 / nn) * r * 0.92)}" r="${r1(r * 0.28)}" fill="url(#seg)"/>`;
    segs += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#seg)"/><path d="M${r1(x - r * 0.6)} ${r1(y + r * 0.75)}Q${r1(x)} ${r1(y + r * 1.0)} ${r1(x + r * 0.6)} ${r1(y + r * 0.75)}" fill="none" stroke="#c8b880" stroke-width="1.2" opacity=".5"/><path d="M${r1(x - r * 0.85)} ${r1(y - r * 0.3)}Q${r1(x)} ${r1(y - r * 1.05)} ${r1(x + r * 0.85)} ${r1(y - r * 0.3)}" fill="none" stroke="#a8a070" stroke-width=".8" opacity=".55"/>`;
  }
  let teeth = '';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const x = 152 + Math.cos(a) * 14, y = 78 + Math.sin(a) * 12;
    const tx = 152 + Math.cos(a) * 7, ty = 78 + Math.sin(a) * 6;
    teeth += `M${r1(x + Math.sin(a) * 1.9)} ${r1(y - Math.cos(a) * 1.6)}L${r1(tx)} ${r1(ty)}L${r1(x - Math.sin(a) * 1.9)} ${r1(y + Math.cos(a) * 1.6)}Z`;
  }
  let chunks = '';
  for (let i = 0; i < 22; i++) { const x = between(R, 6, 84), y = between(R, 66, 130), s = between(R, 1.4, 4.4); chunks += `M${r1(x)} ${r1(y - s)}l${r1(s)} ${r1(s * 0.6)}l${r1(-s * 0.3)} ${r1(s)}l${r1(-s * 1.2)} ${r1(-s * 0.2)}Z`; }
  let houses = '';
  for (let i = 0; i < 6; i++) { const x = 104 + i * 12 + between(R, -2, 2), w = 6, h = 5; houses += `M${r1(x)} 134V${r1(134 - h)}L${r1(x + w / 2)} ${r1(134 - h - 3.5)}L${r1(x + w)} ${r1(134 - h)}V134Z`; }
  return svg(
    [skyG('#14231a', '#3c5a34', '#b3a35c'), rad('sun', [[0, '#fff0b0', 0.8], [1, '#fff0b0', 0]], 0.75, 0.3, 0.5), rad('seg', [[0, '#7a7a4e'], [0.6, '#4a4a2e'], [1, '#1e2014']], 0.4, 0.3, 0.7), rad('maw', [[0, '#120404', 1], [0.35, '#5a0e0a', 1], [0.8, '#b8321a', 1], [1, '#e06a3a', 1]]), rimFilter('rim', '#fff0b0', 0.6, -0.8, 1.8, 0.75), blur('soft', 1.5), blur('dust', 4)],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      g('filter="url(#soft)" opacity=".6"', Array.from({ length: 30 }, (_, i) => pine(i * 7 + between(R, -2, 2), 124, between(R, 9, 14), '#2c4a2c'))),
      path(smooth([[-10, 120], [6, 80], [30, 66], [62, 74], [86, 110], [90, 130]]), '#7a6a44', 'opacity=".55" filter="url(#dust)"'),
      g('filter="url(#rim)"', [segs, `<ellipse cx="152" cy="76" rx="21" ry="18" fill="#2a2c1c" transform="rotate(-25 152 76)"/>`]),
      `<g transform="translate(152 78) rotate(-25) scale(.75 1) translate(-152 -78)"><ellipse cx="152" cy="78" rx="15" ry="13" fill="url(#maw)"/>${path(teeth, '#efe6c8')}</g>`,
      path(chunks, '#3a2e1e'),
      path(smooth([[-6, 146], [2, 128], [20, 120], [44, 118], [66, 124], [80, 136], [82, 146]]), '#2a2116'),
      path('M8 128L2 136M24 122L18 112M60 122L70 112M74 132L88 128M40 120L42 110', 'none', 'stroke="#4a3a24" stroke-width="1.4" stroke-linecap="round"'),
      ridge(R, 134, 2, 4, '#141c12'),
      path(houses, '#1a140c'), path('M110 128C106 118 114 112 108 102M136 128C140 116 132 110 138 98', 'none', 'stroke="#3a3a2a" stroke-width="4" stroke-linecap="round" opacity=".5" filter="url(#dust)"'), path('M107 131h2v-2h-2zM131 131h2v-2h-2z', '#ffcf6a'),
      g('', Array.from({ length: 8 }, (_, i) => pine(170 + i * 4 + between(R, -1, 1), 142, between(R, 8, 12), '#0d1a10'))),
    ],
  );
}

/** 8 and up: a colossal hydra rearing over a forest, five horned heads striking every way. */
export function g8() {
  const R = rng(808);
  const heads = [[34, 76, 150, 0.8], [52, 26, 220, 1.0], [104, 40, 290, 1.15], [148, 22, 325, 0.95], [168, 70, 25, 0.85]];
  const headD = smooth([[-2, 4], [-3, -3], [1, -6], [-5, -12, 0], [4, -7], [10, -7], [16, -5], [24, -3], [27, -1, 0], [20, 0.5], [12, 1.5], [24, 6, 0], [14, 7], [6, 7]]);
  const teeth = 'M14 1.2l1 2 1-1.8M18 0.9l1 2 1-1.8M22 0.5l1 1.8 .8-1.6M15 6.6l1-2 1 1.8M19 6.2l1-2 1 1.8';
  const necks = heads.map(([x, y], i) => {
    const bx = 86 + i * 7, by = 96;
    const mx = (bx + x) / 2 + (i % 2 ? 14 : -14), my = (by + y) / 2 + 4;
    return taper([[bx, by, 18], [mx, my, 11], [x, y, 7]]);
  });
  const body = smooth([[46, 139, 0], [52, 135], [57, 127], [50, 118], [58, 108], [70, 99], [80, 94], [84, 87, 0], [89, 91], [96, 88], [99, 80, 0], [103, 88], [110, 89], [114, 82, 0], [118, 92], [130, 99], [142, 108], [150, 118], [143, 127], [146, 134], [160, 132], [180, 126], [198, 114, 0], [182, 130], [156, 138], [138, 138, 0], [128, 132], [100, 134], [74, 132], [62, 139, 0]]);
  const legs = [];
  const claws = 'M46 139l-5 1.5 6 .5zM50 139.5l-3 2.5 5-1zM140 138l-4 2 5 0zM144 138.5l-2 3 4-1.5z';
  let scales = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) { const x = 64 + c * 9 + (r % 2) * 4.5, y = 100 + r * 8; scales += `M${x - 3} ${y}q3 4 6 0`; }
  return svg(
    [skyG('#07140f', '#1f4632', '#7ea25a'), rad('glow', [[0, '#eaff9a', 0.9], [1, '#eaff9a', 0]], 0.5, 0.78, 0.6), rimFilter('rim', '#eaff9a', 0, -1, 1.8, 0.75), blur('soft', 1.5), lin('hide', [[0, '#3a7a5a'], [0.5, '#1e4a3a'], [1, '#0c2018']]), lin('neckG', [[0, '#4a8a6a'], [1, '#1a3a2a']], 1, 0)],
    [
      rect('url(#sky)'), rect('url(#glow)'),
      specks(R, 30, 0, 0, 200, 50, '#eaff9a', 0.2, 0.6, 0.6),
      g('filter="url(#rim)"', [
        ...necks.map((d) => path(d, 'url(#neckG)')),
        ...heads.map(([x, y, a, s]) => { const fl = a > 90 && a < 270; return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s}${fl ? ` ${-s}` : ''})"><path d="M-2 -4L-8 -10L-1 -6L-6 -2Z" fill="#6aaa8a"/><path d="${headD}" fill="#2a5a44"/><path d="M12 1.5L24 6L14 7Z" fill="#4a0a0a"/><path d="${teeth}" fill="#f0ead0"/></g>`; }),
        path(body, 'url(#hide)'), ...legs.map((d) => path(d, 'url(#hide)')),
      ]),
      path(claws, '#e0d8c0'),
      
      path('M16 138V118h6v-4h4v4h6v20ZM20 124h2v4h-2z', '#0a1810'),
      ...heads.map(([x, y, a, s]) => {
        const fl = a > 90 && a < 270, rr = (a * Math.PI) / 180;
        const lx = 9 * s, ly = -3.6 * s * (fl ? -1 : 1);
        return eye(x + lx * Math.cos(rr) - ly * Math.sin(rr), y + lx * Math.sin(rr) + ly * Math.cos(rr), 1.1, '#f0ff4a', Math.cos(rr) < 0 ? -1 : 1);
      }),
      path('M-6 138C40 134 160 134 206 138V146H-6Z', '#0a1810'), g('', Array.from({ length: 40 }, (_, i) => pine(i * 5 + between(R, -2, 2), 144, between(R, 6, 10), '#081610'))),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, 'url(#hide)'))]), path(claws, '#e0d8c0'),
    ],
  );
}

