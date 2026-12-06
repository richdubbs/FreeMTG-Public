import { svg, lin, rad, blur, rect, path, g, circ, ridge, peaks, specks, smooth, flame, rimFilter, rng, between, r1, shadow, eye, sparkle, ramp, browEyes, grip, openHand } from './kit.mjs';
import { beast } from './beasts.mjs';
const turnHead2 = (pts, from, [cx, cy], deg) => pts.map(([x, y, t]) => { if (x < from) return [x, y, t]; const r = (deg * Math.PI) / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r), t]; });
import { quadruped, biped, taper, HEADS } from './anatomy.mjs';

const EMBER = '#ffd27a';
const sky = (top, mid, bot) => lin('sky', [[0, top], [0.58, mid], [1, bot]]);
const fireGrad = (id = 'fire') => lin(id, [[0, '#fff6c4'], [0.35, '#ffc04a'], [0.75, '#f0601e'], [1, '#a8180c']]);
/** A layered torch or brazier flame: red, orange, yellow, white core. */
const bigFlame = (x, y, w, h, lean = 0) => [['#c0240c', 1], ['#f06a1e', 0.78], ['#ffc04a', 0.55], ['#fffbe0', 0.3]].map(([c, k]) => `<path d="${flame(x, y, w * k, h * k, lean * k)}" fill="${c}"/>`).join('');
const P = (ds, fill, extra = '') => ds.map((d) => `<path d="${d}" fill="${fill}" ${extra}/>`).join('');
function flames(R, n, x0, x1, base, hMin, hMax, wMin, wMax, lean = 0) {
  let d = '';
  for (let i = 0; i < n; i++) d += flame(between(R, x0, x1), base, between(R, wMin, wMax), between(R, hMin, hMax), lean + between(R, -2, 2));
  return d;
}
function cracks(R, n, y0, y1, color) {
  let d = '';
  for (let i = 0; i < n; i++) {
    let x = between(R, -5, 205), y = between(R, y0, y1);
    d += `M${r1(x)} ${r1(y)}`;
    for (let k = 0; k < 4; k++) { x += between(R, 4, 12) * (R() < 0.5 ? -1 : 1); y += between(R, -2, 3); d += `L${r1(x)} ${r1(y)}`; }
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-opacity=".35" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width=".8" stroke-linecap="round"/>`;
}
/** A glow centered in user space. */
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
/** Many small flame tongues along a path's points: used to break a clean outline into fire. */
function tongues(pts, R, hMin, hMax, w = 5) {
  return pts.map(([x, y, a]) => `<path d="${flame(0, 0, w, between(R, hMin, hMax), between(R, -1.5, 1.5))}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})"/>`).join('');
}

/** 1: a grinning goblin creeping through a cave, torch held high, knife out. */
export function r1g() {
  const R = rng(111);
  const head = smooth([[92, 84], [91.5, 77], [96, 72.5], [103, 72], [108.5, 75], [117, 79.5, 0], [110.5, 82], [109.5, 86], [104, 89], [97, 89]]);
  const ear = smooth([[94, 76], [78, 66, 0], [83, 73], [76, 77, 0], [86, 80], [93, 81]]);
  const ear2 = smooth([[99, 73.5], [95, 61, 0], [102, 71.5]]);
  const body = smooth([[95, 87], [104, 89], [109, 97], [107, 107], [100, 112], [90, 110], [86, 100], [88, 92]]);
  const legs = [taper([[92, 107, 6.5], [84, 114, 4.4], [88, 122, 3.2]]), taper([[103, 107, 6.5], [112, 113, 4.4], [108, 122, 3.2]])];
  const feet = [smooth([[84, 120.5], [91, 120.5], [95, 124, 0], [82, 124, 0]]), smooth([[104, 120.5], [111, 120.5], [115, 124, 0], [102, 124, 0]])];
  const torchArm = taper([[104, 93, 4.6], [113, 90, 3.2], [119.6, 82, 2.6]]);
  const knifeArm = taper([[100, 95, 4.4], [108, 101, 3.2], [116, 103, 2.6]]);
  const walls = 'M-4 -4H60C50 6 44 14 46 24C36 30 30 44 34 58C24 72 26 96 22 144H-4ZM204 -4H150C158 8 162 18 160 30C170 40 174 56 168 70C178 86 176 110 180 144H204Z';
  const drips = [[60, 14, 64, 68], [80, 8, 83, 86], [112, 18, 116, 120], [136, 10, 139, 142]];
  return svg(
    [sky('#120403', '#3a0e08', '#6a2410'), rimFilter('rim', '#ffc860', 1.1, -0.4, 1.4, 0.8), blur('soft', 1.5), `<radialGradient id="skin" gradientUnits="userSpaceOnUse" cx="124" cy="66" r="52"><stop offset="0" stop-color="#b4d86a"/><stop offset=".45" stop-color="#5a8a32"/><stop offset="1" stop-color="#1a300c"/></radialGradient>`],
    [
      rect('url(#sky)'),
      peaks(R, 104, 6, 18, 5, '#2a0a08', 'filter="url(#soft)" opacity=".8"'),
      pool('tl', 123, 64, 84, '#ff9a3a', 0.8),
      path(walls, '#0e0303'),
      ...drips.map(([x, h, x2, x3]) => path(`M${x} -4L${x2} ${h}L${x3} -4Z`, '#160605') + path(`M${x2 - 1} ${h - 4}L${x2} ${h}L${x2 + 1} ${h - 4}`, 'none', 'stroke="#ffb04a" stroke-width=".8" stroke-opacity=".8"')),
      path('M46 24C36 30 30 44 34 58C24 72 26 96 22 144M160 30C170 40 174 56 168 70C178 86 176 110 180 144', 'none', 'stroke="#ff9a4a" stroke-opacity=".45" stroke-width="1.4"'),
      path('M-4 124C40 120 160 120 204 124V144H-4Z', '#1a0806'),
      `<ellipse cx="82" cy="125" rx="28" ry="2.6" fill="#000" opacity=".55"/>`,
      path('M117.6 94L123.6 66', 'none', 'stroke="#5a2e14" stroke-width="2.4" stroke-linecap="round"'),
      g('filter="url(#rim)"', [path(ear2, '#2a4a18'), path(body, 'url(#skin)'), P(legs, 'url(#skin)'), P(feet, '#2a1a0e'), path(knifeArm, 'url(#skin)'), path(torchArm, 'url(#skin)'), path(ear, 'url(#skin)'), path(head, 'url(#skin)')]),
      path('M94 98C98 104 104 104 108 99L107 106C103 110 96 110 92 106Z', '#4a2a14'),
      
      pool('tlit', 118, 74, 26, '#ff9a3a', 0.35),
      path('M119 102L134 96.5L132 99L134.4 99.6L121 105.5Z', '#e8e0d0'), path('M119 102L134 96.5', 'none', 'stroke="#ffffff" stroke-width=".5"'),
      grip(120.3, 81, -77, 4.6, '#0b0a0c', '#000'), grip(117, 103.5, -20, 4.2, '#0b0a0c', '#000'),
      bigFlame(124, 67, 11, 24, 1),
      path('M103.5 84.6Q107 86.8 110.2 83.6Q107 85.2 103.5 84.6Z', '#3a0e08'),
      path('M104.5 84.9l.6 1.2.6-1.1M106.3 85.2l.6 1.1.6-1.2M108.1 84.9l.5 1 .6-1.2', '#f4ead0'),
      eye(105.6, 77.8, 1.3, '#ffe14a'),
      specks(R, 20, 110, 30, 140, 70, EMBER, 0.3, 0.9),
    ],
  );
}

/** 2: a hellhound snarling on cracked lava, a mane of fire down its back. */
export function r2g() {
  const R = rng(222);
  const hound = smooth([[161, 100, 0], [152, 102.5], [143, 104], [155, 111.5, 0], [146, 114], [137, 111], [130, 109], [126, 111], [127, 116], [129.5, 121], [133.5, 124, 0], [123, 124.5, 0], [121, 118], [119.5, 111], [110, 108.5], [98, 104.5], [90, 106.5], [87, 111], [85.5, 117], [88, 124, 0], [79.5, 124, 0], [77.5, 118, 0], [75.5, 110], [72, 100], [66, 96], [58, 88], [54, 80, 0], [60, 86], [68, 92], [76, 90.5], [90, 90], [104, 86], [112, 82.5], [114, 76.5, 0], [117, 81.5], [120, 75.5, 0], [123, 81], [126.5, 77.5, 0], [128, 84], [134, 90], [137.5, 92], [133, 85, 0], [139.5, 89], [141, 86.5], [139, 79, 0], [145, 88], [150, 93], [156, 96.5]]);
  const farLegs = [taper([[118, 106, 7.5], [117, 115, 5], [120, 123.5, 4.5]]), taper([[82, 104, 10], [77, 114, 5], [80, 123.5, 4.2]])];
  const b = { at: (x, y) => [x, y] };
  const back = [];
  for (let i = 0; i <= 9; i++) { const x = 70 + i * 6, y = 91 - (i / 9) * 8; back.push([x, y, -64 + between(R, -10, 10)]); }
  return svg(
    [sky('#140404', '#5a140c', '#c4501e'), fireGrad(), rimFilter('rim', EMBER, 0, -0.8), blur('soft', 1.3), ramp('hide', 14, 100, ['#3a2420', '#24100c', '#4a160a', '#a8341a'])],
    [
      rect('url(#sky)'),
      peaks(R, 100, 14, 30, 5, '#2a0a08', 'opacity=".85"'),
      specks(R, 10, 0, 0, 200, 60, '#ffcf8a', 0.3, 0.8, 0.5),
      path(smooth([[-6, 120], [40, 116], [100, 118], [160, 115], [206, 120], [206, 146], [-6, 146]]), '#1a0807'),
      pool('heat', 96, 128, 56, '#ffb04a', 0.75),
      cracks(R, 14, 122, 140, '#ff8a2a'),
      `<g fill="url(#fire)" filter="url(#soft)" opacity=".9">${tongues(back, R, 12, 22, 7)}</g>`,
      g('filter="url(#rim)"', [...farLegs.map((d) => path(d, '#000')), path(hound, '#000')]),
      `<g fill="url(#fire)">${tongues(back, R, 7, 14, 5)}</g>`,
      pool('maw', 148, 107, 8, '#ffb040', 0.95), path('M149 102.6l1 2.6 1-2.4M145.5 103.5l1 2.4 1-2.2M150 111l1-2.4 1 2.2M146 112l1-2.2 1 2', '#fff4d0'),
      eye(148, 95.5, 1.2, '#ff5a1a'), path('M144.5 93.5L151 95', 'none', 'stroke="#000" stroke-width="1.2"'),
      `<g fill="url(#fire)" opacity=".9">${[[131, 124], [124, 124], [86, 124], [80, 124], [56, 81]].map(([x, y]) => `<path d="${flame(x, y, 4, 8, -2)}"/>`).join('')}</g>`,
      specks(R, 40, 0, 60, 90, 112, EMBER, 0.3, 1.1),
    ],
  );
}

/** 3: a bearded barbarian in a horned helm on a scorched hill, great axe raised, shield strapped on. */
export function r3g() {
  const R = rng(333);
  const b = biped({ x: 100, ground: 130, h: 86, build: 1.3, stance: 1.1, armL: [0.9, -0.9, 0.8, -2.1], armR: [1.0, 0.9, 1.3, 1.9] });
  const u = b.unit, [hx, hy] = b.head, [ax, ay] = b.hands.L, [sx, sy] = b.hands.R, [ex, ey] = b.elbows.R;
  const horn = (s) => `M${r1(hx + s * u * 0.7)} ${r1(hy - u * 0.35)}C${r1(hx + s * u * 1.6)} ${r1(hy - u * 0.4)} ${r1(hx + s * u * 2)} ${r1(hy - u * 1.2)} ${r1(hx + s * u * 1.7)} ${r1(hy - u * 1.9)}C${r1(hx + s * u * 1.5)} ${r1(hy - u * 1.1)} ${r1(hx + s * u * 1.1)} ${r1(hy - u * 0.85)} ${r1(hx + s * u * 0.6)} ${r1(hy - u * 0.8)}Z`;
  const helm = `M${r1(hx - u * 0.75)} ${r1(hy - u * 0.05)}C${r1(hx - u * 0.8)} ${r1(hy - u * 1.0)} ${r1(hx + u * 0.8)} ${r1(hy - u * 1.0)} ${r1(hx + u * 0.75)} ${r1(hy - u * 0.05)}Z`;
  const beard = smooth([[hx - u * 0.62, hy + u * 0.1], [hx + u * 0.62, hy + u * 0.1], [hx + u * 0.55, hy + u * 0.8], [hx + u * 0.2, hy + u * 1.35, 0], [hx, hy + u * 1.1], [hx - u * 0.2, hy + u * 1.35, 0], [hx - u * 0.55, hy + u * 0.8]]);
  let fur = `M${r1(hx - u * 1.7)} ${r1(b.shoulderY + u * 0.45)}`;
  for (let i = 0; i <= 14; i++) { const x = hx - u * 1.7 + (u * 3.4 * i) / 14; fur += `L${r1(x)} ${r1(b.shoulderY - u * 0.05 + (i % 2 ? u * 0.35 : 0))}`; }
  fur += `L${r1(hx + u * 1.7)} ${r1(b.shoulderY + u * 0.65)}Q${r1(hx)} ${r1(b.shoulderY + u * 0.95)} ${r1(hx - u * 1.7)} ${r1(b.shoulderY + u * 0.65)}Z`;
  const hy0 = ay - 19;
  const axeHead = `M${r1(ax)} ${r1(hy0 - 4)}C${r1(ax - 6)} ${r1(hy0 - 8)} ${r1(ax - 14)} ${r1(hy0 - 12)} ${r1(ax - 20)} ${r1(hy0 - 9)}C${r1(ax - 16)} ${r1(hy0 - 2)} ${r1(ax - 16)} ${r1(hy0 + 8)} ${r1(ax - 20)} ${r1(hy0 + 15)}C${r1(ax - 14)} ${r1(hy0 + 16)} ${r1(ax - 6)} ${r1(hy0 + 12)} ${r1(ax)} ${r1(hy0 + 8)}L${r1(ax + 9)} ${r1(hy0 + 2)}Z`;
  const shx = (ex + sx) / 2 + 2, shy = (ey + sy) / 2;
  return svg(
    [sky('#1c0604', '#7a200c', '#f39a3a'), rad('sun', [[0, '#fff0b0', 0.95], [0.25, '#ffb04a', 0.5], [1, '#ffb04a', 0]], 0.5, 0.62, 0.5), fireGrad(), rimFilter('rim', EMBER, 0, -1, 1.6, 0.8), blur('soft', 2), blur('smoke', 5), ramp('skin', 30, 128, ['#e0a070', '#a8643a', '#5a2a14', '#3a1a0c']), lin('steel', [[0, '#f0f0f0'], [0.5, '#a0a4a8'], [1, '#4a4c50']], 1, 1)],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      path(smooth([[-10, 60], [30, 40], [70, 52], [110, 34], [150, 48], [210, 30], [210, 70], [-10, 80]]), '#3a1008', 'opacity=".55" filter="url(#smoke)"'),
      ridge(R, 112, 4, 4, '#3c0e08', 'opacity=".9"'),
      path(flames(R, 12, -5, 205, 116, 6, 16, 5, 9), 'url(#fire)', 'filter="url(#soft)" opacity=".85"'),
      path('M8 116V108L13 104L18 108V116ZM24 116V110L28 106L32 110V116ZM166 116V107L171 103L176 107V116ZM182 116V109L186 105L190 109V116Z', '#2a0a06'), path(flames(R, 4, 6, 34, 108, 6, 12, 3, 5) + flames(R, 4, 164, 192, 106, 6, 12, 3, 5), 'url(#fire)'),
      path(smooth([[30, 146], [44, 130], [80, 124], [124, 124], [158, 130], [172, 146]]), '#170605'),
      shadow(100, 129, 70, 0.5),
      path(smooth([[hx - u * 1.5, b.shoulderY], [hx + u * 1.5, b.shoulderY], [hx + u * 2.6, b.hipY + u * 2.2], [hx + u * 1.8, b.hipY + u * 2.8, 0], [hx + u * 1.2, b.hipY + u * 2.3], [hx, b.hipY + u * 2.9, 0], [hx - u * 1.4, b.hipY + u * 2.2], [hx - u * 2.6, b.hipY + u * 2.6, 0]]), '#8a1a10', 'opacity="0"'),
      g('filter="url(#rim)"', [
        `<g fill="url(#skin)">${b.far}${b.near}</g>`, `<rect x="${r1(hx - u * 0.42)}" y="${r1(hy + u * 0.5)}" width="${r1(u * 0.84)}" height="${r1(u * 0.8)}" fill="#a8643a"/>`, path(`M${r1(ax)} ${r1(ay + 16)}L${r1(ax)} ${r1(hy0 - 5)}`, 'none', 'stroke="#5a3418" stroke-width="2.6" stroke-linecap="round"'), path(horn(-1) + horn(1), '#e8dcc0'), path(helm, '#5a5a60'), path(beard, '#6a3014'), path(fur, '#4a3020'),
        path(axeHead, 'url(#steel)'),
        `<circle cx="${r1(shx)}" cy="${r1(shy)}" r="${r1(u * 1.45)}" fill="#5a2e16"/><circle cx="${r1(shx)}" cy="${r1(shy)}" r="${r1(u * 1.45)}" fill="none" stroke="#b08440" stroke-width="1.4"/><circle cx="${r1(shx)}" cy="${r1(shy)}" r="${r1(u * 0.4)}" fill="#c89a48"/>`,
      ]),
      
      
      grip(ax, ay, -90, u * 0.95, '#0b0a0c', '#000'),
      
      
      path(axeHead, 'none', 'stroke="#ffffff" stroke-width=".6" stroke-opacity=".7"'), `<circle cx="${r1(shx)}" cy="${r1(shy)}" r="${r1(u * 1.2)}" fill="none" stroke="#ffd08a" stroke-width=".6" opacity=".6"/><circle cx="${r1(shx)}" cy="${r1(shy)}" r="${r1(u * 0.32)}" fill="#ffd08a" opacity=".7"/>`,
      browEyes(hx, hy - u * 0.02, u, '#ffe08a', '#2a0e04'),
      
      specks(R, 40, 0, 10, 200, 120, EMBER, 0.3, 1.1),
    ],
  );
}

/** 4: a minotaur in a burning labyrinth, both fists on a great axe. */
export function r4g() {
  const R = rng(444);
  const b = biped({ x: 104, ground: 134, h: 90, build: 1.6, stance: 0.8, armL: [0.5, 1.2, -0.4, 2.0], armR: [0.6, 1.0, 0.3, 1.5] });
  const u = b.unit, [hx, hy] = b.head;
  const bull = smooth([[hx - u * 0.85, hy - u * 0.5], [hx - u * 0.45, hy - u * 0.95], [hx + u * 0.45, hy - u * 0.95], [hx + u * 0.85, hy - u * 0.5], [hx + u * 0.75, hy + u * 0.3], [hx + u * 0.7, hy + u * 0.9], [hx, hy + u * 1.15], [hx - u * 0.7, hy + u * 0.9], [hx - u * 0.75, hy + u * 0.3]]);
  const muzzle = smooth([[hx - u * 0.62, hy + u * 0.45], [hx + u * 0.62, hy + u * 0.45], [hx + u * 0.7, hy + u * 0.95], [hx, hy + u * 1.25], [hx - u * 0.7, hy + u * 0.95]]);
  const horn = (s) => taper([[hx + s * u * 0.7, hy - u * 0.6, u * 0.55], [hx + s * u * 1.7, hy - u * 0.9, u * 0.42], [hx + s * u * 2.3, hy - u * 1.9, u * 0.25], [hx + s * u * 2.1, hy - u * 2.7, 0.4]]);
  const earS = (s) => smooth([[hx + s * u * 0.8, hy - u * 0.3], [hx + s * u * 1.5, hy - u * 0.05, 0], [hx + s * u * 0.8, hy + u * 0.15]]);
  const hump = smooth([[hx - u * 1.4, b.shoulderY + u * 0.2], [hx - u * 0.6, b.shoulderY - u * 0.55], [hx + u * 0.6, b.shoulderY - u * 0.55], [hx + u * 1.4, b.shoulderY + u * 0.2]]);
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const dx = rx - lx, dy = ry - ly, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const p0 = [lx - ux * 22, ly - uy * 22], p1 = [rx + ux * 40, ry + uy * 40];
  const nxv = -uy, nyv = ux;
  const bx = p1[0] - ux * 6, by = p1[1] - uy * 6;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const blade = () => `<g transform="translate(${r1(bx)} ${r1(by)}) rotate(${r1(ang)})"><path d="M-5 -1.5L-9 -12C-12 -18 -6 -24 0 -24.5C6 -24 12 -18 9 -12L5 -1.5ZM-5 1.5L-9 12C-12 18 -6 24 0 24.5C6 24 12 18 9 12L5 1.5Z" fill="url(#steel)"/><path d="M-9 -12C-12 -18 -6 -24 0 -24.5C6 -24 12 -18 9 -12M-9 12C-12 18 -6 24 0 24.5C6 24 12 18 9 12" fill="none" stroke="#ffffff" stroke-width=".7" stroke-opacity=".8"/><rect x="-5" y="-3" width="10" height="6" rx="1" fill="#4a4c50"/></g>`;
  let stones = '';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) stones += `M${2 + c * 9 + (r % 2) * 4} ${64 + r * 8}h8v7h-8zM${164 + c * 9 + (r % 2) * 4} ${56 + r * 8}h8v7h-8z`;
  const hooves = [-1, 1].map((sd) => { const fx = hx + sd * (u * 0.75 * 1.6 * 0.5 + 0.8 * u * 1.2); return `M${r1(fx - u * 0.75)} 134L${r1(fx - u * 0.6)} 128.5H${r1(fx + u * 0.6)}L${r1(fx + u * 0.75)} 134H${r1(fx + 0.6)}L${r1(fx)} 131L${r1(fx - 0.6)} 134Z`; }).join('');
  return svg(
    [sky('#170504', '#601a0e', '#d0602a'), fireGrad(), rimFilter('rim', EMBER, 0, -0.9, 1.6, 0.8), blur('soft', 1.6), ramp('furM', 24, 134, ['#8a5a3a', '#5a3420', '#3a2014', '#24140a']), lin('steel', [[0, '#d8dce0'], [0.5, '#80868c'], [1, '#3a3c40']], 1, 1)],
    [
      rect('url(#sky)'), pool('gl', 100, 50, 90, '#ffb04a', 0.55),
      path('M62 132L80 100H128L146 132Z', '#2a0c08'), path('M80 100V70H128V100Z', '#1a0604'), path('M88 100V78H120V100Z', '#3a120a'), path('M88 78h32', 'none', 'stroke="#ff9a4a" stroke-opacity=".4"'), pool('cor', 104, 90, 18, '#ffb04a', 0.5),
      path('M-4 146V60h42v86zM162 146V52h42v94z', '#2a0c08'), path(stones, '#3e140c'), path('M38 60L62 70V132L38 146ZM162 52L146 70V132L162 146Z', '#220a06'),
      pool('wl', 20, 60, 30, '#ffb04a', 0.6), pool('wr', 182, 52, 30, '#ffb04a', 0.6),
      path('M12 60l2-8h12l2 8zM174 52l2-8h12l2 8z', '#4a1a0e'), bigFlame(20, 54, 12, 22, -1), bigFlame(182, 46, 12, 22, 1),
      path('M-6 132H206V146H-6Z', '#1e0806'), path('M10 138h30M60 136h40M120 139h30M170 137h30', 'none', 'stroke="#3a120a" stroke-width="1"'),
      shadow(104, 135, 80, 0.5),
      g('filter="url(#rim)"', [
        path(`M${r1(p0[0])} ${r1(p0[1])}L${r1(p1[0])} ${r1(p1[1])}`, 'none', 'stroke="#4a2a14" stroke-width="3.2" stroke-linecap="round"'),
        `<g fill="url(#furM)">${b.far}${b.near}</g>`, path(hump, '#3a2014'), path(horn(-1) + horn(1), '#e0d0b0'), path(earS(-1) + earS(1), '#4a2a18'), path(bull, '#5a3420'), path(smooth([[hx - u * 0.75, hy + u * 0.5], [hx + u * 0.75, hy + u * 0.5], [hx + u * 0.95, hy + u * 1.05], [hx + u * 0.6, hy + u * 1.4], [hx - u * 0.6, hy + u * 1.4], [hx - u * 0.95, hy + u * 1.05]]), '#5a3420'),
      ]),
      
      path(hooves, '#0b0a0c'), blade(),
      grip(lx, ly, (Math.atan2(dy, dx) * 180) / Math.PI, u * 1.05, '#0b0a0c', '#000'), grip(rx, ry, (Math.atan2(dy, dx) * 180) / Math.PI, u * 1.05, '#0b0a0c', '#000'),
      
      `<circle cx="${r1(hx)}" cy="${r1(hy + u * 1.42)}" r="${r1(u * 0.32)}" fill="none" stroke="#e0b050" stroke-width="1.4"/>`,
      browEyes(hx, hy - u * 0.12, u, '#ff4a2a', '#120604'),
      specks(R, 40, 0, 0, 200, 130, EMBER, 0.3, 1),
    ],
  );
}

/** 5: a hill giant hurling a boulder at the burning village at its feet. */
export function r5g() {
  const R = rng(555);
  const b = biped({ x: 118, ground: 134, h: 88, build: 1.6, stance: 1.3, armL: [0.7, -1.1, -0.1, -2.5], armR: [0.7, -1.1, -0.1, -2.5] });
  const u = b.unit, [hx, hy] = b.head, [bx, by] = b.hands.L;
  const belly = smooth([[hx - u * 0.9, b.shoulderY + u * 1.4], [hx + u * 0.9, b.shoulderY + u * 1.4], [hx + u * 1.35, b.waistY], [hx + u * 1.1, b.hipY + u * 0.2], [hx, b.hipY + u * 0.5], [hx - u * 1.1, b.hipY + u * 0.2], [hx - u * 1.35, b.waistY]]);
  const cloth = smooth([[hx - u * 1.05, b.hipY], [hx + u * 1.05, b.hipY], [hx + u * 0.8, b.hipY + u * 1.2, 0], [hx + u * 0.2, b.hipY + u * 0.9], [hx - u * 0.3, b.hipY + u * 1.3, 0], [hx - u * 0.9, b.hipY + u * 0.9]]);
  const face = smooth([[hx - u * 0.85, hy - u * 0.1], [hx - u * 0.75, hy - u * 0.75], [hx, hy - u * 0.95], [hx + u * 0.75, hy - u * 0.75], [hx + u * 0.85, hy - u * 0.1], [hx + u * 0.95, hy + u * 0.55], [hx + u * 0.4, hy + u * 1.0], [hx - u * 0.4, hy + u * 1.0], [hx - u * 0.95, hy + u * 0.55]]);
  const hair = smooth([[hx - u * 0.9, hy - u * 0.4], [hx - u * 0.6, hy - u * 0.95], [hx, hy - u * 1.05], [hx + u * 0.6, hy - u * 0.95], [hx + u * 0.9, hy - u * 0.4], [hx, hy - u * 0.7]]);
  const ears = [-1, 1].map((sd) => smooth([[hx + sd * u * 0.85, hy - u * 0.2], [hx + sd * u * 1.2, hy - u * 0.05], [hx + sd * u * 1.15, hy + u * 0.35], [hx + sd * u * 0.85, hy + u * 0.3]])).join('');
  const rcx = (b.hands.L[0] + b.hands.R[0]) / 2, rcy = b.hands.L[1] - 13;
  const rock = smooth([[rcx - 17, rcy + 2], [rcx - 12, rcy - 10], [rcx + 2, rcy - 14], [rcx + 14, rcy - 8], [rcx + 17, rcy + 3], [rcx + 6, rcy + 10], [rcx - 10, rcy + 9]]);
  let houses = '';
  for (let i = 0; i < 7; i++) {
    const x = 6 + i * 13 + between(R, -1, 1), w = between(R, 9, 11), h = between(R, 7, 10);
    houses += `M${r1(x)} 138V${r1(138 - h)}L${r1(x + w / 2)} ${r1(138 - h - 6)}L${r1(x + w)} ${r1(138 - h)}V138Z`;
  }
  return svg(
    [sky('#1e0907', '#8a3416', '#f5b45a'), rad('sun', [[0, '#fff2c0', 0.9], [1, '#fff2c0', 0]], 0.25, 0.72, 0.45), fireGrad(), rimFilter('rim', '#ffe0a0', -1, -0.6, 1.6, 0.8), blur('soft', 1.6), blur('smoke', 4), ramp('skinG', 30, 138, ['#b89474', '#7a5a42', '#4a3424', '#2a1c12']), lin('stone', [[0, '#9a8a7a'], [1, '#4a3e36']], 1, 1)],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      peaks(R, 120, 18, 40, 5, '#6a2614', 'opacity=".75"'),
      peaks(R, 126, 10, 22, 7, '#4a180c', ''),
      path('M20 128C14 108 28 96 20 78M56 128C62 110 50 98 58 82', 'none', 'stroke="#2a1410" stroke-width="10" stroke-linecap="round" stroke-opacity=".3" filter="url(#smoke)"'),
      ridge(R, 132, 2, 4, '#2a0c08'),
      shadow(128, 139, 70, 0.5),
      
      g('filter="url(#rim)"', [`<g fill="url(#skinG)">${b.far}${b.near}</g>`, path(belly, '#7a5a42'), path(cloth, '#4a3220'), path(ears, '#9a7a5e'), path(face, '#9a7a5e'), path(hair, '#2a1a10'), openHand(b.hands.L[0], b.hands.L[1] - 2, -80, u * 1.3, '#000'), openHand(b.hands.R[0], b.hands.R[1] - 2, -100, u * 1.3, '#000')]),
      
      path(rock, 'url(#stone)', 'stroke="#ffe0a0" stroke-width=".8"'), path(`M${r1(rcx - 8)} ${r1(rcy - 4)}l6 4l-2 6M${r1(rcx + 4)} ${r1(rcy - 8)}l4 6`, 'none', 'stroke="#2a2220" stroke-width="1"'), openHand(b.hands.L[0], b.hands.L[1] - 2, -80, u * 1.3, '#0b0a0c'), openHand(b.hands.R[0], b.hands.R[1] - 2, -100, u * 1.3, '#0b0a0c'),
      
      
       eye(hx - u * 0.3, hy - u * 0.05, u * 0.09, '#ffd14a'), eye(hx + u * 0.3, hy - u * 0.05, u * 0.09, '#ffd14a', -1),
      
      path(houses, '#1e0a06'), path('M12 134h2v-2h-2zM40 133h2v-2h-2zM66 134h2v-2h-2z', '#ffcf6a'),
      path(flame(16, 128, 6, 14, 1) + flame(46, 127, 6, 12, -1) + flame(72, 128, 5, 11, 0) + flame(88, 130, 4, 8, 1), 'url(#fire)'),
      specks(R, 24, 0, 80, 100, 134, EMBER, 0.3, 1),
    ],
  );
}

/** 6: a fire elemental clawing up out of a lava pool. */
export function r6g() {
  const R = rng(666);
  const outline = [[104, 13], [112, 20], [114, 32], [108, 42], [106, 46], [126, 48], [138, 38], [148, 20], [151, 32], [140, 54], [124, 64], [118, 84], [114, 104], [106, 126], [92, 126], [86, 104], [82, 84], [78, 72], [66, 76], [55, 72], [48, 60], [46, 46], [54, 50], [58, 62], [66, 64], [80, 56], [94, 46], [92, 42], [87, 32], [92, 19]];
  const body = smooth(outline);
  const edge = [];
  outline.forEach(([x, y], i) => {
    const [nx2, ny2] = outline[(i + 1) % outline.length];
    const a = (Math.atan2(ny2 - y, nx2 - x) * 180) / Math.PI - 90;
    for (let k = 0; k < 3; k++) { if (y + (ny2 - y) * (k / 3) > 118) continue; edge.push([x + (nx2 - x) * (k / 3), y + (ny2 - y) * (k / 3), a]); }
  });
  let crack = '';
  for (const [ex, ey] of [[100, 22], [64, 56], [136, 56], [86, 118], [114, 118], [100, 120]]) crack += `M100 66Q${r1((100 + ex) / 2 + between(R, -8, 8))} ${r1((66 + ey) / 2 + between(R, -6, 6))} ${ex} ${ey}`;
  const claws = [[148, 20, -20], [151, 19, 10], [146, 21, -45], [46, 46, -20], [49, 45, 10], [44, 48, -45]].map(([x, y, a]) => `<path d="${flame(0, 0, 3.4, 12, 0)}" transform="translate(${x} ${y}) rotate(${a})"/>`).join('');
  return svg(
    [sky('#0f0303', '#4a0f08', '#a8320e'), fireGrad(), rad('core', [[0, '#fffbe0', 1], [0.3, '#ffd060', 0.95], [0.7, '#f06020', 0.92], [1, '#b81c0c', 0.9]], 0.5, 0.42, 0.62), rad('pool', [[0, '#ff9a3a', 1], [0.25, '#7a1a08', 1], [1, '#1a0403', 1]], 0.5, 0.15, 0.8), blur('glow', 4), blur('soft', 1)],
    [
      rect('url(#sky)'),
      peaks(R, 104, 20, 44, 4, '#1c0504', ''),
      `<ellipse cx="100" cy="130" rx="112" ry="20" fill="url(#pool)"/>`,
      path('M8 128l14-3 10 4-12 3zM160 132l16-4 14 3-14 4zM40 138l18-2 6 3-16 2z', '#3a0a06'), cracks(R, 10, 120, 142, '#ff9a3a'),
      '<g transform="translate(0 6) translate(100 128) scale(1.04) translate(-100 -128)">', g('filter="url(#glow)" opacity=".8"', [path(body, '#ff7a2a')]),
      `<g fill="url(#fire)">${tongues(edge, R, 7, 15, 6)}${claws}</g>`,
      path(body, 'url(#core)'),
      path(flames(R, 9, 88, 112, 120, 18, 40, 6, 11, 2), '#f06020', 'opacity=".35"'),
      path(crack, 'none', 'stroke="#fff6c0" stroke-width="2.4" stroke-linecap="round" opacity=".3" filter="url(#glow)"'), path(body, 'none', 'stroke="#b81c0c" stroke-width="3" stroke-opacity=".5"'),
       path(flames(R, 7, 84, 116, 128, 10, 22, 5, 9), 'url(#fire)'), circ(80, 116, 1.6, '#ffe08a'), circ(122, 112, 1.4, '#ffe08a'), circ(74, 110, 1, '#ffe08a'), path('M66 112l-4-8 6 5zM134 112l4-8-6 5zM58 118l-6-4 7 1zM142 118l6-4-7 1z', '#ffd060'), circ(60, 104, 1.4, '#ffd060'), circ(142, 103, 1.2, '#ffd060'), circ(74, 100, 1, '#ffe08a'),
      path('M60 130C76 124 90 130 100 124C110 130 124 124 140 130', 'none', 'stroke="#ffb04a" stroke-width="1.2" stroke-opacity=".7"'),
      `<g transform="rotate(8 102 34)">${path('M92 33L100 36.4L92 36.6ZM112 33L104 36.4L112 36.6Z', '#4a0804')}${path('M94 34.6L99 36L94 36ZM110 34.6L105 36L110 36Z', '#ffffff')}</g>`,
      specks(R, 50, 0, 0, 200, 130, EMBER, 0.3, 1.2),
    ],
  );
}

/** 7: a phoenix with a flame crest and trailing plumes, wings spread over a volcano. */
export function r7g() {
  const R = rng(777);
  const wing = (flip) => smooth([[100, 54], [116, 46], [136, 34], [160, 22], [184, 14], [196, 11, 0], [186, 21], [195, 25, 0], [181, 31], [189, 38, 0], [173, 43], [179, 50, 0], [161, 53], [165, 61, 0], [147, 61], [131, 65], [112, 70]], true, { flip });
  const feather = (flip) => smooth([[104, 58], [124, 50], [146, 40], [166, 32], [150, 44], [130, 56], [112, 64]], true, { flip });
  const body = smooth([[100, 36], [105, 40], [106, 48], [110, 56], [111, 70], [106, 84], [100, 90], [94, 84], [89, 70], [90, 56], [94, 48], [95, 40]]);
  const head = smooth([[95, 41], [94.5, 34], [98.5, 29.5], [105, 28.5], [110.5, 30], [115, 32.5], [117.5, 37, 0], [114, 35.2], [109.5, 36.4], [105.5, 40], [101, 43]]);
  const plume = (dx, bend) => taper([[100 + dx * 0.2, 86, 6], [100 + dx * 0.5 + bend, 104, 5], [100 + dx + bend * 1.5, 120, 3.5], [100 + dx * 1.3 + bend, 132, 1]]);
  const crest = [[97, 31, -70, 22], [95, 33, -85, 18], [99, 30, -55, 15], [94, 36, -105, 14]].map(([x, y, a, h]) => `<path d="${flame(0, 0, 4, h, -2)}" transform="translate(${x} ${y}) rotate(${a})"/>`).join('');
  const talons = 'M96 88l-3 6l2-1l1 3l1-4ZM104 88l3 6l-2-1l-1 3l-1-4Z';
  return svg(
    [sky('#1a0505', '#7a1e0c', '#ffb050'), fireGrad(), lin('wing', [[0, '#fffbe0'], [0.5, '#ffd060'], [0.8, '#f86a1e'], [1, '#c0240c']], 1, 0), `<linearGradient id="wingL" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd060"/><stop offset=".8" stop-color="#f86a1e"/><stop offset="1" stop-color="#c0240c"/></linearGradient>`, lin('plume', [[0, '#fff0b0'], [0.5, '#ff9a3a'], [1, '#c0240c', 0.2]]), `<linearGradient id="pbody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f8902a"/><stop offset=".5" stop-color="#fff0b0"/><stop offset="1" stop-color="#f8902a"/></linearGradient>`, lin('phead', [[0, '#ffd860'], [1, '#f08a20']]), blur('glow', 3), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('halo', 100, 50, 80, '#fff0b0', 0.6),
      path('M24 146L80 110H120L176 146Z', '#2a0a08'),
      path('M86 110C90 120 84 130 88 146M112 110C108 124 116 132 112 146', 'none', 'stroke="#ff8a2a" stroke-width="1.6"'),
      `<ellipse cx="100" cy="110" rx="20" ry="3" fill="#ffcf6a"/>`,
      path(flames(R, 6, 86, 114, 110, 8, 18, 5, 9), 'url(#fire)', 'filter="url(#soft)"'),
      g('filter="url(#glow)" opacity=".7"', [path(wing(false) + wing(true) + body, '#ff8a2a')]),
      path(wing(false), 'url(#wing)'), path(wing(true), 'url(#wingL)'),
      path(feather(false), '#fff4c8', 'opacity=".45"'), path(feather(true), '#fff4c8', 'opacity=".45"'),
      P([plume(-14, -4), plume(0, 0), plume(14, 4), plume(-24, -8), plume(24, 8)], 'url(#plume)'),
      path(body, 'url(#pbody)'), path(head, 'url(#phead)'),
      `<g fill="url(#fire)">${crest}</g>`, path(talons, '#5a1808'),
      path('M110.5 30L115 32.5L117.5 37L114 35.2L109.5 36.4Z', '#d88a20'),
      eye(104.6, 33, 1.1, '#5a0c04'),
      specks(R, 50, 0, 0, 200, 120, EMBER, 0.3, 1.2),
    ],
  );
}

/** 8 and up: a great horned dragon pouring fire onto a city, a volcano erupting behind. */
export function r8g() {
  const R = rng(888);
  const spine = [[152, 72, 6], [140, 66, 16], [124, 62, 26], [106, 62, 26], [92, 57, 17], [83, 51, 11], [77, 48, 8.5]];
  const tail = taper([[150, 72, 10], [166, 76, 7], [182, 70, 4], [196, 58, 1.5]]);
  const body = taper(spine);
  const wing = (dx, dy, s, fill) => {
    const T = (x, y) => `${r1(112 + (x - 112) * s + dx)} ${r1(62 + (y - 62) * s + dy)}`;
    const mem = `M${T(112, 62)}Q${T(114, 40)} ${T(124, 22)}L${T(117, 17)}L${T(126, 20)}L${T(148, 8)}Q${T(152, 24)} ${T(170, 22)}Q${T(166, 36)} ${T(180, 44)}Q${T(162, 52)} ${T(142, 66)}Z`;
    const bones = `M${T(124, 22)}L${T(148, 8)}M${T(124, 22)}L${T(170, 22)}M${T(124, 22)}L${T(180, 44)}M${T(112, 62)}Q${T(114, 40)} ${T(124, 22)}`;
    return `<path d="${mem}" fill="${fill}"/><path d="${bones}" fill="none" stroke="#3a1008" stroke-width="${r1(1.4 * s)}" stroke-linecap="round"/>`;
  };
  const wf = wing(16, -4, 0.72, '#2a0a08'), wn = wing(0, 6, 0.88, '#170505');
  const headD = smooth([[80, 44], [74, 39.5], [66, 39.5], [60, 41.5], [49, 44, 0], [54, 46.5], [63, 47.5, 0], [51, 54, 0], [60, 55], [71, 55], [79, 57]]);
  const mouthD = 'M54 46.5L63 47.5L51 54Z';
  const horns = smooth([[71, 40.5], [86, 29, 0], [77, 41.5]]) + smooth([[75, 41], [92, 35, 0], [80, 43]]);
  const legs = [taper([[98, 68, 10], [102, 80, 6.5], [110, 86, 4.5], [116, 85, 3.5]]), taper([[134, 72, 14], [140, 84, 8], [150, 90, 5], [158, 89, 4]])];
  const claws = 'M116 83l4 0-3 2zM116 86l4 1-3 1.5zM158 87l4 0-3 2zM158 90l4 1-3 1.5z';
  let city = 'M-4 146V128';
  let x = -4;
  while (x < 116) { const w = between(R, 6, 11), h = between(R, 10, 26); city += `H${r1(x)}V${r1(140 - h)}${R() < 0.3 ? `L${r1(x + w / 2)} ${r1(134 - h)}L${r1(x + w)} ${r1(140 - h)}` : `H${r1(x + w)}`}V140`; x += w + between(R, 0, 2); }
  city += 'H110V146Z';
  return svg(
    [sky('#120403', '#5a1408', '#e07028'), fireGrad(), `<linearGradient id="breath" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffd060"/><stop offset=".75" stop-color="#ff7a2a"/><stop offset="1" stop-color="#c0240c" stop-opacity=".6"/></linearGradient>`, rimFilter('rim', '#ffd08a', 0.8, 0.8, 2.2, 0.85), blur('soft', 1.8), blur('smoke', 5)],
    [
      rect('url(#sky)'), pool('er', 168, 92, 70, '#ffb04a', 0.8),
      path(smooth([[140, 96], [156, 50], [184, 30], [210, 40], [210, 96]]), '#2a0a06', 'opacity=".7" filter="url(#smoke)"'),
      path('M126 146L160 98H178L210 146Z', '#2a0a07'),
      path(flames(R, 7, 160, 178, 102, 14, 34, 5, 9), 'url(#fire)', 'filter="url(#soft)"'),
      path('M164 100C162 112 168 122 162 134', 'none', 'stroke="#ff9a3a" stroke-width="1.2" stroke-opacity=".6"'),
      g('filter="url(#rim)"', [wf, path(tail, '#140404'), path(body, '#140404'), P(legs, '#140404'), path(claws, '#2a1410'), path(headD, '#140404'), path(horns, '#2a1410'), wn]),
      path(mouthD, '#ffcf6a'),
      path('M57 49C48 64 38 86 26 112C36 122 48 126 58 124C56 106 58 84 60 60C62 56 61 52 57 49Z', 'url(#breath)', 'filter="url(#soft)"'), path(flames(R, 8, 30, 58, 118, 6, 14, 4, 7, -6), 'url(#fire)', 'opacity=".8"'),
      path('M57 50C52 64 46 86 42 110C46 112 50 112 52 110C54 90 56 70 59 53Z', '#fffbe0', 'opacity=".8" filter="url(#soft)"'),
      pool('hit', 44, 124, 26, '#ffd060', 0.95),
      path(city, '#0e0303'),
      specks(R, 30, 0, 116, 112, 138, '#ffcf6a', 0.4, 0.8, 1),
      path(flames(R, 12, 20, 66, 128, 10, 24, 5, 9), 'url(#fire)'), pool('burst', 42, 120, 20, '#fff0b0', 0.8),
      eye(65.5, 43, 1.3, '#ffe14a', -1),
      specks(R, 50, 0, 0, 200, 130, EMBER, 0.3, 1.1),
    ],
  );
}
