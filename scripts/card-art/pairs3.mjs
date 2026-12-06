// Two-color creatures, part 3: white-black and white-green.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, grass, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { spreadWing, cloud, upperClip } from './pairs1.mjs';
import { blade, claws } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const skyWB = () => lin('sky', [[0, '#0c0a14'], [0.55, '#3a3048'], [1, '#c8b89a']]);
const skyWG = () => lin('sky', [[0, '#5a8ac8'], [0.55, '#c8e0b0'], [1, '#fff6d8']]);
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" ${extra}`);
const hoodOf = (b, peak = 1.4) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.95, hy + u * 1.0], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.5, hy - u * peak, 0], [hx + u * 0.6, hy - u * 0.9], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]); };
const tatters = (x0, x1, y, depth, n) => { let d = `M${x0} ${y - depth}`; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; d += `L${r1(x)} ${r1(y + (i % 2 ? 0 : -depth * 0.6))}`; } return d + `L${x1} ${y - depth}Z`; };
const halo = (x, y, r, color) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="${color}" stroke-width="1.6"/>` + pool(`h${Math.round(x)}${Math.round(y)}`, x, y, r * 1.8, color, 0.5);
const leafCrown = (x, y, r, n, seed) => { const R = rng(seed); return Array.from({ length: n }, (_, i) => { const a = Math.PI + (i / (n - 1)) * Math.PI, rr = r * between(R, 0.8, 1.2), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.9; return taper([[x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3, 3], [px, py, 1.8]]) + `<ellipse cx="${r1(px)}" cy="${r1(py)}" rx="${r1(r * 0.28)}" ry="${r1(r * 0.16)}" transform="rotate(${r1((a * 180) / Math.PI)} ${r1(px)} ${r1(py)})"/>`; }).join(''); };

const leafWing = (x, y, span, up, dir, n = 6) => { let d = '', veins = ''; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = (dir < 0 ? Math.PI : 0) + dir * (-1.35 + t * 1.75), len = span * (0.55 + 0.45 * Math.sin(t * Math.PI * 0.8 + 0.3)), cx = x + Math.cos(a) * len * 0.55, cy = y + Math.sin(a) * len * 0.55 * (up / span) * 1.4, deg = (Math.atan2(cy - y, cx - x) * 180) / Math.PI; d += `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(len * 0.5)}" ry="${r1(len * 0.14)}" transform="rotate(${r1(deg)} ${r1(cx)} ${r1(cy)})"/>`; veins += `M${r1(x)} ${r1(y)}L${r1(x + (cx - x) * 1.9)} ${r1(y + (cy - y) * 1.9)}`; } return { leaves: d, veins }; };
const barkNotches = (b, R) => { const u = b.unit, x = b.head[0]; let d = ''; for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, y = b.shoulderY + u * 0.6 + i * u * 0.32, w = s * (u * 1.05 - i * u * 0.03); d += `M${r1(x + w)} ${r1(y)}l${r1(-s * between(R, 2, 4))} ${r1(between(R, -1, 1.5))}`; } return d; };

/* ------------------------------------------------------------------ white-black */

/** WB 1: a hooded acolyte with a prayer book swinging a censer before a stained-glass window. */
export function wb1() {
  const R = rng(17001);
  const b = biped({ x: 90, ground: 126, h: 62, build: 0.9, robe: 1, armL: [0.2, 1.1, -0.5, 1.6], armR: [0.9, 0.5, 1.9, 0.9] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const cx = rx + 14, cy = ry + 16;
  const win = 'M74 116V52Q74 28 100 14Q126 28 126 52V116Z';
  return svg(
    [skyWB(), lin('glass', [[0, '#e8c060'], [0.4, '#b85a8a'], [1, '#4a5ab8']]), rimFilter('rim', '#ffe0a0', 0, -1), blur('soft', 1.4), blur('smoke', 2.5)],
    [
      rect('#140e18'), path(win, 'url(#glass)'), pool('w', 100, 60, 70, '#ffd890', 0.45),
      path('M100 14V116M74 60H126M74 88H126M87 20V116M113 20V116', 'none', 'stroke="#140e18" stroke-width="2.2"'), `<circle cx="100" cy="42" r="10" fill="#e8c060" stroke="#140e18" stroke-width="2.2"/>`, path('M100 32v20M90 42h20M93 35l14 14M107 35l-14 14', 'none', 'stroke="#140e18" stroke-width="1.2"'),
      path('M30 146V20h14v126ZM156 146V20h14v126Z', '#0a070c'), path('M-6 126H206V146H-6Z', '#1a1418'),
      path(`M${r1(cx)} ${r1(cy - 6)}C${r1(cx + 12)} ${r1(cy - 20)} ${r1(cx - 4)} ${r1(cy - 34)} ${r1(cx - 20)} ${r1(cy - 44)}S${r1(cx - 50)} ${r1(cy - 52)} ${r1(cx - 56)} ${r1(cy - 70)}`, 'none', 'stroke="#f0e4d0" stroke-width="2.6" opacity=".5" filter="url(#smoke)"'),
      shadow(90, 127, 30),
      g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL), stroke(`M${r1(rx)} ${r1(ry)}Q${r1(rx + 10)} ${r1(ry + 4)} ${r1(cx)} ${r1(cy - 5)}`, 0.8), `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="4.2" fill="${SIL}"/><path d="M${r1(cx - 3)} ${r1(cy - 3)}q3 -4 6 0Z" fill="${SIL}"/>`]),
      `<g fill="#ffb050">${[[-1.6, 0], [1.6, 0], [0, 1.6], [0, -1.2]].map(([dx, dy]) => `<circle cx="${r1(cx + dx)}" cy="${r1(cy + dy)}" r=".7"/>`).join('')}</g>`, pool('ember', cx, cy, 7, '#ffb050', 0.6),
      `<rect x="${r1(lx - 4)}" y="${r1(ly - 5)}" width="8" height="6" rx="1" fill="#e8dcc0" transform="rotate(-15 ${r1(lx)} ${r1(ly)})"/>`,
      stroke(`M${r1(b.head[0] - u * 0.75)} ${r1(b.waistY)}H${r1(b.head[0] + u * 0.75)}M${r1(b.head[0] + u * 0.3)} ${r1(b.waistY)}l1 ${r1(u * 1.4)}`, 0.9, '#b89a6a'),
      specks(R, 20, 40, 10, 160, 120, '#ffe0a0', 0.2, 0.7, 0.6),
    ],
  );
}

/** WB 2: a spectral knight raising a sword in a moonlit graveyard. */
export function wb2() {
  const R = rng(17002);
  const b = biped({ x: 96, ground: 118, h: 62, build: 1.1, robe: 0.7, armL: [0.7, 1.0, 1.0, 1.9], armR: [0.6, -0.8, 0.6, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const helm = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 1.2)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.6)}Z`;
  const plume = `M${r1(hx)} ${r1(hy - u * 0.9)}c-2 -6 -10 -8 -16 -2c5 -1 10 0 14 4Z`;
  const cape = smooth([[hx - u * 1.0, b.shoulderY], [hx - u * 2.6, b.hipY + u * 1.2], [hx - u * 3.2, b.hipY + u * 2.6, 0], [hx - u * 2.2, b.hipY + u * 2.0], [hx - u * 1.8, b.hipY + u * 2.8, 0], [hx - u * 0.8, b.waistY]]);
  const shield = `M${r1(lx)} ${r1(ly)}m${r1(-u * 0.95)} 0a${r1(u * 0.95)} ${r1(u * 0.95)} 0 1 0 ${r1(u * 1.9)} 0a${r1(u * 0.95)} ${r1(u * 0.95)} 0 1 0 ${r1(-u * 1.9)} 0`;
  const wisps = [-1, 0, 1].map((k) => taper([[hx + k * u * 0.8, b.ground - u * 0.6, u * 0.9], [hx + k * u * 1.2 + u * 0.4, b.ground + u * 0.4, u * 0.5], [hx + k * u * 0.8 + u * 1.2, b.ground + u * 1.0, 0.4]])).join('');
  const rail = Array.from({ length: 14 }, (_, i) => { const x = 50 + i * 7.5; return x > 82 && x < 112 ? '' : `M${x} 120V76M${x - 1.6} 78l1.6 -5 1.6 5`; }).join('') + 'M48 82H152M48 110H152';
  const stones = [[24, 124, 10, 16], [176, 126, 8, 12]].map(([x, y, w, h]) => `M${x - w / 2} ${y}V${y - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}Z`).join('');
  return svg(
    [skyWB(), rimFilter('rim', '#d8e8ff', 0, -1), blur('soft', 1.4), blur('mist', 3)],
    [
      rect('url(#sky)'), moon(150, 32, 16, '#e8e8f8', 3),
      path(rail, 'none', 'stroke="#1a1420" stroke-width="1.4"'),
      path('M-6 124H206V146H-6Z', '#120e16'), path(stones, '#1e1824'), path('M164 124V100M158 106h12', 'none', 'stroke="#1e1824" stroke-width="3"'),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(helm + plume, SIL), path(shield, SIL), path(blade(rx, ry, -84, 40, 4.5), SIL), stroke(`M${r1(rx - 6)} ${r1(ry - 3)}H${r1(rx + 6)}`, 2.2), grip(rx, ry, -84, u * 0.6, SIL, '#000')]),
      path(wisps, '#c8d8f0', 'opacity=".45" filter="url(#mist)"'),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#c8f0ff" stroke-width="1.2"'),
      `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r1(u * 0.5)}" fill="none" stroke="#c8d8f0" stroke-width=".7" opacity=".7"/>`,
      specks(R, 20, 0, 0, 200, 100, '#e8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WB 3: a beak-masked inquisitor with a lantern and a halberd in a rainy churchyard. */
export function wb3() {
  const R = rng(17003);
  const b = biped({ x: 96, ground: 128, h: 74, build: 1.05, robe: 0.5, armL: [1.0, 0.5, 2.2, 0.5], armR: [0.6, 1.0, 1.2, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const hat = `M${r1(hx - u * 2.0)} ${r1(hy - u * 0.35)}Q${r1(hx)} ${r1(hy - u * 0.75)} ${r1(hx + u * 2.0)} ${r1(hy - u * 0.35)}L${r1(hx + u * 0.6)} ${r1(hy - u * 0.55)}L${r1(hx + u * 0.5)} ${r1(hy - u * 1.6)}H${r1(hx - u * 0.5)}L${r1(hx - u * 0.6)} ${r1(hy - u * 0.55)}Z`;
  const beak = `M${r1(hx + u * 0.3)} ${r1(hy - u * 0.1)}Q${r1(hx + u * 1.6)} ${r1(hy + u * 0.3)} ${r1(hx + u * 2.0)} ${r1(hy + u * 0.9)}Q${r1(hx + u * 1.1)} ${r1(hy + u * 0.8)} ${r1(hx + u * 0.3)} ${r1(hy + u * 0.6)}Z`;
  const boots = [-1, 1].map((s) => `M${r1(hx + s * u * 0.9 - u * 0.5)} ${r1(b.ground)}h${r1(u * 1.3)}l-1 -3h${r1(-u * 1.1)}Z`).join('');
  const pole = `M${r1(rx + 2)} ${r1(ry + 30)}L${r1(rx - 6)} ${r1(ry - 62)}`;
  const ax = rx - 5, ay = ry - 52;
  const axe = `M${r1(ax)} ${r1(ay)}q10 -2 13 6q-6 2 -12 8ZM${r1(ax - 1)} ${r1(ay - 2)}l-5 -2 4 6zM${r1(ax - 1)} ${r1(ay - 10)}l-1 -8 3 8z`;
  let rain = '';
  for (let i = 0; i < 60; i++) { const x = between(R, -10, 200), y = between(R, 0, 130); rain += `M${r1(x)} ${r1(y)}l-2 6`; }
  return svg(
    [skyWB(), rimFilter('rim', '#ffe8c0', -0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), path('M140 128V70L152 58L164 70V128ZM148 58L152 24L156 58Z', '#1a1420'), path('M152 24V16M149 19h6', 'none', 'stroke="#1a1420" stroke-width="1.6"'), path('M148 100v-8a4 4 0 0 1 8 0v8Z', '#ffd890'),
      path('M-6 128H206V146H-6Z', '#120e16'),
      shadow(96, 129, 34),
      pool('lan', lx, ly + 12, 30, '#ffd070', 0.85),
      g('filter="url(#rim)"', [fig(b), path(hat + beak + boots, SIL), stroke(pole, 2.2), path(axe, SIL), grip(rx, ry, -98, u * 0.55, SIL, '#000'), stroke(`M${r1(lx)} ${r1(ly)}V${r1(ly + 6)}`, 0.8)]),
      `<path d="M${r1(lx - 3.5)} ${r1(ly + 6)}h7v10h-7Z" fill="#ffd070" stroke="${SIL}" stroke-width="1.1"/><path d="M${r1(lx - 4.5)} ${r1(ly + 6)}l4.5 -3 4.5 3Z" fill="${SIL}"/>`,
      eye(hx + u * 0.15, hy - u * 0.05, u * 0.12, '#ffe8a0'),
      path(rain, 'none', 'stroke="#c8c0d8" stroke-width=".4" opacity=".5"'),
    ],
  );
}

/** WB 4: a black-winged death angel crouched on a cathedral spire under the moon. */
export function wb4() {
  const R = rng(17004);
  const gy = 74;
  const b = biped({ x: 100, ground: gy + 12, h: 46, build: 1.0, stance: 1.0, armL: [-0.7, 0.8, -1.0, 1.7], armR: [0.7, 0.8, 1.0, 1.7] });
  const u = b.unit, [hx] = b.head;
  const legs = [-1, 1].map((s) => taper([[hx + s * u * 0.35, b.hipY, u * 0.7], [hx + s * u * 1.4, b.hipY + u * 0.4, u * 0.55], [hx + s * u * 0.8, gy, u * 0.4]]) + smooth([[hx + s * u * 0.4, gy - u * 0.4], [hx + s * u * 1.2, gy - u * 0.4], [hx + s * u * 1.5, gy, 0], [hx + s * u * 0.3, gy, 0]])).join('');
  const spire = 'M88 146V96L94 86V78H106V86L112 96V146ZM96 78L100 70L104 78Z';
  const [rx, ry] = b.hands.R;
  return svg(
    [skyWB(), rimFilter('rim', '#e8e0ff', 0, -1), blur('soft', 1.4), upperClip('upw', b)],
    [
      rect('url(#sky)'), moon(100, 50, 34, '#e8e4f0', 3),
      path('M-6 146V120L20 110V100L26 92L32 100V110L60 120V146ZM140 146V116L166 104V90L172 82L178 90V104L206 116V146Z', '#16101a'),
      path(spire, '#1e1622'),
      g('filter="url(#rim)"', [solid(spreadWing(hx - u * 0.6, b.shoulderY + u * 0.4, 70, 46, -1)), solid(spreadWing(hx + u * 0.6, b.shoulderY + u * 0.4, 70, 46, 1)), `<g clip-path="url(#upw)">${fig(b)}</g>`, path(legs, SIL), path(hoodOf(b), SIL), stroke(`M${r1(rx)} ${r1(ry - 20)}V${r1(ry + 22)}`, 1.6), path(`M${r1(rx)} ${r1(ry - 20)}q-14 -2 -22 10q12 -6 22 -4Z`, SIL)]),
      eye(hx - u * 0.2, b.head[1] + u * 0.1, u * 0.1, '#c8d8ff'), eye(hx + u * 0.2, b.head[1] + u * 0.1, u * 0.1, '#c8d8ff', -1),
      specks(R, 30, 0, 0, 200, 110, '#e8e0ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WB 5: a ghostly sentinel with a great tower shield and spear before a crypt gate. */
export function wb5() {
  const R = rng(17005);
  const b = biped({ x: 100, ground: 130, h: 88, build: 1.3, stance: 0.9, armL: [-0.2, 1.4, 0.6, 2.4], armR: [0.7, 0.9, 1.2, 1.4] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.62)} ${r1(hy + u * 0.7)}V${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.62)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.7)}Z` + `M${r1(hx - u * 0.1)} ${r1(hy - u * 0.9)}q${r1(u * 0.6)} ${r1(-u * 1.4)} ${r1(u * 1.8)} ${r1(-u * 1.0)}q${r1(-u * 0.9)} ${r1(u * 0.2)} ${r1(-u * 1.4)} ${r1(u * 1.3)}Z`;
  const sw = u * 1.5, sTop = ly - u * 1.8, sBot = ly + u * 2.2;
  const shield = `M${r1(lx - sw)} ${r1(sTop)}H${r1(lx + sw)}V${r1(sBot - u * 0.6)}Q${r1(lx)} ${r1(sBot + u * 0.5)} ${r1(lx - sw)} ${r1(sBot - u * 0.6)}Z`;
  return svg(
    [skyWB(), rimFilter('rim', '#e8f0ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('crypt', 100, 80, 70, '#ffe8b0', 0.4),
      path('M40 130V60L100 30L160 60V130ZM64 130V84Q100 56 136 84V130Z', '#1a1420', 'fill-rule="evenodd"'), path('M66 130V86Q100 60 134 86V130Z', '#4a3a30'), path('M100 60v70', 'none', 'stroke="#1a1420" stroke-width="1.5"'),
      path('M-6 130H206V146H-6Z', '#120e16'),
      shadow(100, 131, 40),
      g('filter="url(#rim)"', [fig(b), path(helm, SIL), stroke(`M${r1(rx)} ${r1(ry + 30)}L${r1(rx + 3)} ${r1(ry - 56)}`, 2.2), path(`M${r1(rx + 1)} ${r1(ry - 55)}l2 -10 3 10z`, SIL), grip(rx, ry, -88, u * 0.55, SIL, '#000'), path(shield, SIL)]),
      stroke(`M${r1(lx)} ${r1(sTop + u * 0.5)}V${r1(sBot - u * 0.2)}M${r1(lx - sw * 0.6)} ${r1(sTop + u * 1.5)}H${r1(lx + sw * 0.6)}`, 1.4, '#e8dcb0', 'opacity=".85"'),
      path(`M${r1(hx - u * 0.45)} ${r1(hy)}h${r1(u * 0.9)}`, 'none', 'stroke="#c8f0ff" stroke-width="1.2"'),
      specks(R, 20, 0, 0, 200, 110, '#e8e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WB 6: a dark angel with a great scythe hovering over a cathedral. */
export function wb6() {
  const R = rng(17006);
  const b = biped({ x: 96, ground: 92, h: 62, build: 1.0, robe: 0.6, armL: [0.6, 1.0, 1.0, 1.9], armR: [0.7, 0.4, 1.4, 0.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const top = [rx + 4, ry - 28];
  const snath = `M${r1(rx - 5)} ${r1(ry + 30)}L${r1(top[0])} ${r1(top[1])}`;
  const sc = `M${r1(top[0])} ${r1(top[1])}Q${r1(top[0] + 34)} ${r1(top[1] - 10)} ${r1(top[0] + 56)} ${r1(top[1] + 20)}Q${r1(top[0] + 30)} ${r1(top[1] + 2)} ${r1(top[0] + 1)} ${r1(top[1] + 7)}Z`;
  const hem = b.ground - u * 0.3;
  const wisps = [-1, -0.3, 0.4, 1].map((k, i) => taper([[hx + k * u * 1.2, hem - u * 0.6, u * 0.7], [hx + k * u * 1.4 + u * 0.3, hem + u * 0.6, u * 0.35], [hx + k * u * 1.2 + u * (i % 2 ? 0.8 : -0.4), hem + u * 1.5, 0.3]])).join('');
  const cath = 'M40 146V122L60 112V96L66 86L72 96V112L90 118V108L100 98L110 108V118L128 112V96L134 86L140 96V112L160 122V146Z';
  return svg(
    [skyWB(), rimFilter('rim', '#f0e8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('glow', 100, 50, 80, '#f0e0c0', 0.5),
      path(cath, '#16101a'), `<circle cx="100" cy="128" r="7" fill="#e0a8c8"/>`, path('M93 128h14M100 121v14', 'none', 'stroke="#16101a" stroke-width="1.2"'),
      g('filter="url(#rim)"', [solid(spreadWing(hx - u * 0.6, b.shoulderY + u * 0.4, 78, 50, -1, 7)), solid(spreadWing(hx + u * 0.6, b.shoulderY + u * 0.4, 70, 46, 1, 7)), fig(b), path(hoodOf(b), SIL), path(wisps, SIL), stroke(snath, 2), grip(rx, ry, -76, u * 0.55, SIL, '#000')]),
      path(sc, '#c8c8d8', 'stroke="#0b0a0c" stroke-width=".8"'),
      path(`M${r1(top[0] + 56)} ${r1(top[1] + 20)}Q${r1(top[0] + 30)} ${r1(top[1] + 2)} ${r1(top[0] + 1)} ${r1(top[1] + 7)}`, 'none', 'stroke="#f0f0ff" stroke-width="1"'),
      eye(hx - u * 0.2, hy + u * 0.1, u * 0.1, '#e8f0ff'), eye(hx + u * 0.2, hy + u * 0.1, u * 0.1, '#e8f0ff', -1),
      specks(R, 24, 0, 0, 200, 110, '#f0e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WB 7: a towering wraith cardinal with mitre and crozier over a city of tombs. */
export function wb7() {
  const R = rng(17007);
  const b = biped({ x: 96, ground: 138, h: 100, build: 1.15, robe: 1, armL: [-0.4, 1.4, -0.4, 2.6], armR: [0.7, 0.8, 1.4, 1.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const mitre = `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.4)}L${r1(hx - u * 0.5)} ${r1(hy - u * 1.6)}Q${r1(hx)} ${r1(hy - u * 2.4)} ${r1(hx + u * 0.5)} ${r1(hy - u * 1.6)}L${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}Z`;
  const staffTop = ry - 72;
  const crook = `M${r1(rx)} ${r1(staffTop)}C${r1(rx)} ${r1(staffTop - 14)} ${r1(rx + 16)} ${r1(staffTop - 14)} ${r1(rx + 14)} ${r1(staffTop - 2)}C${r1(rx + 12)} ${r1(staffTop + 4)} ${r1(rx + 6)} ${r1(staffTop + 2)} ${r1(rx + 7)} ${r1(staffTop - 3)}`;
  let tombs = '';
  for (let i = 0; i < 11; i++) { const x = i * 19 + between(R, -3, 3), w = between(R, 8, 12), h = between(R, 8, 16); tombs += `M${r1(x)} 146V${r1(146 - h)}L${r1(x + w / 2)} ${r1(140 - h)}L${r1(x + w)} ${r1(146 - h)}V146Z`; }
  return svg(
    [skyWB(), rimFilter('rim', '#ffe8c8', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 96, 40, 80, '#f8e0b0', 0.5),
      g('filter="url(#rim)"', [fig(b), path(mitre, SIL), stroke(`M${r1(rx)} ${r1(ry + 50)}V${r1(staffTop)}`, 2.4), stroke(crook, 2.4), grip(rx, ry, -90, u * 0.6, SIL, '#000'), path(tatters(hx - u * 2.6, hx + u * 2.6, 138, 8, 12), SIL)]),
      stroke(`M${r1(hx)} ${r1(hy - u * 1.9)}V${r1(hy - u * 0.7)}M${r1(hx - u * 0.3)} ${r1(hy - u * 1.4)}H${r1(hx + u * 0.3)}`, 0.9, '#e8c070'),
      eye(hx - u * 0.2, hy + u * 0.05, u * 0.09, '#fff0c0'), eye(hx + u * 0.2, hy + u * 0.05, u * 0.09, '#fff0c0', -1),
      path(tombs, '#120e16'), ...[20, 64, 110, 156].map((x) => pool(`c${x}`, x, 138, 5, '#ffd070', 0.9)).join(''),
      specks(R, 24, 0, 0, 200, 130, '#ffe8c8', 0.2, 0.7, 0.7),
    ],
  );
}

/** WB 8 and up: a colossal angel of judgment holding up scales above a necropolis. */
export function wb8() {
  const R = rng(17008);
  const b = biped({ x: 100, ground: 146, h: 92, build: 1.15, robe: 1, armL: [0.5, -1.0, 0.1, -2.5], armR: [0.5, -1.0, 0.1, -2.5] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const by = Math.min(ly, ry) - 3, bw = 30, mx = (lx + rx) / 2;
  const scales = stroke(`M${r1(mx - bw)} ${r1(by)}H${r1(mx + bw)}M${r1(mx)} ${r1(by - 6)}V${r1(by)}M${r1(mx - bw)} ${r1(by)}l-6 16M${r1(mx - bw)} ${r1(by)}l6 16M${r1(mx + bw)} ${r1(by)}l-6 16M${r1(mx + bw)} ${r1(by)}l6 16`, 1.2, '#f0d070') + path(`M${r1(mx - bw - 9)} ${r1(by + 16)}h18q-9 7 -18 0ZM${r1(mx + bw - 9)} ${r1(by + 16)}h18q-9 7 -18 0Z`, '#f0d070') + `<circle cx="${r1(mx)}" cy="${r1(by - 7)}" r="2" fill="#f0d070"/>` + pool('sc', mx, by + 8, 40, '#fff0b0', 0.35);
  let crypts = '';
  for (let i = 0; i < 16; i++) { const x = i * 13 + between(R, -2, 2), h = between(R, 6, 12); crypts += `M${r1(x)} 146V${r1(146 - h)}L${r1(x + 4)} ${r1(142 - h)}L${r1(x + 8)} ${r1(146 - h)}V146Z`; }
  return svg(
    [skyWB(), rimFilter('rim', '#fff0c8', 0, -1), blur('soft', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 30, 90, '#fff0c8', 0.6),
      halo(hx, hy, u * 1.4, '#ffe8a0'),
      g('filter="url(#rim)"', [solid(spreadWing(hx - u * 0.8, b.shoulderY + u * 0.5, 80, 50, -1, 8)), solid(spreadWing(hx + u * 0.8, b.shoulderY + u * 0.5, 80, 50, 1, 8)), fig(b)]),
      scales,
      eye(hx - u * 0.2, hy + u * 0.05, u * 0.08, '#fff8e0'), eye(hx + u * 0.2, hy + u * 0.05, u * 0.08, '#fff8e0', -1),
      path(crypts, '#120e16'), ...[30, 90, 150].map((x) => pool(`c${x}`, x, 140, 4, '#ffd070', 0.9)).join(''),
      specks(R, 30, 0, 0, 200, 130, '#fff0c8', 0.2, 0.8, 0.8),
    ],
  );
}

/* ------------------------------------------------------------------ white-green */

/** WG 1: a leaf-haired dryad holding a glowing seed beside a white birch. */
export function wg1() {
  const R = rng(18001);
  const b = biped({ x: 92, ground: 124, h: 50, build: 0.85, robe: 0.6, armL: [-0.4, 1.2, -0.5, 2.3], armR: [0.8, 0.2, 1.4, -0.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hair = `<g fill="${SIL}">${leafCrown(hx, hy, u * 1.2, 9, 18101)}</g>` + path(smooth([[hx - u * 0.8, hy + u * 1.6], [hx - u * 1.0, hy - u * 0.2], [hx, hy - u * 0.9], [hx + u * 1.0, hy - u * 0.2], [hx + u * 0.6, hy + u * 0.5]]), SIL);
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 50, 60, '#fff8d8', 0.9),
      ridge(R, 104, 3, 4, '#8aa868', 'opacity=".7"'),
      path('M138 124V20h7v104Z', '#f0ece0'), path('M138 40h3M142 60h3M138 84h3M142 104h3', 'none', 'stroke="#2a2a20" stroke-width="1.4"'), `<g fill="#cfe0a8" opacity=".9">${leafCrown(141, 26, 26, 12, 18102)}</g>`,
      path('M-6 124H206V146H-6Z', '#4a6a2a'), grass(R, 120, 128, 40, '#3a5a1e'),
      shadow(92, 125, 26),
      g('filter="url(#rim)"', [fig(b), hair]),
      pool('seed', rx + 1, ry - 3, 10, '#e8ffb0', 0.95), circ(rx + 1, ry - 3, 1.6, '#ffffff'),
      eye(hx + u * 0.2, hy + u * 0.05, u * 0.1, '#b8ff90'),
      specks(R, 16, 60, 40, 140, 120, '#f8ffd0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WG 2: a plumed knight with lance and pennant on a green hill. */
export function wg2() {
  const R = rng(18002);
  const b = biped({ x: 96, ground: 118, h: 62, build: 1.1, stance: 1.0, armL: [-0.4, 1.2, 0.2, 2.0], armR: [0.7, 0.8, 1.2, 1.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const helm = `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`;
  const plume = `M${r1(hx)} ${r1(hy - u * 0.8)}C${r1(hx - u * 0.4)} ${r1(hy - u * 2.2)} ${r1(hx - u * 2.0)} ${r1(hy - u * 2.0)} ${r1(hx - u * 2.6)} ${r1(hy - u * 0.8)}C${r1(hx - u * 1.6)} ${r1(hy - u * 1.4)} ${r1(hx - u * 0.6)} ${r1(hy - u * 1.2)} ${r1(hx - u * 0.1)} ${r1(hy - u * 0.4)}Z`;
  const top = ry - 74;
  const shield = `M${r1(lx - u * 0.9)} ${r1(ly - u * 1.2)}h${r1(u * 1.8)}v${r1(u * 1.2)}q0 ${r1(u * 1.2)} ${r1(-u * 0.9)} ${r1(u * 1.8)}q${r1(-u * 0.9)} ${r1(-u * 0.6)} ${r1(-u * 0.9)} ${r1(-u * 1.8)}Z`;
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 40, 40, 60, '#fff8d8', 0.9), path(cloud(160, 30, 22), '#ffffff', 'opacity=".8"'),
      ridge(R, 100, 4, 4, '#8aa868', 'opacity=".7"'),
      path(smooth([[-10, 146], [10, 122], [60, 116], [130, 116], [190, 124], [210, 146]]), '#4a6a2a'), grass(R, 116, 130, 40, '#3a5a1e'),
      shadow(96, 119, 34),
      g('filter="url(#rim)"', [fig(b), path(helm, SIL), path(plume, SIL), stroke(`M${r1(rx)} ${r1(ry + 30)}V${r1(top)}`, 2), path(`M${r1(rx - 1.5)} ${r1(top)}l1.5 -8 1.5 8z`, SIL), grip(rx, ry, -90, u * 0.55, SIL, '#000'), path(shield, SIL)]),
      path(`M${r1(rx + 1)} ${r1(top + 4)}l22 4 -6 4 6 4 -22 2Z`, '#f0f4e8'),
      path(`M${r1(lx)} ${r1(ly - u * 0.8)}c${r1(-u * 0.5)} ${r1(u * 0.6)} ${r1(-u * 0.5)} ${r1(u * 1.2)} 0 ${r1(u * 1.8)}c${r1(u * 0.5)} ${r1(-u * 0.6)} ${r1(u * 0.5)} ${r1(-u * 1.2)} 0 ${r1(-u * 1.8)}Z`, '#7ab85a'),
      path(`M${r1(hx - u * 0.4)} ${r1(hy)}h${r1(u * 0.8)}`, 'none', 'stroke="#fffbe0" stroke-width="1"'),
      specks(R, 12, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.7),
    ],
  );
}

/** WG 3: a forest warden drawing a longbow on a rope bridge between giant trees. */
export function wg3() {
  const R = rng(18003);
  const by = 102;
  const b = biped({ x: 100, ground: by, h: 58, build: 1.0, stance: 1.1, armL: [1.0, 0.0, 2.2, -0.1], armR: [1.5, -0.1, -0.4, -1.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const bow = `M${r1(lx + 2)} ${r1(ly - 22)}Q${r1(lx - 12)} ${r1(ly)} ${r1(lx + 2)} ${r1(ly + 22)}`;
  const string = `M${r1(lx + 2)} ${r1(ly - 22)}L${r1(rx)} ${r1(ry)}L${r1(lx + 2)} ${r1(ly + 22)}`;
  const arrow = `M${r1(rx + 2)} ${r1(ry)}L${r1(lx - 14)} ${r1(ly)}`;
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0.5, -0.8), blur('soft', 1.4), blur('haze', 3)],
    [
      rect('url(#sky)'), pool('sun', 100, 50, 70, '#fff8d8', 0.9),
      ...[[30, 6], [170, 8], [60, 4], [140, 4]].map(([x, w]) => path(`M${x - w} 146V0h${w * 2}v146Z`, '#6a8a5a', 'opacity=".5" filter="url(#haze)"')).join(''),
      path('M-6 146V-6H34V146ZM166 146V-6H206V146Z', '#1e2a14'), path('M34 40l20 -8 -2 4 -18 10ZM166 60l-22 -6 2 4 20 8ZM30 80v10M28 20v8M170 30v12M172 100v10', '#1e2a14', 'stroke="#2e3a1e" stroke-width="1.2"'), `<g fill="#1e2a14">${leafCrown(14, 10, 30, 10, 18301)}${leafCrown(186, 10, 30, 10, 18302)}</g>`,
      path(`M34 ${by}Q100 ${by + 10} 166 ${by}`, 'none', 'stroke="#2a2a14" stroke-width="3"'), path(`M34 ${by - 14}Q100 ${by - 4} 166 ${by - 14}`, 'none', 'stroke="#2a2a14" stroke-width="1"'),
      ...Array.from({ length: 24 }, (_, i) => { const x = 37 + i * 5.4, y = by + Math.sin((i / 23) * Math.PI) * 8.5 - 2; return stroke(`M${x} ${r1(y)}V${r1(y - 13)}`, 0.8, '#2a2a14'); }).join(''),
      g('filter="url(#rim)"', [path(`M${r1(hx + u * 0.6)} ${r1(b.shoulderY - u * 0.4)}l${r1(u * 1.2)} ${r1(u * 3.0)}l${r1(u * 0.6)} ${r1(-u * 0.3)}l${r1(-u * 1.2)} ${r1(-u * 3.0)}Z`, SIL), stroke(`M${r1(hx + u * 0.8)} ${r1(b.shoulderY - u * 0.4)}l-1 -4M${r1(hx + u * 1.1)} ${r1(b.shoulderY - u * 0.5)}l0 -4`, 1), fig(b), path(hoodOf(b, 1.2), SIL), stroke(bow, 2), stroke(string, 0.5), stroke(arrow, 1.1), path(`M${r1(lx - 14)} ${r1(ly)}l3 -2v4z`, SIL)]),
      eye(hx - u * 0.3, hy + u * 0.05, u * 0.1, '#e8ffb0'),
      specks(R, 16, 40, 20, 160, 120, '#f8ffd0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WG 4: a bark-skinned treefolk sentinel with a round shield in a sunlit forest. */
export function wg4() {
  const R = rng(18004);
  const b = biped({ x: 96, ground: 130, h: 78, build: 1.45, stance: 1.0, armL: [-0.3, 1.3, 0.3, 2.2], armR: [0.8, 1.0, 1.4, 1.8] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const trunk = smooth([[hx - u * 1.3, b.shoulderY], [hx - u * 1.0, b.waistY], [hx - u * 1.2, b.hipY + u * 0.4], [hx + u * 1.2, b.hipY + u * 0.4], [hx + u * 1.0, b.waistY], [hx + u * 1.3, b.shoulderY]]);
  const boughs = [[hx - u * 0.3, -2.6, -2.6, -3.6, -0.6], [hx, -0.8, -3.4, 0.6, -4.6], [hx + u * 0.3, 1.8, -2.4, 3.2, -2.8], [hx - u * 0.1, -1.4, -3.0, -0.4, -4.4]].map(([x0, a, b2, c, d2]) => taper([[x0, hy - u * 0.3, u * 0.45], [x0 + a * u * 0.6, hy + b2 * u * 0.6, u * 0.28], [x0 + c * u * 0.8, hy + d2 * u * 0.7, u * 0.08]])).join('');
  const crowns = [[-3.0, -3.3, 1.2, 1], [0.5, -4.0, 1.4, 2], [2.8, -2.4, 1.1, 3], [-0.8, -3.6, 0.9, 4]].map(([dx, dy, s, seed]) => leafCrown(hx + dx * u * 0.8, hy + dy * u * 0.7, u * s, 7, 18400 + seed)).join('');
  const roots = [-1, 1].map((s) => [0.4, 1.0].map((k) => taper([[hx + s * u * (1.2 + k), 129, u * 0.3], [hx + s * u * (2.0 + k * 1.2), 131, u * 0.1]])).join('')).join('');
  const shield = `M${r1(lx)} ${r1(ly)}m${r1(-u * 1.3)} 0a${r1(u * 1.3)} ${r1(u * 1.3)} 0 1 0 ${r1(u * 2.6)} 0a${r1(u * 1.3)} ${r1(u * 1.3)} 0 1 0 ${r1(-u * 2.6)} 0`;
  const club = taper([[rx, ry - 6, 3.4], [rx + 2, ry + 24, 2.2]]) + taper([[rx + 1, ry + 6, 1.4], [rx + 6, ry + 2, 0.6]]) + taper([[rx + 1.6, ry + 14, 1.2], [rx - 3, ry + 11, 0.5]]);
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 40, 70, '#fff8d8', 0.9),
      g('', Array.from({ length: 10 }, (_, i) => pine(i * 22 + between(R, -4, 4), 130, between(R, 30, 46), '#5a7a44'))),
      path('M-6 130H206V146H-6Z', '#3a5a1e'), grass(R, 126, 136, 40, '#2a4a14'),
      g(`filter="url(#rim)" fill="${SIL}"`, [fig(b), path(trunk, SIL), path(boughs, SIL), `<g>${crowns}</g>`, path(roots, SIL), path(shield, SIL), path(club, SIL)]),
      path(barkNotches(b, R), 'none', 'stroke="#c8d8a0" stroke-width=".7" opacity=".7"'),
      `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r1(u * 0.9)}" fill="none" stroke="#c8e8a0" stroke-width=".8" opacity=".7"/>`, path(sparkle(lx, ly, u * 0.5), '#e8ffb0', 'opacity=".9"'),
      eye(hx - u * 0.25, hy, u * 0.12, '#e8ffb0'), eye(hx + u * 0.25, hy, u * 0.12, '#e8ffb0', -1),
      specks(R, 16, 0, 20, 200, 120, '#f8ffd0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WG 5: a white lion roaring on a rock at sunrise. */
export function wg5() {
  const R = rng(18005);
  const body = smooth([[60, 84], [70, 76], [96, 74], [118, 72], [130, 76], [134, 88], [128, 96], [100, 96], [74, 96], [62, 92]]);
  const legs = [taper([[126, 90, 10], [129, 104, 6.5], [128, 110, 5.5]]), taper([[116, 90, 10], [114, 104, 6.5], [117, 110, 5.5]]), taper([[66, 86, 14], [75, 100, 7], [67, 106, 5], [69, 111, 4.6]]), taper([[78, 88, 12], [86, 100, 6.5], [80, 106, 4.6], [84, 111, 4.4]])];
  const paws = [[131, 112], [119, 112], [71, 112], [86, 112]].map(([x, y]) => `M${x - 4} ${y}q4 -4 8 0z`).join('');
  let mane = '';
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 13 : 19; mane += `${i ? 'L' : 'M'}${r1(136 + Math.cos(a) * r)} ${r1(68 + Math.sin(a) * r * 0.95)}`; }
  mane += 'Z';
  const head = 'M134 60L144 57L151 60L156 66L155 70L147 71L156 75L152 80L141 80L133 74Z';
  const tail = taper([[61, 82, 3], [48, 90, 2], [42, 100, 1.6]]) + 'M42 101a3 3.5 0 1 0 .01 0';
  const rock = smooth([[30, 146], [36, 120], [56, 112, 0], [140, 111, 0], [164, 118], [176, 146]]);
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 150, 70, 70, '#fff0c0', 0.95), circ(150, 70, 16, '#fff8e0'),
      ridge(R, 112, 4, 5, '#8aa868', 'opacity=".6"'),
      path(rock, '#2a3020'), path('M-6 130H206V146H-6Z', '#3a5a1e'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(paws, SIL), path(tail, SIL), path(body, SIL), path(mane, SIL), path(head, SIL), path('M138 58l1 -6 5 5z', SIL)]),
      path('M149 71l2 3 2-3M151 75l1.5 -2 1.5 2', 'none', 'stroke="#fff8e0" stroke-width=".6"'),
      eye(146, 63, 0.8, '#ffe080'),
      specks(R, 16, 0, 20, 200, 110, '#fffbe0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WG 6: an angel with wings of great leaves, spear lowered, hovering over a forest temple. */
export function wg6() {
  const R = rng(18006);
  const b = biped({ x: 100, ground: 90, h: 62, build: 1.0, robe: 0.6, armL: [0.6, 1.0, 1.0, 1.8], armR: [0.7, 0.2, 1.2, 0.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const temple = 'M58 146V140H142V146ZM62 140V136H138V136V140ZM66 136V112H134V136ZM60 112L100 92L140 112Z';
  const WL = leafWing(hx - u * 0.6, b.shoulderY + u * 0.4, 64, 46, -1), WR = leafWing(hx + u * 0.6, b.shoulderY + u * 0.4, 64, 46, 1);
  const hem = b.ground - u * 0.3;
  const wisps = [-0.8, 0, 0.8].map((k) => taper([[hx + k * u, hem - u * 0.5, u * 0.7], [hx + k * u * 1.2, hem + u * 0.8, u * 0.3], [hx + k * u * 1.3 + u * 0.4, hem + u * 1.4, 0.3]])).join('');
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 100, 40, 80, '#fff8d8', 0.9),
      g('', Array.from({ length: 16 }, (_, i) => pine(i * 13 + between(R, -3, 3), 146, between(R, 24, 40), '#5a7a44'))),
      path(temple, '#e8e4d4'), path('M72 136V114M84 136V114M96 136V114M108 136V114M120 136V114M130 136V114', 'none', 'stroke="#a8a490" stroke-width="2"'),
      halo(hx, hy, u * 1.0, '#fff0a0'),
      g(`filter="url(#rim)" fill="${SIL}"`, [WL.leaves, WR.leaves, fig(b), path(wisps, SIL), stroke(`M${r1(rx - 10)} ${r1(ry - 16)}L${r1(rx + 14)} ${r1(ry + 34)}`, 1.8), path(`M${r1(rx + 13)} ${r1(ry + 32)}l5 9 -1 -10z`, SIL), grip(rx, ry, 64, u * 0.55, SIL, '#000')]),
      path(WL.veins + WR.veins, 'none', 'stroke="#9ac870" stroke-width=".6" opacity=".75"'),
      eye(hx - u * 0.22, hy, u * 0.1, '#fffbe0'), eye(hx + u * 0.22, hy, u * 0.1, '#fffbe0', -1),
      specks(R, 20, 0, 0, 200, 110, '#fffbe0', 0.3, 0.8, 0.8),
    ],
  );
}

/** WG 7: a great treefolk guardian holding a lantern over a sleeping village. */
export function wg7() {
  const R = rng(18007);
  const b = biped({ x: 92, ground: 142, h: 100, build: 1.5, stance: 1.0, armL: [-0.4, 1.4, -0.2, 2.6], armR: [1.0, 0.4, 2.2, 0.6] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const branches = [[-2.2, -2.0], [-1.2, -2.8], [0, -3.2], [1.2, -2.8], [2.2, -1.8]].map(([dx, dy]) => taper([[hx + dx * 0.2 * u, hy - u * 0.3, u * 0.35], [hx + dx * 0.6 * u, hy + dy * 0.55 * u, u * 0.2], [hx + dx * u, hy + dy * u, u * 0.07]])).join('');
  const lx = rx + 4, ly = ry + 12;
  let houses = '';
  for (let i = 0; i < 7; i++) { const x = 100 + i * 15 + between(R, -2, 2), h = between(R, 8, 12); houses += `M${r1(x)} 146V${r1(146 - h)}L${r1(x + 6)} ${r1(139 - h)}L${r1(x + 12)} ${r1(146 - h)}V146Z`; }
  return svg(
    [lin('sky', [[0, '#1a2a4a'], [0.55, '#4a6a7a'], [1, '#c8d8a8']]), rimFilter('rim', '#fff0c0', 0.6, -0.6), blur('soft', 1.6)],
    [
      rect('url(#sky)'), moon(40, 26, 10, '#fffbe8', 2),
      pool('lan', lx, ly, 50, '#ffd070', 0.6),
      g(`filter="url(#rim)" fill="${SIL}"`, [fig(b), path(branches, SIL), `<g>${leafCrown(hx, hy - u * 2.2, u * 1.8, 11, 18701)}</g>`, stroke(`M${r1(rx)} ${r1(ry)}V${r1(ly - 4)}`, 0.8)]),
      `<path d="M${r1(lx - 4)} ${r1(ly - 4)}h8v10h-8Z" fill="#ffe090" stroke="${SIL}" stroke-width="1"/>`, `<path d="M${r1(lx - 5)} ${r1(ly - 4)}l5 -3 5 3Z" fill="${SIL}"/>`,
      eye(hx - u * 0.25, hy, u * 0.1, '#ffe090'), eye(hx + u * 0.25, hy, u * 0.1, '#ffe090', -1),
      path(houses, '#1a2214'), ...[106, 136, 166].map((x) => path(`M${x + 4} 142h2v2h-2z`, '#ffd070')).join(''),
      path('M-6 146H206', 'none', 'stroke="#1a2214" stroke-width="2"'),
      specks(R, 20, 0, 0, 200, 120, '#fffbe0', 0.2, 0.7, 0.7),
    ],
  );
}

/** WG 8 and up: a colossal war elephant striding across the plains with a tiered temple on its back. */
export function wg8() {
  const R = rng(18008);
  const body = smooth([[34, 96], [44, 70], [74, 58], [116, 58], [138, 70], [146, 94], [140, 112], [108, 116], [68, 116], [40, 112]]);
  const head = smooth([[128, 62], [150, 54], [168, 62], [176, 80], [170, 98], [156, 102], [140, 96]]);
  const ear = smooth([[134, 66], [148, 62], [154, 80], [148, 100], [134, 96], [128, 80]]);
  const trunk = taper([[168, 88, 13], [178, 106, 8.5], [180, 120, 6], [188, 128, 4], [194, 124, 2.4]]);
  const tusk = 'M162 98C170 110 182 112 192 106C184 116 168 114 156 102Z';
  const legs = [taper([[132, 104, 20], [142, 118, 15], [138, 126, 13]]), taper([[118, 108, 18], [116, 134, 15]]), taper([[56, 104, 20], [52, 134, 16]]), taper([[72, 108, 18], [76, 134, 15]])];
  const nails = [[139, 128], [116, 136], [52, 136], [76, 136]].map(([x, y]) => [-4, 0, 4].map((k) => `<ellipse cx="${x + k}" cy="${y - 1}" rx="1.4" ry="1"/>`).join('')).join('');
  const tail = taper([[36, 94, 2.4], [30, 108, 1.4], [30, 114, 1]]);
  const temple = 'M62 60V54H128V60ZM68 54V40H122V54ZM76 40V28H114V40ZM84 28Q95 10 106 28ZM94 15V4h2v11Z';
  const soldiers = [10, 20, 196].map((x) => biped({ x, ground: 138, h: 10, build: 1 }));
  return svg(
    [skyWG(), rimFilter('rim', '#fffbe0', 0.5, -0.8), blur('soft', 1.6), blur('dust', 3)],
    [
      rect('url(#sky)'), pool('sun', 40, 40, 70, '#fff8d8', 0.9),
      ridge(R, 116, 4, 4, '#8aa868', 'opacity=".6"'),
      path('M-6 136H206V146H-6Z', '#5a7a34'), grass(R, 134, 144, 50, '#3a5a1e'),
      shadow(100, 137, 120), ...[[60, 134, 10], [80, 136, 8]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.4}" fill="#c8b890" opacity=".6" filter="url(#dust)"/>`).join(''),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(tail, SIL), path(body, SIL), path(head, SIL), path(trunk, SIL), path(temple, SIL)]),
      path(ear, 'none', 'stroke="#fffbe0" stroke-width=".8" opacity=".7"'), path(tusk, '#f0e8d0'), `<g fill="#e8e0c8" opacity=".8">${nails}</g>`,
      path('M72 52h6v-8h-6zM87 52h6v-8h-6zM102 52h6v-8h-6zM112 52h6v-8h-6zM82 38h5v-6h-5zM93 38h5v-6h-5zM104 38h5v-6h-5z', '#ffd070'),
      path('M96 4l10 3-10 3ZM68 54V44l-6 3 6 3M122 54V44l6 3-6 3', '#e8f4d0'),
      path('M60 62Q95 72 130 64V80Q95 90 52 78Z', '#7ab85a', 'opacity=".85"'), path('M66 64Q72 96 84 112M122 66Q118 96 110 114', 'none', 'stroke="#c8a860" stroke-width="1.4" opacity=".8"'),
      eye(158, 76, 1, '#ffe080'),
      `<g fill="${SIL}">${soldiers.map((s) => s.far + s.near).join('')}</g>`,
      specks(R, 16, 0, 0, 200, 110, '#fffbe0', 0.3, 0.8, 0.8),
    ],
  );
}
