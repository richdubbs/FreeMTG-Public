import { svg, lin, rad, blur, rect, path, g, circ, ridge, specks, smooth, sparkle, blobPath, rimFilter, rng, between, r1, shadow, moon, eye } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';

const cloud = (cx, cy, s) => [blobPath(cx, cy, s * 0.5), blobPath(cx - s * 0.6, cy + s * 0.12, s * 0.38), blobPath(cx + s * 0.62, cy + s * 0.14, s * 0.42), blobPath(cx + s * 0.1, cy - s * 0.3, s * 0.38)].join('');
const gear = (cx, cy, outer, inner, teeth, hole) => {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step, w = step * 0.2;
    const at = (ang, r) => `${r1(cx + Math.cos(ang) * r)} ${r1(cy + Math.sin(ang) * r)}`;
    pts.push(at(a - step * 0.5 + w * 0.4, inner), at(a - w, outer), at(a + w, outer), at(a + step * 0.5 - w * 0.4, inner));
  }
  return `M${pts.join('L')}Z` + blobPath(cx, cy, hole);
};
const P = (ds, fill, extra = '') => ds.map((d) => `<path d="${d}" fill="${fill}" ${extra}/>`).join('');
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;

/** White-blue creature, cost 3: a hooded sky mage on a sea cliff at dawn, wind in the robe, a gull overhead. */
export function wu3() {
  const R = rng(1303);
  const b = biped({ x: 66, ground: 112, h: 74, build: 0.95, robe: 1, armL: [0.6, 1.2, 1.2, 2.2], armR: [0.9, 1.0, 1.9, 0.9] });
  const u = b.unit, [hx, hy] = b.head, [sx, sy] = b.hands.R;
  const hood = smooth([[hx - u * 0.95, hy + u * 0.9], [hx - u * 1.05, hy - u * 0.2], [hx - u * 0.8, hy - u * 1.0], [hx - u * 1.2, hy - u * 1.7, 0], [hx + u * 0.2, hy - u * 1.15], [hx + u * 0.9, hy - u * 0.6], [hx + u * 1.0, hy + u * 0.4], [hx + u * 0.7, hy + u * 1.0]]);
  const cape = smooth([[hx + u * 1.0, b.shoulderY - u * 0.1], [hx - u * 1.0, b.shoulderY - u * 0.2], [hx - u * 2.6, b.shoulderY + u * 1.6], [hx - u * 4.8, b.shoulderY + u * 2.6, 0], [hx - u * 3.6, b.shoulderY + u * 3.4], [hx - u * 4.6, b.shoulderY + u * 4.6, 0], [hx - u * 2.8, b.shoulderY + u * 4.9], [hx - u * 1.4, b.waistY + u * 2.0], [hx + u * 0.6, b.waistY]]);
  const face = smooth([[hx - u * 0.45, hy - u * 0.2], [hx + u * 0.55, hy - u * 0.3], [hx + u * 0.55, hy + u * 0.5], [hx, hy + u * 0.8], [hx - u * 0.4, hy + u * 0.5]]);
  let glitter = '';
  for (let i = 0; i < 40; i++) glitter += `M${r1(between(R, 110, 196))} ${r1(between(R, 98, 136))}h${r1(between(R, 2, 7))}`;
  return svg(
    [lin('sky', [[0, '#5d8fc8'], [0.5, '#bcd6ee'], [0.82, '#ffe9b8'], [1, '#fff6dc']]), lin('sea', [[0, '#5aa0d0'], [1, '#123a6a']]), rad('sun', [[0, '#ffffff', 1], [0.15, '#fff6d0', 0.9], [1, '#fff6d0', 0]], 0.76, 0.66, 0.42), rimFilter('rim', '#fffbe8', 1, -0.6, 1.6, 0.8), blur('soft', 0.8), lin('robe', [[0, '#2c4470'], [1, '#162540']], 1, 0), lin('cliff', [[0, '#2a3a58'], [1, '#141e32']])],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      path(cloud(36, 28, 24) + cloud(150, 18, 28) + cloud(120, 44, 14), '#ffffff', 'opacity=".85"'),
      path(cloud(36, 32, 22) + cloud(150, 22, 26), '#c8d8ee', 'opacity=".5"'),
      path('M-4 96H204V144H-4Z', 'url(#sea)'),
      `<path d="${glitter}" stroke="#fffbe8" stroke-width=".8" stroke-linecap="round" opacity=".85"/>`,
      path('M-4 112C20 110 60 110 96 113C102 120 104 130 112 144H-4Z', 'url(#cliff)'),
      path('M2 120C30 118 60 119 92 121M0 128C30 126 64 127 98 130M4 136C36 134 70 136 104 139', 'none', 'stroke="#3a4e72" stroke-width=".8"'),
      path('M96 113C102 120 104 130 112 144', 'none', 'stroke="#fffbe8" stroke-opacity=".5" stroke-width=".8"'),
      path(smooth([[104, 140], [110, 134], [118, 136], [124, 132], [130, 138], [126, 144], [106, 144]]), '#ffffff', 'opacity=".75"'),
      shadow(66, 113, 36, 0.35),
      g('filter="url(#rim)"', [path(cape, '#1a2a4c'), `<g fill="url(#robe)">${b.far}${b.near}</g>`, path(hood, '#24385e'), path(`M${r1(sx + 1)} 112L${r1(sx + 4)} 30`, 'none', 'stroke="#4a3a22" stroke-width="2" stroke-linecap="round"'), `<path d="${smooth([[b.elbows.R[0] - 1, b.elbows.R[1] - 2.4], [b.elbows.R[0] + 1.6, b.elbows.R[1] - 2.6], [sx - 0.6, sy - 3.4], [sx - 1.4, sy + 2.8], [b.elbows.R[0], b.elbows.R[1] + 2.4]])}" fill="#2c4470"/>`]),
      
      
      
      
      
       
      pool('orb', sx + 4, 28, 16, '#bff0ff', 0.95), circ(sx + 4, 28, 3.2, '#ffffff'), path(sparkle(sx + 4, 28, 7), '#ffffff'),
      path(`M${r1(sx + 6)} 32C${r1(sx + 30)} 48 ${r1(sx + 40)} 74 ${r1(sx + 62)} 98`, 'none', 'stroke="#dff6ff" stroke-width=".7" stroke-dasharray="1 2.5" opacity=".9"'), path(sparkle(sx + 22, 44, 1.6) + sparkle(sx + 44, 78, 1.8) + sparkle(sx + 62, 98, 2.6), '#ffffff'),
      circ(hx + u * 0.4, hy + u * 0.08, u * 0.06, '#bff0ff'),
      path('M140 46Q146 41 151 46Q156 41 162 46Q156 44 151 48Q146 44 140 46ZM164 58Q168 55 171 58Q174 55 178 58Q174 57 171 60Q168 57 164 58Z', '#20304e'),
    ],
  );
}

/** Colorless artifact, cost 2: a brass orrery humming on a cluttered workbench. */
export function c2art() {
  const R = rng(2202);
  const ring = (rx, ry, rot, w) => `<ellipse cx="100" cy="56" rx="${rx}" ry="${ry}" fill="none" stroke="#5a3e14" stroke-width="${w + 1.2}" transform="rotate(${rot} 100 56)"/><ellipse cx="100" cy="56" rx="${rx}" ry="${ry}" fill="none" stroke="url(#brass)" stroke-width="${w}" transform="rotate(${rot} 100 56)"/><ellipse cx="100" cy="56" rx="${rx}" ry="${ry}" fill="none" stroke="#fff2c0" stroke-width=".4" stroke-dasharray="1 3" transform="rotate(${rot} 100 56)"/>`;
  const planet = (a, rx, ry, rot, r, fill) => {
    const t = (a * Math.PI) / 180, rr = (rot * Math.PI) / 180;
    const px = Math.cos(t) * rx, py = Math.sin(t) * ry;
    const x = 100 + px * Math.cos(rr) - py * Math.sin(rr), y = 56 + px * Math.sin(rr) + py * Math.cos(rr);
    return `<path d="M100 56L${r1(x)} ${r1(y)}" stroke="#b08840" stroke-width=".6"/>${circ(x, y, r, fill)}${circ(x - r * 0.35, y - r * 0.35, r * 0.35, '#ffffff', 'opacity=".6"')}`;
  };
  return svg(
    [lin('sky', [[0, '#1a1c22'], [0.6, '#3a3228'], [1, '#5a4a34']]), lin('brass', [[0, '#ffe7a0'], [0.5, '#c89a48'], [1, '#6a4a1e']], 1, 1), rad('core', [[0, '#ffffff'], [0.4, '#c8f0ff'], [1, '#6ab8e8', 0]]), lin('bench', [[0, '#5a3e22'], [1, '#2a1a0e']]), blur('soft', 1.6)],
    [
      rect('url(#sky)'),
      g('opacity=".2" filter="url(#soft)"', [path(gear(28, 34, 28, 22, 14, 8), '#8a6a3a', 'fill-rule="evenodd"'), path(gear(176, 28, 22, 17, 12, 6), '#8a6a3a', 'fill-rule="evenodd"'), path(gear(168, 82, 14, 11, 10, 4), '#8a6a3a', 'fill-rule="evenodd"')]),
      pool('lamp', 100, 58, 70, '#ffe6a8', 0.7),
      path('M-4 100H204V144H-4Z', 'url(#bench)'), path('M-4 100H204', 'none', 'stroke="#ffd89a" stroke-opacity=".45"'),
      path('M-4 112H204M-4 126H204', 'none', 'stroke="#1a0e06" stroke-opacity=".5"'),
      shadow(100, 104, 50, 0.5),
      path('M76 104L80 99H120L124 104ZM82 99L86 94H114L118 99Z', 'url(#brass)'), `<ellipse cx="100" cy="94" rx="14" ry="1.6" fill="#fff2c0" opacity=".7"/>`,
      path('M78 104l-3 4h7l1-4zM122 104l3 4h-7l-1-4z', '#8a6424'),
      path('M98.6 94V66h2.8v28Z', 'url(#brass)'), circ(100, 66, 2.6, 'url(#brass)'),
      `<path d="M100 19A37 37 0 0 0 100 93" fill="none" stroke="#5a3e14" stroke-width="3.6"/><path d="M100 19A37 37 0 0 0 100 93" fill="none" stroke="url(#brass)" stroke-width="2.4"/><path d="M100 19A37 37 0 0 0 100 93" fill="none" stroke="#fff2c0" stroke-width=".4" stroke-dasharray=".6 2.4"/>`, circ(100, 19, 2.2, 'url(#brass)'),
      ring(46, 12, -14, 2), ring(32, 22, 32, 1.6), ring(22, 8, -52, 1.2),
      circ(100, 56, 13, 'url(#core)'), circ(100, 56, 4.5, '#ffffff'), path(sparkle(100, 56, 9), '#ffffff', 'opacity=".7"'),
      planet(20, 46, 12, -14, 3.6, 'url(#brass)'), planet(200, 32, 22, 32, 2.8, '#9ad0ff'), planet(110, 22, 8, -52, 2.2, '#ffb08a'), planet(290, 46, 12, -14, 2.4, '#c8c8d8'),
      path('M14 106h30v7H14z', '#e8dcb8'), `<ellipse cx="14" cy="109.5" rx="2.4" ry="3.5" fill="#c8b890"/><ellipse cx="44" cy="109.5" rx="2.4" ry="3.5" fill="#c8b890"/>`, path('M20 108h18M20 111h14', 'none', 'stroke="#6a5a3a" stroke-width=".5"'),
      path('M152 104l18 14M152 104l6 18', 'none', 'stroke="#c8c8d0" stroke-width="1.4" stroke-linecap="round"'), circ(152, 104, 2, '#e8e8f0'),
      path('M176 106l12 10', 'none', 'stroke="#8a8a92" stroke-width="2.2" stroke-linecap="round"'), path('M172 101a4 4 0 1 0 6 6l-2-1-1-3z', '#8a8a92'),
      path(gear(60, 118, 5, 3.8, 8, 1.4), '#c89a48', 'fill-rule="evenodd"'), path(gear(132, 122, 3.6, 2.7, 7, 1), '#c89a48', 'fill-rule="evenodd"'),
      specks(R, 26, 40, 20, 160, 96, '#ffe6a8', 0.3, 0.9),
    ],
  );
}

/** Blue instant, cost 1: a single glowing drop strikes still night water and splashes up a crown. */
export function u1inst() {
  const R = rng(3101);
  const rings = [1, 2, 3, 4, 5].map((k) => `<ellipse cx="100" cy="104" rx="${k * 16}" ry="${k * 3.4}" fill="none" stroke="#bff0ff" stroke-width="${r1(1.4 - k * 0.2)}" opacity="${r1(1 - k * 0.17)}"/>`).join('');
  let crown = 'M86 104';
  const pts = [[87, 98], [90, 103], [93, 91], [96, 102], [99.5, 84], [103, 102], [107, 92.5], [109.5, 103], [113, 97], [114, 104]];
  for (const [x, y] of pts) crown += `L${x} ${y}`;
  crown += 'Q100 107 86 104Z';
  const drops = [[88, 92, 1.1], [94, 84, 1], [100, 78, 1.2], [107, 84, 1], [113, 91, 0.9]].map(([x, y, r]) => circ(x, y, r, '#dff6ff')).join('');
  let waves = '';
  for (let i = 0; i < 8; i++) { const y = 100 + i * 5 + between(R, -1, 1); waves += `M${r1(between(R, -4, 40))} ${r1(y)}h${r1(between(R, 20, 50))}M${r1(between(R, 140, 180))} ${r1(y)}h${r1(between(R, 20, 40))}`; }
  return svg(
    [lin('sky', [[0, '#040a1e'], [0.6, '#0c2450'], [1, '#14406e']]), lin('sea', [[0, '#0e3462'], [1, '#030c1e']]), rad('drop', [[0, '#ffffff'], [0.6, '#a8ecff'], [1, '#3aa8e8']]), lin('splash', [[0, '#ffffff'], [1, '#7ad8ff', 0.6]]), lin('streak', [[0, '#bff0ff', 0], [1, '#dff6ff', 0.9]]), blur('soft', 2)],
    [
      rect('url(#sky)'),
      specks(R, 50, 0, 0, 200, 80, '#dff6ff', 0.2, 0.7, 0.8),
      moon(40, 28, 5, '#b8d8f0', 2),
      path('M-4 96H204V144H-4Z', 'url(#sea)'),
      path('M-4 96H204', 'none', 'stroke="#7ab8e8" stroke-opacity=".6" stroke-width=".8"'),
      `<path d="${waves}" stroke="#4a88c8" stroke-width=".7" stroke-opacity=".6"/>`,
      pool('gl', 100, 100, 60, '#bff0ff', 0.7),
      rings,
      path(crown, 'url(#splash)', 'opacity=".9"'), drops,
      path('M100 40C96 50 94 56 94 60A6 6 0 0 0 106 60C106 56 104 50 100 40Z', '#bff0ff', 'filter="url(#soft)" opacity=".6"'),
      path('M100 40C96 50 94 56 94 60A6 6 0 0 0 106 60C106 56 104 50 100 40Z', 'url(#drop)'),
      path('M100 132C97 126 96 122 96 120A4 4 0 0 1 104 120C104 122 103 126 100 132Z', '#bff0ff', 'opacity=".15" filter="url(#soft)"'),
      path(sparkle(84, 94, 1.6) + sparkle(118, 96, 1.4) + sparkle(110, 86, 1), '#ffffff'),
    ],
  );
}

/** Black sorcery, cost 5: a ritual circle in a graveyard, the dead clawing up out of the cracked earth. */
export function b5sorc() {
  const R = rng(4505);
  const hand = (x, y, s, a, curl) => {
    const fing = [[-3.4, -12, -0.5, 9], [-1.4, -13.5, -0.18, 12], [0.6, -13.8, 0.06, 13], [2.6, -13, 0.3, 11.5]].map(([fx, fy, ang, L]) => {
      const k1 = [fx + Math.sin(ang) * L * 0.5, fy - Math.cos(ang) * L * 0.5];
      const ang2 = ang + curl * (fx < 0 ? -0.6 : 0.6);
      const k2 = [k1[0] + Math.sin(ang2) * L * 0.5, k1[1] - Math.cos(ang2) * L * 0.5];
      return taper([[fx, fy, 1.7], [k1[0], k1[1], 1.25], [k2[0], k2[1], 0.5]]) + '|' + `M${r1(k1[0] - 0.9)} ${r1(k1[1])}a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0-1.8 0Z`;
    }).join('|');
    const thumb = taper([[3.4, -6, 2.2], [7, -9, 1.5], [8.6, -13, 0.6]]);
    const palm = smooth([[-4, -4], [-4.4, -12], [0, -14.4], [4.2, -12.6], [3.8, -4]]);
    const arm = taper([[0, 12, 5.4], [0, 2, 4.4], [0, -5, 4.2]]);
    const mound = `M-10 12C-8 8-3 7 0 8C3 7 8 8 10 12Z`;
    return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${[arm, palm, thumb, ...fing.split('|')].map((d) => `<path d="${d}"/>`).join('')}<path d="M-2.6 -2l1.2-4M1.6-1.6l.6-4" stroke="#3a2a44" stroke-width=".5"/><path d="${mound}" fill="#1e1028"/></g>`;
  };
  let stones = '';
  for (const [x, h, w] of [[8, 18, 12], [34, 14, 10], [160, 16, 11], [184, 20, 13], [142, 11, 8]]) stones += `M${x} 116V${116 - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${116 - h + w / 2}V116Z`;
  const cross = 'M54 116V94h3v22ZM49 99h13v3H49Z';
  let runes = '';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.5, x = 100 + Math.cos(a) * 50, y = 118 + Math.sin(a) * 9.4;
    runes += `M${r1(x - 2)} ${r1(y - 1.6)}l2 3.2 2-3.2M${r1(x)} ${r1(y + 1.6)}v-4M${r1(x - 2)} ${r1(y)}h4`;
  }
  const star = [0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; return `${r1(100 + Math.cos(a) * 44)} ${r1(118 + Math.sin(a) * 8.2)}`; });
  const tree = [taper([[30, 116, 6], [32, 96, 4.4], [38, 76, 3], [42, 58, 1.6]]), taper([[33, 92, 3], [20, 80, 1.8], [12, 74, 0.6]]), taper([[37, 74, 2.2], [50, 62, 1.2], [56, 58, 0.5]]), taper([[40, 64, 1.6], [32, 52, 0.6]])];
  let soil = '';
  for (const [x, y] of [[64, 124], [86, 121], [112, 121], [134, 124], [100, 129], [76, 118], [122, 118]]) soil += `M${x - 6} ${y}l3-2 2 1 3-2 2 2 3-1 1 2Z`;
  return svg(
    [lin('sky', [[0, '#05020a'], [0.6, '#1e0c2e'], [1, '#3e1a4e']]), rimFilter('rim', '#d8a8ff', 0, -0.8, 1.6, 0.85), blur('soft', 1.5), blur('mist', 4)],
    [
      rect('url(#sky)'), moon(100, 30, 11, '#c8b0e0', 2),
      path(cloud(80, 38, 16) + cloud(124, 30, 12), '#1a0a26', 'opacity=".8"'),
      P(tree, '#0c0612'),
      path(stones, '#160c20'),
      path('M-4 114H204V144H-4Z', '#0a0510'),
      pool('circ', 100, 118, 70, '#c86aff', 0.45),
      `<ellipse cx="100" cy="118" rx="56" ry="10.6" fill="none" stroke="#f0d0ff" stroke-width="2"/><ellipse cx="100" cy="118" rx="56" ry="10.6" fill="none" stroke="#c86aff" stroke-width="5" opacity=".35"/><ellipse cx="100" cy="118" rx="44" ry="8.2" fill="none" stroke="#b07ae0" stroke-width=".8"/>`,
      path(`M${star.join('L')}Z`, 'none', 'stroke="#c89aff" stroke-width=".7" stroke-opacity=".7"'),
      path(runes, 'none', 'stroke="#ffffff" stroke-width="1"'),
            g('filter="url(#rim)" fill="#3a2a40"', [hand(68, 126, 1.2, -22, 1.1), hand(100, 120, 1.4, 2, 0.4), hand(132, 126, 1.2, 24, 0.7)]),
      path('M64 120l8-3 6 2 7-2M112 120l8-2 6 2 6-2M90 116l6-2 6 1', 'none', 'stroke="#d8a8ff" stroke-width=".8" opacity=".8"'), 
      (() => { const c = biped({ x: 160, ground: 116, h: 58, build: 0.95, robe: 1, armL: [0.8, -0.6, 1.2, -1.8], armR: [0.8, -0.6, 1.2, -1.8] }); return `<g fill="#0a0412" filter="url(#rim)">${c.far}${c.near}<path d="${smooth([[c.head[0] - c.unit * 0.9, c.head[1] + c.unit * 0.9], [c.head[0] - c.unit, c.head[1] - c.unit * 0.3], [c.head[0], c.head[1] - c.unit * 1.2], [c.head[0] + c.unit, c.head[1] - c.unit * 0.3], [c.head[0] + c.unit * 0.9, c.head[1] + c.unit * 0.9]])}"/></g>` + pool('ch', c.hands.R[0], c.hands.R[1], 6, '#e8b8ff', 0.95)  + eye(c.head[0] - 1.2, c.head[1] + 0.6, 0.5, '#e8b8ff', -1) + eye(c.head[0] + 1.2, c.head[1] + 0.6, 0.5, '#e8b8ff', -1); })(),
      ridge(R, 128, 2, 5, '#3a1e4e', 'opacity=".45" filter="url(#mist)"'),
      specks(R, 30, 30, 60, 170, 124, '#e6c8ff', 0.3, 1),
    ],
  );
}

/** Treasure token: an open chest, lid hinged back, spilling coins and gems in a dark cove. */
export function treasure() {
  const R = rng(5555);
  let coins = '';
  for (let i = 0; i < 70; i++) {
    const x = between(R, 46, 154), y = between(R, 116, 136);
    coins += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="3.2" ry="1.4" fill="url(#gold)" stroke="#7a4e10" stroke-width=".3"/>`;
  }
  let pile = '';
  for (let i = 0; i < 34; i++) pile += `<ellipse cx="${r1(between(R, 74, 122))}" cy="${r1(between(R, 74, 82))}" rx="3" ry="1.3" fill="url(#gold)" stroke="#7a4e10" stroke-width=".3"/>`;
  const gem = (x, y, s, c, c2) => `<path d="M${x} ${y - s}l${s * 0.9} ${s * 0.6}l-${s * 0.9} ${s * 1.2}l-${s * 0.9}-${s * 1.2}Z" fill="${c}"/><path d="M${x} ${y - s}l${s * 0.9} ${s * 0.6}H${x}Z" fill="${c2}"/><path d="M${x - s * 0.9} ${y - s * 0.4}H${x + s * 0.9}" stroke="#fff" stroke-width=".3" opacity=".7"/>`;
  return svg(
    [lin('sky', [[0, '#0a0a14'], [0.6, '#1e1a22'], [1, '#3a2a1a']]), lin('gold', [[0, '#fff2a8'], [0.5, '#f0b830'], [1, '#a86a10']], 1, 1), lin('wood', [[0, '#7a4424'], [1, '#3a1e10']]), lin('woodS', [[0, '#4a2814'], [1, '#22100a']]), lin('lidIn', [[0, '#2a140a'], [1, '#5a3018']])],
    [
      rect('url(#sky)'),
      path('M-4 -4H204V30C170 18 130 14 100 14C70 14 30 18 -4 30Z', '#06060c'),
      pool('shine', 100, 76, 80, '#ffc850', 0.6),
      path('M-4 124C40 116 160 116 204 124V144H-4Z', '#1a120c'),
      shadow(102, 120, 90, 0.55),
      path('M78 78L84 42H146L140 78Z', 'url(#lidIn)'),
      pool('lidglow', 112, 70, 36, '#ffd060', 0.7),
      path('M84 42C92 34 138 34 146 42L148 38C140 29 90 29 82 38Z', 'url(#wood)'),
      path('M78 78L84 42', 'none', 'stroke="#ffd890" stroke-width=".8" stroke-opacity=".7"'),
      path('M86 76h6v4h-6zM126 76h6v4h-6z', '#8a6a30'),
      path('M83 48H145M81 60H143', 'none', 'stroke="#c89a48" stroke-width="1.6"'),
      path('M128 84L140 78V110L128 118Z', 'url(#woodS)'),
      path('M66 84H128V118H66Z', 'url(#wood)'),
      path('M66 84L78 78H140L128 84Z', '#2a140a'),
      path('M68 84C76 72 100 66 112 68C126 66 136 72 138 79L128 84Z', 'url(#gold)'),
      path('M66 92H128M66 104H128M128 92L140 86M128 104L140 98', 'none', 'stroke="#3a1e10" stroke-width=".8"'),
      path('M66 84H128M66 118H128M128 84L140 78M128 118L140 110M128 84V118M140 78V110', 'none', 'stroke="#c89a48" stroke-width="1.8"'),
      path('M66 84h5v5h-5zM123 84h5v5h-5zM66 113h5v5h-5zM123 113h5v5h-5z', '#e8c060'),
      path('M91 92h12v12H91z', '#e8c060'), path('M97 96a1.6 1.6 0 1 0 .01 0M96.3 97.5h1.4l.6 3.4h-2.6z', '#3a2010'),
      `<ellipse cx="84" cy="88" rx="3" ry="1.2" fill="url(#gold)" stroke="#7a4e10" stroke-width=".3"/><ellipse cx="86" cy="92" rx="1.4" ry="3" fill="url(#gold)" stroke="#7a4e10" stroke-width=".3"/><ellipse cx="114" cy="89" rx="1.3" ry="3" fill="url(#gold)" stroke="#7a4e10" stroke-width=".3"/>`,
      pile.replace(/cy="(\d+\.?\d*)"/g, (m, v) => `cy="${r1(+v - 4)}"`), coins,
      gem(86, 74, 3.2, '#e8304a', '#ff8aa0'), gem(112, 73, 2.6, '#2a90e8', '#9ad8ff'), gem(100, 70, 3.6, '#30c070', '#9af0c0'), gem(58, 128, 2.6, '#e8304a', '#ff8aa0'), gem(144, 126, 2.4, '#2a90e8', '#9ad8ff'),
      path(sparkle(92, 66, 4.4) + sparkle(118, 70, 2.6) + sparkle(64, 114, 2) + sparkle(141, 118, 3.2) + sparkle(105, 62, 1.6) + sparkle(78, 120, 1.2), '#ffffff'),
      specks(R, 30, 50, 30, 150, 110, '#ffe6a0', 0.3, 1),
    ],
  );
}
