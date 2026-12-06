// Creature kinds, part 21: Ogres, Archers and Orcs, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, pine, blobPath, moon, solid, browEyes } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles } from './spellkit.mjs';
import { hero, shaft, soldier } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const dot = (x, y, r) => blobPath(x, y, r);
const motes = (R, n, x0, y0, x1, y1, c) => specks(R, n, x0, y0, x1, y1, c, 0.3, 1.1);
const mirror = (parts) => `<g transform="matrix(-1 0 0 1 200 0)">${parts.join('')}</g>`;

/* ------------------------------------------------------------------ scenery */

/** A leafy tree with a branching trunk and ragged canopy. */
const tree = (R, x, y, h, fill) => { const t = h * 0.06; let d = `M${P(x - t, y)}L${P(x - t * 0.6, y - h * 0.5)}L${P(x - h * 0.2, y - h * 0.72)}L${P(x - h * 0.17, y - h * 0.75)}L${P(x, y - h * 0.58)}L${P(x + h * 0.16, y - h * 0.8)}L${P(x + h * 0.19, y - h * 0.77)}L${P(x + t * 0.6, y - h * 0.5)}L${P(x + t, y)}Z`; for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; d += dot(x + Math.cos(a) * h * 0.25, y - h * 0.78 + Math.sin(a) * h * 0.15, h * between(R, 0.08, 0.13)); } d += dot(x, y - h * 0.82, h * 0.17); return solid(d, fill); };
/** A bare, crooked dead tree. */
const deadTree = (x, y, h, fill) => solid(taper([[x, y, h * 0.09], [x + h * 0.04, y - h * 0.5, h * 0.06], [x - h * 0.02, y - h, h * 0.02]]) + taper([[x + h * 0.03, y - h * 0.5, h * 0.04], [x + h * 0.25, y - h * 0.72, h * 0.03], [x + h * 0.32, y - h * 0.9, h * 0.01]]) + taper([[x + h * 0.01, y - h * 0.68, h * 0.035], [x - h * 0.22, y - h * 0.86, h * 0.012]]), fill);
/** A tiny hut with a pointed roof and a lit window. */
const hut = (x, y, w, h, wall, win) => path(`M${P(x, y)}V${r1(y - h)}L${P(x + w / 2, y - h - w * 0.6)}L${P(x + w, y - h)}V${r1(y)}Z`, wall) + path(`M${P(x + w * 0.35, y - h * 0.7)}h${r1(w * 0.3)}v${r1(h * 0.35)}h${r1(-w * 0.3)}Z`, win);
/** A flat stone wall with crenels along the top, from x0 to x1 at height top. */
const rampart = (x0, x1, top, base) => { let d = `M${P(x0, base)}V${r1(top)}`; for (let x = x0; x < x1 - 6; x += 9) d += `H${r1(x + 4)}V${r1(top - 4)}H${r1(x + 9)}V${r1(top)}`; return d + `H${r1(x1)}V${r1(base)}Z`; };
/** A tattered banner hanging from a pole top at (x, y), blowing toward dir. */
const banner = (x, y, w, h, dir = 1) => `M${P(x, y)}L${P(x + dir * w, y + 1)}L${P(x + dir * w * 0.92, y + h * 0.7)}L${P(x + dir * w * 0.78, y + h * 0.5)}L${P(x + dir * w * 0.62, y + h)}L${P(x + dir * w * 0.45, y + h * 0.62)}L${P(x + dir * w * 0.28, y + h * 0.95)}L${P(x + dir * w * 0.12, y + h * 0.6)}L${P(x, y + h * 0.8)}Z`;
/** A tiny fleeing villager with a pointed hood, arms flung up. */
const villager = (x, gy, h, dir = 1) => { const b = biped({ x, ground: gy, h, build: 1, stance: 1.1, armL: [0.6 * dir, -0.6, 0.9 * dir, -1.6], armR: [-0.4 * dir, 0.8, 0.3 * dir, 1.6] }); return fig(b); };

/* ------------------------------------------------------------------ ogres */

/** A small low-set ogre head: bald dome, flat little ears, wide jaw. Drawn in the biped's unit head space. */
const OGRE_HEAD = smooth([[0, -0.15], [0.42, -0.1], [0.58, 0.18], [0.86, 0.1, 0], [0.62, 0.42], [0.78, 0.78], [0.6, 1.12], [0, 1.24], [-0.6, 1.12], [-0.78, 0.78], [-0.62, 0.42], [-0.86, 0.1, 0], [-0.58, 0.18], [-0.42, -0.1]]);
/** Head y of the low ogre head (the biped's head point plus the drop of the path). */
const ogreFace = (b) => [b.head[0], b.head[1] + b.unit * 0.3];
/** A hulking ogre: wide body, a huge round pot belly, hunched shoulder mass around a small head, a ragged loincloth. */
const ogre = (x, gy, h, arms) => {
  const b = biped({ x, ground: gy, h, build: 1.7, stance: 0.9, head: OGRE_HEAD, ...arms });
  const u = b.unit, sw = u * 1.15 * 1.7;
  const belly = smooth([[x - sw * 0.85, b.shoulderY + u * 1.0], [x - sw * 1.05, b.waistY - u * 0.1], [x - sw * 0.8, b.hipY + u * 0.55], [x, b.hipY + u * 0.95], [x + sw * 0.8, b.hipY + u * 0.55], [x + sw * 1.05, b.waistY - u * 0.1], [x + sw * 0.85, b.shoulderY + u * 1.0]]);
  const hump = smooth([[x - sw * 0.95, b.shoulderY + u * 0.4], [x - sw * 0.6, b.shoulderY - u * 0.45], [x - u * 0.4, b.head[1] + u * 0.05], [x + u * 0.4, b.head[1] + u * 0.05], [x + sw * 0.6, b.shoulderY - u * 0.45], [x + sw * 0.95, b.shoulderY + u * 0.4]]);
  const cloth = `M${P(x - sw * 0.7, b.hipY + u * 0.4)}L${P(x + sw * 0.7, b.hipY + u * 0.4)}L${P(x + sw * 0.5, b.hipY + u * 1.5)}L${P(x + sw * 0.25, b.hipY + u * 1.1)}L${P(x + u * 0.1, b.hipY + u * 1.8)}L${P(x - sw * 0.2, b.hipY + u * 1.2)}L${P(x - sw * 0.45, b.hipY + u * 1.6)}Z`;
  return { b, u, body: [fig(b), solid(belly + hump + cloth)].join('') };
};
/** Two short lower fangs jutting up over the lip, and a navel and belly crease glint. */
const ogreTeeth = (b, c = '#efe4c4') => { const u = b.unit, [hx, hy] = ogreFace(b); return path(`M${P(hx - u * 0.3, hy + u * 0.36)}l${r1(u * 0.06)} ${r1(-u * 0.24)}l${r1(u * 0.1)} ${r1(u * 0.26)}ZM${P(hx + u * 0.3, hy + u * 0.36)}l${r1(-u * 0.06)} ${r1(-u * 0.24)}l${r1(-u * 0.1)} ${r1(u * 0.26)}Z`, c); };
/** Rim light under the round of the belly, a navel and a rope belt sagging beneath it, so the pot belly reads in front view. */
const bellyLight = (b, c) => { const u = b.unit, x = b.head[0], sw = u * 1.15 * 1.7, y = b.waistY; return stroke(`M${P(x - sw * 0.95, y - u * 0.3)}Q${P(x - sw * 0.7, b.hipY + u * 0.75)} ${P(x, b.hipY + u * 0.8)}Q${P(x + sw * 0.7, b.hipY + u * 0.75)} ${P(x + sw * 0.95, y - u * 0.3)}`, 0.7, c, 'opacity=".55"') + stroke(`M${P(x - sw * 0.75, y - u * 1.0)}Q${P(x - sw * 0.95, y - u * 0.2)} ${P(x - sw * 0.72, y + u * 0.6)}`, 0.6, c, 'opacity=".35"') + circ(x, y + u * 0.1, u * 0.12, c, 'opacity=".55"') + stroke(`M${P(x - sw * 0.72, b.hipY + u * 0.55)}Q${P(x, b.hipY + u * 1.05)} ${P(x + sw * 0.72, b.hipY + u * 0.55)}`, 0.5, c, 'opacity=".5"'); };
/** A heavy knobbed club from the grip end a to the fat head end c. */
const club = (a, c, w = 1) => { const dx = c[0] - a[0], dy = c[1] - a[1], n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n; let d = taper([[a[0] - dx / n * 3, a[1] - dy / n * 3, 3 * w], [a[0] + dx * 0.5, a[1] + dy * 0.5, 5.5 * w], [c[0], c[1], 10 * w]]); [[0.62, 1], [0.78, -1], [0.9, 1], [0.86, -1], [1.0, 0]].forEach(([t, s]) => { d += dot(a[0] + dx * t + nx * s * w * (2.5 + t * 2.5), a[1] + dy * t + ny * s * w * (2.5 + t * 2.5), w * (1.6 + t)); }); return solid(d); };

/** Black Ogre: a hulking pot-bellied ogre with a tiny head rests a huge knobbed club on its shoulder in a moonlit violet swamp, bones at its feet and a far hut glowing for scale. */
export function nogreb() {
  const R = rng(52101);
  const { b, u, body } = ogre(98, 128, 98, { armR: [0.9, 1.4, 0.6, 0.1], armL: [0.5, 1.6, 0.8, 3.1] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = ogreFace(b);
  const cl = club([rx, ry], [rx + 28, ry - 30], 1.05);
  const bones = `M${P(52, 128)}l10 -3l1 1.5l-10 3ZM${P(60, 129)}a2 2 0 1 1 4 0Z` + dot(140, 127, 3.2) + `M${P(144, 128)}l12 -1.5v2l-12 1Z`;
  return svg(defs([[0, '#0a0618'], [0.5, '#2c1650'], [0.85, '#6a4a9a'], [1, '#9a80c0']], '#dcc4ff'), [
    rect('url(#sky)'), moon(52, 32, 13, '#efe4ff', 3),
    path(cloud(140, 26, 30) + cloud(30, 60, 22), '#1c0e34', 'opacity=".75" filter="url(#soft)"'),
    ridge(R, 106, 3, 5, '#20103a'), deadTree(20, 118, 50, '#160a28'), deadTree(182, 116, 58, '#160a28'), deadTree(162, 112, 30, '#20123a'),
    hut(30, 112, 9, 6, '#1a0c2e', '#ffcf70'), pool('hutl', 34.5, 108, 10, '#ffcf70', 0.4),
    ground(116, '#160c26'), path('M-6 120Q40 116 90 121T206 118V146H-6Z', '#100820'),
    path('M30 124q30 -3 60 0q-30 3 -60 0ZM120 126q30 -2.5 60 0q-30 2.5 -60 0Z', '#7a5ab8', 'opacity=".5"'),
    pool('hero', hx, 70, 64, '#b090ff', 0.28),
    g('filter="url(#rim)"', [body, cl]),
    browEyes(hx, hy + u * 0.02, u * 0.7, '#e0b0ff'), ogreTeeth(b), bellyLight(b, '#d8b8ff'),
    path(bones, '#d8cce8', 'opacity=".75"'),
    motes(R, 30, 0, 20, 200, 126, '#d8b8ff'), sparkles(R, 4, 90, 6, 190, 40, '#ffffff', 1.3),
  ]);
}

/** Red Ogre: a roaring pot-bellied ogre heaves a massive spiked club high over its head with both hands on a burning mountain pass, lava glowing below and tiny soldiers fleeing at its feet. */
export function nogrer() {
  const R = rng(52102);
  const { b, u, body } = ogre(100, 128, 92, { armL: [0.2, -1.1, -1.6, -2.2], armR: [0.6, -1.2, -1.3, -2.3] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = ogreFace(b);
  const gx = (rx + lx) / 2, gy = (ry + ly) / 2;
  const cl = club([gx + 3, gy + 2], [gx - 38, gy - 12], 1.15);
  const mouth = `M${P(hx - u * 0.32, hy + u * 0.32)}Q${P(hx, hy + u * 0.18)} ${P(hx + u * 0.32, hy + u * 0.32)}Q${P(hx, hy + u * 0.8)} ${P(hx - u * 0.32, hy + u * 0.32)}Z`;
  return svg(defs([[0, '#160404'], [0.45, '#701a0a'], [0.8, '#d0561a'], [1, '#ffb050']], '#ffd8a0'), [
    rect('url(#sky)'), path(cloud(40, 14, 34) + cloud(150, 10, 32), '#1c0604', 'opacity=".85" filter="url(#smoke)"'),
    pool('glowS', 160, 90, 80, '#ff7a20', 0.55),
    peaks(R, 112, 18, 44, 4, '#3a0e08'), peaks(R, 116, 8, 22, 6, '#260806'),
    ground(122, '#1c0604'), path('M-6 128Q50 122 100 127T206 124V146H-6Z', '#140402'),
    stroke('M130 122Q150 126 170 123T206 125', 3.4, '#ff6a10', 'opacity=".55" filter="url(#glow)"'), stroke('M130 122Q150 126 170 123T206 125', 1.2, '#ffc040'),
    path(flames(R, 7, 136, 198, 123, 6, 16, 3, 6), 'url(#fire)'),
    pool('hero', hx, 60, 66, '#ff9a40', 0.3),
    g('filter="url(#rim)"', [body, cl, villager(160, 124, 11, 1), villager(174, 125, 10, 1), soldier(30, 126, 11)]),
    path(mouth, '#ff8a30'), path(mouth, '#ffd070', 'transform="translate(0 .3)" opacity=".5"'),
    browEyes(hx, hy - u * 0.02, u * 0.7, '#ffe060'), ogreTeeth(b), bellyLight(b, '#ffc080'),
    sparkles(R, 5, 10, 20, 190, 100, '#ffe0a0', 1.5), specks(R, 50, 0, 10, 200, 130, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/** Multicolor Ogre: a pot-bellied ogre stomps out of a green forest onto a fire-lit field, leaning on a huge club planted head-down and shaking a fist, gold-green woodland light on one side and red flame light on the other. */
export function nogrem() {
  const R = rng(52103);
  const { b, u, body } = ogre(104, 128, 96, { armR: [0.6, 1.3, 1.6, 2.6], armL: [0.9, -0.2, 0.8, -1.9] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = ogreFace(b);
  const cl = club([rx, ry], [rx + 7, 124], 1.05);
  return svg(defs([[0, '#0c1408'], [0.5, '#3a4a1a'], [0.85, '#c07a2a'], [1, '#ffb04a']], '#ffe8b0', [lin('greenL', [[0, '#5aba4a', 0.6], [0.55, '#5aba4a', 0]], 1, 0), lin('redR', [[0.45, '#ff5a1a', 0], [1, '#ff5a1a', 0.55]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#greenL)'), rect('url(#redR)'),
    pool('gold', 30, 60, 70, '#e0ff90', 0.35), pool('fireP', 176, 96, 70, '#ff7a20', 0.6),
    beam(26, -6, 40, 124, 4, 14, '#eaffb0', 0.22), beam(56, -6, 66, 124, 3, 9, '#eaffb0', 0.16),
    tree(R, 14, 122, 96, '#10260c'), tree(R, 52, 118, 70, '#1a3412'), pine(80, 112, 40, '#22401a'),
    peaks(R, 114, 6, 18, 3, '#3a120a'),
    ground(120, '#140e06'), path('M-6 126Q60 120 120 125T206 122V146H-6Z', '#0e0804'),
    path(flames(R, 8, 150, 204, 122, 8, 22, 3, 7), 'url(#fire)'),
    pool('hero', hx, 66, 62, '#ffd890', 0.25),
    g('filter="url(#rim)"', [body, cl]),
    browEyes(hx, hy + u * 0.02, u * 0.7, '#fff080'), ogreTeeth(b), bellyLight(b, '#ffe0a0'),
    motes(R, 25, 0, 20, 90, 120, '#eaffb0'), specks(R, 30, 110, 20, 200, 126, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/* ------------------------------------------------------------------ archers */

/** A nose and chin on the side of the head the figure faces (dir 1 right, -1 left). */
const face = (b, d = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx + d * u * 0.28, hy - u * 0.3)}L${P(hx + d * u * 0.56, hy + u * 0.06)}L${P(hx + d * u * 0.34, hy + u * 0.14)}L${P(hx + d * u * 0.4, hy + u * 0.3)}L${P(hx + d * u * 0.22, hy + u * 0.5)}Z`; };
/** A belted tunic skirt from the waist to above the knees. */
const kilt = (b, len = 1.5, sweep = 0) => { const u = b.unit, x = b.head[0], w = b.waistY - u * 0.15, k = b.hipY + u * len; return smooth([[x - u * 1.0, w], [x - u * 1.3 + sweep * u * 0.5, b.hipY + u * 0.5], [x - u * 1.45 + sweep * u * 1.2, k, 0], [x - u * 0.5 + sweep * u, k - u * 0.25], [x + sweep * u, k + u * 0.1, 0], [x + u * 0.5 + sweep * u, k - u * 0.25], [x + u * 1.45 + sweep * u * 1.2, k, 0], [x + u * 1.3 + sweep * u * 0.5, b.hipY + u * 0.5], [x + u * 1.0, w]]); };
/** A small cowl hugging the head, open on the side the figure faces. */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.45, hy + u * 0.75], [hx - d * u * 0.88, hy - u * 0.05], [hx - d * u * 0.42, hy - u * 0.98], [hx + d * u * 0.45, hy - u * 0.72], [hx + d * u * 0.8, hy + u * 0.05], [hx + d * u * 0.38, hy + u * 0.62]]); };
/** A round kettle helm with a brim, sitting on the head. */
const kettle = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${P(hx - u * 1.0, hy - u * 0.25)}Q${P(hx, hy - u * 0.5)} ${P(hx + u * 1.0, hy - u * 0.25)}L${P(hx + u * 0.6, hy - u * 0.5)}Q${P(hx + u * 0.6, hy - u * 1.2)} ${P(hx, hy - u * 1.2)}Q${P(hx - u * 0.6, hy - u * 1.2)} ${P(hx - u * 0.6, hy - u * 0.5)}Z`; };
/** A quiver slung on the back behind the shoulder on side s (-1 left, 1 right), with arrow fletchings poking out above. */
const quiver = (b, s = -1, tilt = 0.5) => { const u = b.unit, x = b.head[0], top = [x + s * u * (0.9 + tilt * 0.5), b.shoulderY - u * 0.7], bot = [x + s * u * 0.3, b.waistY + u * 0.2];
  return taper([[...bot, u * 0.6], [...top, u * 0.75]]) + [0, 1, 2].map((i) => { const fx = top[0] + s * u * (i - 1) * 0.28, fy = top[1] - u * 0.15; return `M${P(fx - u * 0.12, fy)}L${P(fx + s * u * 0.25 - u * 0.2, fy - u * 0.75)}L${P(fx + s * u * 0.25 + u * 0.15, fy - u * 0.7)}L${P(fx + u * 0.12, fy)}Z`; }).join(''); };
/**
 * A drawn longbow held in grip hand G, its string pulled back to draw hand D.
 * Returns { body (silhouette limbs), string, arrow, head (arrowhead), fletch } with the limbs set across the line of aim.
 */
const bow = (G, D, len, over = 14) => {
  const dx = G[0] - D[0], dy = G[1] - D[1], n = Math.hypot(dx, dy), ax = dx / n, ay = dy / n, nx = -ay, ny = ax;
  const at = (s, t) => [G[0] + nx * len * s - ax * len * t, G[1] + ny * len * s - ay * len * t];
  const T1 = at(1, 0.42), T2 = at(-1, 0.42), M1 = at(0.55, 0.1), M2 = at(-0.55, 0.1);
  const body = taper([[...T1, 0.7], [...M1, 1.8], [G[0] + ax * 0.8, G[1] + ay * 0.8, 2.4], [...M2, 1.8], [...T2, 0.7]]) + taper([[...at(1.02, 0.47), 0.4], [...T1, 1.0]]) + taper([[...at(-1.02, 0.47), 0.4], [...T2, 1.0]]);
  const tipP = [G[0] + ax * over, G[1] + ay * over];
  const arrow = `M${P(D[0] - ax * 2, D[1] - ay * 2)}L${P(...tipP)}`;
  const head = `M${P(tipP[0] + ax * 4, tipP[1] + ay * 4)}L${P(tipP[0] + nx * 1.8, tipP[1] + ny * 1.8)}L${P(tipP[0] - nx * 1.8, tipP[1] - ny * 1.8)}Z`;
  const fl = (s) => `M${P(D[0] + ax * 0.5, D[1] + ay * 0.5)}L${P(D[0] - ax * 3 + nx * s * 1.8, D[1] - ay * 3 + ny * s * 1.8)}L${P(D[0] - ax * 4, D[1] - ay * 4)}Z`;
  return { body, string: `M${P(...T1)}L${P(...D)}L${P(...T2)}`, arrow, head, fletch: fl(1) + fl(-1), tip: tipP, a: [ax, ay] };
};
/** The light parts of a drawn bow: string, arrow shaft, arrowhead and fletching. */
const bowLight = (bw, c, headC = c) => stroke(bw.string, 0.5, c, 'opacity=".95"') + stroke(bw.arrow, 0.8, c) + path(bw.head, headC) + path(bw.fletch, c, 'opacity=".85"');

/** White Archer: a helmeted castle archer in a tabard stands on a sunlit rampart at dawn and draws a longbow aimed high over the battlements, banners streaming from the towers behind. */
export function narcherw() {
  const R = rng(52111);
  const b = hero(92, 118, 74, { build: 1.0, stance: 1.0, armR: [1.0, -1.0, 1.9, -2.3], armL: [0.9, -0.8, -1.2, -1.05] });
  const u = b.unit, [hx, hy] = b.head;
  const bw = bow(b.hands.R, b.hands.L, u * 3.1, 16);
  const tower = (x, w, top) => `M${P(x, 118)}V${r1(top)}h${r1(w)}V118Z` + `M${P(x - 1, top)}v-3h${r1(w * 0.25 + 1)}v3ZM${P(x + w * 0.4, top)}v-3h${r1(w * 0.25)}v3ZM${P(x + w * 0.78, top)}v-3h${r1(w * 0.22 + 1)}v3Z`;
  return svg(defs([[0, '#3a4a88'], [0.45, '#c8a478'], [0.8, '#ffdc98'], [1, '#fff4d8']], '#fff0c4'), [
    rect('url(#sky)'), pool('sun', 172, 70, 80, '#fff2c0', 0.75), circ(172, 70, 10, '#fffbe8', 'filter="url(#soft)"'), rays(172, 70, 14, 150, 26, '#fff4c8', 1, 0.25),
    path(cloud(40, 30, 24) + cloud(130, 18, 18), '#fff0d8', 'opacity=".5" filter="url(#soft)"'),
    ridge(R, 104, 3, 5, '#b08a64', 'opacity=".7"'),
    path(tower(18, 16, 58) + tower(160, 18, 64), '#6a5040'), stroke('M26 55V40M169 61V44', 0.8, '#6a5040'),
    path(banner(26, 40, 14, 9, 1) + banner(169, 44, 14, 9, 1), '#fff0c8', 'opacity=".9"'),
    path(rampart(-6, 206, 118, 146), '#4a3424'), stroke('M-6 118H206', 0.8, '#ffe8b0', 'opacity=".6"'),
    pool('hero', hx, 66, 56, '#fff0c0', 0.3),
    g('filter="url(#rim)"', [path(quiver(b, -1), SIL), fig(b), path(kilt(b, 1.3), SIL), path(kettle(b), SIL), path(face(b, 1), SIL), solid(bw.body)]),
    bowLight(bw, '#fff6d0'),
    stroke(`M${P(bw.tip[0] + 6, bw.tip[1] - 2)}l14 -6M${P(bw.tip[0] + 8, bw.tip[1] + 2)}l14 -6`, 0.5, '#fff6d0', 'opacity=".4"'),
    motes(R, 30, 0, 10, 200, 116, '#fff2c0'), sparkles(R, 5, 110, 10, 196, 60, '#ffffff', 1.4),
  ]);
}

/** Red Archer: a hooded archer facing left on a volcanic ridge draws a flaming arrow, the burning tip lighting the smoke, a fire-glowing valley and erupting peak behind. */
export function narcherr() {
  const R = rng(52112);
  const b = hero(96, 120, 76, { build: 1.0, stance: 1.3, armR: [1.3, -0.4, 2.7, -0.9], armL: [1.0, -0.5, -1.15, -1.0] });
  const u = b.unit, [hx, hy] = b.head;
  const bw = bow(b.hands.R, b.hands.L, u * 3.0, 12);
  const [tx, ty] = bw.tip;
  const fire = flames(R, 4, tx - 1, tx + 3, ty + 1.5, 4, 9, 2, 3.4);
  const fig1 = [
    pool('hero', hx, 66, 56, '#ff9a40', 0.3),
    g('filter="url(#rim)"', [path(quiver(b, -1), SIL), fig(b), path(kilt(b, 1.4, -0.2), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), solid(bw.body)]),
    bowLight(bw, '#ffd8a0', '#ffd070'),
    pool('tipfire', tx, ty, 14, '#ff8a20', 0.9), path(fire, 'url(#fire)', `transform="rotate(${r1(Math.atan2(bw.a[1], bw.a[0]) * 180 / Math.PI + 90)} ${r1(tx)} ${r1(ty)})"`),
    circ(tx, ty, 1.6, '#fff4c0'),
  ];
  return svg(defs([[0, '#180404'], [0.5, '#7a1e0c'], [0.85, '#e0702a'], [1, '#ffc060']], '#ffd8a0'), [
    rect('url(#sky)'), path(cloud(150, 20, 34) + cloud(60, 14, 28), '#200806', 'opacity=".85" filter="url(#smoke)"'),
    path('M10 104L44 58H56L92 104Z', '#3a120a'), pool('crater', 50, 56, 30, '#ff7020', 0.8), path(flames(R, 4, 44, 56, 60, 10, 20, 4, 6), 'url(#fire)'),
    stroke('M48 62Q44 76 50 88Q54 96 46 104', 3.4, '#ff6a10', 'opacity=".5" filter="url(#glow)"'), stroke('M48 62Q44 76 50 88Q54 96 46 104', 1.2, '#ffb040'),
    peaks(R, 112, 6, 18, 5, '#2a0a06'), pool('valley', 100, 116, 90, '#ff6a20', 0.35),
    ground(120, '#1a0604'), path('M-6 120L30 116L80 118L140 115L206 121V146H-6Z', '#240a06'),
    mirror(fig1),
    sparkles(R, 5, 10, 20, 190, 90, '#ffe0a0', 1.4), specks(R, 45, 0, 10, 200, 130, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/** Green Archer: a hooded forest archer with a leaf cloak stands on a mossy boulder and draws a longbow aimed up at the canopy, golden light falling through great trees and ferns. */
export function narcherg() {
  const R = rng(52113);
  const b = hero(84, 112, 70, { build: 0.95, stance: 1.1, armR: [1.0, -1.1, 1.7, -2.5], armL: [0.9, -0.9, -1.15, -1.1] });
  const u = b.unit, [hx, hy] = b.head;
  const bw = bow(b.hands.R, b.hands.L, u * 3.2, 16);
  const rock = smooth([[44, 128], [52, 114], [70, 108], [104, 108], [122, 116], [128, 128]]);
  const leafCloak = smooth([[hx - u * 0.9, b.shoulderY], [hx - u * 1.8, b.waistY], [hx - u * 2.4, b.hipY + u * 1.4, 0], [hx - u * 1.6, b.hipY + u * 1.0], [hx - u * 1.5, b.hipY + u * 1.7, 0], [hx - u * 0.9, b.hipY + u * 0.9], [hx - u * 0.5, b.shoulderY + u * 0.6]]);
  return svg(defs([[0, '#0a1c0c'], [0.5, '#2a5a26'], [0.82, '#a6bc56'], [1, '#eee6a0']], '#f0f8b8'), [
    rect('url(#sky)'), pool('sun', 150, 20, 90, '#fff4b0', 0.6),
    beam(156, -10, 128, 130, 4, 16, '#fff0a0', 0.24), beam(184, -10, 172, 130, 3, 10, '#fff0a0', 0.18), beam(110, -10, 96, 130, 2, 8, '#fff0a0', 0.14),
    g('filter="url(#soft)" opacity=".6"', [tree(R, 150, 112, 80, '#2e5a26'), tree(R, 30, 108, 66, '#2e5a26'), pine(120, 104, 40, '#2e5a26')]),
    tree(R, 186, 132, 130, '#0e2410'), tree(R, 6, 134, 120, '#0e2410'),
    ground(122, '#163212'), path('M-6 126Q60 120 120 124T206 121V146H-6Z', '#0e240c'),
    path(rock, '#20321a'), stroke('M52 114Q80 104 122 116', 1, '#a8d870', 'opacity=".55"'),
    pool('hero', hx, 60, 56, '#f0ffb0', 0.28),
    g('filter="url(#rim)"', [path(quiver(b, -1), SIL), solid(leafCloak), fig(b), path(kilt(b, 1.2), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), solid(bw.body)]),
    bowLight(bw, '#f4ffc8'),
    path(`M${P(30, 134)}q4 -14 2 -24q6 10 4 24ZM${P(150, 134)}q2 -12 8 -20q-1 12 -4 20ZM${P(136, 134)}q-2 -10 -8 -16q6 4 12 16Z`, '#081a08'),
    motes(R, 40, 0, 10, 200, 120, '#fff8b0'), sparkles(R, 5, 100, 10, 196, 70, '#ffffff', 1.4),
  ]);
}

/** Multicolor Archer: a cloaked archer on a sea cliff draws a glowing arrow aimed out over the water, the sky split between golden sunset on one side and a blue storm with rain on the other. */
export function narcherm() {
  const R = rng(52114);
  const b = hero(70, 116, 76, { build: 1.0, stance: 1.2, armR: [1.3, -0.5, 2.7, -1.1], armL: [1.0, -0.6, -1.15, -1.05] });
  const u = b.unit, [hx, hy] = b.head;
  const bw = bow(b.hands.R, b.hands.L, u * 3.1, 14);
  const cloak = smooth([[hx - u * 0.9, b.shoulderY - u * 0.1], [hx - u * 2.2, b.waistY - u * 0.4], [hx - u * 3.4, b.hipY + u * 0.6, 0], [hx - u * 2.4, b.hipY + u * 0.4], [hx - u * 2.7, b.hipY + u * 1.6, 0], [hx - u * 1.4, b.hipY + u * 0.6], [hx - u * 0.5, b.shoulderY + u * 0.7]]);
  const cliff = 'M-6 116H96Q102 118 104 124L108 132L104 146H-6Z';
  return svg(defs([[0, '#121a3a'], [0.5, '#5a6a9a'], [0.82, '#d8b07a'], [1, '#ffe0a0']], '#fff0d0', [lin('goldL', [[0, '#ffc860', 0.7], [0.5, '#ffc860', 0]], 1, 0), lin('blueR', [[0.45, '#1a4a9a', 0], [1, '#1a4a9a', 0.75]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#goldL)'), rect('url(#blueR)'),
    pool('sun', 20, 92, 70, '#fff0b0', 0.75), circ(20, 92, 9, '#fffbe8', 'filter="url(#soft)"'),
    path(cloud(160, 18, 36) + cloud(190, 36, 26) + cloud(120, 12, 24), '#0e1e40', 'opacity=".9" filter="url(#soft)"'),
    path(Array.from({ length: 30 }, () => { const x = between(R, 110, 210), y = between(R, 24, 110); return `M${P(x, y)}l-3 8`; }).join(''), 'none', 'stroke="#a8d0ff" stroke-width=".45" opacity=".5"'),
    path('M96 112Q140 108 206 112V146H96Z', '#1a3a6a'), path('M96 120Q150 116 206 121V146H96Z', '#12305a'),
    stroke(Array.from({ length: 9 }, (_, i) => `M${P(104 + i * 11, 114 + (i % 3) * 4)}q4 -1.5 8 0`).join(''), 0.7, '#cfe8ff', 'opacity=".6"'),
    stroke('M-6 106Q40 102 96 108', 6, '#ffd890', 'opacity=".25" filter="url(#soft)"'),
    path(cliff, '#1a1410'), stroke('M-6 116H96', 0.8, '#ffe0a0', 'opacity=".6"'),
    pool('hero', hx, 64, 56, '#fff0c0', 0.28),
    g('filter="url(#rim)"', [solid(cloak), path(quiver(b, -1), SIL), fig(b), path(kilt(b, 1.3), SIL), path(cowl(b, 1), SIL), path(face(b, 1), SIL), solid(bw.body)]),
    bowLight(bw, '#eaf6ff', '#bfe8ff'), pool('tipg', bw.tip[0] + 2, bw.tip[1], 10, '#8ad0ff', 0.8),
    motes(R, 20, 0, 20, 90, 110, '#fff0b0'), specks(R, 20, 110, 20, 200, 120, '#cfe8ff', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ orcs */

/** A heavy-jawed orc head for a front view: low flat crown, small swept ears, broad jaw wider than the brow. */
const OK = 1.35;
const ORC_HEAD = smooth([[0, -0.9], [0.5, -0.86], [0.7, -0.5], [0.76, -0.22], [1.32, -0.1, 0], [0.86, 0.1], [0.98, 0.42], [0.9, 0.82], [0.45, 1.06], [0, 1.1], [-0.45, 1.06], [-0.9, 0.82], [-0.98, 0.42], [-0.86, 0.1], [-1.32, -0.1, 0], [-0.76, -0.22], [-0.7, -0.5], [-0.5, -0.86]].map(([x, y, c]) => (c === undefined ? [x * OK, y * OK] : [x * OK, y * OK, c])));
/** Two curved tusks rising from the lower jaw past the upper lip. */
const tusks = (b, c = '#f0e6c6') => { const u = b.unit, [hx, hy] = b.head; const k = u * OK; return [-1, 1].map((s) => `M${P(hx + s * k * 0.14, hy + k * 0.46)}Q${P(hx + s * k * 0.42, hy + k * 0.34)} ${P(hx + s * k * 0.44, hy + k * 0.04)}Q${P(hx + s * k * 0.34, hy + k * 0.26)} ${P(hx + s * k * 0.32, hy + k * 0.48)}Z`).join(''); };
/** A shaved head with a long knotted topknot tail curving down behind toward dir. */
const topknot = (b, dir = -1) => { const k = b.unit * OK, [hx, hy] = b.head; return dot(hx, hy - k * 0.9, k * 0.16) + taper([[hx, hy - k * 0.92, k * 0.2], [hx + dir * k * 0.35, hy - k * 0.98, k * 0.18], [hx + dir * k * 0.62, hy - k * 0.7, k * 0.16], [hx + dir * k * 0.72, hy - k * 0.15, k * 0.13], [hx + dir * k * 0.62, hy + k * 0.45, k * 0.04]]); };
/** Two slanted angry eye slits glowing under a heavy brow. */
const slits = (b, c) => { const k = b.unit * OK, [hx, hy] = b.head; return [-1, 1].map((d) => `<path d="M${P(hx + d * k * 0.1, hy - k * 0.12)}L${P(hx + d * k * 0.5, hy - k * 0.3)}L${P(hx + d * k * 0.44, hy - k * 0.1)}Z" fill="${c}"/>`).join(''); };
/** A dim line of light under the heavy jaw, parting it from the neck. */
const chin = (b, c) => { const k = b.unit * OK, [hx, hy] = b.head; return stroke(`M${P(hx - k * 0.42, hy + k * 0.5)}Q${P(hx, hy + k * 0.72)} ${P(hx + k * 0.42, hy + k * 0.5)}`, 0.5, c, 'opacity=".55"'); };
/** Crude jagged shoulder plates with spikes, riveted on. */
const spikedPads = (b, build) => { const u = b.unit, x = b.head[0], sw = u * 1.15 * build; return [-1, 1].map((d) => `M${P(x + d * sw * 0.45, b.shoulderY - u * 0.2)}L${P(x + d * sw * 0.8, b.shoulderY - u * 0.35)}L${P(x + d * sw * 0.95, b.shoulderY - u * 0.65)}L${P(x + d * sw * 1.05, b.shoulderY - u * 0.3)}L${P(x + d * sw * 1.32, b.shoulderY - u * 0.5)}L${P(x + d * sw * 1.22, b.shoulderY - u * 0.05)}L${P(x + d * sw * 1.45, b.shoulderY + u * 0.15)}L${P(x + d * sw * 1.2, b.shoulderY + u * 0.55)}L${P(x + d * sw * 1.24, b.shoulderY + u * 0.9)}L${P(x + d * sw * 0.9, b.shoulderY + u * 0.7)}Z`).join(''); };
/** A ragged skirt of hanging plates and straps from a wide belt. */
const plateSkirt = (b, build, sweep = 0) => { const u = b.unit, x = b.head[0], hw = u * 0.75 * build, w = b.waistY - u * 0.1; let d = `M${P(x - hw * 1.15, w)}H${r1(x + hw * 1.15)}V${r1(w + u * 0.5)}H${r1(x - hw * 1.15)}Z`; for (let i = 0; i < 5; i++) { const px = x - hw * 1.1 + i * hw * 0.55, L = u * (1.2 + (i % 2) * 0.4); d += `M${P(px, w + u * 0.4)}h${r1(hw * 0.5)}l${r1(sweep * u * 0.3)} ${r1(L)}l${r1(-hw * 0.25)} ${r1(u * 0.3)}l${r1(-hw * 0.25)} ${r1(-u * 0.3)}Z`; } return d; };
/** A short mohawk crest of hair along the top of the head. */
const crest = (b) => { const u = b.unit * OK, [hx, hy] = b.head; return `M${P(hx - u * 0.25, hy - u * 0.38)}L${P(hx - u * 0.35, hy - u * 0.9)}L${P(hx - u * 0.15, hy - u * 0.75)}L${P(hx - u * 0.05, hy - u * 1.25)}L${P(hx + u * 0.1, hy - u * 0.85)}L${P(hx + u * 0.35, hy - u * 1.1)}L${P(hx + u * 0.3, hy - u * 0.6)}L${P(hx + u * 0.5, hy - u * 0.7)}L${P(hx + u * 0.3, hy - u * 0.38)}Z`; };
/** Bracers: thick bands on both forearms. */
const bracers = (b) => { const u = b.unit; return ['L', 'R'].map((s) => { const E = b.elbows[s], H = b.hands[s]; return taper([[E[0] + (H[0] - E[0]) * 0.35, E[1] + (H[1] - E[1]) * 0.35, u * 0.75], [E[0] + (H[0] - E[0]) * 0.8, E[1] + (H[1] - E[1]) * 0.8, u * 0.68]]); }).join(''); };
const orc = (x, gy, h, o) => { const build = o.build ?? 1.3; const b = biped({ x, ground: gy, h, build, stance: o.stance ?? 1.0, head: ORC_HEAD, armL: o.armL, armR: o.armR }); return { b, u: b.unit, build, body: [fig(b), solid(spikedPads(b, build) + plateSkirt(b, build, o.sweep ?? 0) + bracers(b))].join('') }; };

/** Black Orc: a heavy-jawed tusked orc with a big heavy-jawed head, two large lower tusks and a tied topknot bun, in spiked crude armor, stands in a violet moonlit war camp, a broad butcher's cleaver raised in one fist and a round spiked, bossed shield strapped on the other forearm, skull poles and dim tents behind. */
export function norcb() {
  const R = rng(52121);
  const { b, u, build, body } = orc(100, 126, 84, { build: 1.35, stance: 1.1, armR: [1.2, 0.9, 1.8, -0.5], armL: [0.9, 1.1, 0.9, 2.0] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const cs = Math.cos(-78 * Math.PI / 180), sn = Math.sin(-78 * Math.PI / 180), L = (a, n) => P(rx + cs * a - sn * n, ry + sn * a + cs * n);
  const cleaver = taper([[rx - cs * 4, ry - sn * 4, 2.6], [rx + cs * 13, ry + sn * 13, 2.2]]) + `M${L(11, -1.4)}L${L(33, -1.4)}L${L(34, 12)}L${L(14, 13)}Q${L(11, 7)} ${L(11, -1.4)}Z`;
  const edge = `M${L(14.5, 13.2)}L${L(34.2, 12.2)}`, hole = [L(29.5, 3)];
  const s0 = u * 0.9, cx = hx, cy = hy - u * 0.2, H = (x, y, c) => (c === undefined ? [cx + x * s0, cy + y * s0] : [cx + x * s0, cy + y * s0, c]);
  const half = [[0.55, -0.95], [0.75, -0.6], [0.78, -0.3], [1.3, -0.3, 0], [0.86, -0.02], [1.02, 0.35], [0.98, 0.8], [0.58, 1.08]];
  const bigHead = smooth([H(0, -1), ...half.map(([x, y, c]) => H(x, y, c)), H(0, 1.14), ...half.slice().reverse().map(([x, y, c]) => H(-x, y, c))]);
  const bun = dot(cx, cy - s0 * 1.3, s0 * 0.36) + `M${P(cx - s0 * 0.24, cy - s0 * 1.04)}h${r1(s0 * 0.48)}v${r1(-s0 * 0.16)}h${r1(-s0 * 0.48)}Z`;
  const bigTusks = [-1, 1].map((d) => `M${P(cx + d * s0 * 0.58, cy + s0 * 0.95)}Q${P(cx + d * s0 * 0.76, cy + s0 * 0.45)} ${P(cx + d * s0 * 0.62, cy + s0 * 0.08)}Q${P(cx + d * s0 * 0.36, cy + s0 * 0.5)} ${P(cx + d * s0 * 0.22, cy + s0 * 0.95)}Z`).join('');
  const eyes = [-1, 1].map((d) => `M${P(cx + d * s0 * 0.12, cy - s0 * 0.22)}L${P(cx + d * s0 * 0.56, cy - s0 * 0.42)}L${P(cx + d * s0 * 0.5, cy - s0 * 0.16)}Z`).join('');
  const E = b.elbows.L, sx0 = (E[0] + lx) / 2 - 3, sy0 = (E[1] + ly) / 2, sr = u * 1.45;
  const shield = dot(sx0, sy0, sr) + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2; return `M${P(sx0 + Math.cos(a + 0.14) * sr * 0.96, sy0 + Math.sin(a + 0.14) * sr * 0.96)}L${P(sx0 + Math.cos(a) * (sr + 4), sy0 + Math.sin(a) * (sr + 4))}L${P(sx0 + Math.cos(a - 0.14) * sr * 0.96, sy0 + Math.sin(a - 0.14) * sr * 0.96)}Z`; }).join('');
  const shieldLight = `<circle cx="${r1(sx0)}" cy="${r1(sy0)}" r="${r1(sr - 1.4)}" fill="none" stroke="#cdb4ff" stroke-width=".8" opacity=".8"/><circle cx="${r1(sx0)}" cy="${r1(sy0)}" r="${r1(sr * 0.62)}" fill="none" stroke="#cdb4ff" stroke-width=".4" stroke-dasharray="1.2 1.8" opacity=".6"/>` + circ(sx0, sy0, sr * 0.3, '#3a2a54', 'stroke="#d8c0ff" stroke-width=".5"') + path(`M${P(sx0 - sr * 0.2, sy0 - sr * 0.05)}Q${P(sx0 - sr * 0.15, sy0 - sr * 0.22)} ${P(sx0 + sr * 0.05, sy0 - sr * 0.24)}`, 'none', 'stroke="#efe4ff" stroke-width=".6" opacity=".8"') + [0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2 + 0.8; return circ(sx0 + Math.cos(a) * sr * 0.8, sy0 + Math.sin(a) * sr * 0.8, 0.5, '#cdb4ff'); }).join('');
  const pole = (x, h) => `M${P(x - 0.7, 114)}V${r1(114 - h)}h1.4V114Z` + dot(x, 112 - h, 2.6) + `M${P(x - 4, 117 - h)}h8v1h-8Z`;
  const tent = (x, w, h) => `M${P(x, 114)}L${P(x + w / 2, 114 - h)}L${P(x + w, 114)}Z`;
  return svg(defs([[0, '#08061a'], [0.5, '#2a1650'], [0.85, '#5e3e8e'], [1, '#8a6ab0']], '#d8c0ff'), [
    rect('url(#sky)'), moon(42, 30, 13, '#eee2ff', 3),
    path(cloud(110, 20, 28) + cloud(184, 44, 18), '#170c2e', 'opacity=".8" filter="url(#soft)"'),
    ridge(R, 104, 4, 5, '#1e1038'),
    path(tent(14, 28, 18) + tent(150, 30, 20) + tent(178, 22, 14), '#1a0e2e'), pool('campf', 166, 110, 16, '#ff9a50', 0.5), path('M163 114l3 -6l3 6Z', '#ffb060'),
    path(pole(50, 30) + pole(64, 24) + pole(136, 28), '#1a0e2e'), path('M48.6 110.5h.8v.8h-.8ZM50.6 110.5h.8v.8h-.8ZM62.6 98.5h.8v.8h-.8ZM64.6 98.5h.8v.8h-.8Z', '#c8a0ff'),
    ground(114, '#140a24'), path('M-6 120Q50 114 100 120T206 116V146H-6Z', '#0e0818'),
    pool('hero', hx, 66, 60, '#b090ff', 0.3),
    g('filter="url(#rim)"', [body, solid(bigHead + bun), solid(cleaver), solid(shield)]), shieldLight,
    stroke(`M${P(cx - s0 * 0.26, cy - s0 * 1.12)}h${r1(s0 * 0.52)}`, 0.6, '#d8c0ff', 'opacity=".8"'),
    path(eyes, '#ff5a6a'), stroke(`M${P(cx - s0 * 0.5, cy + s0 * 0.62)}Q${P(cx, cy + s0 * 0.8)} ${P(cx + s0 * 0.5, cy + s0 * 0.62)}`, 0.6, '#9a7ab8'), path(bigTusks, '#f2e8cc'), stroke(`M${P(cx - s0 * 0.9, cy + s0 * 0.75)}Q${P(cx - s0 * 0.6, cy + s0 * 1.14)} ${P(cx, cy + s0 * 1.16)}Q${P(cx + s0 * 0.6, cy + s0 * 1.14)} ${P(cx + s0 * 0.9, cy + s0 * 0.75)}`, 0.7, '#d8c0ff', 'opacity=".75"'),
    stroke(edge, 1, '#efe4ff', 'opacity=".95"'), circ(...hole[0].split(' ').map(Number), 1.3, '#4a3070'),
    motes(R, 30, 0, 20, 200, 120, '#d8b8ff'), sparkles(R, 4, 70, 6, 196, 50, '#ffffff', 1.3),
  ]);
}

/** Red Orc: a roaring tusked orc berserker with a mohawk charges through a burning village, a crude notched axe swung high in one fist and the other fist thrust forward, flames and embers all around. */
export function norcr() {
  const R = rng(52122);
  const { b, u, body } = orc(92, 126, 84, { build: 1.3, stance: 1.6, sweep: -0.4, armR: [0.6, -1.3, 0.4, -2.7], armL: [1.3, 0.2, 2.4, -0.4] });
  const [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const ax = shaft(b.hands.R, -70, 14, 6), [tx, ty] = ax.top;
  const L = (a, n) => P(tx + (ax.c * a - ax.s * n) * 1.5, ty + (ax.s * a + ax.c * n) * 1.5);
  const axeHead = `M${L(-1, -1)}L${L(-2, -5)}Q${L(-5, -11)} ${L(-10, -14)}L${L(-11, -13)}L${L(-9, -10)}L${L(-7, -12)}Q${L(-4, -10)} ${L(1, -11)}L${L(3, -14)}Q${L(4, -9)} ${L(2, -4)}L${L(2, 1)}Z`;
  const edge = `M${L(-10, -14)}Q${L(-4, -15)} ${L(3, -14)}`;
  const mouth = `M${P(hx - u * 0.36, hy + u * 0.34)}L${P(hx + u * 0.36, hy + u * 0.34)}L${P(hx + u * 0.24, hy + u * 0.66)}L${P(hx - u * 0.24, hy + u * 0.66)}Z`;
  const house = (x, w, h) => `M${P(x, 116)}V${r1(116 - h)}L${P(x + w / 2, 116 - h - w * 0.5)}L${P(x + w, 116 - h)}V116Z`;
  return svg(defs([[0, '#140404'], [0.5, '#7a1c0a'], [0.85, '#e06a24'], [1, '#ffc060']], '#ffd8a0'), [
    rect('url(#sky)'), path(cloud(60, 14, 36) + cloud(150, 18, 32), '#1a0604', 'opacity=".85" filter="url(#smoke)"'),
    pool('blaze', 40, 100, 60, '#ff7a20', 0.6), pool('blaze2', 168, 104, 54, '#ff7a20', 0.55),
    path(house(14, 22, 14) + house(40, 18, 11) + house(150, 24, 15) + house(178, 18, 12), '#2a0a06'),
    path(flames(R, 6, 14, 58, 104, 10, 26, 4, 8) + flames(R, 6, 150, 198, 102, 10, 26, 4, 8), 'url(#fire)'),
    ground(116, '#1c0604'), path('M-6 122Q50 116 110 122T206 118V146H-6Z', '#140402'),
    pool('hero', hx, 64, 60, '#ff9a40', 0.3),
    g('filter="url(#rim)"', [body, path(crest(b), SIL), stroke(ax.d, 2.4), path(axeHead, SIL)]),
    path(mouth, '#8a2010'), slits(b, '#ffe060'), path(tusks(b), '#f4e8c8'), chin(b, '#ffd8a0'),
    stroke(edge, 0.7, '#ffe0a0', 'opacity=".85"'),
    path(flames(R, 5, 60, 140, 128, 4, 10, 2, 4), 'url(#fire)', 'opacity=".85"'),
    sparkles(R, 5, 10, 20, 190, 90, '#ffe0a0', 1.4), specks(R, 60, 0, 10, 200, 130, '#ffb050', 0.3, 1.2, 0.9),
  ]);
}

/** Multicolor Orc: a tusked orc warlord stands on a ridge with one hand on the pommel of a huge crude sword planted point-down and the other gripping a pole with a tattered war banner, violet moonlight on one side and red fire on the other. */
export function norcm() {
  const R = rng(52123);
  const { b, u, body } = orc(92, 124, 86, { build: 1.4, stance: 1.2, armR: [0.7, 1.0, 1.6, 1.6], armL: [0.9, 0.6, 1.2, 0.6] });
  const [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const sx = rx + 1.5;
  const sword = `M${P(sx - 1.4, ry - 4)}h2.8v4h-2.8ZM${P(sx - 6, ry + 1.6)}h12v2.2h-12ZM${P(sx - 3.4, ry + 3.8)}L${P(sx + 3.4, ry + 3.8)}L${P(sx + 3.8, 112)}L${P(sx + 1.5, 115)}L${P(sx + 2.4, 118)}L${P(sx, 124)}L${P(sx - 2.6, 118)}L${P(sx - 3.4, 110)}L${P(sx - 2, 104)}Z` + dot(sx, ry - 4.5, 2);
  const pl = shaft(b.hands.L, -90, 62 - (124 - ly) + 10, 124 - ly);
  const top = pl.top;
  const hu = u * OK;
  const helm = `M${P(hx - hu * 0.78, hy - hu * 0.25)}Q${P(hx - hu * 0.75, hy - hu * 1.1)} ${P(hx, hy - hu * 1.12)}Q${P(hx + hu * 0.75, hy - hu * 1.1)} ${P(hx + hu * 0.78, hy - hu * 0.25)}L${P(hx + hu * 0.5, hy - hu * 0.42)}L${P(hx + hu * 0.15, hy - hu * 0.3)}V${r1(hy + hu * 0.05)}H${r1(hx - hu * 0.15)}V${r1(hy - hu * 0.3)}L${P(hx - hu * 0.5, hy - hu * 0.42)}Z` + `M${P(hx - hu * 0.1, hy - hu * 1.1)}L${P(hx, hy - hu * 1.9)}L${P(hx + hu * 0.1, hy - hu * 1.1)}Z`;
  return svg(defs([[0, '#0a0618'], [0.5, '#3a1a3e'], [0.82, '#a0402a'], [1, '#f08a3a']], '#ffd8c0', [lin('violL', [[0, '#7a4ad0', 0.7], [0.5, '#7a4ad0', 0]], 1, 0), lin('fireR', [[0.5, '#ff5a1a', 0], [1, '#ff5a1a', 0.6]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#violL)'), rect('url(#fireR)'),
    moon(30, 30, 11, '#eee2ff', 3), pool('fireP', 176, 104, 70, '#ff7a20', 0.6),
    path(cloud(130, 16, 32) + cloud(180, 30, 22), '#1e0806', 'opacity=".8" filter="url(#smoke)"'),
    peaks(R, 112, 8, 26, 5, '#1c0c26'), path(flames(R, 7, 140, 204, 112, 8, 22, 3, 7), 'url(#fire)'),
    g('opacity=".9"', [soldier(20, 112, 7), soldier(30, 112, 6.5), soldier(40, 112, 7), soldier(170, 112, 6.5), soldier(184, 112, 7)].map((s) => s.replace(/#0b0a0c/g, '#1a0a18'))),
    ground(112, '#180a14'), path('M-6 124Q40 116 92 118T206 124V146H-6Z', '#0e060c'),
    pool('hero', hx, 62, 62, '#e090c0', 0.25),
    g('filter="url(#rim)"', [body, path(helm, SIL), stroke(pl.d, 2.2), solid(sword)]),
    path(banner(top[0], top[1] + 1, 26, 30, -1), '#a01a1a', 'opacity=".95"'), path(banner(top[0], top[1] + 1, 26, 30, -1), 'none', 'stroke="#ffb080" stroke-width=".6" opacity=".7"'),
    path(`M${P(top[0] - 16.5, top[1] + 11)}a3.6 3.4 0 1 1 7 0v1.6l-1 1h-5l-1 -1Z`, '#f0e0d0', 'opacity=".9"'), path(`M${P(top[0] - 15.6, top[1] + 10.4)}h2v1.6h-2ZM${P(top[0] - 12.6, top[1] + 10.4)}h2v1.6h-2ZM${P(top[0] - 13.4, top[1] + 12.8)}h.8v1.4h-.8Z`, '#5a0a0a'),
    stroke(`M${P(sx, ry + 5)}L${P(sx, 121)}`, 0.5, '#ffd0b0', 'opacity=".6"'),
    slits(b, '#ff6040'), path(tusks(b), '#f0e4c8'), chin(b, '#ffd8c0'),
    motes(R, 24, 0, 10, 90, 110, '#d8b8ff'), specks(R, 30, 110, 10, 200, 126, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}
