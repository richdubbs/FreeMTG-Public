// Drawing kit for the group pictures. Every picture is 200 x 140.
export const W = 200, H = 140;
export const r1 = (n) => Math.round(n * 10) / 10;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (r, a, b) => a + r() * (b - a);

export function svg(defs, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs.join('')}</defs>${body.join('')}</svg>`;
}
export function lin(id, stops, x2 = 0, y2 = 1) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
}
export function rad(id, stops, cx = 0.5, cy = 0.5, r = 0.5) {
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
}
export const blur = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

export const rect = (fill, op = 1) => `<rect x="-2" y="-2" width="${W + 4}" height="${H + 4}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
export const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const g = (attrs, kids) => `<g ${attrs}>${kids.join('')}</g>`;
export const circ = (cx, cy, r, fill, extra = '') => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fill}" ${extra}/>`;

/** A silhouette with a rim of light: a soft glow stroke, a thin bright edge, then the dark body. */
export function lit(d, body, rim, w = 1.6, extra = '') {
  return `<path d="${d}" fill="none" stroke="${rim}" stroke-width="${w * 2.6}" stroke-opacity=".18" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${rim}" stroke-width="${w}" stroke-opacity=".8" stroke-linejoin="round"/><path d="${d}" fill="${body}" ${extra}/>`;
}

/** Glowing eyes. */
export function eyes(pts, color, r = 1.2) {
  return pts.map(([x, y]) => `${circ(x, y, r * 3, color, 'opacity=".25"')}${circ(x, y, r, color)}${circ(x, y, r * 0.4, '#fff')}`).join('');
}

/** A wavy ridge: the area below a smooth line at height y. */
export function ridge(R, y, amp, n, fill, extra = '') {
  const seg = (W + 20) / n;
  let d = `M-10 ${r1(y + between(R, -amp, amp))}`;
  for (let i = 1; i <= n; i++) {
    const x = -10 + seg * i;
    d += `Q${r1(x - seg / 2)} ${r1(y + between(R, -amp * 1.8, amp * 1.8))} ${r1(x)} ${r1(y + between(R, -amp, amp))}`;
  }
  return path(`${d}L${W + 10} ${H + 4}L-10 ${H + 4}Z`, fill, extra);
}

/** Jagged peaks along a base line. */
export function peaks(R, base, hMin, hMax, n, fill, extra = '') {
  const seg = (W + 20) / n;
  let d = `M-10 ${H + 4}L-10 ${base}`;
  for (let i = 0; i < n; i++) {
    const px = -10 + seg * (i + 0.5) + between(R, -seg * 0.2, seg * 0.2);
    const py = base - between(R, hMin, hMax);
    d += `L${r1(px - seg * 0.12)} ${r1(py + (base - py) * 0.25)}L${r1(px)} ${r1(py)}L${r1(px + seg * 0.18)} ${r1(py + (base - py) * 0.35)}L${r1(-10 + seg * (i + 1))} ${r1(base + between(R, -3, 3))}`;
  }
  return path(`${d}L${W + 10} ${H + 4}Z`, fill, extra);
}

/** A conifer silhouette standing at (x, y) of height h. */
export function pine(x, y, h, fill) {
  const w = h * 0.36;
  let d = `M${r1(x)} ${r1(y - h)}`;
  const tiers = 4;
  for (let i = 1; i <= tiers; i++) {
    const ty = y - h + (h * 0.85 * i) / tiers;
    const tw = (w * i) / tiers;
    d += `L${r1(x + tw)} ${r1(ty)}L${r1(x + tw * 0.45)} ${r1(ty - h * 0.06)}`;
  }
  d += `L${r1(x + w * 0.1)} ${r1(y - h * 0.15)}L${r1(x + w * 0.1)} ${r1(y)}L${r1(x - w * 0.1)} ${r1(y)}L${r1(x - w * 0.1)} ${r1(y - h * 0.15)}`;
  for (let i = tiers; i >= 1; i--) {
    const ty = y - h + (h * 0.85 * i) / tiers;
    const tw = (w * i) / tiers;
    d += `L${r1(x - tw * 0.45)} ${r1(ty - h * 0.06)}L${r1(x - tw)} ${r1(ty)}`;
  }
  return path(d + 'Z', fill);
}

/** A broad tree: trunk plus a crown of blobs. */
export function oak(R, x, y, h, fill) {
  const tw = h * 0.07;
  let d = `M${r1(x - tw)} ${r1(y)}L${r1(x - tw * 0.6)} ${r1(y - h * 0.55)}L${r1(x + tw * 0.6)} ${r1(y - h * 0.55)}L${r1(x + tw)} ${r1(y)}Z`;
  const cy = y - h * 0.68;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    d += blobPath(x + Math.cos(a) * h * 0.2, cy + Math.sin(a) * h * 0.13, h * between(R, 0.16, 0.22));
  }
  d += blobPath(x, cy - h * 0.05, h * 0.24);
  return path(d, fill);
}
export function blobPath(cx, cy, r) {
  return `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
}

/** A fern frond from (x, y), curving, length L, starting angle a (radians), bend per step. */
export function fern(x, y, L, a, bend, fill, n = 12) {
  let px = x, py = y, ang = a;
  const step = L / n;
  let stem = `M${r1(px)} ${r1(py)}`;
  let leaves = '';
  for (let i = 0; i < n; i++) {
    const nx = px + Math.cos(ang) * step, ny = py + Math.sin(ang) * step;
    stem += `L${r1(nx)} ${r1(ny)}`;
    const ll = step * 2.4 * (1 - i / n) + 1;
    for (const s of [-1, 1]) {
      const la = ang + s * 1.1;
      const ex = nx + Math.cos(la) * ll, ey = ny + Math.sin(la) * ll;
      const mx = (nx + ex) / 2, my = (ny + ey) / 2, k = ll * 0.25;
      leaves += `M${r1(nx)} ${r1(ny)}Q${r1(mx - Math.sin(la) * k)} ${r1(my + Math.cos(la) * k)} ${r1(ex)} ${r1(ey)}Q${r1(mx + Math.sin(la) * k)} ${r1(my - Math.cos(la) * k)} ${r1(nx)} ${r1(ny)}Z`;
    }
    px = nx; py = ny; ang += bend;
  }
  return `<path d="${stem}" stroke="${fill}" stroke-width="1" fill="none"/>${path(leaves, fill)}`;
}

/** Grass blades along y. */
export function grass(R, y0, y1, count, fill, hMin = 4, hMax = 10) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = between(R, -6, W + 6), y = between(R, y0, y1), h = between(R, hMin, hMax), lean = between(R, -3, 3), w = between(R, 0.8, 1.6);
    d += `M${r1(x - w)} ${r1(y)}Q${r1(x + lean * 0.3)} ${r1(y - h * 0.6)} ${r1(x + lean)} ${r1(y - h)}Q${r1(x + lean * 0.3 + w * 0.6)} ${r1(y - h * 0.5)} ${r1(x + w)} ${r1(y)}Z`;
  }
  return path(d, fill);
}

/** Small glowing specks (fireflies, embers, spores, stars). */
export function specks(R, n, x0, y0, x1, y1, color, rMin = 0.3, rMax = 1.1, op = 0.9) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const r = between(R, rMin, rMax);
    s += circ(between(R, x0, x1), between(R, y0, y1), r, color, `opacity="${r1(between(R, op * 0.4, op))}"`);
  }
  return s;
}

/** Light shafts falling from the top. */
export function shafts(xs, fillId, slant = -30) {
  return xs.map(([x, w]) => path(`M${x} -2h${w}l${slant} ${H + 4}h${-w * 1.6}Z`, `url(#${fillId})`)).join('');
}

/** Flame tongue standing on base. */
export function flame(cx, base, w, h, lean) {
  const L = cx - w / 2, R = cx + w / 2;
  return `M${r1(L)} ${r1(base)}C${r1(L - 1)} ${r1(base - h * 0.4)} ${r1(cx - w * 0.15 + lean * 0.4)} ${r1(base - h * 0.62)} ${r1(cx + lean)} ${r1(base - h)}C${r1(cx + w * 0.2 + lean * 0.5)} ${r1(base - h * 0.55)} ${r1(R + 1)} ${r1(base - h * 0.35)} ${r1(R)} ${r1(base)}Z`;
}

/** A four-point sparkle. */
export function sparkle(x, y, s) {
  const q = s * 0.14;
  return `M${r1(x)} ${r1(y - s)}Q${r1(x + q)} ${r1(y - q)} ${r1(x + s)} ${r1(y)}Q${r1(x + q)} ${r1(y + q)} ${r1(x)} ${r1(y + s)}Q${r1(x - q)} ${r1(y + q)} ${r1(x - s)} ${r1(y)}Q${r1(x - q)} ${r1(y - q)} ${r1(x)} ${r1(y - s)}Z`;
}

/** Mirror a list of [x,y] points around x = cx and join into a closed path. */
export function sym(cx, pts) {
  const right = pts.map(([x, y]) => `${r1(x)} ${r1(y)}`);
  const left = [...pts].reverse().map(([x, y]) => `${r1(2 * cx - x)} ${r1(y)}`);
  return `M${right.join('L')}L${left.join('L')}Z`;
}

/**
 * A smooth closed (or open) outline through points. A point [x, y, 0] is a sharp corner (claws, ear tips, horns); [x, y] is smooth.
 * Optional offset/scale/mirror: opts {dx, dy, s, flip}.
 */
export function smooth(pts, closed = true, o = {}) {
  const s = o.s ?? 1, dx = o.dx ?? 0, dy = o.dy ?? 0, fx = o.flip ? -1 : 1, cx = o.cx ?? 100;
  const P = pts.map(([x, y, t = 1]) => [cx + (x - cx) * s * fx + dx, y * s + dy - (o.s ? (s - 1) * (o.base ?? 0) : 0), t]);
  const n = P.length;
  const at = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r1(P[0][0])} ${r1(P[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const t1 = p1[2], t2 = p2[2];
    const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * t1, p1[1] + ((p2[1] - p0[1]) / 6) * t1];
    const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * t2, p2[1] - ((p3[1] - p1[1]) / 6) * t2];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

/** A rim-light filter: a bright edge offset toward the light, a soft glow, then the shape. */
/** Silhouette style: every figure drawn through rimFilter becomes a dark shape with a glowing rim of light. */
export const SILHOUETTE = true;
export const SIL_FILL = '#0b0a0c';

export function rimFilter(id, color, dx = -0.7, dy = -0.7, glow = 2.4, op = 0.9) {
  const n = Math.hypot(dx, dy) || 1, lx = dx / n, ly = dy / n;
  const body = SILHOUETTE
    ? `<feFlood flood-color="${SIL_FILL}"/><feComposite in2="SourceAlpha" operator="in" result="dark"/><feFlood flood-color="${color}" flood-opacity=".07"/><feComposite in2="SourceAlpha" operator="in" result="tint"/>`
    : '';
  return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">` + body +
    `<feMorphology in="SourceAlpha" operator="dilate" radius=".75" result="dl"/><feOffset in="dl" dx="${r1(lx * 0.35)}" dy="${r1(ly * 0.35)}" result="dlo"/><feComposite in="dlo" in2="SourceAlpha" operator="out" result="edge"/>` +
    `<feFlood flood-color="${color}" flood-opacity=".9"/><feComposite in2="edge" operator="in" result="rim"/><feGaussianBlur in="rim" stdDeviation="1.6" result="halo"/>` +
    `<feOffset in="SourceAlpha" dx="${r1(-lx * 1.1)}" dy="${r1(-ly * 1.1)}" result="s1"/><feComposite in="SourceAlpha" in2="s1" operator="out" result="e1"/><feFlood flood-color="${color}" flood-opacity=".55"/><feComposite in2="e1" operator="in" result="inner"/>` +
    `<feMerge><feMergeNode in="halo"/><feMergeNode in="${SILHOUETTE ? 'dark' : 'SourceGraphic'}"/>${SILHOUETTE ? '<feMergeNode in="tint"/>' : ''}<feMergeNode in="rim"/></feMerge></filter>`;
}

/** A soft dark shadow on the ground under a figure. */
export const shadow = (cx, y, w, op = 0.45) => `<ellipse cx="${r1(cx)}" cy="${r1(y)}" rx="${r1(w / 2)}" ry="${r1(w / 12)}" fill="#000" opacity="${op}"/>`;

/** A round moon or sun with a halo, in user space (never squashed). */
export function moon(cx, cy, r, color, halo = 3) {
  const id = `m${Math.round(cx)}_${Math.round(cy)}`;
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r1(r * (1 + halo * 0.9))}"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset="${r1(1 / (1 + halo * 0.9))}" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r1(r * (1 + halo * 0.9))}" fill="url(#${id})"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
}

/** An almond eye with a dark pupil and a glow, looking right (flip with dir = -1). */
export function eye(x, y, s, color, dir = 1) {
  return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * 1.8)}" fill="${color}" opacity=".18"/><path d="M${r1(x - s * dir)} ${r1(y)}Q${r1(x)} ${r1(y - s * 0.75)} ${r1(x + s * dir)} ${r1(y - s * 0.1)}Q${r1(x)} ${r1(y + s * 0.6)} ${r1(x - s * dir)} ${r1(y)}Z" fill="${color}"/><circle cx="${r1(x + s * 0.25 * dir)}" cy="${r1(y - s * 0.1)}" r="${r1(s * 0.28)}" fill="#000"/>`;
}

/** A vertical color ramp in picture space (light top to dark bottom), for skin, fur and hide. */
export const ramp = (id, y0, y1, c) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">${c.map((col, i) => `<stop offset="${r1(i / (c.length - 1))}" stop-color="${col}"/>`).join('')}</linearGradient>`;

/** A shadowed brow band with two small glinting eyes: for faces seen from the front. */
export function browEyes(x, y, u, glint, brow = '#000') {
  return `<path d="M${r1(x - u * 0.62)} ${r1(y - u * 0.2)}Q${r1(x)} ${r1(y - u * 0.05)} ${r1(x + u * 0.62)} ${r1(y - u * 0.2)}L${r1(x + u * 0.6)} ${r1(y + u * 0.12)}Q${r1(x)} ${r1(y + u * 0.22)} ${r1(x - u * 0.6)} ${r1(y + u * 0.12)}Z" fill="${brow}" opacity=".75"/>` +
    `<path d="M${r1(x - u * 0.46)} ${r1(y + u * 0.02)}L${r1(x - u * 0.16)} ${r1(y + u * 0.08)}L${r1(x - u * 0.44)} ${r1(y + u * 0.12)}ZM${r1(x + u * 0.46)} ${r1(y + u * 0.02)}L${r1(x + u * 0.16)} ${r1(y + u * 0.08)}L${r1(x + u * 0.44)} ${r1(y + u * 0.12)}Z" fill="${glint}"/>` +
    `<path d="M${r1(x - u * 0.68)} ${r1(y - u * 0.24)}L${r1(x - u * 0.1)} ${r1(y - u * 0.04)}M${r1(x + u * 0.68)} ${r1(y - u * 0.24)}L${r1(x + u * 0.1)} ${r1(y - u * 0.04)}" stroke="${brow}" stroke-width="${r1(u * 0.16)}" stroke-linecap="round"/>`;
}

/** A fist closed around a shaft running at `deg` degrees through (x, y): fingers wrap across the shaft, a thumb over the top. */
export function grip(x, y, deg, s, fill, line = '#000') {
  const f = [-1.5, -0.5, 0.5, 1.5].map((k) => `<rect x="${r1(-s * 0.55)}" y="${r1(k * s * 0.24 - s * 0.13)}" width="${r1(s * 1.1)}" height="${r1(s * 0.27)}" rx="${r1(s * 0.13)}" fill="${fill}" stroke="${line}" stroke-width=".35" stroke-opacity=".5"/>`).join('');
  const thumb = `<path d="M${r1(-s * 0.5)} ${r1(-s * 0.5)}q${r1(s * 0.5)} ${r1(-s * 0.2)} ${r1(s * 0.75)} ${r1(s * 0.15)}l${r1(-s * 0.1)} ${r1(s * 0.2)}q${r1(-s * 0.4)} ${r1(-s * 0.15)} ${r1(-s * 0.65)} ${r1(-s * 0.05)}Z" fill="${fill}" stroke="${line}" stroke-width=".35" stroke-opacity=".5"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg + 90)})"><rect x="${r1(-s * 0.62)}" y="${r1(-s * 0.55)}" width="${r1(s * 0.5)}" height="${r1(s * 1.1)}" rx="${r1(s * 0.2)}" fill="${fill}"/>${f}${thumb}</g>`;
}

/** An open hand with four fingers and a thumb, fingers pointing along `deg`. */
export function openHand(x, y, deg, s, fill) {
  const fingers = [-0.36, -0.12, 0.12, 0.36].map((k, i) => `<rect x="${r1(s * 0.3)}" y="${r1(k * s - s * 0.1)}" width="${r1(s * (0.62 - Math.abs(k) * 0.4))}" height="${r1(s * 0.2)}" rx="${r1(s * 0.1)}" fill="${fill}"/>`).join('');
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)})"><ellipse cx="0" cy="0" rx="${r1(s * 0.45)}" ry="${r1(s * 0.45)}" fill="${fill}"/>${fingers}<path d="M0 ${r1(s * 0.3)}l${r1(s * 0.45)} ${r1(s * 0.35)}l${r1(s * 0.1)} ${r1(-s * 0.15)}l${r1(-s * 0.35)} ${r1(-s * 0.4)}Z" fill="${fill}"/></g>`;
}

/** Fill each subpath as its own shape, so overlapping parts never cut holes in each other. */
export const solid = (d, fill = SIL_FILL) => d.split(/(?=M)/).filter(Boolean).map((p) => `<path d="${p}" fill="${fill}"/>`).join('');
