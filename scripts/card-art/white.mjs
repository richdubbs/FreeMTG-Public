import { svg, lin, rad, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, shadow, eye, sparkle, blobPath, grip, flame } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { beast } from './beasts.mjs';

const RIM = '#fff6dc';
const SIL = '#0b0a0c';
const dawn = () => lin('sky', [[0, '#4a78b4'], [0.55, '#d8c8a8'], [0.85, '#ffe6b0'], [1, '#fff4dc']]);
const cloud = (cx, cy, s) => [blobPath(cx, cy, s * 0.5), blobPath(cx - s * 0.6, cy + s * 0.12, s * 0.38), blobPath(cx + s * 0.62, cy + s * 0.14, s * 0.42), blobPath(cx + s * 0.1, cy - s * 0.3, s * 0.38)].join('');
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const helm = (b, plume = false, nasal = false, kind = 'pointed') => {
  const u = b.unit, [hx, hy] = b.head;
  let d;
  if (kind === 'great') d = `M${r1(hx - u * 0.85)} ${r1(hy + u * 0.8)}V${r1(hy - u * 0.7)}Q${r1(hx)} ${r1(hy - u * 1.15)} ${r1(hx + u * 0.85)} ${r1(hy - u * 0.7)}V${r1(hy + u * 0.8)}Z`;
  else d = smooth([[hx - u * 0.85, hy + u * 0.35], [hx - u * 0.8, hy - u * 0.35], [hx - u * 0.35, hy - u * 0.95], [hx, hy - u * 1.55, 0], [hx + u * 0.35, hy - u * 0.95], [hx + u * 0.8, hy - u * 0.35], [hx + u * 0.85, hy + u * 0.35], [hx + u * 0.15, hy + u * 0.2], [hx + u * 0.12, hy + u * 0.95, 0], [hx - u * 0.12, hy + u * 0.95, 0], [hx - u * 0.15, hy + u * 0.2]]);
  return path(d, SIL) + (plume ? path(smooth([[hx - u * 0.1, hy - u * 0.9], [hx - u * 0.6, hy - u * 1.7], [hx - u * 1.6, hy - u * 1.6, 0], [hx - u * 0.8, hy - u * 1.2], [hx + u * 0.2, hy - u * 0.9]]), SIL) : '');
};
const slit = (b, color = '#fff6c0') => { const u = b.unit, [hx, hy] = b.head; return path(`M${r1(hx - u * 0.55)} ${r1(hy - u * 0.05)}h${r1(u * 1.1)}`, 'none', `stroke="${color}" stroke-width="${r1(u * 0.12)}" opacity=".8"`); };

/** A feathered wing from the shoulder (x, y): a leading edge rising to the wrist, then long primary feathers fanning down. dir 1 = right, -1 = left. */
function wing(x, y, span, up, dir) {
  const wrist = [x + dir * span * 0.45, y - up];
  const top = [x + dir * span, y - up * 0.55];
  const pts = [[x, y - 2], [x + dir * span * 0.2, y - up * 0.7], [...wrist], [x + dir * span * 0.75, y - up * 0.95], [...top, 0]];
  const n = 7;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const tip = [x + dir * span * (1 - t * 0.72), y - up * 0.55 + t * (up * 0.55 + span * 0.62)];
    const notch = [tip[0] - dir * span * 0.1, tip[1] - span * 0.08];
    pts.push([...notch, 0], [...tip]);
  }
  pts.push([x + dir * span * 0.16, y + span * 0.16], [x, y + 4]);
  return smooth(pts);
}
const halo = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.32}" fill="none" stroke="#fff6c0" stroke-width="1.4"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.32}" fill="none" stroke="#fff6c0" stroke-width="4" opacity=".25"/>`;
const rays = (cx, cy, n, len, w, color = '#fff6d0', op = 0.18) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, b = a + w; return `M${cx} ${cy}L${r1(cx + Math.cos(a) * len)} ${r1(cy + Math.sin(a) * len)}L${r1(cx + Math.cos(b) * len)} ${r1(cy + Math.sin(b) * len)}Z`; }).map((d) => path(d, color, `opacity="${op}"`)).join('');
const hills = (R, y, fill, amp = 3) => ridge(R, y, amp, 4, fill);

/** White 1: a young squire with a wooden sword on a hill at dawn. */
export function w1() {
  const R = rng(9101);
  const b = biped({ x: 100, ground: 122, h: 62, build: 0.85, stance: 1.1, armL: [0.4, 1.0, 0.6, 2.0], armR: [1.1, 0.4, 1.9, -0.4], head: smooth([[0, -1.15], [0.45, -1.1], [0.8, -0.85], [1.0, -0.45], [0.85, 0.2], [0.55, 0.8], [0, 1.0], [-0.55, 0.8], [-0.85, 0.2], [-1.0, -0.45], [-0.8, -0.85], [-0.45, -1.1]]) });
  const [sx, sy] = b.hands.R, u = b.unit, hx = b.head[0];
  const tunic = smooth([[hx - u * 0.85, b.waistY - u * 0.2], [hx + u * 0.85, b.waistY - u * 0.2], [hx + u * 1.2, b.hipY + u * 1.0, 0], [hx - u * 1.2, b.hipY + u * 1.0, 0]]);
  const dummy = 'M150 122V84M140 92H160M150 84a6 6 0 1 0 .01 0M146 100h8v12h-8z';
  return svg(
    [dawn(), rimFilter('rim', RIM, 0.6, -0.8), blur('soft', 1.5)],
    [
      rect('url(#sky)'), pool('sun', 140, 96, 60, '#fff4c8', 0.9),
      path(cloud(40, 30, 22) + cloud(160, 22, 26), '#ffffff', 'opacity=".6" filter="url(#soft)"'),
      hills(R, 104, '#b8a878'), hills(R, 112, '#8a7a50'),
      path(smooth([[30, 146], [50, 122], [100, 116], [150, 122], [170, 146]]), '#4a4428'),
      path(dummy, '#5a4a30', 'stroke="#5a4a30" stroke-width="2.4"'),
      shadow(100, 123, 40),
      g('filter="url(#rim)"', [fig(b), path(tunic, SIL), path(`M${r1(sx + 1)} ${r1(sy - 3)}L${r1(sx + 7)} ${r1(sy - 20)}`, 'none', `stroke="${SIL}" stroke-width="4.4" stroke-linecap="round"`), path(`M${r1(sx - 3)} ${r1(sy - 5)}l9 3`, 'none', `stroke="${SIL}" stroke-width="2.4" stroke-linecap="round"`)]),
      path(`M${r1(sx + 3)} ${r1(sy - 7)}L${r1(sx + 7)} ${r1(sy - 20)}`, 'none', 'stroke="#b07a40" stroke-width="1.1" stroke-linecap="round" opacity=".9"'),
      path(`M${r1(hx - u * 0.85)} ${r1(b.waistY)}H${r1(hx + u * 0.85)}`, 'none', `stroke="#a88040" stroke-width="1" opacity=".8"`),
      specks(R, 14, 0, 0, 200, 100, '#fff6dc', 0.3, 0.8, 0.7),
    ],
  );
}

/** White 2: a spear soldier with a round shield on a bannered road. */
export function w2() {
  const R = rng(9202);
  const b = biped({ x: 96, ground: 124, h: 62, build: 1.05, stance: 0.8, armL: [0.6, 1.0, 1.0, 1.9], armR: [0.7, 1.1, 0.6, 2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(
    [dawn(), rimFilter('rim', RIM, -0.6, -0.8), blur('soft', 1.5)],
    [
      rect('url(#sky)'), pool('sun', 60, 92, 70, '#fff4c8', 0.85),
      path(cloud(150, 26, 30), '#ffffff', 'opacity=".55" filter="url(#soft)"'),
      hills(R, 106, '#a89868'),
      path('M140 112V60M170 114V54', 'none', `stroke="#3a3020" stroke-width="1.4"`), path('M140 60h16l-4 6 4 6h-16zM170 54h16l-4 6 4 6h-16z', '#e8c860'),
      path('M-6 118C60 112 140 112 206 118V146H-6Z', '#6a5a38'), path('M70 146L92 118H108L130 146Z', '#8a7a50'),
      shadow(96, 125, 40),
      g('filter="url(#rim)"', [fig(b), path(`M${r1(b.head[0] - u * 0.95)} ${r1(b.head[1] - u * 0.1)}L${r1(b.head[0] - u * 0.7)} ${r1(b.head[1] - u * 0.8)}L${r1(b.head[0])} ${r1(b.head[1] - u * 1.25)}L${r1(b.head[0] + u * 0.7)} ${r1(b.head[1] - u * 0.8)}L${r1(b.head[0] + u * 0.95)} ${r1(b.head[1] - u * 0.1)}Z`, SIL), path(`M${r1(rx)} 124L${r1(rx)} ${r1(ry - 50)}`, 'none', `stroke="${SIL}" stroke-width="2" stroke-linecap="round"`), path(`M${r1(rx - 2.4)} ${r1(ry - 50)}L${r1(rx)} ${r1(ry - 58)}L${r1(rx + 2.4)} ${r1(ry - 50)}Z`, SIL), `<circle cx="${r1(lx + 3)}" cy="${r1(ly - 6)}" r="${r1(u * 1.35)}" fill="${SIL}"/>`, grip(rx, ry, -90, u * 0.8, SIL, '#000')]),
      `<circle cx="${r1(lx + 3)}" cy="${r1(ly - 6)}" r="${r1(u * 1.15)}" fill="none" stroke="${RIM}" stroke-width=".6" opacity=".6"/><circle cx="${r1(lx + 3)}" cy="${r1(ly - 6)}" r="${r1(u * 0.3)}" fill="${RIM}" opacity=".5"/>`,
      path(`M${r1(b.head[0])} ${r1(b.head[1] - u * 0.15)}v${r1(u * 0.75)}`, 'none', `stroke="${RIM}" stroke-width="1" opacity=".7"`), path(`M${r1(b.head[0] - u * 0.95)} ${r1(b.head[1] - u * 0.1)}H${r1(b.head[0] + u * 0.95)}`, 'none', `stroke="${RIM}" stroke-width=".7" opacity=".6"`),
      path(`M${r1(rx - 2.4)} ${r1(ry - 50)}L${r1(rx)} ${r1(ry - 58)}L${r1(rx + 2.4)} ${r1(ry - 50)}`, 'none', `stroke="${RIM}" stroke-width=".6"`),
      specks(R, 12, 0, 0, 200, 100, '#fff6dc', 0.3, 0.8, 0.7),
    ],
  );
}

/** White 3: a knight with sword and kite shield before a white city wall. */
export function w3() {
  const R = rng(9303);
  const b = biped({ x: 98, ground: 128, h: 74, build: 1.2, stance: 1.0, armL: [0.5, 1.0, 0.9, 1.9], armR: [1.2, 0.0, 2.4, -0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const kite = `M${r1(lx - u * 1.2)} ${r1(ly - u * 1.6)}H${r1(lx + u * 1.0)}C${r1(lx + u * 1.0)} ${r1(ly)} ${r1(lx + u * 0.4)} ${r1(ly + u * 1.4)} ${r1(lx - u * 0.1)} ${r1(ly + u * 2.4)}C${r1(lx - u * 0.6)} ${r1(ly + u * 1.4)} ${r1(lx - u * 1.2)} ${r1(ly)} ${r1(lx - u * 1.2)} ${r1(ly - u * 1.6)}Z`;
  let wall = 'M-6 118V78';
  for (let x = -6; x < 206; x += 12) wall += `H${x}V72H${x + 6}V78`;
  wall += 'H206V118Z';
  return svg(
    [dawn(), rimFilter('rim', RIM, 0.6, -0.8), blur('soft', 1.5)],
    [
      rect('url(#sky)'), pool('sun', 150, 70, 70, '#fff4c8', 0.8),
      path('M28 78V40h14v38ZM150 78V34h16v44Z', '#e8dcc0'), path('M28 40l7-12 7 12ZM150 34l8-14 8 14Z', '#c8a870'),
      path(wall, '#ece2c8'), path('M-6 96H206', 'none', 'stroke="#c8b890" stroke-width=".6"'),
      path('M-6 118H206V146H-6Z', '#7a6a48'),
      shadow(98, 129, 50),
      g('filter="url(#rim)"', [fig(b), helm(b, true, false, 'great'), path(kite, SIL), path(`M${r1(rx)} ${r1(ry)}L${r1(rx + 22)} ${r1(ry - 16)}`, 'none', `stroke="${SIL}" stroke-width="2.6" stroke-linecap="round"`), path(`M${r1(rx - 2)} ${r1(ry + 3)}L${r1(rx + 3)} ${r1(ry - 4)}`, 'none', `stroke="${SIL}" stroke-width="2.2"`)]),
      path(`M${r1(rx + 2)} ${r1(ry - 1.5)}L${r1(rx + 22)} ${r1(ry - 16)}`, 'none', `stroke="${RIM}" stroke-width=".7"`),
      slit(b),
      path(`M${r1(lx - u * 0.1)} ${r1(ly - u * 1.3)}V${r1(ly + u * 1.6)}M${r1(lx - u * 0.9)} ${r1(ly - u * 0.3)}H${r1(lx + u * 0.7)}`, 'none', `stroke="#d8b860" stroke-width="1.2" opacity=".85"`),
      specks(R, 12, 0, 0, 200, 100, '#fff6dc', 0.3, 0.8, 0.7),
    ],
  );
}

/** White 4: a winged horse galloping over the clouds. */
export function w4() {
  const R = rng(9404);
  const horse = smooth([[172, 64, 0], [170, 70], [164, 72], [154, 70], [146, 66], [140, 72], [136, 80], [132, 88], [120, 92], [100, 94], [84, 94], [70, 92], [62, 86], [60, 78], [68, 72], [88, 68], [108, 66], [118, 62], [126, 52], [134, 45], [135, 37, 0], [139, 43], [142, 38, 0], [143, 45], [152, 50], [162, 56]]);
  const legs = [taper([[128, 86, 8], [140, 96, 5], [150, 92, 3.6], [158, 96, 3]]), taper([[120, 88, 7], [130, 100, 4.4], [126, 110, 3.4]]), taper([[74, 88, 10], [70, 100, 5.4], [60, 108, 3.6], [50, 112, 3]]), taper([[82, 90, 9], [84, 102, 5], [78, 112, 3.4]])];
  const mane = smooth([[136, 44], [128, 46], [122, 52], [116, 58], [112, 64], [116, 66], [120, 60], [126, 54], [132, 49]]);
  const tailD = smooth([[62, 80], [50, 80], [38, 86], [26, 96], [20, 106, 0], [30, 100], [42, 94], [54, 90], [62, 88]]);
  const farLegs = [];
  const hoof = 'M157 94l4 1-1 3.4-4-1ZM124 108l4 1-1 3.4-4-1ZM50 110l-3 3 3 2 2-3ZM76 110l-2 3.4 4 1 1-3.4Z';
  const wing = (x, y, sp, up, rot) => { const pts = [[x, y]]; pts.push([x - sp * 0.2, y - up * 0.8], [x - sp * 0.5, y - up], [x - sp * 0.9, y - up * 0.9, 0]); for (let i = 1; i <= 6; i++) { const t = i / 6; const tip = [x - sp * (0.9 - t * 0.7), y - up * 0.9 + t * up * 0.8]; pts.push([tip[0] - 4, tip[1] - 2, 0], [...tip]); } pts.push([x + 2, y + 4]); return `<g transform="rotate(${rot} ${x} ${y})">${path(smooth(pts), SIL)}</g>`; };
  return svg(
    [lin('sky', [[0, '#5a88c8'], [0.6, '#b8d0ea'], [1, '#fff0d4']]), rimFilter('rim', RIM, 0.3, -1), blur('soft', 1.5)],
    [
      rect('url(#sky)'), pool('sun', 160, 30, 50, '#fff8d8', 0.9),
      path(cloud(30, 128, 50) + cloud(170, 132, 56) + cloud(100, 140, 60), '#ffffff', 'opacity=".9"'),
      path(cloud(40, 40, 20) + cloud(80, 20, 18), '#ffffff', 'opacity=".6" filter="url(#soft)"'),
      g('filter="url(#rim)"', [wing(112, 66, 44, 40, 22), path(tailD, SIL), ...legs.map((d) => path(d, SIL)), path(horse, SIL), path(mane, SIL), path(hoof, SIL), wing(102, 66, 62, 52, -4)]),
      eye(149, 54, 0.9, '#fff6c0'),
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** White 5: a paladin raising a shining sword beneath a banner. */
export function w5() {
  const R = rng(9505);
  const b = biped({ x: 100, ground: 132, h: 80, build: 1.25, stance: 1.2, armL: [0.9, 0.9, 1.2, 1.9], armR: [0.8, -1.0, 0.6, -2.2] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const hx5 = b.head[0];
  const cape = smooth([[hx5 - u * 1.0, b.shoulderY], [hx5 - u * 1.9, b.hipY], [hx5 - u * 3.0, b.hipY + u * 2.4, 0], [hx5 - u * 1.8, b.hipY + u * 2.0], [hx5 - u * 1.1, b.hipY + u * 2.4, 0], [hx5 - u * 0.9, b.waistY]]);
  const surcoat = smooth([[hx5 - u * 0.95, b.waistY], [hx5 + u * 0.95, b.waistY], [hx5 + u * 1.2, b.hipY + u * 1.6, 0], [hx5 + u * 0.15, b.hipY + u * 1.4], [hx5, b.hipY + u * 0.6, 0], [hx5 - u * 0.15, b.hipY + u * 1.4], [hx5 - u * 1.2, b.hipY + u * 1.6, 0]]);
  const pauld = [-1, 1].map((d) => smooth([[hx5 + d * u * 0.7, b.shoulderY - u * 0.2], [hx5 + d * u * 1.7, b.shoulderY - u * 0.25], [hx5 + d * u * 1.9, b.shoulderY + u * 0.55], [hx5 + d * u * 1.0, b.shoulderY + u * 0.6]])).join('');
  return svg(
    [dawn(), rimFilter('rim', RIM, 0, -1), blur('soft', 1.5), blur('glow', 3)],
    [
      rect('url(#sky)'), pool('sun', 100, 40, 90, '#fff4c8', 0.7),
      rays(rx, ry - 24, 16, 140, 0.08),
      path('M40 128V36', 'none', 'stroke="#2a2418" stroke-width="1.6"'), path('M40 36h22c-4 8-4 14 0 22H40z', '#e8dcc0'), `<circle cx="50" cy="47" r="3.4" fill="#d8a840"/>`, path(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `M${r1(50 + Math.cos(a) * 4.6)} ${r1(47 + Math.sin(a) * 4.6)}L${r1(50 + Math.cos(a) * 7)} ${r1(47 + Math.sin(a) * 7)}`; }).join(''), 'none', 'stroke="#d8a840" stroke-width="1"'),
      hills(R, 116, '#a89868'), path('M-6 128H206V146H-6Z', '#5a4a30'),
      shadow(100, 133, 56),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(surcoat, SIL), path(pauld, SIL), helm(b, false, false, 'great'), `<path d="M${r1(b.hands.L[0] - 18)} ${r1(b.hands.L[1] - 4)}l14 -10 6 14 -10 12z" fill="${SIL}"/>`, path(`M${r1(rx)} ${r1(ry + 4)}V${r1(ry - 28)}`, 'none', `stroke="${SIL}" stroke-width="3" stroke-linecap="round"`), path(`M${r1(rx - 5)} ${r1(ry - 1)}H${r1(rx + 5)}`, 'none', `stroke="${SIL}" stroke-width="2.4"`), grip(rx, ry + 2, -90, u * 0.9, SIL, '#000')]),
      slit(b), path(`M${r1(rx)} ${r1(ry - 3)}V${r1(ry - 28)}`, 'none', 'stroke="#fffbe0" stroke-width="2.2" filter="url(#glow)"'), path(`M${r1(rx)} ${r1(ry - 3)}V${r1(ry - 28)}`, 'none', 'stroke="#ffffff" stroke-width="1"'),
      path(sparkle(rx, ry - 30, 7), '#ffffff'),
      specks(R, 16, 0, 0, 200, 110, '#fff6dc', 0.3, 0.9, 0.8),
    ],
  );
}

/** White 6: an angel with spread wings and a spear, hovering above the clouds. */
export function w6() {
  const R = rng(9606);
  const b = biped({ x: 100, ground: 112, h: 72, build: 1.0, robe: 1, armL: [0.5, 1.0, 0.9, 1.9], armR: [0.9, 1.0, 0.2, 1.7] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const sh = b.shoulderY + u * 0.4;
  return svg(
    [lin('sky', [[0, '#3a5a98'], [0.55, '#c8c0d8'], [1, '#fff0d0']]), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', 100, 50, 80, '#fff4d0', 0.75), rays(100, 50, 18, 150, 0.06),
      path(cloud(30, 126, 52) + cloud(110, 132, 64) + cloud(180, 124, 50), '#ffffff', 'opacity=".95"'),
      g('filter="url(#rim)"', [path(wing(hx - u * 0.6, sh, 64, 40, -1), SIL), path(wing(hx + u * 0.6, sh, 64, 40, 1), SIL), fig(b), path(`M${r1(rx - 16)} ${r1(ry + 30)}L${r1(rx + 22)} ${r1(ry - 44)}`, 'none', `stroke="${SIL}" stroke-width="2.2" stroke-linecap="round"`), path(`M${r1(rx + 20)} ${r1(ry - 42)}l4 -9 1.6 9z`, SIL), grip(rx, ry, -63, b.unit * 0.8, SIL, '#000')]),
      path(`M${r1(rx - 16)} ${r1(ry + 30)}L${r1(rx + 22)} ${r1(ry - 44)}`, 'none', `stroke="${RIM}" stroke-width=".8" opacity=".9"`), path(`M${r1(rx + 20)} ${r1(ry - 42)}l4 -9 1.6 9z`, '#fffbe0'),
      halo(hx, hy - u * 1.1, u * 0.9),
      specks(R, 24, 0, 0, 200, 110, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** White 7: an archangel with vast wings above a cathedral, a city small below. */
export function w7() {
  const R = rng(9707);
  const b = biped({ x: 100, ground: 98, h: 62, build: 1.2, robe: 1, armL: [0.9, 0.6, 1.4, 1.4], armR: [0.6, -1.0, 0.3, -2.1] });
  const u = b.unit, [hx, hy] = b.head;
  const sh = b.shoulderY + u * 0.4;
  let city = 'M-6 146V128';
  let x = -6;
  while (x < 206) { const w = between(R, 6, 12), h = between(R, 6, 14); city += `H${r1(x)}V${r1(136 - h)}${R() < 0.4 ? `L${r1(x + w / 2)} ${r1(130 - h)}L${r1(x + w)} ${r1(136 - h)}` : `H${r1(x + w)}`}V136`; x += w; }
  city += 'H206V146Z';
  return svg(
    [lin('sky', [[0, '#2a4a88'], [0.55, '#b8b0d0'], [1, '#ffe8c0']]), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', 100, 46, 100, '#fff4d0', 0.8), rays(100, 46, 22, 170, 0.05, '#fff6d8', 0.22),
      path(cloud(20, 104, 40) + cloud(180, 100, 44), '#ffffff', 'opacity=".7" filter="url(#soft)"'),
      path(city, '#4a4060'), path('M90 136V100l10-26 10 26v36ZM80 136v-20l5-10 5 10v20ZM110 136v-20l5-10 5 10v20Z', '#6a5a78'), pool('rose', 100, 108, 8, '#ffcf6a', 0.95), `<circle cx="100" cy="108" r="3.4" fill="#ffe8a0"/>`, path('M98 120h4v12h-4z', '#ffcf6a'),
      g('filter="url(#rim)"', [`<g transform="rotate(28 ${r1(hx)} ${r1(sh + u * 2)})">${path(wing(hx - u * 0.6, sh + u * 2, 56, 14, -1), SIL)}</g>`, `<g transform="rotate(-28 ${r1(hx)} ${r1(sh + u * 2)})">${path(wing(hx + u * 0.6, sh + u * 2, 56, 14, 1), SIL)}</g>`, `<g transform="rotate(-14 ${r1(hx)} ${r1(sh)})">${path(wing(hx - u * 0.6, sh - u * 0.4, 80, 40, -1), SIL)}</g>`, `<g transform="rotate(14 ${r1(hx)} ${r1(sh)})">${path(wing(hx + u * 0.6, sh - u * 0.4, 80, 40, 1), SIL)}</g>`, fig(b), path(`M${r1(hx - u * 0.6)} ${r1(hy - u * 0.5)}l${r1(u * 0.2)} ${r1(-u * 0.7)}l${r1(u * 0.3)} ${r1(u * 0.4)}l${r1(u * 0.1)} ${r1(-u * 0.7)}l${r1(u * 0.1)} ${r1(u * 0.7)}l${r1(u * 0.3)} ${r1(-u * 0.4)}l${r1(u * 0.2)} ${r1(u * 0.7)}Z`, SIL), path(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + 3)}V${r1(b.hands.R[1] - 26)}`, 'none', `stroke="${SIL}" stroke-width="2.8" stroke-linecap="round"`), grip(b.hands.R[0], b.hands.R[1], -90, u * 0.8, SIL, '#000')]),
      `<g>${[0, 1, 2, 3, 4].map((k) => path(flame(b.hands.R[0] + (k % 2 ? 1.6 : -1.6), b.hands.R[1] - 4 - k * 5, 5, 10, k % 2 ? 2 : -2), '#ff9a2a')).join('')}</g>`, path(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] - 3)}V${r1(b.hands.R[1] - 26)}`, 'none', 'stroke="#fffbe0" stroke-width="1.2"'),
      halo(hx, hy - u * 1.1, u * 1.0),
      specks(R, 30, 0, 0, 200, 120, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}

/** White 8 and up: a colossal radiant titan striding over the plains above a tiny army. */
export function w8() {
  const R = rng(9808);
  const b = biped({ x: 96, ground: 136, h: 112, build: 1.3, stance: 1.2, armL: [0.8, 1.0, 1.4, 2.0], armR: [1.4, 0.2, 2.6, -0.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  let army = '';
  for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) { const x = -4 + i * 8 + (row % 2) * 4, y = 141 - row * 3; army += `M${x} ${y}v-3.6h1.8v3.6zM${x + 0.9} ${y - 4.6}a1 1 0 1 0 .01 0M${x - 1.4} ${y - 3.6}a1.4 1.6 0 1 0 .01 0M${x + 2.4} ${y}V${y - 9}l.5 -1.2.5 1.2z`; }
  return svg(
    [dawn(), rimFilter('rim', RIM, 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('sun', hx, hy, 60, '#fffbe0', 1), rays(hx, hy, 24, 180, 0.05, '#fff6d8', 0.22),
      hills(R, 118, '#c8b888', 2), hills(R, 128, '#9a8a60', 2),
      g('filter="url(#rim)"', [path(smooth([[hx - u * 1.2, b.shoulderY], [hx + u * 1.2, b.shoulderY], [hx - u * 0.6, b.hipY], [hx - u * 2.8, b.hipY + u * 2.6, 0], [hx - u * 2.2, b.hipY + u * 0.6]]), SIL), fig(b), helm(b), path(`M${r1(hx - u * 0.8)} ${r1(hy - u * 0.75)}h${r1(u * 1.6)}v${r1(-u * 0.3)}l${r1(-u * 0.2)} ${r1(-u * 0.6)}l${r1(-u * 0.3)} ${r1(u * 0.4)}l${r1(-u * 0.3)} ${r1(-u * 0.7)}l${r1(-u * 0.3)} ${r1(u * 0.7)}l${r1(-u * 0.3)} ${r1(-u * 0.4)}l${r1(-u * 0.2)} ${r1(u * 0.6)}Z`, SIL), path(`M${r1(rx)} ${r1(ry + 6)}L${r1(rx + 30)} ${r1(ry - 26)}`, 'none', `stroke="${SIL}" stroke-width="3.6" stroke-linecap="round"`), grip(rx, ry + 2, -48, u * 0.9, SIL, '#000')]),
      path(`M${r1(rx + 2)} ${r1(ry - 1)}L${r1(rx + 30)} ${r1(ry - 26)}`, 'none', 'stroke="#fffbe0" stroke-width="1.4"'),
      path('M-6 138H206V146H-6Z', '#3a3020'), path(army, '#2a2216', 'stroke="#2a2216" stroke-width=".4"'), path('M40 134V124h6l-2 2 2 2h-6M150 134V122h6l-2 2 2 2h-6', '#e8c860', 'stroke="#2a2216" stroke-width=".5"'),
      specks(R, 24, 0, 0, 200, 120, '#ffffff', 0.3, 1, 0.8),
    ],
  );
}
