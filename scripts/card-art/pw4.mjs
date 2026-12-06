// Planeswalkers, part 4: blue-green, blue-red, white-black and white-green heroes who walk between worlds, one champion per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, sparkle, solid, blobPath, moon } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames, horns, batWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, glyph, vortex, wave, rays, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsUG = (stops, extra) => base(stops ?? [[0, '#0a2a3e'], [0.55, '#1e6a70'], [1, '#9ad8a0']], '#d4ffe8', extra);
const defsUR = (stops, extra) => base(stops ?? [[0, '#0a1440'], [0.5, '#3a3a8a'], [1, '#e8743a']], '#ffe4cc', extra);
const defsWB = (stops, extra) => base(stops ?? [[0, '#14061e'], [0.5, '#4a2252'], [0.8, '#b0785a'], [1, '#ffe2a0']], '#ffe8c8', extra);
const defsWG = (stops, extra) => base(stops ?? [[0, '#16301e'], [0.5, '#5a8a4a'], [1, '#ffe8a8']], '#fff4c8', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/* ------------------------------------------------------------------ hero parts */

const hero = (x, gy, h, o = {}) => biped({ x, ground: gy, h, build: 1, stance: 0.8, ...o });
/** A small cowl hugging the head. */
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
/** A cape hanging from the shoulders and sweeping out toward dir. */
const cape = (b, dir = -1, spread = 1, lift = 0) => {
  const u = b.unit, x = b.head[0], s = b.shoulderY + u * 0.1, gy = b.ground, m = (s + gy) / 2;
  const out = (k) => dir * spread * u * k;
  return smooth([[x - u * 0.9, s], [x - u * 1.3 + Math.min(0, out(1.2)), m - lift * u * 0.5], [x - u * 1.4 + Math.min(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + out(1.2), gy - lift * u * 1.4], [x + u * 1.4 + Math.max(0, out(2.6)), gy - u * 0.3 - lift * u * 1.6, 0], [x + u * 1.3 + Math.max(0, out(1.2)), m - lift * u * 0.5], [x + u * 0.9, s]]);
};
/** A short cloak that stops at the knees and flares toward dir. */
const shortCloak = (b, dir = -1, flare = 1) => { const u = b.unit, x = b.head[0], s = b.shoulderY + u * 0.1, k = b.hipY + u * 1.2; return smooth([[x - u * 0.9, s], [x + dir * u * 1.6 * flare - u * 0.4, k - u * 0.6], [x + dir * u * 3.0 * flare, k + u * 0.2, 0], [x + dir * u * 1.6 * flare, k - u * 0.2], [x + dir * u * 2.0 * flare, k + u * 0.8, 0], [x, k - u * 0.6], [x + u * 0.9, s]]); };
const hair = (b, dir = -1, len = 2, k = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.45, hy - u * 0.1], [hx - u * 0.2, hy - u * 0.6], [hx + u * 0.3, hy - u * 0.58], [hx + u * 0.5, hy - u * 0.1], [hx + u * 0.45 + dir * u * 0.3 * k, hy + u * len * 0.6], [hx + dir * u * 1.4 * k, hy + u * len, 0], [hx + dir * u * 0.9 * k, hy + u * len * 0.5], [hx - u * 0.5, hy + u * 0.5]]); };
const beard = (b, len = 1.6) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.42, hy + u * 0.05], [hx - u * 0.38, hy + u * len * 0.6], [hx, hy + u * len, 0], [hx + u * 0.38, hy + u * len * 0.6], [hx + u * 0.42, hy + u * 0.05]]); };
const mitre = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.46)} ${r1(hy - u * 0.15)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 1.1)} ${r1(hx)} ${r1(hy - u * 1.75)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.46)} ${r1(hy - u * 0.15)}Z`; };
const wizHat = (b, lean = 1) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 1.5)} ${r1(hy - u * 0.25)}Q${r1(hx)} ${r1(hy - u * 0.75)} ${r1(hx + u * 1.5)} ${r1(hy - u * 0.25)}Q${r1(hx)} ${r1(hy - u * 0.05)} ${r1(hx - u * 1.5)} ${r1(hy - u * 0.25)}Z` + `M${r1(hx - u * 0.55)} ${r1(hy - u * 0.4)}Q${r1(hx - u * 0.3)} ${r1(hy - u * 1.6)} ${r1(hx + lean * u * 1.2)} ${r1(hy - u * 2.5)}Q${r1(hx + u * 0.3)} ${r1(hy - u * 1.4)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.4)}Z`; };
const goggleCap = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.48)} ${r1(hy - u * 0.05)}Q${r1(hx - u * 0.45)} ${r1(hy - u * 0.75)} ${r1(hx)} ${r1(hy - u * 0.72)}Q${r1(hx + u * 0.45)} ${r1(hy - u * 0.75)} ${r1(hx + u * 0.48)} ${r1(hy - u * 0.2)}L${r1(hx + u * 1.0)} ${r1(hy - u * 0.05)}L${r1(hx + u * 0.45)} ${r1(hy + u * 0.02)}Z`; };
/** Fins flaring from both sides of the head and a crest over the top. */
const finCrest = (b) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => `M${r1(hx + d * u * 0.35)} ${r1(hy - u * 0.15)}L${r1(hx + d * u * 1.15)} ${r1(hy - u * 0.7)}L${r1(hx + d * u * 0.95)} ${r1(hy - u * 0.15)}L${r1(hx + d * u * 1.2)} ${r1(hy + u * 0.25)}L${r1(hx + d * u * 0.35)} ${r1(hy + u * 0.25)}Z`).join('') + `M${r1(hx - u * 0.35)} ${r1(hy - u * 0.35)}Q${r1(hx - u * 0.3)} ${r1(hy - u * 1.5)} ${r1(hx + u * 0.6)} ${r1(hy - u * 1.35)}Q${r1(hx + u * 0.35)} ${r1(hy - u * 0.8)} ${r1(hx + u * 0.4)} ${r1(hy - u * 0.3)}Z`; };
/** A fan of spines standing up behind the head like a frill. */
const frill = (b) => { const u = b.unit, [hx, hy] = b.head; let d = ''; for (let i = 0; i < 7; i++) { const a = Math.PI * (1.12 + i * 0.127), L = 1.35 + (i % 2) * 0.35; d += `M${r1(hx + Math.cos(a - 0.16) * u * 0.45)} ${r1(hy + Math.sin(a - 0.16) * u * 0.45)}L${r1(hx + Math.cos(a) * u * L)} ${r1(hy + Math.sin(a) * u * L)}L${r1(hx + Math.cos(a + 0.16) * u * 0.45)} ${r1(hy + Math.sin(a + 0.16) * u * 0.45)}Z`; } return d; };
/** Branching coral standing up from the head as a crown. */
const coralCrown = (b) => { const u = b.unit, [hx, hy] = b.head; return [[-0.35, -18, 1.5], [0, 0, 1.9], [0.35, 18, 1.5]].map(([dx, a, L]) => { const x0 = hx + dx * u, y0 = hy - u * 0.4, t = (a * Math.PI) / 180, x1 = x0 + Math.sin(t) * u * L, y1 = y0 - Math.cos(t) * u * L, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; return `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}M${r1(mx)} ${r1(my)}l${r1(-u * 0.4)} ${r1(-u * 0.45)}M${r1(mx + (x1 - mx) * 0.4)} ${r1(my + (y1 - my) * 0.4)}l${r1(u * 0.4)} ${r1(-u * 0.4)}`; }).join(''); };
/** A tall flat-crowned pilgrim hat with a broad brim. */
const pilgrimHat = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 1.3)} ${r1(hy - u * 0.25)}Q${r1(hx)} ${r1(hy - u * 0.55)} ${r1(hx + u * 1.3)} ${r1(hy - u * 0.25)}L${r1(hx + u * 1.2)} ${r1(hy - u * 0.05)}Q${r1(hx)} ${r1(hy - u * 0.3)} ${r1(hx - u * 1.2)} ${r1(hy - u * 0.05)}Z` + `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.35)}L${r1(hx - u * 0.42)} ${r1(hy - u * 1.45)}L${r1(hx + u * 0.42)} ${r1(hy - u * 1.45)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.35)}Z`; };
/** A wide cavalier hat with a long plume sweeping back. */
const cavalier = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 1.2)} ${r1(hy - u * 0.15)}Q${r1(hx - u * 0.2)} ${r1(hy - u * 0.65)} ${r1(hx + u * 1.3)} ${r1(hy - u * 0.5)}Q${r1(hx)} ${r1(hy - u * 0.1)} ${r1(hx - u * 1.2)} ${r1(hy - u * 0.15)}Z` + `M${r1(hx - u * 0.45)} ${r1(hy - u * 0.35)}Q${r1(hx - u * 0.3)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.2)} ${r1(hy - u * 1.05)}Q${r1(hx + u * 0.5)} ${r1(hy - u * 0.95)} ${r1(hx + u * 0.5)} ${r1(hy - u * 0.45)}Z` + taper([[hx + u * 0.1, hy - u * 1.0, u * 0.3], [hx - u * 0.8, hy - u * 1.4, u * 0.45], [hx - u * 1.7, hy - u * 1.2, u * 0.35], [hx - u * 2.3, hy - u * 0.5, u * 0.1]]); };
/** Spiky hair swept up and back like flames. */
const flameHair = (b, dir = -1) => { const u = b.unit, [hx, hy] = b.head; let d = `M${r1(hx + u * 0.48)} ${r1(hy - u * 0.05)}`; [[0.45, -0.95], [0.25, -0.6], [0.05, -1.55], [-0.15, -0.65], [-0.5, -1.4], [-0.45, -0.55], [-1.05, -0.95], [-0.55, -0.2], [-1.1, 0.1], [-0.45, 0.3]].forEach(([dx, dy]) => { d += `L${r1(hx - dir * dx * u * -1)} ${r1(hy + dy * u)}`; }); return d + 'Z'; };
/** A slim tiara and a tall flared collar rising behind the head. */
const collarTiara = (b) => { const u = b.unit, [hx, hy] = b.head, s = b.shoulderY; return [-1, 1].map((d) => `M${r1(hx + d * u * 0.35)} ${r1(s + u * 0.1)}Q${r1(hx + d * u * 1.0)} ${r1(hy + u * 0.4)} ${r1(hx + d * u * 1.35)} ${r1(hy - u * 0.9)}Q${r1(hx + d * u * 1.2)} ${r1(s - u * 0.1)} ${r1(hx + d * u * 1.05)} ${r1(s + u * 0.3)}Z`).join('') + `M${r1(hx - u * 0.45)} ${r1(hy - u * 0.45)}L${r1(hx - u * 0.3)} ${r1(hy - u * 0.85)}L${r1(hx - u * 0.15)} ${r1(hy - u * 0.6)}L${r1(hx)} ${r1(hy - u * 1.05)}L${r1(hx + u * 0.15)} ${r1(hy - u * 0.6)}L${r1(hx + u * 0.3)} ${r1(hy - u * 0.85)}L${r1(hx + u * 0.45)} ${r1(hy - u * 0.45)}Z` + hair(b, 1, 1.0, 0.6); };
/** A flat-topped great helm. */
const greatHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.58)} ${r1(hy + u * 0.65)}V${r1(hy - u * 0.5)}Q${r1(hx)} ${r1(hy - u * 0.8)} ${r1(hx + u * 0.58)} ${r1(hy - u * 0.5)}V${r1(hy + u * 0.65)}Z`; };
/** Pointed elf ears and a crown of upright leaves. */
const leafCrown = (b) => { const u = b.unit, [hx, hy] = b.head; let d = [-1, 1].map((s) => `M${r1(hx + s * u * 0.35)} ${r1(hy - u * 0.1)}L${r1(hx + s * u * 0.95)} ${r1(hy - u * 0.55)}L${r1(hx + s * u * 0.4)} ${r1(hy + u * 0.2)}Z`).join(''); d += `M${r1(hx - u * 0.5)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.62)} ${r1(hx + u * 0.5)} ${r1(hy - u * 0.3)}L${r1(hx + u * 0.48)} ${r1(hy - u * 0.15)}Q${r1(hx)} ${r1(hy - u * 0.45)} ${r1(hx - u * 0.48)} ${r1(hy - u * 0.15)}Z`; [-50, -25, 0, 25, 50].forEach((a, i) => { const L = i === 2 ? 1.25 : i % 2 ? 1.0 : 0.8; d += `<path d="M0 0Q${r1(u * 0.25)} ${r1(-u * L * 0.5)} 0 ${r1(-u * L)}Q${r1(-u * 0.25)} ${r1(-u * L * 0.5)} 0 0Z" transform="translate(${r1(hx + Math.sin((a * Math.PI) / 180) * u * 0.45)} ${r1(hy - u * 0.45)}) rotate(${a})"/>`; }); return d; };
/** Long hair made of leaves streaming out toward dir. */
const leafHair = (b, dir = -1) => { const u = b.unit, [hx, hy] = b.head; let d = hair(b, dir, 2.4, 1.2); const lf = (x, y, a, L) => `<path d="M0 0Q${r1(u * 0.28)} ${r1(-u * L * 0.5)} 0 ${r1(-u * L)}Q${r1(-u * 0.28)} ${r1(-u * L * 0.5)} 0 0Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})"/>`; let e = ''; [[25, 0.75], [0, 0.85], [-25, 0.95], [-50, 1.0], [-75, 1.05], [-100, 1.0], [-125, 0.95]].forEach(([a, L]) => { const t = (a * Math.PI) / 180, x = hx - dir * Math.sin(t) * u * 0.3, y = hy - u * 0.1 - Math.cos(t) * u * 0.35; e += lf(x, y, -dir * (a - 12), L); }); [[0.7, 0.9, -140], [1.0, 1.5, -150], [0.9, 2.1, -165]].forEach(([dx, dy, a]) => { e += lf(hx + dir * dx * u, hy + dy * u, dir < 0 ? a : -a, 0.9); }); return d + e; };
/** Branching antlers growing like young trees from a narrow circlet. */
const antlers = (b) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => `M${r1(hx + d * u * 0.25)} ${r1(hy - u * 0.45)}C${r1(hx + d * u * 0.5)} ${r1(hy - u * 1.2)} ${r1(hx + d * u * 1.1)} ${r1(hy - u * 1.5)} ${r1(hx + d * u * 1.3)} ${r1(hy - u * 2.3)}M${r1(hx + d * u * 0.55)} ${r1(hy - u * 1.15)}l${r1(d * u * 0.75)} ${r1(-u * 0.1)}M${r1(hx + d * u * 0.95)} ${r1(hy - u * 1.6)}l${r1(-d * u * 0.15)} ${r1(-u * 0.7)}M${r1(hx + d * u * 1.2)} ${r1(hy - u * 2.0)}l${r1(d * u * 0.5)} ${r1(-u * 0.25)}`).join(''); };
/** A narrow headband with a ponytail streaming back toward dir. */
const ponytail = (b, dir = -1) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.47)} ${r1(hy - u * 0.15)}Q${r1(hx)} ${r1(hy - u * 0.85)} ${r1(hx + u * 0.47)} ${r1(hy - u * 0.15)}L${r1(hx + u * 0.4)} ${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 0.95)} ${r1(hx - u * 0.4)} ${r1(hy - u * 0.4)}Z` + taper([[hx + dir * u * 0.3, hy - u * 0.4, u * 0.45], [hx + dir * u * 1.2, hy - u * 0.3, u * 0.4], [hx + dir * u * 2.0, hy + u * 0.1, u * 0.25], [hx + dir * u * 2.6, hy - u * 0.1, u * 0.06]]); };
/** A rounded flier's cap with a long scarf whipping back toward dir. */
const flierScarf = (b, dir = -1) => { const u = b.unit, [hx, hy] = b.head, s = b.shoulderY; return `M${r1(hx - u * 0.5)} ${r1(hy + u * 0.1)}V${r1(hy - u * 0.2)}Q${r1(hx)} ${r1(hy - u * 0.95)} ${r1(hx + u * 0.5)} ${r1(hy - u * 0.2)}V${r1(hy + u * 0.1)}Z` + taper([[hx, s - u * 0.15, u * 0.7], [hx + dir * u * 1.4, s - u * 0.4, u * 0.5], [hx + dir * u * 2.6, s - u * 0.1, u * 0.45], [hx + dir * u * 3.6, s - u * 0.6, u * 0.3], [hx + dir * u * 4.4, s - u * 0.2, u * 0.08]]); };
/** A straight shaft through point p at angle deg (toward the top end), reaching `up` beyond and `down` behind. */
/** A path string that may carry extra <path> elements after it, filled as one silhouette group. */
const mixed = (d) => `<g fill="${SIL}">${d.replace(/^([^<]*)/, '<path d="$1"/>')}</g>`;
const shaft = (p, deg, up, down) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { d: `M${r1(p[0] - c * down)} ${r1(p[1] - s * down)}L${r1(p[0] + c * up)} ${r1(p[1] + s * up)}`, top: [p[0] + c * up, p[1] + s * up], low: [p[0] - c * down, p[1] - s * down] }; };
const isle = (x, y, w, fill) => path(`M${r1(x - w / 2)} ${r1(y)}Q${r1(x)} ${r1(y - w * 0.12)} ${r1(x + w / 2)} ${r1(y)}L${r1(x + w * 0.2)} ${r1(y + w * 0.25)}L${r1(x)} ${r1(y + w * 0.5)}L${r1(x - w * 0.22)} ${r1(y + w * 0.22)}Z`, fill);
const leaf = (x, y, s, a, c, extra = '') => `<path d="M0 0Q${r1(s * 0.5)} ${r1(-s * 0.4)} ${s} 0Q${r1(s * 0.5)} ${r1(s * 0.4)} 0 0Z" fill="${c}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})" ${extra}/>`;
const leaves = (R, n, x0, y0, x1, y1, c, s = 4) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, 360), c, 'opacity=".85"')).join('');
const orb = (id, x, y, r, c, core = '#ffffff') => pool(id, x, y, r * 3, c, 0.9) + circ(x, y, r, c) + circ(x, y, r * 0.5, core);
const fireball = (x, y, r) => circ(x, y, r * 2.2, '#ff7a2a', 'opacity=".45" filter="url(#glow)"') + circ(x, y, r, 'url(#fire)') + circ(x, y, r * 0.45, '#fff6c4');
const fish = (x, y, s, dir = 1, fill = SIL) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s * dir} ${s})"><path d="M8 0Q2 -5 -6 -3L-11 -7L-10 0L-11 7L-6 3Q2 5 8 0Z" fill="${fill}"/><path d="M0 -4L-3 -8L-4 -3ZM0 4L-3 7L-4 3Z" fill="${fill}"/></g>`;
const gearD = (cx, cy, r, n) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.8; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + `ZM${r1(cx + r * 0.35)} ${r1(cy)}a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(-r * 0.7)} 0a${r1(r * 0.35)} ${r1(r * 0.35)} 0 1 0 ${r1(r * 0.7)} 0Z`; };
/** A tiny soldier with a helmet, a shield and a spear, for scale. */
const soldier = (x, gy, h) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.5, armL: [0.3, 1.0, 0.7, 1.6], armR: [0.4, 0.4, 0.7, -0.4] }); const u = b.unit; return fig(b) + path(helmOf(b), SIL) + stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1] + u * 1.6)}V${r1(b.hands.R[1] - u * 2.6)}`, Math.max(0.5, u * 0.18)) + circ(b.hands.L[0] - u * 0.2, b.hands.L[1] - u * 0.3, u * 0.75, SIL); };
const ship = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24M-10 0V-16" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1ZM-9 -15Q-2 -10 -2 -3H-9Z" fill="${fill}"/></g>`;
const glowGlyph = (x, y, r, c, n = 8, op = 0.7) => `<g filter="url(#glow)" opacity="${op}">${glyph(x, y, r, c, n)}</g>${glyph(x, y, r, c, n)}`;
const helix = (x0, y0, x1, y1, amp, turns, c1, c2) => {
  const N = 40, pts = (ph) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N, s = Math.sin(t * turns * Math.PI * 2 + ph) * amp * (0.4 + t * 0.6); return [x0 + (x1 - x0) * t + s, y0 + (y1 - y0) * t]; });
  const a = pts(0), bb = pts(Math.PI), dd = (p) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join('');
  const rungs = a.filter((_, i) => i % 4 === 2).map(([x, y], j) => `M${r1(x)} ${r1(y)}L${r1(bb[j * 4 + 2][0])} ${r1(bb[j * 4 + 2][1])}`).join('');
  return stroke(dd(a), 3, c1, 'opacity=".5" filter="url(#glow)"') + stroke(dd(bb), 3, c2, 'opacity=".5" filter="url(#glow)"') + stroke(rungs, 0.6, '#e8fff4', 'opacity=".7"') + stroke(dd(a), 1.2, c1) + stroke(dd(bb), 1.2, c2);
};
const bat = (x, y, s) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})"><path d="M0 -2Q-4 -6 -10 -5Q-8 -2 -12 1Q-6 0 -4 3Q-2 1 0 3Q2 1 4 3Q6 0 12 1Q8 -2 10 -5Q4 -6 0 -2Z" fill="${SIL}"/><path d="M-1 -2L-1.5 -4.5L0 -3L1.5 -4.5L1 -2Z" fill="${SIL}"/></g>`;
const grave = (x, y, w, h, fill) => path(`M${x - w / 2} ${y}V${y - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}Z`, fill);
const crossStone = (x, y, s, fill) => path(`M${x - 1 * s} ${y}V${y - 7 * s}H${x - 3.5 * s}V${y - 9 * s}H${x - 1 * s}V${y - 12 * s}H${x + 1 * s}V${y - 9 * s}H${x + 3.5 * s}V${y - 7 * s}H${x + 1 * s}V${y}Z`, fill);
const wisp = (x, y, h, c) => stroke(`M${r1(x)} ${r1(y)}q-3 ${r1(-h * 0.3)} 0 ${r1(-h * 0.55)}q3 ${r1(-h * 0.25)} 0 ${r1(-h * 0.45)}`, 2.6, c, 'opacity=".55" filter="url(#soft)"') + circ(x, y - h, 1.6, '#ffffff', 'opacity=".9"');
/** A skull facing out, centered at (x, y) and r wide. */
const skullD = (x, y, r) => smooth([[x - r, y - r * 0.1], [x - r * 0.85, y - r * 0.75], [x, y - r * 1.05], [x + r * 0.85, y - r * 0.75], [x + r, y - r * 0.1], [x + r * 0.7, y + r * 0.45], [x + r * 0.45, y + r * 0.55], [x + r * 0.45, y + r * 0.9, 0], [x - r * 0.45, y + r * 0.9, 0], [x - r * 0.45, y + r * 0.55], [x - r * 0.7, y + r * 0.45]]);

/* ------------------------------------------------------------------ blue-green */

/** UG planeswalker 2: a fin-crested merfolk tide-druid wades a twilight lagoon, planting a leafy driftwood staff and lifting a small orb of water with a green sprout curling inside it. */
export function pug2() {
  const R = rng(97402);
  const b = hero(98, 124, 86, { build: 0.95, stance: 0.8, armL: [1.0, -0.3, 1.5, -1.5], armR: [1.0, 0.7, 1.5, 1.3] });
  const u = b.unit, st = shaft(b.hands.R, -88, 32, 40), [lx, ly] = b.hands.L, [ox, oy] = [lx - 2, ly - 9];
  const [tx, ty] = st.top;
  const knot = `M${r1(tx)} ${r1(ty + 2)}q-6 -2 -4 -8q4 -3 6 1q-2 0 -2 3Z`;
  const armFins = [b.elbows.L, b.elbows.R].map(([x, y], i) => { const d = i ? 1 : -1; return `M${r1(x)} ${r1(y - 1)}l${d * 5} 2l${-d * 4} 2Z`; }).join('');
  return svg(defsUG([[0, '#0c2a40'], [0.55, '#2a7a78'], [1, '#b8e0a0']]), [
    rect('url(#sky)'), moon(44, 30, 7, '#e8fff0'), ridge(R, 104, 3, 6, '#1e5a58', 'opacity=".8"'),
    ...[10, 22, 160, 174, 190].map((x, i) => stroke(`M${x} 118q${i % 2 ? 2 : -2} -12 ${i % 2 ? 1 : -1} -${18 + i * 2}`, 1.2, '#1a4a40')).join(''),
    path('M-6 110H206V146H-6Z', '#1a5a6a'), path('M-6 110H206', 'none', 'stroke="#a8e8d8" stroke-width=".8" opacity=".6"'),
    ...[[30, 118], [150, 122], [176, 114]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="1.8" fill="#2e7a4a"/>`).join(''),
    pool('o', ox, oy, 34, '#8ae0d0', 0.6), pool('st', tx, ty, 14, '#b8f0a0', 0.7),
    g('filter="url(#rim)"', [fig(b), path(finCrest(b), SIL), path(armFins, SIL), stroke(st.d, 2.2), path(knot, SIL), leaf(tx - 2, ty - 6, 6, -130, SIL), leaf(tx + 1, ty - 4, 5, -50, SIL)]),
    stroke([-1, 1].map((d) => `M${r1(b.head[0] + d * u * 0.45)} ${r1(b.head[1] + u * 0.1)}L${r1(b.head[0] + d * u * 1.0)} ${r1(b.head[1] - u * 0.45)}M${r1(b.head[0] + d * u * 0.45)} ${r1(b.head[1] + u * 0.15)}L${r1(b.head[0] + d * u * 1.05)} ${r1(b.head[1] + u * 0.1)}`).join(''), 0.5, '#a8f0e0', 'opacity=".8"'),
    `<ellipse cx="${r1(b.head[0])}" cy="125" rx="16" ry="2" fill="none" stroke="#c8f4e8" stroke-width=".7" opacity=".7"/>`,
    circ(ox, oy, 5.6, '#7ad0f0', 'opacity=".85"'), circ(ox, oy, 5.6, 'none', 'stroke="#e8fbff" stroke-width=".8"'), stroke(`M${r1(ox - 2)} ${r1(oy + 3)}q1 -4 3 -3q2 -2 1 -4`, 0.9, '#8af07a'), leaf(ox + 1, oy - 1, 3, -40, '#a8ff8a'),
    stroke(`M${r1(ox)} ${r1(oy + 8)}C${r1(ox - 14)} ${r1(oy + 2)} ${r1(ox - 12)} ${r1(oy - 14)} ${r1(ox + 4)} ${r1(oy - 12)}`, 0.8, '#c8f4ff', 'opacity=".7"'),
    specks(R, 18, 20, 40, 180, 108, '#d8ff9a', 0.4, 1.1), sparkles(R, 6, ox - 14, oy - 16, ox + 14, oy + 10, '#ffffff', 1.4),
  ]);
}

/** UG planeswalker 3: a bearded evolution sage with a frill of spines rising behind his head holds up his palm as a glowing blue-and-green spiral of life climbs from it, a fish, a frog-like newt and a winged lizard changing along its path. */
export function pug3() {
  const R = rng(97403);
  const b = hero(78, 128, 88, { build: 1.0, robe: 1, armL: [0.9, 0.7, 1.3, 1.4], armR: [1.1, 0.3, 2.2, -0.2] });
  const u = b.unit, st = shaft(b.hands.L, -92, 34, 38), [rx, ry] = b.hands.R, [tx, ty] = st.top;
  const newt = `M0 0q6 -3 12 0q-6 3 -12 0Z` + taper([[0, 0, 2], [-5, 1, 1.4], [-9, -1, 0.4]]) + 'M3 1l-1 4M8 1l1 4M3 -1l-1 -4M8 -1l1 -4';
  const lizard = `M0 0q7 -3 13 0q-6 3 -13 0Z` + taper([[0, 0, 2], [-7, 2, 1.2], [-11, 0, 0.4]]) + 'M6 -1L2 -9L10 -2Z';
  return svg(defsUG([[0, '#0c2a3a'], [0.55, '#2a7068'], [1, '#c8e4a0']]), [
    rect('url(#sky)'), ridge(R, 100, 4, 5, '#2a6058', 'opacity=".7"'),
    ...[[18, 120, 40], [182, 118, 46], [160, 122, 30]].map(([x, y, h]) => oak(R, x, y, h, '#1a4a3a')).join(''),
    path('M-6 114H206V146H-6Z', '#123a3e'), stroke('M-6 120q40 -3 70 0t70 0t72 0', 0.8, '#8ad8c8', 'opacity=".5"'),
    pool('hx', rx + 6, ry - 30, 46, '#9af0c8', 0.55),
    g('filter="url(#rim)"', [fig(b), path(frill(b), SIL), path(beard(b, 1.8), SIL), stroke(st.d, 2.2), stroke(`M${r1(tx)} ${r1(ty)}q-4 -4 -2 -8M${r1(tx)} ${r1(ty)}q4 -3 4 -8`, 1.4)]),
    `<ellipse cx="${r1(tx)}" cy="${r1(ty - 7)}" rx="3" ry="4.4" fill="#c8ff9a" filter="url(#glow)"/>`, `<ellipse cx="${r1(tx)}" cy="${r1(ty - 7)}" rx="2" ry="3" fill="#f4ffe0"/>`,
    helix(rx + 2, ry - 3, rx + 16, ry - 64, 8, 2.2, '#6ad8ff', '#8aff8a'),
    pool('hn', rx + 1, ry - 3, 10, '#e8fff4', 0.9),
    `<g filter="url(#rim)">${fish(rx + 34, ry - 20, 0.7, 1)}<path d="${newt}" fill="${SIL}" transform="translate(${r1(rx + 38)} ${r1(ry - 44)}) rotate(-20)"/><path d="${lizard}" fill="${SIL}" transform="translate(${r1(rx + 30)} ${r1(ry - 68)}) rotate(-30) scale(1.1)"/></g>`,
    stroke(`M${r1(rx + 22)} ${r1(ry - 16)}Q${r1(rx + 44)} ${r1(ry - 32)} ${r1(rx + 40)} ${r1(ry - 40)}M${r1(rx + 40)} ${r1(ry - 50)}Q${r1(rx + 44)} ${r1(ry - 58)} ${r1(rx + 36)} ${r1(ry - 64)}`, 0.7, '#e8fff4', 'opacity=".6" stroke-dasharray="1.5 2"'),
    sparkles(R, 12, rx - 10, ry - 80, rx + 50, ry, '#ffffff', 1.6), specks(R, 20, 0, 20, 200, 110, '#d0ffd8', 0.3, 1),
  ]);
}

/** UG planeswalker 4: a coral-crowned sea witch with long kelp-wild hair stands on a sea rock with both arms raised, her branching coral staff high as two glowing waterspouts twist up from the dark sea on either side. */
export function pug4() {
  const R = rng(97404);
  const b = hero(100, 120, 82, { build: 0.95, stance: 1.0, robe: 0.8, armL: [1.1, -0.6, 1.9, -1.6], armR: [1.1, -0.5, 1.4, -1.9] });
  const u = b.unit, st = shaft(b.hands.R, -82, 26, 30), [lx, ly] = b.hands.L, [tx, ty] = st.top;
  const coralTop = `M${r1(tx)} ${r1(ty + 2)}L${r1(tx)} ${r1(ty - 8)}M${r1(tx)} ${r1(ty - 2)}l-5 -5l-1 -4M${r1(tx - 5)} ${r1(ty - 7)}l-4 -1M${r1(tx)} ${r1(ty - 4)}l5 -4l0 -4M${r1(tx + 5)} ${r1(ty - 8)}l3 -2`;
  const spout = (x, lean, c) => `<path d="M${x - 10} 112Q${x - 4} 80 ${x + lean - 4} 50Q${x + lean} 36 ${x + lean + 6} 30Q${x + lean + 4} 52 ${x + 8} 80Q${x + 10} 100 ${x + 12} 112Z" fill="${c}" opacity=".55" filter="url(#soft)"/>` + stroke(`M${x - 4} 110Q${x} 80 ${x + lean} 40M${x + 4} 110Q${x + 6} 80 ${x + lean + 4} 40`, 0.8, '#e8fff8', 'opacity=".7"');
  return svg(defsUG([[0, '#06142e'], [0.5, '#16506a'], [1, '#3a9a7a']]), [
    rect('url(#sky)'), moon(160, 22, 8, '#e0fff0'), specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.8),
    path('M-6 108H206V146H-6Z', '#0c3a4e'), wave(-6, 80, 110, 10, '#1a6a7a'), wave(120, 206, 110, 14, '#1a6a7a'),
    spout(30, 12, '#5ad8b0'), spout(164, -12, '#5ab8f0'),
    path('M58 140L70 122L86 118H116L132 124L144 140Z', '#0a1e26'),
    ...[[64, 132], [138, 134]].map(([x, y]) => stroke(`M${x} ${y}q-2 -8 2 -14M${x + 2} ${y}q4 -6 2 -12`, 1, '#3aa878', 'opacity=".8"')).join(''),
    pool('w', b.head[0], b.head[1] - 10, 40, '#7ae8c0', 0.4),
    g('filter="url(#rim)"', [fig(b), path(hair(b, -1, 3.4, 1.4), SIL), stroke(coralCrown(b), u * 0.22), stroke(st.d, 2.2), stroke(coralTop, 1.6)]),
    pool('lh', lx, ly - 3, 14, '#8af0ff', 0.9), pool('st', tx, ty - 4, 14, '#9affc0', 0.85),
    stroke(`M${r1(lx)} ${r1(ly)}Q${r1(lx - 24)} ${r1(ly - 6)} 40 40`, 1, '#c8f8ff', 'opacity=".7" stroke-dasharray="2 2"'), stroke(`M${r1(tx)} ${r1(ty)}Q${r1(tx + 24)} ${r1(ty - 4)} 158 40`, 1, '#c8ffd8', 'opacity=".7" stroke-dasharray="2 2"'),
    sparkles(R, 14, 10, 20, 190, 110, '#e8fff4', 1.8), specks(R, 30, 10, 60, 190, 112, '#9affd8', 0.3, 1.1),
  ]);
}

/** UG planeswalker 5: a scarf-whipped rider stands on the back of a great sky-whale soaring between green floating islands, a long pennant lance leveled forward and her other hand raised to call a spiral of wind and leaves. */
export function pug5() {
  const R = rng(97405);
  const wx = 104, wy = 100;
  const body = smooth([[-70, 0], [-40, -14], [0, -20], [40, -18], [66, -9], [76, 1, 0], [70, 9], [40, 15], [0, 15], [-40, 10], [-62, 4]]);
  const tail = taper([[-58, 2, 12], [-74, -2, 6], [-82, -4, 4]]) + 'M-82 -4L-94 -17Q-88 -6 -84 -3Q-92 4 -98 9L-80 -1Z';
  const flip = smooth([[6, 10], [16, 26, 0], [24, 27], [26, 12]]);
  const b = hero(wx - 18, wy - 19, 58, { build: 1.0, stance: 1.1, armL: [1.0, -0.7, 1.4, -2.0], armR: [1.1, 0.3, 2.0, -0.1] });
  const u = b.unit, ln = shaft(b.hands.R, -16, 34, 18), [lx, ly] = b.hands.L, [tx, ty] = ln.top;
  const pennant = `M${r1(tx - 6)} ${r1(ty + 2)}l-2 -7l-8 4l7 2Z`;
  return svg(defsUG([[0, '#1a4a7e'], [0.55, '#4aa0c0'], [1, '#c8ecc0']]), [
    rect('url(#sky)'), pool('sun', 40, 30, 60, '#f0ffe0', 0.5),
    ...[[30, 48, 34], [170, 30, 28], [176, 92, 22]].map(([x, y, w]) => isle(x, y, w, '#2a5a5a') + pine(x - w * 0.2, y - 1, w * 0.4, '#1e5a3a') + pine(x + w * 0.15, y - 1, w * 0.5, '#1e5a3a') + stroke(`M${r1(x + w * 0.1)} ${r1(y + w * 0.3)}v${r1(w * 0.6)}`, 1, '#c8f0ff', 'opacity=".6"')).join(''),
    path(cloud(30, 132, 46) + cloud(110, 140, 56) + cloud(186, 130, 40), '#e8f6f0', 'opacity=".85"'),
    vortex(lx, ly - 4, 20, '#c8ffe0', 4, 1), leaves(R, 10, lx - 22, ly - 26, lx + 18, ly + 10, '#7ae07a', 4),
    g('filter="url(#rim)"', [`<g transform="translate(${wx} ${wy}) rotate(-5)"><path d="${body}${tail}${flip}" fill="${SIL}"/></g>`, fig(b), path(flierScarf(b, -1), SIL), stroke(ln.d, 1.8), path(pennant, SIL), path(`M${r1(tx)} ${r1(ty)}l-5 -1.5l1 3Z`, SIL)]),
    `<g transform="translate(${wx} ${wy}) rotate(-5)">${stroke('M10 8q24 4 50 -2M6 4q30 4 56 -4M14 12q20 3 40 -2', 0.7, '#a8e0f0', 'opacity=".55"')}<circle cx="56" cy="-3" r="1.6" fill="#c8fff0"/>${stroke('M-60 -4Q-20 -22 40 -20', 0.6, '#d4ffe8', 'opacity=".4"')}</g>`,
    pool('lh', lx, ly, 12, '#d8ffe8', 0.9), pool('tp', tx, ty, 10, '#c8f0ff', 0.8),
    stroke('M2 70h30M8 80h24M150 60h40M160 70h30', 0.8, '#ffffff', 'opacity=".55"'),
    sparkles(R, 12, 10, 10, 190, 90, '#ffffff', 1.6),
  ]);
}

/** UG planeswalker 6: a ram-horned island shaper stands atop a living island rising from the sea, both arms lifted to haul it up as waterfalls pour off its rim, its great turtle head and glowing eye breaking the waves beside tiny ships. */
export function pug6() {
  const R = rng(97406);
  const b = hero(96, 88, 64, { build: 1.1, stance: 1.0, armL: [1.0, -0.9, 1.5, -2.2], armR: [1.0, -0.9, 1.3, -2.3] });
  const u = b.unit, st = shaft(b.hands.R, -96, 18, 26), [lx, ly] = b.hands.L, [tx, ty] = st.top;
  const island = `M24 90Q60 82 96 86Q140 82 170 92L162 104L150 110L140 104L126 116L110 108L96 120L82 108L66 114L52 104L36 108Z`;
  const head = smooth([[164, 112], [172, 100], [186, 96], [198, 102], [196, 112], [184, 116], [170, 118]]);
  return svg(defsUG([[0, '#081e3a'], [0.5, '#1e5a7a'], [1, '#5ab89a']]), [
    rect('url(#sky)'), vortex(100, 40, 80, '#8ae8d0', 6, 1.2), pool('skyg', 100, 40, 90, '#9af0d0', 0.3),
    path('M-6 112H206V146H-6Z', '#0c3a52'), wave(-6, 90, 116, 8, '#1a6a82'), wave(110, 206, 118, 10, '#1a6a82'),
    ship(14, 122, 0.3, '#06202e'), ship(186, 128, 0.26, '#06202e'),
    ...[46, 80, 120, 150].map((x) => `<path d="M${x - 3} 100Q${x - 4} 116 ${x - 6} 132H${x + 6}Q${x + 4} 116 ${x + 3} 100Z" fill="#c8f4ff" opacity=".55" filter="url(#soft)"/>`).join(''),
    g('filter="url(#rim)"', [path(island, SIL), path(head, SIL), pine(36, 90, 14, SIL), pine(46, 88, 18, SIL), pine(140, 88, 16, SIL), pine(152, 90, 20, SIL), oak(R, 60, 88, 18, SIL), oak(R, 128, 88, 16, SIL),
      fig(b), path(horns(b, 1), SIL), path(beard(b, 1.2), SIL), stroke(st.d, 2.2), path(gearD(tx, ty - 2, 4, 5).split('Z')[0] + 'Z', SIL)]),
    circ(186, 104, 2.2, '#c8ff9a', 'filter="url(#glow)"'), circ(186, 104, 1.1, '#ffffff'),
    stroke('M30 100Q60 104 96 98Q130 104 166 98', 0.8, '#9affc0', 'opacity=".6"'),
    beam(lx, ly, 40, 96, 1, 8, '#8af0ff', 0.35), beam(tx, ty, 160, 96, 1, 8, '#a8ff9a', 0.35),
    pool('lh', lx, ly, 14, '#a8f0ff', 0.95), pool('st', tx, ty - 2, 16, '#c8ffa0', 0.95),
    leaves(R, 14, 20, 30, 180, 80, '#8ae07a', 4.5), specks(R, 30, 10, 96, 190, 136, '#e8ffff', 0.4, 1.2), sparkles(R, 16, 10, 10, 190, 90, '#ffffff', 2),
  ]);
}

/* ------------------------------------------------------------------ blue-red */

/** UR planeswalker 3: a goggled storm inventor on a city rooftop raises a coiled lightning rod crackling to two spark towers, a small whirring brass gadget glowing orange in her other hand. */
export function pur3() {
  const R = rng(97503);
  const b = hero(96, 128, 88, { build: 1.0, stance: 0.9, armL: [1.0, 0.4, 1.9, 0.3], armR: [0.9, -0.6, 1.0, -2.1] });
  const u = b.unit, st = shaft(b.hands.R, -88, 28, 10), [lx, ly] = b.hands.L, [tx, ty] = st.top;
  const coils = [0.25, 0.5, 0.75].map((k) => { const y = ty + (b.hands.R[1] - ty) * k, x = tx + (b.hands.R[0] - tx) * k; return `M${r1(x - 3)} ${r1(y)}h6v1.4h-6Z`; }).join('');
  const tower = (x) => `M${x - 6} 120L${x - 2} 70H${x + 2}L${x + 6} 120Z` + `M${x - 6} 74h12v-3h-12ZM${x - 5} 86h10v-2h-10ZM${x - 4} 98h8v-2h-8Z`;
  return svg(defsUR([[0, '#0a1036'], [0.55, '#3a3478'], [1, '#e0703a']]), [
    rect('url(#sky)'), path(cloud(40, 20, 44) + cloud(160, 16, 50), '#20205a', 'opacity=".85"'),
    path('M-6 120V100h14v-8h10v8h12V96h8v24ZM150 120V94h12v-10h8v10h14v-6h10v32Z', '#1a1838'), specks(R, 14, 0, 96, 40, 118, '#ffb060', 0.5, 1), specks(R, 14, 150, 88, 200, 118, '#ffb060', 0.5, 1),
    ground(120, '#141228'), path('M-6 120H206V124H-6Z', '#3a3050'),
    g('filter="url(#rim)"', [path(tower(28) + tower(172), SIL), circ(28, 66, 5, SIL), circ(172, 66, 5, SIL),
      path(shortCloak(b, -1, 0.9), SIL), fig(b), path(goggleCap(b), SIL), path(hair(b, -1, 1.2, 0.8), SIL), stroke(st.d, 1.8), path(coils, SIL), circ(tx, ty, 3, SIL), path(gearD(lx + 1, ly - 5, 4.6, 7), SIL, 'fill-rule="evenodd"')]),
    zap(bolt(tx, ty, 30, 64, 97531, 7, 8), 1.4), zap(bolt(tx, ty, 170, 64, 97532, 7, 8), 1.4), zap(bolt(tx, ty, tx + 10, 6, 97533, 4, 6), 1),
    pool('tp', tx, ty, 16, '#c8e8ff', 0.95), pool('t1', 28, 66, 12, '#8ac8ff', 0.8), pool('t2', 172, 66, 12, '#8ac8ff', 0.8),
    circ(b.head[0] - u * 0.18, b.head[1] - u * 0.45, u * 0.14, '#ffc060'), circ(b.head[0] + u * 0.18, b.head[1] - u * 0.45, u * 0.14, '#ffc060'),
    pool('gd', lx + 1, ly - 5, 14, '#ff9a3a', 0.9), circ(lx + 1, ly - 5, 1.4, '#fff0c0'), sparkles(R, 6, lx - 10, ly - 18, lx + 12, ly + 4, '#ffd080', 1.4),
    sparkles(R, 10, 10, 10, 190, 100, '#e8f4ff', 1.6),
  ]);
}

/** UR planeswalker 4: a lightning duelist in a plumed cavalier hat lunges deep on a stone bridge, rapier thrust forward wreathed in blue lightning while his raised back hand holds a curl of fire, lava glowing in the chasm below. */
export function pur4() {
  const R = rng(97504);
  const b = hero(78, 116, 84, { build: 0.95, stance: 1.7, armL: [1.2, -0.6, 2.2, -1.0], armR: [1.2, -0.1, 2.6, -0.4] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, deg = -8, len = 50, a = (deg * Math.PI) / 180, tip = [rx + Math.cos(a) * len, ry + Math.sin(a) * len];
  const sw = blade(rx, ry, deg, len, 1.8);
  return svg(defsUR([[0, '#0c0c34'], [0.5, '#3a2c6a'], [1, '#c8582a']]), [
    rect('url(#sky)'), path(cloud(30, 14, 50) + cloud(110, 6, 60) + cloud(180, 18, 46), '#1a1a4a', 'opacity=".9"'), zap(bolt(150, 0, 176, 50, 97541, 6, 8), 1), zap(bolt(30, 0, 14, 40, 97542, 5, 6), 0.8),
    peaks(R, 100, 12, 30, 5, '#2a1e44'), path('M-6 140V118H206V140Z', '#3a1408'), pool('lava', 100, 140, 90, '#ff6a1a', 0.75),
    path('M-6 116H206V124H-6Z', '#241a30'), path('M20 124Q100 100 180 124V130H20Z', '#1a1426'), path('M40 130h12v12h-12ZM148 130h12v12h-12Z', '#1a1426'),
    g('filter="url(#rim)"', [path(shortCloak(b, -1, 1.3), SIL), fig(b), path(cavalier(b), SIL), path(sw, SIL), `<path d="M-1 -4h2v8h-2Z" transform="translate(${r1(rx)} ${r1(ry)}) rotate(${deg})"/>`]),
    zap(bolt(rx + 8, ry - 1, tip[0] + 22, tip[1] - 4, 97543, 8, 4), 1.2), stroke(`M${r1(rx + 6)} ${r1(ry - 1)}L${r1(tip[0])} ${r1(tip[1])}`, 0.6, '#ffffff', 'opacity=".9"'), pool('tip', tip[0] + 8, tip[1], 16, '#c8e8ff', 0.9),
    pool('lh', lx, ly - 4, 14, '#ff9a3a', 0.9), path(`M${r1(lx)} ${r1(ly - 1)}q-6 -6 -1 -12q0 5 3 6q1 -5 -1 -9q7 4 5 11q-2 4 -6 4Z`, 'url(#fire)'),
    path(flames(R, 10, 0, 200, 142, 4, 10, 3, 6), 'url(#fire)', 'opacity=".7"'), specks(R, 24, 0, 100, 200, 140, '#ffb060', 0.4, 1.2), sparkles(R, 8, 120, 40, 196, 100, '#e8f4ff', 1.6),
  ]);
}

/** UR planeswalker 5: a flame-haired spellfire prodigy lunges forward, hurling a roaring fireball wrapped in blue arcane rings from one hand while the other sweeps back trailing a crackling arc of frost-blue light across a lava-and-ice canyon. */
export function pur5() {
  const R = rng(97505);
  const b = hero(70, 124, 84, { build: 0.95, stance: 1.5, armL: [1.0, -0.2, 2.0, 0.4], armR: [1.2, -0.4, 2.5, -1.0] });
  const u = b.unit, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L, fx = rx + 26, fy = ry - 12;
  const ice = (x, y, h, a) => path(`M-4 0L-2 ${-h * 0.7}L0 ${-h}L3 ${-h * 0.65}L4 0Z`, '#9ad8ff', `opacity=".8" transform="translate(${x} ${y}) rotate(${a})" stroke="#e8f8ff" stroke-width=".5"`);
  return svg(defsUR([[0, '#0c1238'], [0.5, '#4a2a6a'], [1, '#f07a3a']]), [
    rect('url(#sky)'), path('M-6 60L20 40L36 70L30 120H-6ZM206 50L186 36L168 70L176 120H206Z', '#241838'),
    ice(10, 120, 30, -8), ice(22, 122, 20, 10), ice(34, 124, 14, -14), pool('ic', 20, 110, 30, '#8ac8ff', 0.5),
    path('M150 124q10 -14 24 -6q10 -10 32 -2V140H150Z', '#3a1408'), path(flames(R, 8, 150, 206, 124, 8, 18, 4, 7), 'url(#fire)'), pool('lv', 180, 126, 34, '#ff6a1a', 0.7),
    ground(124, '#1a1228'),
    `<ellipse cx="${r1(fx)}" cy="${r1(fy)}" rx="24" ry="8" fill="none" stroke="#8ad0ff" stroke-width="1.4" transform="rotate(-20 ${r1(fx)} ${r1(fy)})" filter="url(#glow)"/>`,
    pool('fb', fx, fy, 50, '#ff8a3a', 0.8), fireball(fx, fy, 12), path(`M${r1(fx - 12)} ${r1(fy + 4)}Q${r1(fx - 30)} ${r1(fy + 6)} ${r1(rx)} ${r1(ry + 2)}Q${r1(fx - 26)} ${r1(fy - 2)} ${r1(fx - 12)} ${r1(fy - 4)}Z`, 'url(#fire)', 'opacity=".85"'),
    `<ellipse cx="${r1(fx)}" cy="${r1(fy)}" rx="24" ry="8" fill="none" stroke="#c8ecff" stroke-width=".9" transform="rotate(-20 ${r1(fx)} ${r1(fy)})"/>`, `<ellipse cx="${r1(fx)}" cy="${r1(fy)}" rx="18" ry="20" fill="none" stroke="#8ad0ff" stroke-width=".8" stroke-dasharray="3 2" transform="rotate(30 ${r1(fx)} ${r1(fy)})"/>`,
    g('filter="url(#rim)"', [path(shortCloak(b, -1, 1.2), SIL), fig(b), path(flameHair(b, -1), SIL)]),
    stroke(`M${r1(lx)} ${r1(ly)}C${r1(lx - 20)} ${r1(ly + 10)} ${r1(lx - 30)} ${r1(ly - 20)} ${r1(lx - 50)} ${r1(ly - 30)}`, 4, '#8ad0ff', 'opacity=".5" filter="url(#glow)"'), stroke(`M${r1(lx)} ${r1(ly)}C${r1(lx - 20)} ${r1(ly + 10)} ${r1(lx - 30)} ${r1(ly - 20)} ${r1(lx - 50)} ${r1(ly - 30)}`, 1.2, '#e8f8ff'),
    pool('lh', lx, ly, 10, '#c8ecff', 0.95),
    specks(R, 30, 100, 20, 200, 120, '#ffc070', 0.4, 1.3), sparkles(R, 10, 0, 20, 80, 110, '#e8f8ff', 1.6),
  ]);
}

/** UR planeswalker 6: a long-bearded thunder-wizard in a tall brimmed hat stands on a sea cliff with his staff thrust overhead, splitting the sky with a jagged rift of blue lightning and red fire as a volcano erupts on one shore and storm waves smash the other. */
export function pur6() {
  const R = rng(97506);
  const b = hero(100, 118, 80, { build: 1.05, robe: 1, armL: [1.2, -0.4, 2.1, -0.9], armR: [0.7, -1.1, 0.6, -2.5] });
  const u = b.unit, st = shaft(b.hands.R, -94, 22, 22), [lx, ly] = b.hands.L, [tx, ty] = st.top;
  const rift = bolt(-4, 40, 204, 18, 97561, 14, 16);
  return svg(defsUR([[0, '#060a2a'], [0.5, '#2a2a6e'], [1, '#d0603a']]), [
    rect('url(#sky)'), path(cloud(20, 10, 50) + cloud(100, 4, 60) + cloud(184, 12, 50), '#141440', 'opacity=".9"'),
    stroke(rift, 16, '#ff6a2a', 'opacity=".35" filter="url(#smoke)"'), stroke(rift, 7, '#ffb04a', 'opacity=".7" filter="url(#glow)"'), zap(rift, 2, '#8ac8ff', '#ffffff'),
    zap(bolt(tx, ty, 40, 20, 97562, 6, 8), 1.4), zap(bolt(tx, ty, 156, 16, 97563, 6, 8), 1.4), zap(bolt(70, 18, 30, 96, 97564, 7, 8), 1), zap(bolt(140, 16, 176, 100, 97565, 7, 8), 1),
    path('M-6 112L14 80L28 76L44 112Z', '#2a1420'), path(`M14 80Q22 66 18 50Q30 60 28 76Z`, 'url(#fire)', 'opacity=".9"'), pool('vo', 21, 74, 30, '#ff6a1a', 0.8), path(flames(R, 6, 10, 34, 80, 6, 16, 3, 6), 'url(#fire)'),
    path('M-6 112H206V146H-6Z', '#122050'), wave(120, 206, 114, 18, '#2a5a9a'), wave(150, 206, 114, 10, '#5a8ac8'), ship(180, 108, 0.3, '#0a1230'),
    path('M56 140L70 118H130L146 140Z', '#16121e'),
    pool('aura', b.head[0], b.head[1], 40, '#ffb070', 0.35),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.0, 0.2), SIL), fig(b), path(beard(b, 2.2), SIL), path(wizHat(b, -1), SIL), stroke(st.d, 2.4), circ(tx, ty, 3.4, SIL)]),
    pool('tp', tx, ty, 22, '#e8f4ff', 0.95), pool('lh', lx, ly, 12, '#ff9a4a', 0.9), path(`M${r1(lx)} ${r1(ly + 1)}q-5 -6 0 -11q0 4 2 5q2 -4 0 -8q6 5 3 12Z`, 'url(#fire)'),
    sparkles(R, 20, 0, 30, 200, 110, '#ffffff', 2), specks(R, 30, 0, 40, 60, 110, '#ffb060', 0.4, 1.2),
  ]);
}

/* ------------------------------------------------------------------ white-black */

/** WB planeswalker 3: a pilgrim-hatted inquisitor in a long coat holds a gold lantern high over a dusk graveyard, his drawn sword held low as violet ghosts shrink back from the light. */
export function pwb3() {
  const R = rng(97603);
  const b = hero(92, 128, 88, { build: 1.05, stance: 0.9, armL: [1.0, -0.5, 1.6, -1.4], armR: [0.8, 0.8, 1.6, 1.4] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, sw = blade(rx, ry, 50, 30, 2.6);
  const lan = `M${r1(lx - 0.6)} ${r1(ly)}v3h1.2v-3ZM${r1(lx - 4)} ${r1(ly + 3)}h8l-1 2v8l1 2h-8l1 -2v-8Z`;
  return svg(defsWB([[0, '#160822'], [0.5, '#4a2456'], [0.85, '#a8705a'], [1, '#f0c890']]), [
    rect('url(#sky)'), moon(160, 26, 7, '#f4e0ff'), path('M150 112V60l6 -18 6 18v52ZM118 112V80h40v32Z', '#2a1a38'), path('M154 78h4v6h-4Z', '#ffd890'),
    ground(116, '#1e1228'), grave(30, 118, 8, 12, '#2a1c36'), crossStone(48, 120, 1, '#2a1c36'), grave(140, 120, 9, 14, '#2a1c36'), crossStone(176, 118, 1.2, '#2a1c36'), path('M-6 124H206V146H-6Z', '#120a1a'),
    beam(lx, ly + 9, -20, 130, 2, 60, '#ffe0a0', 0.25), pool('lan', lx, ly + 9, 46, '#ffd890', 0.7),
    ...[[150, 100, 26], [176, 96, 22], [128, 104, 18]].map(([x, y, h]) => `<path d="M${x - 5} ${y}Q${x - 6} ${y - h} ${x} ${y - h}Q${x + 6} ${y - h} ${x + 6} ${y - 4}L${x + 9} ${y + 6}L${x + 3} ${y + 2}L${x} ${y + 8}L${x - 3} ${y + 2}Z" fill="#b48aff" opacity=".45" filter="url(#soft)"/><circle cx="${x - 2}" cy="${y - h + 6}" r=".9" fill="#f0e0ff"/><circle cx="${x + 2}" cy="${y - h + 6}" r=".9" fill="#f0e0ff"/>`).join(''),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.6), SIL), fig(b), path(pilgrimHat(b), SIL), path(lan, SIL), path(sw, SIL), `<path d="M-1 -4h2v8h-2Z" transform="translate(${r1(rx)} ${r1(ry)}) rotate(50)"/>`]),
    path(`M${r1(lx - 2.6)} ${r1(ly + 5)}h5.2v7h-5.2Z`, '#ffe8a8'), circ(lx, ly + 9, 1.6, '#ffffff'),
    path(`M${r1(b.head[0] - u * 0.3)} ${r1(b.head[1] - u * 0.6)}h${r1(u * 0.6)}v${r1(u * 0.2)}h${r1(-u * 0.6)}Z`, '#e8c070'),
    sparkles(R, 10, lx - 24, ly - 20, lx + 24, ly + 30, '#fff0c0', 1.4), specks(R, 20, 100, 40, 200, 110, '#c8a8ff', 0.3, 1),
  ]);
}

/** WB planeswalker 4: a vampire countess in a tall flared collar and jeweled tiara stands before her moonlit castle, a crescent-topped scepter in one hand while bats wheel from her other raised palm. */
export function pwb4() {
  const R = rng(97604);
  const b = hero(100, 128, 90, { build: 0.9, robe: 1.1, armL: [0.9, 0.6, 1.3, 1.3], armR: [1.1, -0.3, 1.8, -1.2] });
  const u = b.unit, st = shaft(b.hands.L, -90, 30, 38), [rx, ry] = b.hands.R, [tx, ty] = st.top;
  const cres = `M${r1(tx - 5)} ${r1(ty - 6)}A6 6 0 0 0 ${r1(tx + 5)} ${r1(ty - 6)}A4.6 4.6 0 0 1 ${r1(tx - 5)} ${r1(ty - 6)}Z`;
  const castle = 'M20 116V60h8v-8h4v8h6V40l5 -12 5 12v20h8V78h12v-8l4 -6 4 6v8h12V116ZM132 116V74h8V58l5 -10 5 10v16h6V60h4v-6h6v6h4v56Z';
  return svg(defsWB([[0, '#12061e'], [0.5, '#3e1e56'], [0.85, '#9a6a6a'], [1, '#e8c08a']]), [
    rect('url(#sky)'), circ(100, 50, 40, '#f4e0c0', 'opacity=".25" filter="url(#smoke)"'), circ(100, 50, 30, '#f8ead0'), circ(108, 44, 6, '#e8d4b8'), circ(88, 58, 4, '#e8d4b8'),
    path(castle, '#24142e'), specks(R, 12, 24, 50, 84, 110, '#ffd890', 0.6, 1), specks(R, 10, 134, 60, 166, 110, '#ffd890', 0.6, 1),
    ground(116, '#1a0e22'), path('M-6 122H206V146H-6Z', '#100816'),
    pool('rh', rx, ry - 4, 30, '#c88aff', 0.7),
    g('filter="url(#rim)"', [path(cape(b, 1, 0.9, 0.1), SIL), fig(b), path(collarTiara(b), SIL), stroke(st.d, 2), circ(tx, ty - 1, 2.4, SIL), path(cres, SIL),
      ...[[rx + 8, ry - 6, 0.9], [rx + 22, ry - 12, 1.1], [rx + 12, ry - 22, 0.8], [rx + 36, ry - 18, 1.3], [rx + 28, ry - 30, 1], [rx + 50, ry - 26, 1.1], [rx + 46, ry - 4, 0.8]].map(([x, y, s]) => bat(x, y, s))]),
    circ(tx, ty - 1, 1.4, '#ffe0a0'), pool('tp', tx, ty - 4, 12, '#ffe8b0', 0.85),
    circ(b.head[0], b.head[1] - b.unit * 0.95, 0.9, '#ffe8a0'),
    stroke(`M${r1(rx)} ${r1(ry)}C${r1(rx + 10)} ${r1(ry - 10)} ${r1(rx + 24)} ${r1(ry - 14)} ${r1(rx + 50)} ${r1(ry - 26)}`, 1, '#d8b0ff', 'opacity=".6" stroke-dasharray="1.5 2"'),
    sparkles(R, 10, 60, 20, 190, 100, '#f0d8ff', 1.6),
  ]);
}

/** WB planeswalker 5: a cowled death-angel with great dark wings and a spiked gold halo stands among open graves, her long scythe held upright while pale souls rise toward her outstretched palm. */
export function pwb5() {
  const R = rng(97605);
  const b = hero(96, 124, 80, { build: 1.0, robe: 0.9, armL: [1.1, 0.3, 2.1, 0.1], armR: [1.0, 0.4, 1.5, -0.4] });
  const u = b.unit, sc = shaft(b.hands.R, -92, 40, 40), [lx, ly] = b.hands.L, [tx, ty] = sc.top, [hx, hy] = b.head;
  const scy = `M${r1(tx + 1)} ${r1(ty)}Q${r1(tx - 14)} ${r1(ty - 6)} ${r1(tx - 30)} ${r1(ty + 10)}Q${r1(tx - 14)} ${r1(ty + 2)} ${r1(tx + 1)} ${r1(ty + 5)}Z`;
  const halo = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(hx + Math.cos(a) * u * 1.45)} ${r1(hy - u * 0.6 + Math.sin(a) * u * 1.45)}L${r1(hx + Math.cos(a) * u * (i % 2 ? 1.8 : 2.1))} ${r1(hy - u * 0.6 + Math.sin(a) * u * (i % 2 ? 1.8 : 2.1))}`; }).join('');
  return svg(defsWB([[0, '#10061c'], [0.5, '#3c1a4e'], [0.85, '#9a6a5a'], [1, '#f0c88a']]), [
    rect('url(#sky)'), beam(hx, -10, hx, hy, 20, 40, '#ffe8b0', 0.25), pool('h', hx, hy, 40, '#ffe0a0', 0.5),
    ground(120, '#1a0e24'), path('M-6 126H206V146H-6Z', '#0e0614'),
    ...[[24, 122], [52, 126], [150, 124], [178, 122]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="2.6" fill="#05030a"/>` + grave(x + 8, y - 1, 7, 12, '#2a1a36')).join(''),
    ...[[24, 120, 34], [52, 124, 46], [150, 122, 40], [178, 120, 30]].map(([x, y, h]) => wisp(x, y, h, '#d8c0ff')).join(''),
    stroke(`M${r1(lx)} ${r1(ly)}Q40 70 24 86M${r1(lx)} ${r1(ly)}Q56 90 52 80`, 0.7, '#e8d8ff', 'opacity=".5" stroke-dasharray="1.5 2"'),
    g('filter="url(#rim)"', [solid(spreadWing(hx - 6, b.shoulderY + 6, 60, 36, -1, 6) + spreadWing(hx + 6, b.shoulderY + 6, 60, 36, 1, 6), SIL), fig(b), path(hair(b, -1, 2.4, 0.9), SIL), stroke(sc.d, 2), path(scy, SIL)]),
    stroke(halo, 1.2, '#ffe08a', 'filter="url(#glow)"'), stroke(halo, 0.8, '#fff4c8'), circ(hx, hy - u * 0.6, u * 1.45, 'none', 'stroke="#ffe8a0" stroke-width=".8"'),
    pool('lh', lx, ly, 14, '#d8b8ff', 0.95), stroke(`M${r1(tx - 2)} ${r1(ty + 1)}Q${r1(tx - 14)} ${r1(ty - 3)} ${r1(tx - 28)} ${r1(ty + 9)}`, 0.6, '#ffffff', 'opacity=".8"'),
    sparkles(R, 14, 10, 10, 190, 110, '#f4e8ff', 1.8),
  ]);
}

/** WB planeswalker 6: a grim templar knight in a great helm and tattered cape rests one gauntlet on the pommel of a huge greatsword planted point-down at his side and bears a kite shield marked with a sun and skull, a ruined cathedral's gold rose window blazing behind ranks of shadow soldiers. */
export function pwb6() {
  const R = rng(97606);
  const b = hero(100, 126, 86, { build: 1.3, stance: 1.1, armL: [0.9, 1.0, 1.2, 1.7], armR: [0.8, 1.0, 1.7, 1.5] });
  const u = b.unit, [hx, hy] = b.hands.R, [sx, sy] = b.hands.L;
  const sw = `M${r1(hx - 2.6)} ${r1(hy + 6)}L${r1(hx - 2.2)} ${r1(b.ground - 4)}L${r1(hx)} ${r1(b.ground + 1)}L${r1(hx + 2.2)} ${r1(b.ground - 4)}L${r1(hx + 2.6)} ${r1(hy + 6)}Z` + `M${r1(hx - 9)} ${r1(hy + 3.5)}h18v3h-18ZM${r1(hx - 1.4)} ${r1(hy - 6)}h2.8v10h-2.8Z` + blobPath(hx, hy - 6.5, 2.2);
  const shield = `M${r1(sx - 9)} ${r1(sy - 12)}H${r1(sx + 9)}V${r1(sy + 2)}Q${r1(sx + 8)} ${r1(sy + 14)} ${r1(sx)} ${r1(sy + 22)}Q${r1(sx - 8)} ${r1(sy + 14)} ${r1(sx - 9)} ${r1(sy + 2)}Z`;
  const tcape = smooth([[b.head[0] - u * 1.2, b.shoulderY], [b.head[0] - u * 2.0, b.hipY], [b.head[0] - u * 2.4, b.ground - u * 0.4, 0], [b.head[0] - u * 1.6, b.ground - u * 1.0], [b.head[0] - u * 1.2, b.ground - u * 0.2, 0], [b.head[0] + u * 1.2, b.ground - u * 0.2, 0], [b.head[0] + u * 1.6, b.ground - u * 1.0], [b.head[0] + u * 2.4, b.ground - u * 0.4, 0], [b.head[0] + u * 2.0, b.hipY], [b.head[0] + u * 1.2, b.shoulderY]]);
  const pauldrons = [-1, 1].map((d) => `M${r1(b.head[0] + d * u * 0.9)} ${r1(b.shoulderY - u * 0.2)}Q${r1(b.head[0] + d * u * 2.1)} ${r1(b.shoulderY - u * 0.4)} ${r1(b.head[0] + d * u * 2.0)} ${r1(b.shoulderY + u * 0.8)}L${r1(b.head[0] + d * u * 0.9)} ${r1(b.shoulderY + u * 0.6)}Z`).join('');
  return svg(defsWB([[0, '#12061e'], [0.5, '#3a1c4e'], [0.85, '#8a5a5a'], [1, '#e0b080']]), [
    rect('url(#sky)'), path('M40 120V40L60 14L80 40V20h40v20l20 -26 20 26v80Z', '#2a1a34'), path('M70 120V56Q100 30 130 56V120Z', '#1e1228'),
    pool('rw', 100, 44, 46, '#ffd890', 0.7), circ(100, 44, 14, '#ffe0a0'), glyph(100, 44, 14, '#9a5a2a', 8), circ(100, 44, 4, '#fff8e0'),
    beam(100, 44, 30, 140, 4, 30, '#ffe0a0', 0.2), beam(100, 44, 170, 140, 4, 30, '#ffe0a0', 0.2),
    path('M28 40l8 -2v20l-4 -3 -4 3ZM164 40l8 -2v20l-4 -3 -4 3Z', '#5a2a5a'),
    ground(124, '#1a0e22'), path('M-6 130H206V146H-6Z', '#0e0614'),
    `<g opacity=".8">${[[10, 126], [22, 128], [34, 126], [166, 126], [178, 128], [190, 126]].map(([x, y]) => soldier(x, y, 22)).join('')}</g>`,
    `<g fill="#b48aff" opacity=".25" filter="url(#smoke)"><ellipse cx="30" cy="118" rx="40" ry="8"/><ellipse cx="170" cy="118" rx="40" ry="8"/></g>`,
    g('filter="url(#rim)"', [path(tcape, SIL), fig(b), path(greatHelm(b), SIL), path(pauldrons, SIL), path(sw, SIL), path(shield, SIL)]),
    path(`M${r1(b.head[0] - u * 0.4)} ${r1(b.head[1] - u * 0.1)}h${r1(u * 0.8)}v${r1(u * 0.14)}h${r1(-u * 0.8)}Z`, '#d8b0ff', 'filter="url(#glow)"'), path(`M${r1(b.head[0] - u * 0.4)} ${r1(b.head[1] - u * 0.1)}h${r1(u * 0.8)}v${r1(u * 0.12)}h${r1(-u * 0.8)}Z`, '#f4e8ff'),
    circ(sx, sy + 1, 5, 'none', 'stroke="#e8c070" stroke-width=".9"'), rays(sx, sy + 1, 5.5, 8, 10, '#e8c070', 0.6, 0.9), path(skullD(sx, sy + 1.4, 3.2), '#c8a0ff'), circ(sx - 1.2, sy + 1.2, 0.7, '#1a0a2a'), circ(sx + 1.2, sy + 1.2, 0.7, '#1a0a2a'),
    stroke(`M${r1(hx)} ${r1(hy + 8)}V${r1(b.ground - 4)}`, 0.5, '#fff0c0', 'opacity=".8"'), pool('pm', hx, hy - 6, 10, '#ffe8b0', 0.8),
    sparkles(R, 14, 10, 10, 190, 110, '#fff0d0', 1.6), specks(R, 24, 0, 60, 200, 126, '#c8a8ff', 0.3, 1),
  ]);
}

/** WB planeswalker 7: a mitred sun-and-skull pontiff atop high temple steps raises one hand and his hooked crozier as a colossal disc splits the sky behind him, half blazing golden sun and half violet death's-head, over kneeling ranks far below. */
export function pwb7() {
  const R = rng(97607);
  const b = hero(100, 104, 72, { build: 1.05, robe: 1.1, armL: [1.0, -0.8, 1.3, -2.2], armR: [0.9, 0.7, 1.4, 1.3] });
  const u = b.unit, cz = shaft(b.hands.R, -90, 30, 26), [rx, ry] = b.hands.L, [tx, ty] = cz.top;
  const hook = `M${r1(tx)} ${r1(ty + 1)}Q${r1(tx)} ${r1(ty - 9)} ${r1(tx + 7)} ${r1(ty - 8)}Q${r1(tx + 11)} ${r1(ty - 6)} ${r1(tx + 8)} ${r1(ty - 2)}`;
  const cx = 100, cy = 44, Rr = 40;
  const skull = skullD(cx + 21, cy + 2, 15);
  return svg(defsWB([[0, '#0e0418'], [0.5, '#3a1a4c'], [0.8, '#a06a58'], [1, '#ffe0a0']], [`<clipPath id="lh"><rect x="-10" y="-10" width="${cx + 10}" height="200"/></clipPath><clipPath id="rh"><rect x="${cx}" y="-10" width="120" height="200"/></clipPath>`]), [
    rect('url(#sky)'),
    `<g clip-path="url(#lh)">${rays(cx, cy, Rr, 220, 28, '#ffe8a0', 1.4, 0.5)}${circ(cx, cy, Rr + 10, '#ffd870', 'opacity=".5" filter="url(#smoke)"')}${circ(cx, cy, Rr, '#ffe490')}${circ(cx, cy, Rr * 0.7, '#fff4c8')}</g>`,
    `<g clip-path="url(#rh)">${circ(cx, cy, Rr + 10, '#8a4aff', 'opacity=".5" filter="url(#smoke)"')}${circ(cx, cy, Rr, '#3a1a5a')}${path(skull, '#b890f0')}${circ(cx + 15.5, cy + 1, 3.6, '#1a0a2a')}${circ(cx + 26.5, cy + 1, 3.6, '#1a0a2a')}${path(`M${cx + 21} ${cy + 6}l-2 4h4Z`, '#1a0a2a')}${stroke(`M${cx + 15} ${cy + 14}v3M${cx + 18} ${cy + 14}v3M${cx + 21} ${cy + 14}v3M${cx + 24} ${cy + 14}v3M${cx + 27} ${cy + 14}v3`, 0.8, '#1a0a2a')}</g>`,
    circ(cx, cy, Rr, 'none', 'stroke="#fff0c0" stroke-width="1.2"'), stroke(`M${cx} ${cy - Rr - 6}V${cy + Rr + 6}`, 1, '#ffffff', 'opacity=".8"'),
    path('M50 140L58 128H66L72 118H80L86 108H114L120 118H128L134 128H142L150 140Z', '#2a1a2e'), stroke('M58 128h84M72 118h56M86 108h28', 0.8, '#d8b080', 'opacity=".6"'),
    ground(136, '#1a0e1e'),
    `<g fill="${SIL}" opacity=".9">${[8, 18, 28, 38, 162, 172, 182, 192].map((x, i) => soldier(x, 138 - (i % 2), 14)).join('')}</g>`,
    g('filter="url(#rim)"', [fig(b), path(mitre(b), SIL), stroke(cz.d, 2), stroke(hook, 2.2)]),
    pool('rh2', rx, ry - 4, 20, '#fff0c0', 0.95), path(sparkle(rx, ry - 6, 6), '#ffffff'), pool('cz', tx + 4, ty - 4, 10, '#d8b0ff', 0.8),
    stroke(`M${r1(b.head[0])} ${r1(b.head[1] - u * 1.4)}v${r1(u * 0.9)}M${r1(b.head[0] - u * 0.3)} ${r1(b.head[1] - u * 1.05)}h${r1(u * 0.6)}`, 0.8, '#e8c070'),
    sparkles(R, 18, 0, 0, 200, 110, '#fff4e0', 2), specks(R, 30, 110, 0, 200, 100, '#c8a8ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-green */

/** WG planeswalker 3: a leaf-haired dryad healer in a sunlit glade holds out a flowering branch wand and a cupped ball of golden healing light, petals and green motes drifting around her. */
export function pwg3() {
  const R = rng(97703);
  const b = hero(94, 128, 86, { build: 0.9, robe: 1, armL: [1.0, 0.6, 1.8, -0.1], armR: [1.0, 0.5, 2.0, 0.2] });
  const u = b.unit, wd = shaft(b.hands.R, -40, 18, 3), [lx, ly] = b.hands.L, [tx, ty] = wd.top;
  return svg(defsWG([[0, '#1a3a22'], [0.5, '#6a9a52'], [1, '#fff0b0']]), [
    rect('url(#sky)'), ...[[60, 0], [120, 0], [150, 0]].map(([x]) => beam(x, -10, x - 30, 140, 4, 14, '#fff4c8', 0.25)).join(''),
    oak(R, 18, 120, 70, '#24482a'), oak(R, 182, 120, 78, '#24482a'), oak(R, 156, 118, 44, '#2e5a30'),
    ground(120, '#2a4a24'), path('M-6 128H206V146H-6Z', '#1a3418'),
    ...[[30, 124], [44, 130], [140, 126], [168, 130], [120, 132]].map(([x, y]) => circ(x, y, 1.6, '#fff4d0') + circ(x, y, 0.7, '#ffd060')).join(''),
    pool('lh', lx, ly - 2, 28, '#ffe890', 0.85), pool('wd', tx, ty, 14, '#ffe0f0', 0.7),
    g('filter="url(#rim)"', [fig(b), mixed(leafHair(b, -1)), stroke(wd.d, 1.4), stroke(`M${r1(tx - 6)} ${r1(ty + 4)}l-3 -2M${r1(tx - 3)} ${r1(ty + 2)}l1 -4`, 0.9), leaf(tx - 6, ty + 4, 4, -150, SIL), leaf(tx - 3, ty + 2, 4, -80, SIL)]),
    ...[[-0.7, -0.4], [-1.0, 0.3], [-0.2, -0.95]].map(([dx, dy]) => circ(b.head[0] + dx * u, b.head[1] + dy * u, 1.3, '#ffd0e8') + circ(b.head[0] + dx * u, b.head[1] + dy * u, 0.5, '#fff4a0')).join(''),
    circ(lx, ly - 2, 4, '#fff4c0'), circ(lx, ly - 2, 2, '#ffffff'), rays(lx, ly - 2, 5, 10, 10, '#fff0a0', 0.6, 0.8),
    ...[0, 72, 144, 216, 288].map((a) => leaf(tx, ty, 3, a, '#ffd0e8')).join(''), circ(tx, ty, 1, '#fff4a0'),
    leaves(R, 14, 20, 30, 190, 120, '#9ae07a', 3.5), sparkles(R, 12, 40, 40, 160, 110, '#fffbe0', 1.6),
  ]);
}

/** WG planeswalker 4: an elf queen in a crown of leaves and a long gown draws a great bow beneath the giant trees of her forest court, a shining gold arrow nocked and green light streaming from the string. */
export function pwg4() {
  const R = rng(97704);
  const b = hero(84, 128, 90, { build: 0.9, robe: 1.1, armL: [1.2, -0.4, -0.9, -0.75], armR: [1.2, -0.25, 2.6, -0.45] });
  const u = b.unit, [bx, by] = b.hands.R, [dx, dy] = b.hands.L;
  const bowH = 30, bowD = `M${r1(bx - 3)} ${r1(by - bowH)}Q${r1(bx + 9)} ${r1(by)} ${r1(bx - 3)} ${r1(by + bowH)}`;
  const tipX = bx + 26;
  return svg(defsWG([[0, '#0e2a1e'], [0.5, '#3a6a3e'], [1, '#e8d890']]), [
    rect('url(#sky)'),
    ...[[18, 18], [160, 24], [194, 14]].map(([x, w]) => path(`M${x - w / 2} 130Q${x - w * 0.3} 60 ${x - w * 0.35} -4H${x + w * 0.35}Q${x + w * 0.3} 60 ${x + w / 2} 130Z`, '#1e3e26')).join(''),
    path('M100 26Q130 16 170 40M30 50Q60 30 90 34', 'none', 'stroke="#1e3e26" stroke-width="5"'), path(cloud(100, 0, 70) + cloud(30, 4, 50) + cloud(176, 6, 50), '#1a3a22'),
    ...[[44, 60], [130, 50], [176, 70], [10, 80]].map(([x, y]) => stroke(`M${x} ${y - 10}v8`, 0.5, '#c8a860') + pool(`ln${x}`, x, y, 8, '#ffe890', 0.9) + circ(x, y, 1.4, '#fff4c0')).join(''),
    ground(124, '#1e3a20'), path('M-6 130H206V146H-6Z', '#14281a'),
    beam(tipX, by, 210, by - 6, 2, 10, '#fff4c0', 0.4),
    g('filter="url(#rim)"', [fig(b), mixed(leafCrown(b)), path(hair(b, -1, 2.6, 1.0), SIL), stroke(bowD, 2.2), stroke(`M${r1(bx - 3)} ${r1(by - bowH)}L${r1(dx)} ${r1(dy)}L${r1(bx - 3)} ${r1(by + bowH)}`, 0.6)]),
    stroke(`M${r1(dx)} ${r1(dy)}L${r1(tipX)} ${r1(by - 0.5)}`, 2.4, '#ffe890', 'opacity=".6" filter="url(#glow)"'), stroke(`M${r1(dx)} ${r1(dy)}L${r1(tipX)} ${r1(by - 0.5)}`, 1, '#fff8d8'), path(`M${r1(tipX + 5)} ${r1(by - 0.5)}l-6 -3v6Z`, '#fff8d8'),
    pool('tip', tipX + 4, by, 14, '#fff4c0', 0.9), pool('dr', dx, dy, 10, '#b8ff9a', 0.8),
    stroke(`M${r1(bx - 3)} ${r1(by - bowH)}L${r1(dx)} ${r1(dy)}L${r1(bx - 3)} ${r1(by + bowH)}`, 0.5, '#c8ffb0', 'opacity=".8"'),
    leaves(R, 12, 10, 20, 190, 110, '#8ad870', 3.5), sparkles(R, 12, 20, 20, 190, 110, '#fffbe0', 1.6),
  ]);
}

/** WG planeswalker 5: a ponytailed sun ranger on foot charges across a golden savanna at sunrise, her long leaf-bladed spear leveled in both hands and her short cloak streaming, a burst of sunlight and swirling leaves at her back. */
export function pwg5() {
  const R = rng(97705);
  const b = hero(92, 124, 86, { build: 1.0, stance: 1.6, armL: [-0.1, 1.2, -1.4, 1.0], armR: [1.1, 0.7, 2.0, 0.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, deg = (Math.atan2(ry - ly, rx - lx) * 180) / Math.PI - 4, sp = shaft(b.hands.R, deg, 40, 42), [tx, ty] = sp.top;
  const head = `<path d="M0 -3.2Q9 -3 16 0Q9 3 0 3.2Z" transform="translate(${r1(tx)} ${r1(ty)}) rotate(${r1(deg)})"/>`;
  const acacia = (x, y, h) => path(`M${x - 1} ${y}L${x} ${y - h * 0.7}L${x + 1} ${y}Z` + `M${x} ${y - h * 0.5}L${x - h * 0.3} ${y - h * 0.75}M${x} ${y - h * 0.6}L${x + h * 0.25} ${y - h * 0.8}`, '#2a3a1e', `stroke="#2a3a1e" stroke-width="${h * 0.04}"`) + path(`M${x - h * 0.6} ${y - h * 0.75}Q${x} ${y - h * 1.05} ${x + h * 0.6} ${y - h * 0.75}Q${x} ${y - h * 0.68} ${x - h * 0.6} ${y - h * 0.75}Z`, '#2a3a1e');
  return svg(defsWG([[0, '#1e3a3a'], [0.5, '#c8a050'], [1, '#fff0b8']]), [
    rect('url(#sky)'), pool('sun', 40, 92, 90, '#fff4c8', 0.85), rays(40, 92, 20, 200, 26, '#fff0b0', 1.2, 0.45), circ(40, 92, 14, '#fffbe0'),
    acacia(150, 108, 40), acacia(186, 104, 30), acacia(10, 106, 26), ridge(R, 108, 2, 6, '#7a8a48'),
    ground(112, '#6a7a36'), path('M-6 120H206V146H-6Z', '#3e4e22'),
    ...Array.from({ length: 30 }, (_, i) => stroke(`M${r1(i * 7 - 2)} ${r1(124 + (i % 3) * 4)}l${r1(1 + (i % 2))} -6`, 0.8, '#a8b860', 'opacity=".7"')).join(''),
    leaves(R, 16, 0, 40, 90, 120, '#8ae070', 4), vortex(40, 92, 34, '#b8f08a', 3, 1),
    g('filter="url(#rim)"', [path(shortCloak(b, -1, 1.4), SIL), fig(b), path(ponytail(b, -1), SIL), stroke(sp.d, 1.8), head]),
    circ(b.head[0], b.head[1] - u * 0.55, 1.2, '#fff4a0', 'filter="url(#glow)"'),
    pool('tp', tx + 8, ty, 16, '#fff8d0', 0.9), stroke(`M${r1(tx + 2)} ${r1(ty)}l${r1(Math.cos((deg * Math.PI) / 180) * 13)} ${r1(Math.sin((deg * Math.PI) / 180) * 13)}`, 0.6, '#ffffff'),
    stroke('M190 70h-24M196 84h-30M186 98h-16', 0.8, '#fffbe0', 'opacity=".5"'),
    sparkles(R, 14, 0, 20, 200, 110, '#fffbe0', 1.8),
  ]);
}

/** WG planeswalker 6: an antler-crowned oracle stands on the roots of a colossal glowing world tree, her living-wood staff in one hand and her other palm raised to the vast canopy as golden light pours down over tiny villages among its roots. */
export function pwg6() {
  const R = rng(97706);
  const b = hero(100, 128, 80, { build: 0.95, robe: 1, armL: [1.1, -0.7, 1.6, -1.9], armR: [1.0, 0.6, 1.5, 1.3] });
  const u = b.unit, st = shaft(b.hands.R, -88, 36, 32), [lx, ly] = b.hands.L, [tx, ty] = st.top;
  const trunk = [[[90, 74, 9], [80, 56, 6], [62, 40, 3.6], [44, 32, 1.6]], [[92, 70, 9], [96, 46, 7], [100, 26, 4.4], [104, 10, 2]], [[94, 72, 8], [116, 54, 5], [140, 40, 3], [160, 34, 1.4]], [[98, 36, 4], [120, 24, 2.6], [146, 18, 1.2]], [[98, 34, 4], [78, 22, 2.6], [52, 18, 1.2]], [[86, 60, 5], [60, 54, 3], [30, 54, 1.4]], [[96, 52, 5], [130, 50, 3], [170, 56, 1.4]]].map(taper).join('');
  const canopy = Array.from({ length: 26 }, (_, i) => { const a = Math.PI * (1.02 + (i / 25) * 0.96), rr = between(R, 40, 72); return blobPath(100 + Math.cos(a) * rr * 1.45, 64 + Math.sin(a) * rr * 0.85, between(R, 9, 15)); }).join('');
  const town = (x, y) => path(`M${x} ${y}v-5h3v-3l2 -2 2 2v3h4v-4h2v7Z`, '#2a3a1e');
  return svg(defsWG([[0, '#0e2418'], [0.5, '#4a7a3e'], [1, '#ffe8a0']]), [
    rect('url(#sky)'), pool('cn', 100, 30, 100, '#fff0b0', 0.6), rays(100, 30, 30, 200, 30, '#fff4c0', 1.2, 0.4),
    path(canopy, '#2a5a2a', 'opacity=".95"'), specks(R, 50, 20, 0, 180, 60, '#ffe890', 0.5, 1.4),
    path(trunk, '#1e3a1e'), path('M68 128Q82 96 86 70H98Q100 100 114 128Z', '#1e3a1e'), stroke('M76 126Q50 124 20 132M112 126Q150 122 186 132M90 128Q100 134 104 140', 6, '#1e3a1e'),
    glowGlyph(100, 54, 26, '#fff0a0', 10, 0.6),
    ground(130, '#2a4420'), town(14, 130), town(34, 132), town(160, 132), town(180, 130), specks(R, 10, 10, 124, 190, 132, '#ffe8a0', 0.4, 0.8),
    g('filter="url(#rim)"', [fig(b), path(cowl(b, 1), SIL), stroke(antlers(b), u * 0.2), stroke(st.d, 2.2), stroke(`M${r1(tx)} ${r1(ty)}l-4 -6M${r1(tx)} ${r1(ty)}l4 -7M${r1(tx)} ${r1(ty - 2)}l0 -8`, 1.2), leaf(tx - 4, ty - 6, 4, -120, SIL), leaf(tx + 4, ty - 7, 4, -60, SIL)]),
    pool('sd', tx, ty - 6, 16, '#d8ff9a', 0.9), circ(tx, ty - 6, 1.8, '#f8ffe0'),
    pool('lh', lx, ly, 18, '#fff4c0', 0.95), beam(lx, ly, 56, 8, 1, 6, '#fff0b0', 0.4),
    leaves(R, 20, 10, 10, 190, 120, '#9ae07a', 4), sparkles(R, 22, 0, 0, 200, 120, '#fffbe0', 2),
  ]);
}
