// Creature kinds, part 5: rogues, zombies and goblins, one generic portrait per kind and color.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, moon, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, rays, sparkles } from './spellkit.mjs';
import { hero, shaft, cape } from './pw5.mjs';

const defs = (sky, rim, extra = []) => [lin('sky', sky), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const rot = (deg, x, y, kids) => `<g transform="rotate(${deg} ${r1(x)} ${r1(y)})">${kids.join('')}</g>`;

/* ------------------------------------------------------------------ parts */

/** A hood around the head with its point trailing behind (dir = facing). */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.45, hy + u * 0.8], [hx - d * u * 0.95, hy + u * 0.1], [hx - d * u * 1.5, hy - u * 0.5, 0], [hx - d * u * 0.4, hy - u * 1.0], [hx + d * u * 0.5, hy - u * 0.75], [hx + d * u * 0.85, hy + u * 0.05], [hx + d * u * 0.4, hy + u * 0.7]]); };
/** A scarf-mask drawn across the lower face, its loose end fluttering behind. */
const scarf = (b, dir = 1, len = 2) => { const u = b.unit, [hx, hy] = b.head; return taper([[hx - dir * u * 0.3, hy + u * 0.5, u * 0.5], [hx - dir * u * (0.3 + len * 0.6), hy + u * 0.3, u * 0.35], [hx - dir * u * (0.3 + len), hy + u * 0.6, u * 0.12]]); };
/** Glinting eyes in the shadow of a hood. */
const hoodEyes = (b, dir, color) => { const u = b.unit, [hx, hy] = b.head; return [0.08, 0.46].map((k) => circ(hx + dir * u * k, hy - u * 0.02, u * 0.09, color)).join(''); };
/** A goblin head: round skull, huge pointed ears, a hooked nose, a jutting jaw (facing right). */
const gobHead = (ear = 1) => smooth([[0, -1.0], [0.55, -0.9], [0.78, -0.5], [0.9 + 1.9 * ear, -1.0 - 0.3 * ear, 0], [0.9, 0.2], [1.75, 0.45, 0], [0.8, 0.62], [0.9, 0.9, 0], [0.35, 0.95], [0, 1.0], [-0.35, 0.95], [-0.75, 0.55], [-0.9, 0.2], [-0.9 - 1.9 * ear, -1.0 - 0.3 * ear, 0], [-0.78, -0.5], [-0.55, -0.9]].map(([px, py, t]) => [px * 1.5, py * 1.4 - 0.3, t]));
const goblin = (x, gy, h, o = {}) => hero(x, gy, h, { build: 1.05, stance: 1.2, head: gobHead(o.ear ?? 1), ...o });
/** A goblin's glowing eye and toothy grin. */
const gobFace = (b, eyeC, toothC = '#f4ead0') => { const u = b.unit, [hx, hy] = b.head; return circ(hx + u * 0.42, hy - u * 0.32, u * 0.2, eyeC, 'filter="url(#glow)"') + circ(hx + u * 0.42, hy - u * 0.32, u * 0.11, '#fffbe0') + path(`M${r1(hx + u * 0.05)} ${r1(hy + u * 0.2)}L${r1(hx + u * 0.18)} ${r1(hy + u * 0.36)}L${r1(hx + u * 0.3)} ${r1(hy + u * 0.22)}L${r1(hx + u * 0.42)} ${r1(hy + u * 0.38)}L${r1(hx + u * 0.55)} ${r1(hy + u * 0.2)}Z`, toothC); };
/** Ragged cloth hanging from the waist. */
const rags = (b, w = 1) => { const u = b.unit, x = b.head[0], y = b.hipY - u * 0.2; let d = `M${r1(x - u * 0.95 * w)} ${r1(y)}`; for (let i = 0; i < 6; i++) d += `l${r1(u * 0.16 * w)} ${r1(u * (i % 2 ? -0.6 : 1.1))}`; d += `l${r1(u * 0.16 * w)} ${r1(u * 0.9)}`; for (let i = 0; i < 5; i++) d += `l${r1(u * 0.16 * w)} ${r1(u * (i % 2 ? 0.8 : -0.7))}`; return d + `L${r1(x + u * 0.95 * w)} ${r1(y)}Z`; };
/** Bony clawed fingers splayed from a hand, pointing along deg. */
const claw = (p, deg, s) => { const a = (deg * Math.PI) / 180; return [-0.45, -0.15, 0.15, 0.45].map((k) => { const aa = a + k; return taper([[p[0], p[1], s * 0.5], [p[0] + Math.cos(aa) * s * 1.6, p[1] + Math.sin(aa) * s * 1.6, s * 0.3], [p[0] + Math.cos(aa + 0.25) * s * 2.6, p[1] + Math.sin(aa + 0.25) * s * 2.6, s * 0.1]]); }).join(''); };
const grave = (x, y, s) => `M${r1(x - 5 * s)} ${r1(y)}V${r1(y - 10 * s)}Q${r1(x)} ${r1(y - 16 * s)} ${r1(x + 5 * s)} ${r1(y - 10 * s)}V${r1(y)}Z`;
const crossStone = (x, y, s) => `M${r1(x - 1.2 * s)} ${r1(y)}V${r1(y - 9 * s)}H${r1(x - 4 * s)}V${r1(y - 11.4 * s)}H${r1(x - 1.2 * s)}V${r1(y - 15 * s)}H${r1(x + 1.2 * s)}V${r1(y - 11.4 * s)}H${r1(x + 4 * s)}V${r1(y - 9 * s)}H${r1(x + 1.2 * s)}V${r1(y)}Z`;
const deadTree = (x, y, h) => taper([[x, y, h * 0.09], [x + h * 0.03, y - h * 0.5, h * 0.06], [x - h * 0.05, y - h, h * 0.02]]) + taper([[x + h * 0.02, y - h * 0.45, h * 0.04], [x + h * 0.25, y - h * 0.7, h * 0.025], [x + h * 0.4, y - h * 0.72, h * 0.01]]) + taper([[x, y - h * 0.6, h * 0.035], [x - h * 0.22, y - h * 0.82, h * 0.02], [x - h * 0.34, y - h * 0.8, h * 0.008]]) + taper([[x + h * 0.25, y - h * 0.7, h * 0.02], [x + h * 0.3, y - h * 0.88, h * 0.008]]);
const house = (x, y, w, h, roof) => `M${r1(x)} ${r1(y)}V${r1(y - h)}L${r1(x + w / 2)} ${r1(y - h - roof)}L${r1(x + w)} ${r1(y - h)}V${r1(y)}Z`;
const leafyTree = (R, x, y, h) => { let d = taper([[x, y, h * 0.08], [x, y - h * 0.55, h * 0.05]]) + taper([[x, y - h * 0.4, h * 0.035], [x + h * 0.2, y - h * 0.62, h * 0.02]]) + taper([[x, y - h * 0.45, h * 0.035], [x - h * 0.18, y - h * 0.66, h * 0.02]]); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, rr = h * between(R, 0.1, 0.15); const cx = x + Math.cos(a) * h * 0.2, cy = y - h * 0.72 + Math.sin(a) * h * 0.14; d += `M${r1(cx - rr)} ${r1(cy)}a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(2 * rr)} 0a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-2 * rr)} 0Z`; } return d; };

/* ------------------------------------------------------------------ rogues */

/** Blue rogue: a hooded thief steals along a moonlit harbor pier at night, dagger low in one hand and a stolen glowing blue gem held back in the other, ships riding at anchor on the bright sea behind. */
export function nrogueu() {
  const R = rng(50501);
  const b = hero(94, 122, 74, { build: 0.95, stance: 1.3, armL: [1.2, 0.6, 2.2, 0.2], armR: [0.9, 0.9, 1.9, 1.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ship = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 0Q-16 8 2 8Q18 8 24 -3L18 -1Z" fill="#0e1a34"/><path d="M-4 1V-30M10 1V-22" stroke="#0e1a34" stroke-width="1.4"/><path d="M-3 -28Q8 -20 9 -8H-3ZM11 -20Q18 -14 18 -5H11Z" fill="#14244a"/></g>`;
  return svg(defs([[0, '#030a1e'], [0.55, '#14386a'], [1, '#4a9ac8']], '#bfe8ff'), [
    rect('url(#sky)'), moon(150, 32, 11, '#e4f4ff', 2.6), specks(R, 26, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.8),
    path(cloud(50, 26, 22) + cloud(178, 52, 16), '#2a5a8a', 'opacity=".5" filter="url(#soft)"'),
    path('M-6 92H206V122H-6Z', '#1a4a7a'), beam(150, 92, 150, 122, 4, 14, '#bfe8ff', 0.35),
    stroke(Array.from({ length: 9 }, (_, i) => `M${r1(130 + between(R, -14, 14))} ${r1(95 + i * 3)}h${r1(between(R, 6, 14))}`).join(''), 0.8, '#e4f4ff', 'opacity=".7"'),
    ship(36, 94, 0.9), ship(176, 96, 0.7),
    path('M-6 120H206V146H-6Z', '#0a1426'), stroke('M14 122V140M58 122V140M146 122V140M190 122V140', 4, '#081020'), stroke('M-6 121H206', 1, '#6ab0e0', 'opacity=".6"'),
    pool('gem', lx, ly, 16, '#5ac8ff', 0.85),
    g('filter="url(#rim)"', [rot(5, b.head[0], 122, [path(cape(b, -1, 1.4, 0.4), SIL), fig(b), path(cowl(b, 1), SIL), path(blade(rx, ry, 20, 10, 1.8), SIL), stroke(`M${r1(rx - 1)} ${r1(ry - 2.4)}L${r1(rx + 1)} ${r1(ry + 2.4)}`, 1.2)])]),
    circ(lx - 0.6, ly + 0.4, 2.2, '#bff0ff'), circ(lx - 0.6, ly + 0.4, 1, '#ffffff'),
    hoodEyes({ unit: u, head: [b.head[0] + 3, b.head[1] + 0.3] }, 1, '#bfe8ff'),
    specks(R, 10, lx - 10, ly - 10, lx + 10, ly + 10, '#bff0ff', 0.3, 0.8),
  ]);
}

/** Black rogue: a masked, hooded cutthroat crouches low and ready in a narrow moonlit alley, legs bent wide, one long knife thrust forward and another held back in reverse grip, violet light spilling between the leaning houses. */
export function nrogueb() {
  const R = rng(50502);
  const gy = 124, h = 80, u = h / 7.5, x = 98;
  const b = hero(x, gy + u * 1.1, h, { build: 1.0, stance: 0.6, armL: [1.0, 0.5, 2.0, 1.3], armR: [1.1, 0.5, 2.4, 0.3] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head, H = b.hipY;
  const legs = taper([[x - u * 0.35, H, u * 0.7], [x - u * 1.7, H + u * 1.0, u * 0.55], [x - u * 2.1, gy - u * 0.3, u * 0.4]]) + smooth([[x - u * 2.5, gy - u * 0.5], [x - u * 1.7, gy - u * 0.5], [x - u * 1.0, gy, 0], [x - u * 2.6, gy, 0]])
    + taper([[x + u * 0.35, H, u * 0.7], [x + u * 1.8, H + u * 0.5, u * 0.55], [x + u * 1.6, gy - u * 0.3, u * 0.4]]) + smooth([[x + u * 1.2, gy - u * 0.5], [x + u * 2.0, gy - u * 0.5], [x + u * 2.7, gy, 0], [x + u * 1.1, gy, 0]]);
  const capeD = smooth([[x - u * 0.9, b.shoulderY], [x - u * 2.2, b.shoulderY + u * 0.8], [x - u * 3.6, b.waistY + u * 0.4, 0], [x - u * 2.4, b.waistY - u * 0.1], [x - u * 3.0, H + u * 0.4, 0], [x - u * 1.0, b.waistY]]);
  const bL = blade(lx, ly, 150, 16, 2.6), bR = blade(rx, ry, -12, 20, 2.8);
  const edge = (p, deg, len) => { const a = (deg * Math.PI) / 180; return `M${r1(p[0] + Math.cos(a) * 3)} ${r1(p[1] + Math.sin(a) * 3)}L${r1(p[0] + Math.cos(a) * len)} ${r1(p[1] + Math.sin(a) * len)}`; };
  const win = (wx, wy) => path(`M${wx} ${wy}h5v7h-5Z`, '#e8a0ff', 'opacity=".75"');
  return svg(defs([[0, '#07030f'], [0.55, '#2a1046'], [1, '#7a4a9a']], '#e4c4ff'), [
    rect('url(#sky)'), moon(100, 30, 12, '#f0e4ff', 2.4),
    path('M-6 -2H48L56 20L52 124H-6Z', '#140a22'), path('M206 -2H150L142 24L148 124H206Z', '#140a22'),
    path('M48 -2L56 20L52 124H58L62 26Z', '#2a1a40'), path('M150 -2L142 24L148 124H142L136 28Z', '#2a1a40'),
    win(14, 40), win(30, 64), win(160, 50), win(178, 30), win(176, 76),
    stroke('M56 60Q70 66 84 60', 0.7, '#6a4a8a'), circ(70, 70, 2, '#ffd890'), pool('lamp', 70, 70, 14, '#ffc070', 0.6),
    pool('fog', 100, 120, 60, '#b080e0', 0.45), ground(124, '#0e0618'),
    stroke('M60 128H140M50 134H150', 0.5, '#5a3a7a', 'opacity=".7"'),
    g('filter="url(#rim)"', [rot(8, x, gy, [path(capeD, SIL), `<g clip-path="url(#crouch)">${fig(b)}</g>`, path(legs, SIL), path(cowl(b, 1), SIL), path(scarf(b, 1, 0.8), SIL), path(bL, SIL), path(bR, SIL),
      stroke(`M${r1(lx - 1.6)} ${r1(ly - 1.6)}L${r1(lx + 1.6)} ${r1(ly + 1.6)}M${r1(rx)} ${r1(ry - 2.8)}V${r1(ry + 2.8)}`, 1.3)])]),
    rot(8, x, gy, [stroke(edge(b.hands.L, 150, 16) + edge(b.hands.R, -12, 20), 0.6, '#f4e4ff', 'opacity=".9"'), hoodEyes({ unit: u, head: [hx - u * 0.27, hy] }, 1, '#f0d0ff')]),
    `<clipPath id="crouch"><rect x="-10" y="-10" width="220" height="${r1(H + u * 0.3 + 10)}"/></clipPath>`,
    specks(R, 22, 50, 10, 150, 120, '#d8b0ff', 0.3, 0.8, 0.6),
  ]);
}

/** Red rogue: a hooded bandit leaps across the gap between rooftops of a burning town, a sack of loot slung over one shoulder and a curved knife in the other hand, flames and smoke rising behind. */
export function nroguer() {
  const R = rng(50503);
  const b = hero(100, 98, 64, { build: 0.95, stance: 2.0, armL: [0.9, -0.5, 1.4, -0.9], armR: [1.2, -0.3, 2.4, -0.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sack = smooth([[lx, ly - 1], [lx - 3, ly + 2], [lx - 12, ly + 3], [lx - 17, ly + 10], [lx - 14, ly + 18], [lx - 5, ly + 17], [lx - 1, ly + 9], [lx + 1, ly + 2]]);
  const knife = `M${r1(rx)} ${r1(ry - 1)}Q${r1(rx + 8)} ${r1(ry - 6)} ${r1(rx + 13)} ${r1(ry - 2)}Q${r1(rx + 7)} ${r1(ry - 1.5)} ${r1(rx)} ${r1(ry + 1.4)}Z`;
  return svg(defs([[0, '#140404'], [0.5, '#6a160c'], [1, '#f07a2a']], '#ffd0a0'), [
    rect('url(#sky)'), path(cloud(40, 30, 30) + cloud(150, 20, 34), '#2a0806', 'opacity=".75" filter="url(#smoke)"'),
    path(house(-6, 140, 30, 56, 14) + house(26, 140, 24, 64, 12) + house(150, 140, 28, 60, 14) + house(178, 140, 30, 50, 12), '#3a100a'),
    path(flames(R, 7, 0, 60, 92, 14, 34, 6, 10) + flames(R, 7, 145, 205, 96, 14, 36, 6, 10), 'url(#fire)', 'opacity=".9"'),
    pool('blaze', 100, 110, 80, '#ff7a20', 0.5),
    path(flames(R, 5, 82, 118, 140, 18, 30, 6, 9), 'url(#fire)'),
    g('filter="url(#rim)"', [path('M-6 146V116L22 104L58 116V146Z' + 'M206 146V118L176 104L140 118V146Z', SIL), path('M34 110V92h7v15Z', SIL),
      rot(-8, b.head[0], b.hipY, [path(cape(b, -1, 2.0, 1.2), SIL), fig(b), path(cowl(b, 1), SIL), path(scarf(b, 1, 1.6), SIL), path(sack, SIL), path(knife, SIL)])]),
    sparkles(R, 8, 20, 20, 180, 110, '#ffe0a0', 1.6), specks(R, 40, 0, 10, 200, 130, '#ffc060', 0.3, 1.1, 0.9),
  ]);
}

/** Green rogue: a hooded forest outlaw kneels on one knee on the floor of a sun-shot woodland beside a fallen log with a broken end, a knife raised ready in one hand and the other resting on the raised knee, a coiled rope at the hip. */
export function nrogueg() {
  const R = rng(50504);
  const gy = 120, h = 76, u = h / 7.5, x = 78, H = gy - u * 2.2;
  const b = hero(x, H + u * 3.4, h, { build: 1.0, stance: 0.4, armL: [-1.4, 1.5, -2.8, 2.3], armR: [1.0, 0.8, 1.7, -0.3] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const K1 = [x + u * 0.5, gy - u * 0.38], F1 = [x - u * 1.9, gy - u * 0.3], K2 = [x + u * 1.8, H - u * 0.15];
  const legs = taper([[x - u * 0.25, H, u * 1.25], [(x + K1[0]) / 2, (H + K1[1]) / 2, u * 1.0], [K1[0], K1[1], u * 0.8]]) + taper([[K1[0], K1[1], u * 0.75], [(K1[0] + F1[0]) / 2, gy - u * 0.4, u * 0.6], [F1[0], F1[1], u * 0.45]]) + smooth([[F1[0] + u * 0.2, gy - u * 0.65], [F1[0] - u * 0.5, gy - u * 0.5], [F1[0] - u * 0.6, gy, 0], [F1[0] + u * 0.3, gy, 0]])
    + taper([[x + u * 0.25, H, u * 1.25], [K2[0], K2[1], u * 0.8]]) + taper([[K2[0], K2[1], u * 0.75], [K2[0] + u * 0.1, gy - u * 0.4, u * 0.5]]) + smooth([[K2[0] - u * 0.35, gy - u * 0.55], [K2[0] + u * 0.45, gy - u * 0.55], [K2[0] + u * 1.2, gy, 0], [K2[0] - u * 0.4, gy, 0]]);
  const rope = `M${r1(x - u * 0.9)} ${r1(H - u * 0.4)}a${r1(u * 0.5)} ${r1(u * 0.42)} 0 1 0 .1 0`;
  const log = `M118 106L122 101L125 105L128 99L131 104L134 100L136 106Q160 104 186 106Q194 110 194 116Q194 122 186 124Q160 126 136 124L132 126L129 121L125 125L121 120L117 122L119 114Z` + taper([[160, 105, 3], [166, 96, 1.8], [170, 92, 0.8]]);
  const bark = 'M140 109Q160 107 182 109M138 114Q162 113 184 115M140 119Q160 120 182 120M150 107q2 3 0 6M170 114q3 3 0 6';
  return svg(defs([[0, '#06140a'], [0.55, '#2a5a20'], [1, '#c8c060']], '#fff0b0', [`<clipPath id="kneel"><rect x="-10" y="-10" width="220" height="${r1(H + u * 0.3 + 10)}"/></clipPath>`]), [
    rect('url(#sky)'), pool('sun', 150, 20, 70, '#fff0a0', 0.6),
    beam(160, -4, 110, 140, 6, 22, '#fff4b0', 0.22), beam(120, -4, 60, 140, 4, 16, '#fff4b0', 0.18),
    path(pine(16, 112, 96, '#163a14') + pine(196, 108, 80, '#163a14') + pine(44, 108, 60, '#2a5a20') + pine(150, 104, 52, '#2a5a20'), '#163a14'),
    ridge(R, 108, 3, 5, '#1e4a18'), ground(120, '#0c2208'),
    g('filter="url(#rim)"', [path(log, SIL), `<g clip-path="url(#kneel)">${fig(b)}</g>`, path(legs, SIL), path(cowl(b, 1), SIL), path(cape(b, -1, 0.5, 0), SIL, 'opacity="0"'),
      path(blade(rx, ry, -50, 13, 2.2), SIL), stroke(`M${r1(rx - 2.4)} ${r1(ry - 1.4)}L${r1(rx + 2.4)} ${r1(ry + 1.4)}`, 1.3)]),
    stroke(bark, 0.7, '#8a9a50', 'opacity=".7"'), path('M186 106Q194 110 194 116Q194 122 186 124Q182 120 182 115Q182 109 186 106Z', '#5a5a28'), stroke('M188 112q2 3 0 6', 0.6, '#2a2a10'),
    path('M166 92q4 -4 8 -2q-3 4 -8 2ZM168 96q-5 -3 -8 0q4 3 8 0Z', '#4a8a2a'),
    stroke(rope, 0.8, '#d8e0a0', 'opacity=".8"'),
    hoodEyes({ unit: u, head: [x - u * 0.27, b.head[1]] }, 1, '#f8ffd0'),
    stroke(`M${r1(rx + 1.2)} ${r1(ry - 1.6)}l7.6 -9`, 0.5, '#fff8d0', 'opacity=".9"'),
    path('M24 126q6 -10 12 0ZM100 128q4 -8 9 0Z', '#1e4a18'), specks(R, 24, 10, 20, 190, 110, '#fff8b0', 0.3, 0.9, 0.8),
  ]);
}

/** Multicolor rogue: a cat-burglar climbs a knotted rope up a castle tower wall at night, gold light glowing from the window above and a cold blue moon over the sea behind. */
export function nroguem() {
  const R = rng(50505);
  const b = hero(113, 116, 66, { build: 0.95, stance: 0.9, armL: [-1.4, -1.4, -2.6, -2.5], armR: [0.9, 0.5, 0.6, -0.7] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ropeX = lx;
  return svg(defs([[0, '#04102a'], [0.5, '#1e4a7a'], [1, '#6aa0c8']], '#fff0c0', [lin('tower', [[0, '#2a1e14'], [1, '#4a2e14']], 1, 0)]), [
    rect('url(#sky)'), moon(40, 36, 13, '#e4f4ff', 2.8), specks(R, 22, 0, 0, 110, 70, '#ffffff', 0.2, 0.7, 0.8),
    path('M-6 108Q40 102 90 108H140V146H-6Z', '#123a64'), stroke('M10 114h18M44 118h22M24 124h14', 0.8, '#bfe8ff', 'opacity=".6"'),
    path('M-6 130Q40 124 80 128L140 130V146H-6Z', '#0a1426'),
    path('M140 146V20H136V10h8v6h8V10h8v6h8V10h8v6h8V10h8V146Z', 'url(#tower)'),
    path('M164 40h14v20h-14Z', '#ffd070'), pool('win', 171, 50, 40, '#ffc040', 0.75), beam(171, 50, 120, 140, 4, 30, '#ffd890', 0.18),
    stroke('M140 36H206M140 70H206M140 100H206M150 20V36M176 36V70M156 70V100M186 70V100', 0.6, '#1a120a', 'opacity=".8"'),
    stroke(`M140 17Q${r1(ropeX + 2)} 17 ${r1(ropeX)} 26L${r1(ropeX)} 138`, 1.3, '#d8b880'), stroke('M140 17h4M144 17q3 0 3 -3', 1.2, '#d8b880'),
    g('filter="url(#rim)"', [rot(-10, ropeX, ly, [fig(b), path(cowl(b, 1), SIL), path(scarf(b, 1, 1.2), SIL),
      path(blade(b.head[0] - u * 0.7, b.waistY, 110, 8, 1.6), SIL)])]),
    stroke(Array.from({ length: 4 }, (_, i) => `M${r1(ropeX - 1.6)} ${r1(36 + i * 28)}h3.2`).join(''), 1.6, '#d8b880'),
    sparkles(R, 5, 150, 20, 200, 80, '#fff0c0', 1.6),
  ]);
}

/* ------------------------------------------------------------------ zombies */

/** Blue zombie: a drowned dead man wades waist-deep out of the storm surf, seaweed hanging from his reaching arms, a broken shipwreck on the rocks behind under a lightning-lit sky. */
export function nzombieu() {
  const R = rng(50511);
  const b = hero(98, 136, 92, { build: 1.05, stance: 0.8, armL: [-1.0, 0.0, -2.2, -0.4], armR: [1.2, -0.6, 2.0, -1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const weed = taper([[lx - u * 0.6, ly + u * 0.2, 1.4], [lx - u * 0.8, ly + u * 1.6, 1.1], [lx - u * 0.3, ly + u * 3, 0.4]]) + taper([[rx, ry + u * 0.4, 1.2], [rx + u * 0.4, ry + u * 1.6, 0.9], [rx + u * 0.1, ry + u * 2.8, 0.3]]) + taper([[hx - u * 0.3, hy - u * 0.6, 1.6], [hx - u * 1.0, hy + u * 0.5, 1.2], [hx - u * 0.8, hy + u * 1.8, 0.4]]);
  return svg(defs([[0, '#020814'], [0.5, '#163a5a'], [1, '#4a8aa0']], '#c0f0ff'), [
    rect('url(#sky)'), path(cloud(40, 18, 34) + cloud(140, 12, 40) + cloud(190, 30, 22), '#0a1a2a', 'opacity=".8" filter="url(#soft)"'),
    zap(bolt(160, 10, 172, 66, 50511, 6, 5), 1.2, '#9ad8ff', '#f4fcff'), pool('flash', 166, 26, 40, '#9ad8ff', 0.4),
    path('M150 98L160 80L176 84L190 76L206 82V100Z', '#0e1e30'),
    `<g transform="translate(168 84) rotate(-14)"><path d="M-22 0Q-16 10 2 10Q18 8 24 -2L14 2L10 -4L4 2L-4 -2L-10 2Z" fill="#0c1828"/><path d="M-4 0L-12 -30M10 0L16 -18" stroke="#0c1828" stroke-width="1.8"/></g>`,
    path('M-6 96Q50 90 100 96Q150 102 206 96V146H-6Z', '#1a4a6a'),
    g('filter="url(#rim)"', [rot(-4, hx, 136, [fig(b), path(rags(b), SIL), solid(claw(b.hands.L, -10, u * 0.4)), solid(claw(b.hands.R, -70, u * 0.4))])]),
    path(weed, '#2a5a3a', 'opacity=".9"'),
    path(`M-6 ${b.hipY - 2}Q30 ${b.hipY - 8} 60 ${b.hipY - 2}Q80 ${b.hipY - 10} 100 ${b.hipY - 3}Q130 ${b.hipY - 10} 150 ${b.hipY - 2}Q180 ${b.hipY - 8} 206 ${b.hipY - 2}V146H-6Z`, '#1e5a7a', 'opacity=".96"'),
    stroke(`M50 ${b.hipY - 3}q20 -6 40 0q10 4 22 0q14 -6 34 0`, 1.2, '#e4fbff', 'opacity=".8"'), stroke(`M0 ${b.hipY + 10}q30 -4 60 0M120 ${b.hipY + 14}q30 -4 70 0`, 0.7, '#bfefff', 'opacity=".5"'),
    circ(hx + u * 0.3, hy - u * 0.05, 0.9, '#c0fff0'), circ(hx - u * 0.12, hy - u * 0.05, 0.9, '#c0fff0'),
    specks(R, 30, 0, 80, 200, 140, '#e4fbff', 0.3, 0.9, 0.7),
  ]);
}

/** Black zombie: a rotting corpse hauls itself half out of a freshly dug grave pit, one bony hand reaching for the sky and the other clawing the pit's front edge, heaps of dug earth and a shovel on either side, a headstone and a dead tree under a violet moon. */
export function nzombieb() {
  const R = rng(50512);
  const lip = 124, h = 96, u = h / 7.5, x = 100, hip = 108;
  const b = hero(x, hip + u * 3.4, h, { build: 1.0, stance: 0.6, armL: [1.1, 1.3, 1.5, 3.0], armR: [0.6, -1.2, 0.5, -2.6] });
  const [hx, hy] = b.head;
  return svg(defs([[0, '#06030c'], [0.55, '#2a1440'], [1, '#6a4a7a']], '#dcc8ff', [lin('pitdark', [[0, '#07040c', 0], [0.55, '#07040c', 0.85], [1, '#07040c', 1]])]), [
    rect('url(#sky)'), moon(156, 28, 15, '#efe4ff', 2.2),
    path(cloud(50, 22, 26) + cloud(188, 56, 18), '#1a0e2a', 'opacity=".7" filter="url(#soft)"'),
    path(grave(22, 94, 1.0) + crossStone(60, 92, 0.9) + grave(196, 92, 0.9), '#1e1230'), path(deadTree(178, 94, 52), '#140a20'),
    ridge(R, 92, 2, 4, '#1a0e26'), pool('fog', 100, 96, 90, '#a080d0', 0.35),
    path('M-6 96Q100 92 206 96V146H-6Z', '#24163a'),
    path(`M60 100H140L152 ${lip}H48Z`, '#07040c'), path('M60 100H140L141 106H59Z', '#3e2c54'), path(`M60 100L48 ${lip}L54 ${lip}L63 104Z M140 100L152 ${lip}L146 ${lip}L137 104Z`, '#2a1c3c'),
    g('filter="url(#rim)"', [path(grave(150, 98, 1.6), SIL, 'transform="rotate(8 150 98)"'),
      path('M-6 122Q2 100 18 92Q32 86 42 96Q50 104 54 122Z' + 'M154 122Q156 104 168 98Q180 92 192 102Q200 110 206 114V122Z', SIL),
      stroke('M176 100L188 74', 2), path('M184 72h8v4h-8Z', SIL), path('M171 103l4 -8h7l-2 9Z', SIL),
      `<g clip-path="url(#pitclip)">${fig(b)}${solid(claw(b.hands.R, -100, u * 0.45))}</g>`]),
    path(`M72 ${hip - 2}H128V${lip}H72Z`, 'url(#pitdark)'),
    `<clipPath id="pitclip"><rect x="-10" y="-10" width="220" height="${lip}"/></clipPath>`,
    path(`M-6 ${lip}H206V146H-6Z`, '#2a1c3e'), stroke(`M44 ${lip}H156`, 1.2, '#b090e0', 'opacity=".8"'),
    g('filter="url(#rim)"', [solid(claw(b.hands.L, 80, u * 0.45)), path('M14 132q6 -6 12 0ZM60 138q5 -5 10 0ZM128 136q7 -6 14 0ZM170 130q5 -4 10 0Z', SIL)]),
    stroke('M92 134l12 2M96 131l3 8', 1.3, '#cfc0e0', 'opacity=".8"'), circ(88, 133, 1.8, '#cfc0e0', 'opacity=".8"'),
    circ(hx + u * 0.3, hy, 1.1, '#e8d0ff', 'filter="url(#glow)"'), circ(hx + u * 0.3, hy, 0.6, '#ffffff'), circ(hx - u * 0.15, hy, 0.6, '#ffffff'),
    path(`M${r1(hx - u * 0.1)} ${r1(hy + u * 0.4)}h${r1(u * 0.6)}l-.6 1.4h${r1(-u * 0.5)}Z`, '#d8c8e8'),
    specks(R, 16, 40, 92, 160, 120, '#a888c8', 0.4, 1.2, 0.8), specks(R, 24, 0, 0, 200, 86, '#e0d0ff', 0.2, 0.7, 0.7), specks(R, 20, 0, 126, 200, 140, '#8a70b0', 0.4, 1.2, 0.7),
  ]);
}

/** Multicolor zombie: a hulking stitched corpse lurches up from a necromancer's slab in a vaulted crypt laboratory, chains hanging from its wrists, blue lightning arcing into it from two coil towers through violet gloom. */
export function nzombiem() {
  const R = rng(50513);
  const b = hero(100, 124, 84, { build: 1.4, stance: 1.0, armL: [0.5, 1.4, 0.7, 2.9], armR: [0.6, 1.3, 1.2, 2.7] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const coil = (x) => `M${x - 5} 124V118h10v6ZM${x - 2} 118V70h4v48Z` + Array.from({ length: 7 }, (_, i) => `M${x - 5} ${r1(110 - i * 6)}h10v2.6h-10Z`).join('') + `M${x} 62a5 5 0 1 0 .01 0Z`;
  const chain = (p, len) => Array.from({ length: len }, (_, i) => `M${r1(p[0] - 1.2)} ${r1(p[1] + 2 + i * 3)}a1.2 1.6 0 1 0 2.4 0a1.2 1.6 0 1 0 -2.4 0Z`).join('');
  const stitches = `M${r1(hx - u * 1.1)} ${r1(b.shoulderY + u * 0.9)}L${r1(hx + u * 1.2)} ${r1(b.waistY - u * 0.3)}` + Array.from({ length: 7 }, (_, i) => { const t = i / 6, sx = hx - u * 1.1 + t * u * 2.3, sy = b.shoulderY + u * 0.9 + t * (b.waistY - u * 0.3 - b.shoulderY - u * 0.9); return `M${r1(sx - 1)} ${r1(sy + 1.3)}l2 -2.6`; }).join('') + `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.3)}l${r1(u * 0.9)} ${r1(u * 0.15)}`;
  return svg(defs([[0, '#04040e'], [0.5, '#1e1440'], [1, '#3a3a7a']], '#c8d8ff'), [
    rect('url(#sky)'),
    path('M-6 -2H206V30Q170 4 140 30Q100 0 60 30Q30 4 -6 30Z', '#0a0818'), stroke('M60 30V124M140 30V124', 7, '#141030'),
    pool('violet', 100, 70, 90, '#9a5ad8', 0.45), pool('blueL', 30, 60, 40, '#6ac8ff', 0.6), pool('blueR', 170, 60, 40, '#6ac8ff', 0.6),
    ground(124, '#0c0a1c'),
    g('filter="url(#rim)"', [path(coil(30) + coil(170), SIL), path('M60 124V114H140V124Z', SIL),
      fig(b), path(rags(b, 1.2), SIL), solid(chain(b.hands.L, 4) + chain(b.hands.R, 4))]),
    zap(bolt(30, 62, hx - u * 1.2, b.shoulderY, 50513, 6, 5), 1.2, '#7ad0ff', '#f0fbff'), zap(bolt(170, 62, hx + u * 1.3, b.shoulderY + 2, 50514, 6, 5), 1.2, '#7ad0ff', '#f0fbff'),
    zap(bolt(170, 62, hx + u * 0.4, hy - u * 0.4, 50515, 5, 4), 0.8, '#7ad0ff', '#f0fbff'),
    circ(30, 62, 3, '#e8f8ff', 'filter="url(#glow)"'), circ(170, 62, 3, '#e8f8ff', 'filter="url(#glow)"'),
    stroke(stitches, 0.6, '#8aa8e8', 'opacity=".85"'),
    circ(hx + u * 0.25, hy - u * 0.05, 1.2, '#9ae0ff', 'filter="url(#glow)"'), circ(hx + u * 0.25, hy - u * 0.05, 0.6, '#ffffff'), circ(hx - u * 0.25, hy - u * 0.05, 0.6, '#c8f0ff'),
    specks(R, 30, 10, 30, 190, 120, '#c8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ goblins */

/** Black goblin: a big-eared grave-robbing goblin digs into a fresh grave with a shovel by the green light of a lantern, a lumpy sack of plunder beside it, headstones under a violet moon. */
export function ngoblinb() {
  const R = rng(50521);
  const b = goblin(92, 122, 58, { armL: [-0.9, 0.7, -1.6, 0.5], armR: [0.7, 1.3, 1.2, 2.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const dx = rx - lx, dy = ry - ly, n = Math.hypot(dx, dy), ex = dx / n, ey = dy / n;
  const t = (119 - ly) / ey, tip = [lx + ex * t, ly + ey * t], top = [lx - ex * 8, ly - ey * 8];
  const sh = `M${r1(top[0])} ${r1(top[1])}L${r1(tip[0] - ex * 7)} ${r1(tip[1] - ey * 7)}`;
  const spade = `M${r1(tip[0] - ex * 7 - 3.5)} ${r1(tip[1] - ey * 7)}h7l-0.5 6q-3 3 -6 0Z`;
  return svg(defs([[0, '#05030c'], [0.55, '#24123a'], [1, '#5a4070']], '#d8c8ff'), [
    rect('url(#sky)'), moon(44, 30, 12, '#ece0ff', 2.4), specks(R, 20, 0, 0, 200, 60, '#ffffff', 0.2, 0.6, 0.7),
    path(grave(150, 112, 1.1) + crossStone(176, 110, 1.2) + grave(196, 114, 0.9) + grave(16, 112, 1.0), '#1e1230'),
    path(deadTree(120, 112, 50), '#170c24'), ground(122, '#0e0818'),
    pool('lantern', 146, 116, 30, '#8aff9a', 0.55),
    g('filter="url(#rim)"', [path(grave(164, 122, 1.7), SIL, 'transform="rotate(-6 164 122)"'),
      path(smooth([[44, 122], [40, 110], [46, 100], [56, 104], [62, 112], [60, 122]]) + 'M45 101l3 -5 4 4Z', SIL),
      rot(6, b.head[0], 122, [fig(b), stroke(sh, 1.8), path(spade, SIL)]), path('M104 123Q112 110 126 112Q136 114 140 123Z', SIL),
      path('M141 120h10v-8h-10Z', SIL), stroke('M146 112v-4M142 108h8', 1)]),
    path('M142.5 118.5h7v-5h-7Z', '#bfffc0'), circ(146, 116, 2, '#f0fff0'),
    rot(6, b.head[0], 122, [gobFace(b, '#c8ff90')]),
    path('M132 128q8 -4 14 0Z', '#2a1a3a'), specks(R, 10, 112, 112, 134, 122, '#8a7aa8', 0.4, 1, 0.8),
  ]);
}

/** Red goblin: a grinning big-eared goblin raider charges down a scorched slope swinging a spiked club over its head, a volcano erupting in fire and ash behind. */
export function ngoblinr() {
  const R = rng(50522);
  const b = goblin(76, 124, 62, { stance: 1.7, armL: [-1.1, 0.4, -2.0, 0.0], armR: [-0.1, -1.2, -0.7, -2.3] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const cl = shaft(b.hands.R, -125, 22, 3);
  const club = taper([[cl.low[0], cl.low[1], 2], [cl.top[0] * 0.6 + cl.low[0] * 0.4, cl.top[1] * 0.6 + cl.low[1] * 0.4, 3.4], [cl.top[0], cl.top[1], 6]]) + [0.5, 0.7, 0.9].map((k) => { const px = cl.low[0] + (cl.top[0] - cl.low[0]) * k, py = cl.low[1] + (cl.top[1] - cl.low[1]) * k, w = (2 + k * 4) * 0.5 - 0.3, nx = -cl.s, ny = cl.c; return [-1, 1].map((sg) => `M${r1(px + nx * sg * w - cl.c * 1.3)} ${r1(py + ny * sg * w - cl.s * 1.3)}L${r1(px + nx * sg * (w + 3.2))} ${r1(py + ny * sg * (w + 3.2))}L${r1(px + nx * sg * w + cl.c * 1.3)} ${r1(py + ny * sg * w + cl.s * 1.3)}Z`).join(''); }).join('');
  return svg(defs([[0, '#140404'], [0.5, '#7a1c0c'], [1, '#f0903a']], '#ffd0a0'), [
    rect('url(#sky)'), path(cloud(70, 16, 34) + cloud(130, 10, 30), '#1a0604', 'opacity=".85" filter="url(#smoke)"'),
    path('M90 100L130 44H148L190 100Z', '#3a120a'), path('M130 44Q136 54 142 46Q144 54 148 44Z', '#ffb040'),
    pool('crater', 139, 42, 40, '#ff7020', 0.8), path(flames(R, 5, 130, 148, 46, 16, 30, 5, 8), 'url(#fire)'),
    stroke('M137 48Q130 58 133 70Q136 82 124 98M143 48Q150 60 146 72Q144 84 156 98', 4, '#ff6a10', 'opacity=".5" filter="url(#glow)"'), stroke('M137 48Q130 58 133 70Q136 82 124 98M143 48Q150 60 146 72Q144 84 156 98', 1.4, '#ffb040'),
    peaks(R, 108, 6, 20, 5, '#2a0a06'), ground(124, '#1a0604'),
    path('M-6 124L40 116L90 122L150 114L206 120V146H-6Z', '#240a06'),
    g('filter="url(#rim)"', [rot(6, b.head[0], 124, [fig(b), solid(club), solid(claw(b.hands.L, 0, u * 0.35))])]),
    rot(6, b.head[0], 124, [gobFace(b, '#ffe060')]),
    sparkles(R, 6, 10, 20, 190, 100, '#ffe0a0', 1.6), specks(R, 40, 0, 10, 200, 130, '#ffb050', 0.3, 1.1, 0.9),
  ]);
}

/** Multicolor goblin: a goblin shaman with a skull-topped bone staff planted beside it raises a clawed hand over a roaring campfire at the edge of a green forest, red fire and green woodland light meeting. */
export function ngoblinm() {
  const R = rng(50523);
  const b = goblin(84, 122, 60, { stance: 1.0, armL: [0.9, 0.6, 1.3, 1.5], armR: [1.2, -0.6, 2.2, -1.2] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const st = shaft(b.hands.L, -90, 22, 122 - ly);
  const [tx, ty] = st.top;
  const skull = `M${r1(tx - 3.2)} ${r1(ty - 2)}a3.2 3.2 0 1 1 6.4 0v2l-1 1.2h-4.4l-1 -1.2Z`;
  const feathers = taper([[tx + 2, ty + 3, 1.6], [tx + 6, ty + 8, 1.2], [tx + 5, ty + 12, 0.3]]) + taper([[tx - 2, ty + 3, 1.6], [tx - 5, ty + 9, 1.2], [tx - 3, ty + 13, 0.3]]);
  return svg(defs([[0, '#081006'], [0.45, '#2a4a1a'], [0.8, '#a05a1e'], [1, '#f0a040']], '#ffe0a0', [lin('forestL', [[0, '#3a8a3a', 0.55], [1, '#3a8a3a', 0]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#forestL)'), pool('green', 30, 70, 70, '#8ae070', 0.4),
    path(leafyTree(R, 18, 116, 100) + leafyTree(R, 54, 112, 70), '#12300e'), path(pine(190, 116, 84, '#1a2a0e') + pine(168, 114, 58, '#2a2a10'), '#1a2a0e'),
    beam(30, -4, 50, 120, 4, 14, '#d8ffb0', 0.2),
    ridge(R, 112, 2, 4, '#1a2a0e'), ground(122, '#0e1606'),
    pool('campfire', 140, 112, 50, '#ff8a2a', 0.75),
    g('filter="url(#rim)"', [path(taper([[124, 124, 3], [156, 118, 2.4]]) + taper([[156, 124, 3], [124, 118, 2.4]]), SIL),
      fig(b), path(rags(b, 0.9), SIL), stroke(st.d, 1.8), path(skull, SIL), path(feathers, SIL), solid(claw(b.hands.R, -30, u * 0.35))]),
    path(flames(R, 6, 130, 150, 121, 14, 28, 5, 8), 'url(#fire)'), path(flames(R, 3, 136, 144, 121, 8, 14, 3, 4), '#fff0b0', 'opacity=".9"'),
    circ(tx - 1.2, ty - 2, 0.7, '#9aff70'), circ(tx + 1.2, ty - 2, 0.7, '#9aff70'),
    gobFace(b, '#ffe060'), pool('cast', rx + 6, ry - 4, 14, '#ffd060', 0.7),
    specks(R, 30, 110, 40, 180, 116, '#ffc060', 0.3, 1.0, 0.9), specks(R, 20, 0, 20, 80, 110, '#d8ffa0', 0.3, 0.9, 0.7),
  ]);
}
