// Shared effect shapes for spell pictures (instants, sorceries, enchantments).
import { lin, path, circ, r1, rng, between, smooth, flame, sparkle } from './kit.mjs';
import { taper } from './anatomy.mjs';

export const SIL = '#0b0a0c';
export const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
export const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
export const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
export const hoodOf = (b, peak = 1.3) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.95, hy + u * 1.0], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.4, hy - u * peak, 0], [hx + u * 0.6, hy - u * 0.9], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]); };
export const helmOf = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z`; };

/** A jagged bolt path between two points. */
export const bolt = (x0, y0, x1, y1, seed, n = 7, jag = 6) => { const R = rng(seed); let d = `M${r1(x0)} ${r1(y0)}`; for (let i = 1; i < n; i++) { const t = i / n; d += `L${r1(x0 + (x1 - x0) * t + between(R, -jag, jag))} ${r1(y0 + (y1 - y0) * t + between(R, -jag * 0.4, jag * 0.4))}`; } return d + `L${r1(x1)} ${r1(y1)}`; };
/** A lit bolt with a soft glow; needs a 'glow' blur filter in defs. */
export const zap = (d, w = 1.6, glow = '#8ac8ff', core = '#f4faff') => stroke(d, w * 3, glow, 'opacity=".5" filter="url(#glow)"') + stroke(d, w, core);
/** A straight beam of light from (x0,y0) to (x1,y1), wide at the far end. */
export const beam = (x0, y0, x1, y1, w0, w1, fill, op = 0.75) => { const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n; return path(`M${r1(x0 + nx * w0)} ${r1(y0 + ny * w0)}L${r1(x1 + nx * w1)} ${r1(y1 + ny * w1)}L${r1(x1 - nx * w1)} ${r1(y1 - ny * w1)}L${r1(x0 - nx * w0)} ${r1(y0 - ny * w0)}Z`, fill, `opacity="${op}"`); };
/** A translucent dome of light. */
export const dome = (cx, cy, rx, ry, color) => `<path d="M${r1(cx - rx)} ${r1(cy)}A${r1(rx)} ${r1(ry)} 0 0 1 ${r1(cx + rx)} ${r1(cy)}Z" fill="${color}" fill-opacity=".22" stroke="${color}" stroke-width="1.2"/>` + `<path d="M${r1(cx - rx * 0.7)} ${r1(cy)}A${r1(rx * 0.7)} ${r1(ry * 0.7)} 0 0 1 ${r1(cx + rx * 0.7)} ${r1(cy)}" fill="none" stroke="${color}" stroke-width=".5" stroke-dasharray="2 3"/>`;
/** A rune circle (enchantment glyph). */
export const glyph = (cx, cy, r, color, n = 8) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="none" stroke="${color}" stroke-width="1"/><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 0.78)}" fill="none" stroke="${color}" stroke-width=".5" stroke-dasharray="1.5 2"/>` + Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * r * 0.89, y = cy + Math.sin(a) * r * 0.89; return `<path d="M${r1(x - 1.4)} ${r1(y)}L${r1(x)} ${r1(y - 1.4)}L${r1(x + 1.4)} ${r1(y)}L${r1(x)} ${r1(y + 1.4)}Z" fill="${color}"/>`; }).join('') + `<path d="${Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return `M${r1(cx)} ${r1(cy)}L${r1(cx + Math.cos(a) * r * 0.7)} ${r1(cy + Math.sin(a) * r * 0.7)}`; }).join('')}" stroke="${color}" stroke-width=".4" opacity=".6"/>`;
/** A swirling vortex of n arcs. */
export const vortex = (cx, cy, r, color, n = 5, w = 1.2) => Array.from({ length: n }, (_, i) => { const a0 = (i / n) * Math.PI * 2, rr = r * (0.4 + (i % 3) * 0.2); return `<path d="M${r1(cx + Math.cos(a0) * rr)} ${r1(cy + Math.sin(a0) * rr * 0.6)}A${r1(rr)} ${r1(rr * 0.6)} 0 0 1 ${r1(cx + Math.cos(a0 + 2.2) * rr)} ${r1(cy + Math.sin(a0 + 2.2) * rr * 0.6)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" opacity="${0.5 + (i % 2) * 0.4}"/>`; }).join('');
/** Writhing shadow tendrils rising from a point. */
export const tendrils = (x, y, n, len, seed, w = 4) => { const R = rng(seed); return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.45 + between(R, -0.1, 0.1); const pts = [[x, y, w]]; let px = x, py = y, aa = a; for (let k = 1; k <= 4; k++) { aa += between(R, -0.5, 0.5); px += Math.cos(aa) * len / 4; py += Math.sin(aa) * len / 4; pts.push([px, py, w * (1 - k / 4.4)]); } return taper(pts); }).join(''); };
/** Curling vines from a point. */
export const vines = (x, y, n, len, seed, w = 3) => tendrils(x, y, n, len, seed, w);
/** A wave crest: curling water rising to height h, from x0 to x1 at base y. */
export const wave = (x0, x1, y, h, fill) => path(`M${x0} ${y}C${r1(x0 + (x1 - x0) * 0.3)} ${y} ${r1(x0 + (x1 - x0) * 0.5)} ${r1(y - h)} ${r1(x0 + (x1 - x0) * 0.78)} ${r1(y - h)}C${r1(x1 + 4)} ${r1(y - h)} ${r1(x1 + 2)} ${r1(y - h * 0.6)} ${r1(x0 + (x1 - x0) * 0.86)} ${r1(y - h * 0.55)}C${r1(x0 + (x1 - x0) * 0.92)} ${r1(y - h * 0.4)} ${r1(x1)} ${r1(y - h * 0.2)} ${x1} ${y}Z`, fill);
/** Light rays from a point. */
export const rays = (cx, cy, r0, r1x, n, color, w = 1, op = 0.7) => stroke(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return `M${r1(cx + Math.cos(a) * r0)} ${r1(cy + Math.sin(a) * r0)}L${r1(cx + Math.cos(a) * r1x)} ${r1(cy + Math.sin(a) * r1x)}`; }).join(''), w, color, `opacity="${op}"`);
/** Scattered sparkles. */
export const sparkles = (R, n, x0, y0, x1, y1, color, s = 2) => path(Array.from({ length: n }, () => sparkle(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.5, s))).join(''), color);
/** Soldier silhouettes in a row, for scale. */
export const troop = (R, x0, x1, y, h, fill) => path(Array.from({ length: Math.floor((x1 - x0) / (h * 0.6)) }, (_, i) => { const x = x0 + i * h * 0.6 + between(R, -1, 1), hh = h * between(R, 0.85, 1.05); return `M${r1(x)} ${y}v${r1(-hh * 0.7)}h${r1(hh * 0.32)}v${r1(hh * 0.7)}ZM${r1(x + hh * 0.16)} ${r1(y - hh * 0.82)}a${r1(hh * 0.14)} ${r1(hh * 0.14)} 0 1 0 .01 0ZM${r1(x + hh * 0.42)} ${r1(y - hh * 1.1)}v${r1(hh * 1.1)}`; }).join(''), fill, `stroke="${fill}" stroke-width=".6"`);
export { flame };
