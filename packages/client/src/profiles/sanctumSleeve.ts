/**
 * The Arcane Sanctum template's card sleeves (CardBack, DeckBox).
 * Crafted from scratch with zero reused assets from Neon Grid, LCARS, or Reality Fracture:
 * - Hand-tooled dark leather and carved basalt tome cover bound in bevelled brass and burnished gold filigree,
 * - Gothic corner clasp shields and stitched gold-leaf inner borders,
 * - Concentric engraved astrolabe rings and decagram geometry,
 * - Top and bottom five-gem mana crowns (lighting up the deck's exact mana colors while keeping unused colors as dark onyx cabochons),
 * - Central eight-point gilded star crest housing the forged gold-and-ivory DigiDice Relic Plaque and twin faceted deck-mana soul-crystals,
 * - Dedicated <=56px miniature LOD (.small) with bold brass frame, octagram star, and oversized deck-color gem (hiding sub-pixel crown beads at hand/pile size),
 * - Separate moving-lights SVG layer (`sanctumLightsSvg`) carrying 24+ `<animate>` elements.
 */
import { COLORS, type Color } from '@openmtg/engine';
import { sleeveById } from '../branding/sleeves';
import { SANCTUM_MANA, mixSanctumHex, sanctumDigiDicePlaqueMarkup } from './sanctumAssets';

const SLEEVE_W = 745;
const SLEEVE_H = 1040;
const RADIUS = 38;
const CX = SLEEVE_W / 2;
const CY = SLEEVE_H / 2;
const SMALL_SLEEVE = 56;

const NEIGHBOUR: Readonly<Record<Color, string>> = {
  W: '#ffe699',
  U: '#5ce1e6',
  B: '#9e7bff',
  R: '#ff8833',
  G: '#8ce64c',
};

interface TomePalette {
  primary: string;
  secondary: string;
  gilt: string;
  leather: string;
}

function tomePalette(colors: readonly Color[]): TomePalette {
  if (colors.length === 0) {
    return {
      primary: '#e0a84b',
      secondary: '#eb6424',
      gilt: '#eab965',
      leather: '#1b120c',
    };
  }
  const c0 = colors[0]!;
  const primary = SANCTUM_MANA[c0];
  const secondary = colors.length >= 2 ? SANCTUM_MANA[colors[1]!] : NEIGHBOUR[c0];
  const gilt = mixSanctumHex('#e2ab4f', primary, 0.24);
  const leather = mixSanctumHex('#150e0a', primary, 0.08);
  return { primary, secondary, gilt, leather };
}

const f1 = (n: number) => n.toFixed(1);

function diamondPath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${f1(cx)},${f1(cy - ry)} L${f1(cx + rx)},${f1(cy)} L${f1(cx)},${f1(cy + ry)} L${f1(cx - rx)},${f1(cy)} Z`;
}

function starCrestPath(cx: number, cy: number, rMaj: number, rMin: number, rVal: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 1 ? rVal : i % 4 === 0 ? rMaj : rMin;
    pts.push(`${f1(cx + Math.cos(a) * r)},${f1(cy + Math.sin(a) * r)}`);
  }
  return `M${pts.join(' L')} Z`;
}

export function sanctumSerial(colors: readonly Color[]): string {
  return `DIGIDICE · SANCTUM · TOME ${colors.length ? colors.join('') : 'C'}`;
}

export function sanctumSleeveSvg(colors: readonly Color[], name: string): string {
  const p = tomePalette(colors);
  const active = new Set<Color>(colors);
  const giltHi = mixSanctumHex(p.gilt, '#ffffff', 0.52);
  const giltDark = mixSanctumHex(p.gilt, '#1c0f05', 0.58);
  const priHi = mixSanctumHex(p.primary, '#ffffff', 0.48);
  const secHi = mixSanctumHex(p.secondary, '#ffffff', 0.42);
  const serial = sanctumSerial(colors);
  const o: string[] = [];

  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${SLEEVE_W}" height="${SLEEVE_H}" viewBox="0 0 ${SLEEVE_W} ${SLEEVE_H}">`);
  o.push(`<title>Arcane Sanctum card back, ${name} sleeve</title>`);
  o.push(`<style>.small{display:none}@media (max-width: ${SMALL_SLEEVE}px){.fine{display:none}.small{display:inline}}</style>`);

  o.push(`<defs>
  <clipPath id="card"><rect width="${SLEEVE_W}" height="${SLEEVE_H}" rx="${RADIUS}"/></clipPath>
  <radialGradient id="leather" cx="50%" cy="50%" r="68%">
    <stop offset="0" stop-color="${mixSanctumHex(p.leather, p.primary, 0.14)}"/>
    <stop offset="0.58" stop-color="${p.leather}"/>
    <stop offset="1" stop-color="#070504"/>
  </radialGradient>
  <radialGradient id="hearth" cx="50%" cy="50%" r="48%">
    <stop offset="0" stop-color="${priHi}" stop-opacity="0.38"/>
    <stop offset="0.48" stop-color="${p.primary}" stop-opacity="0.16"/>
    <stop offset="0.82" stop-color="${p.secondary}" stop-opacity="0.08"/>
    <stop offset="1" stop-color="#000000" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${giltHi}"/>
    <stop offset="0.22" stop-color="${p.gilt}"/>
    <stop offset="0.5" stop-color="#fff8e3"/>
    <stop offset="0.78" stop-color="${p.gilt}"/>
    <stop offset="1" stop-color="${giltDark}"/>
  </linearGradient>
  <linearGradient id="digi-gold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fffdf2"/>
    <stop offset="0.36" stop-color="${giltHi}"/>
    <stop offset="0.75" stop-color="${p.gilt}"/>
    <stop offset="1" stop-color="${giltDark}"/>
  </linearGradient>
  <linearGradient id="ivory-ink" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/>
    <stop offset="0.52" stop-color="#fbf0da"/>
    <stop offset="1" stop-color="#d7b67c"/>
  </linearGradient>
  <linearGradient id="mana-rim" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${priHi}"/>
    <stop offset="0.5" stop-color="${giltHi}"/>
    <stop offset="1" stop-color="${secHi}"/>
  </linearGradient>
  <linearGradient id="crystal-fill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/>
    <stop offset="0.32" stop-color="${priHi}"/>
    <stop offset="0.72" stop-color="${p.primary}"/>
    <stop offset="1" stop-color="${mixSanctumHex(p.secondary, '#1a0806', 0.35)}"/>
  </linearGradient>
  <pattern id="weave" width="28" height="28" patternUnits="userSpaceOnUse">
    <path d="M14 0 L28 14 L14 28 L0 14 Z" fill="none" stroke="${p.gilt}" stroke-opacity="0.09" stroke-width="1.2"/>
  </pattern>
</defs>`);

  o.push(`<g clip-path="url(#card)">`);
  // Embossed leather & basalt cover.
  o.push(`<rect width="${SLEEVE_W}" height="${SLEEVE_H}" fill="url(#leather)"/>`);
  o.push(`<rect class="fine" width="${SLEEVE_W}" height="${SLEEVE_H}" fill="url(#weave)"/>`);
  o.push(`<ellipse cx="${CX}" cy="${CY}" rx="310" ry="430" fill="url(#hearth)"/>`);

  // Outer forged brass border & inner stitched gold-leaf frame.
  o.push(`<rect x="18" y="18" width="${SLEEVE_W - 36}" height="${SLEEVE_H - 36}" rx="28" fill="none" stroke="url(#brass)" stroke-width="8"/>`);
  o.push(`<rect x="34" y="34" width="${SLEEVE_W - 68}" height="${SLEEVE_H - 68}" rx="20" fill="none" stroke="${giltDark}" stroke-width="2.5"/>`);
  o.push(`<rect x="46" y="46" width="${SLEEVE_W - 92}" height="${SLEEVE_H - 92}" rx="15" fill="none" stroke="url(#brass)" stroke-width="3"/>`);
  o.push(`<rect class="fine" x="56" y="56" width="${SLEEVE_W - 112}" height="${SLEEVE_H - 112}" rx="11" fill="none" stroke="${giltHi}" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="6 8"/>`);

  // Four symmetric corner filigree clasp shields.
  const corners: [number, number, number, number][] = [
    [46, 46, 1, 1],
    [SLEEVE_W - 46, 46, -1, 1],
    [46, SLEEVE_H - 46, 1, -1],
    [SLEEVE_W - 46, SLEEVE_H - 46, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    o.push(
      `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">` +
        `<path d="M0,0 L94,0 L76,18 L34,18 L18,34 L18,76 L0,94 Z" fill="url(#brass)" stroke="#1a1008" stroke-width="2"/>` +
        `<path class="fine" d="M22,22 C52,22 64,36 78,56 C58,42 42,58 56,78 C36,64 22,52 22,22 Z" fill="${p.primary}" fill-opacity="0.48" stroke="${giltHi}" stroke-width="1.5"/>` +
        `<circle cx="18" cy="18" r="5.5" fill="#fff9e6" stroke="#241409" stroke-width="1.5"/>` +
      `</g>`,
    );
  }

  // Spine leyline pillars connecting top and bottom crowns to the central oval astrolabe.
  o.push(
    `<g class="fine" fill="none" stroke="url(#brass)" stroke-width="2.4" stroke-opacity="0.78">` +
      `<path d="M${CX},90 L${CX},168 M${CX},${SLEEVE_H - 90} L${CX},${SLEEVE_H - 168}"/>` +
      `<path d="M126,134 Q${CX},194 ${SLEEVE_W - 126},134"/>` +
      `<path d="M126,${SLEEVE_H - 134} Q${CX},${SLEEVE_H - 194} ${SLEEVE_W - 126},${SLEEVE_H - 134}"/>` +
    `</g>`,
  );

  // Central oval astrolabe medallion.
  o.push(`<ellipse cx="${CX}" cy="${CY}" rx="236" ry="342" fill="#0d0806" fill-opacity="0.78" stroke="url(#brass)" stroke-width="7.5"/>`);
  o.push(`<ellipse cx="${CX}" cy="${CY}" rx="218" ry="322" fill="none" stroke="url(#mana-rim)" stroke-width="2.8"/>`);
  o.push(`<ellipse class="fine" cx="${CX}" cy="${CY}" rx="198" ry="298" fill="none" stroke="${giltHi}" stroke-opacity="0.48" stroke-width="1.6" stroke-dasharray="4 10"/>`);

  // Engraved astrolabe spokes inside the oval.
  const spokes: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const x1 = CX + Math.cos(a) * 148;
    const y1 = CY + Math.sin(a) * 190;
    const x2 = CX + Math.cos(a) * 212;
    const y2 = CY + Math.sin(a) * 314;
    spokes.push(`M${f1(x1)},${f1(y1)} L${f1(x2)},${f1(y2)}`);
  }
  o.push(`<path class="fine" d="${spokes.join(' ')}" stroke="${p.gilt}" stroke-opacity="0.38" stroke-width="1.8"/>`);

  // Top & bottom 5-gem mana crowns (inside .fine so <=56px hand/pile miniatures stay crisp without bumpy sub-pixel circles).
  o.push(`<g class="fine">`);
  const crownOffsets = [-0.72, -0.36, 0, 0.36, 0.72];
  const renderCrown = (bottom: boolean) => {
    const order = bottom ? [...COLORS].reverse() : COLORS;
    order.forEach((c, idx) => {
      const off = crownOffsets[idx]!;
      const a = (bottom ? Math.PI / 2 : -Math.PI / 2) + off;
      const gx = CX + Math.cos(a) * 226;
      const gy = CY + Math.sin(a) * 332;
      const lit = active.has(c);
      const hex = SANCTUM_MANA[c];
      const hi = mixSanctumHex(hex, '#ffffff', 0.55);
      o.push(`<circle cx="${f1(gx)}" cy="${f1(gy)}" r="22" fill="#0d0907" stroke="url(#brass)" stroke-width="3.4"/>`);
      if (lit) {
        o.push(`<circle cx="${f1(gx)}" cy="${f1(gy)}" r="29" fill="${hex}" fill-opacity="0.32"/>`);
        o.push(`<path d="${diamondPath(gx, gy, 15, 20)}" fill="${hex}" stroke="#fff8e6" stroke-width="2.2"/>`);
        o.push(`<path d="${diamondPath(gx, gy, 7.5, 10)}" fill="${hi}"/>`);
      } else {
        o.push(`<path d="${diamondPath(gx, gy, 12, 16)}" fill="#1b1512" stroke="${giltDark}" stroke-width="2"/>`);
        o.push(`<path d="${diamondPath(gx, gy, 5, 7)}" fill="${hex}" fill-opacity="0.26"/>`);
      }
    });
  };
  renderCrown(false);
  renderCrown(true);
  o.push(`</g>`);

  // Side cardinal medallions.
  for (const sx of [94, SLEEVE_W - 94]) {
    o.push(`<path d="${diamondPath(sx, CY, 15, 23)}" fill="url(#brass)" stroke="#fff6dc" stroke-width="1.5"/>`);
  }

  // Bespoke central Sanctum Crest: eight-point gilded star medallion.
  o.push(`<path d="${starCrestPath(CX, CY, 166, 140, 102)}" fill="url(#brass)" stroke="#1a0d05" stroke-width="4.5" stroke-linejoin="round"/>`);
  o.push(`<path d="${starCrestPath(CX, CY, 150, 126, 92)}" fill="#0c0705" stroke="url(#mana-rim)" stroke-width="3.2" stroke-linejoin="round"/>`);

  // Detailed crest interior (>56px): twin faceted deck-mana soulstones + forged gold-and-ivory DigiDice Relic Plaque.
  const plaque = sanctumDigiDicePlaqueMarkup({
    goldFill: 'url(#digi-gold)',
    ivoryFill: 'url(#ivory-ink)',
    frameStroke: 'url(#brass)',
    outerHairline: priHi,
    plaqueFill: '#120906',
    glyphStroke: '#1e0d04',
  });
  o.push(`<g class="fine">`);
  o.push(`<path d="${diamondPath(CX, CY - 196, 24, 36)}" fill="url(#crystal-fill)" stroke="#fff9eb" stroke-width="2.8"/>`);
  o.push(`<path d="${diamondPath(CX, CY - 196, 11, 18)}" fill="#ffffff" fill-opacity="0.72"/>`);
  o.push(`<path d="${diamondPath(CX, CY + 196, 24, 36)}" fill="url(#crystal-fill)" stroke="#fff9eb" stroke-width="2.8"/>`);
  o.push(`<path d="${diamondPath(CX, CY + 196, 11, 18)}" fill="#ffffff" fill-opacity="0.72"/>`);
  o.push(`<g transform="translate(${CX} ${CY}) scale(0.92)">${plaque}</g>`);
  o.push(`</g>`);

  // Bold miniature tier (<=56px, battlefield hands & library piles): clean brass border, 4 cardinal studs, and oversized deck-mana soulstone.
  o.push(`<g class="small">`);
  o.push(`<rect x="24" y="24" width="${SLEEVE_W - 48}" height="${SLEEVE_H - 48}" rx="24" fill="none" stroke="url(#brass)" stroke-width="18"/>`);
  o.push(`<ellipse cx="${CX}" cy="${CY}" rx="232" ry="336" fill="none" stroke="url(#mana-rim)" stroke-width="14"/>`);
  o.push(`<path d="${diamondPath(CX, CY - 336, 28, 36)}" fill="url(#crystal-fill)" stroke="#fff9eb" stroke-width="5"/>`);
  o.push(`<path d="${diamondPath(CX, CY + 336, 28, 36)}" fill="url(#crystal-fill)" stroke="#fff9eb" stroke-width="5"/>`);
  o.push(`<path d="${diamondPath(CX, CY, 68, 98)}" fill="url(#crystal-fill)" stroke="#fff9eb" stroke-width="7"/>`);
  o.push(`<path d="${diamondPath(CX, CY, 32, 48)}" fill="#ffffff" fill-opacity="0.8"/>`);
  o.push(`</g>`);

  // Engraved DigiDice Sanctum inscription at top and upside-down at bottom.
  o.push(
    `<g class="fine" fill="${giltHi}" fill-opacity="0.82" font-family="Cinzel, 'Palatino Linotype', Georgia, serif" font-size="14.5" font-weight="600" letter-spacing="3.2" text-anchor="middle">` +
      `<text x="${CX}" y="68">${serial}</text>` +
      `<text transform="rotate(180 ${CX} ${CY})" x="${CX}" y="68">${serial}</text>` +
      `</g>`,
  );

  o.push(`</g></svg>`);
  return o.join('\n');
}

export function sanctumLightsSvg(colors: readonly Color[], name: string): string {
  const p = tomePalette(colors);
  const active = new Set<Color>(colors);
  const giltHi = mixSanctumHex(p.gilt, '#ffffff', 0.58);
  const priHi = mixSanctumHex(p.primary, '#ffffff', 0.5);
  const secHi = mixSanctumHex(p.secondary, '#ffffff', 0.5);
  const o: string[] = [];

  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${SLEEVE_W}" height="${SLEEVE_H}" viewBox="0 0 ${SLEEVE_W} ${SLEEVE_H}">`);
  o.push(`<title>Arcane Sanctum card back, ${name} sleeve, moving lights</title>`);
  o.push(`<style>@media (max-width: ${SMALL_SLEEVE}px){.fine{display:none}}</style>`);
  o.push(`<defs>
  <clipPath id="card"><rect width="${SLEEVE_W}" height="${SLEEVE_H}" rx="${RADIUS}"/></clipPath>
  <linearGradient id="foil-band" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${giltHi}" stop-opacity="0"/>
    <stop offset="0.35" stop-color="${priHi}" stop-opacity="0.18"/>
    <stop offset="0.5" stop-color="#fffdf4" stop-opacity="0.34"/>
    <stop offset="0.65" stop-color="${secHi}" stop-opacity="0.18"/>
    <stop offset="1" stop-color="${giltHi}" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="aura" cx="50%" cy="50%" r="50%">
    <stop offset="0.25" stop-color="${priHi}" stop-opacity="0"/>
    <stop offset="0.62" stop-color="${priHi}" stop-opacity="0.36"/>
    <stop offset="1" stop-color="${p.secondary}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glint" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/>
    <stop offset="0.45" stop-color="${giltHi}" stop-opacity="0.55"/>
    <stop offset="1" stop-color="${giltHi}" stop-opacity="0"/>
  </radialGradient>
</defs>`);

  o.push(`<g clip-path="url(#card)" fill="none" stroke-linecap="round" stroke-linejoin="round">`);

  // Breathing spellfire aura around the oval astrolabe.
  o.push(
    `<ellipse cx="${CX}" cy="${CY}" rx="255" ry="360" fill="url(#aura)">` +
      `<animate attributeName="opacity" values="0.35;0.9;0.35" dur="5.2s" repeatCount="indefinite"/>` +
      `</ellipse>`,
  );

  // Diagonal gold-foil sheen band sweeping across the tome cover.
  o.push(
    `<g class="fine" transform="rotate(-24 ${CX} ${CY})">` +
      `<rect x="-520" y="-260" width="240" height="1620" fill="url(#foil-band)">` +
      `<animate attributeName="x" values="-520;1320;1320" keyTimes="0;0.36;1" dur="7.6s" repeatCount="indefinite"/>` +
      `</rect>` +
      `</g>`,
  );

  // Comets gliding around the outer brass rect and inner oval astrolabe.
  const rectPerim = 2 * (SLEEVE_W - 92 + SLEEVE_H - 92);
  for (let i = 0; i < 4; i++) {
    const col = i % 2 === 0 ? priHi : secHi;
    const dur = (6.4 + i * 0.9).toFixed(1);
    const begin = (-i * 1.7).toFixed(1);
    o.push(
      `<rect x="46" y="46" width="${SLEEVE_W - 92}" height="${SLEEVE_H - 92}" rx="15" stroke="${col}" stroke-opacity="0.5" stroke-width="8" stroke-dasharray="110 ${rectPerim}">` +
        `<animate attributeName="stroke-dashoffset" from="0" to="-${rectPerim}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
        `</rect>`,
      `<rect x="46" y="46" width="${SLEEVE_W - 92}" height="${SLEEVE_H - 92}" rx="15" stroke="#ffffff" stroke-opacity="0.9" stroke-width="2.5" stroke-dasharray="55 ${rectPerim}">` +
        `<animate attributeName="stroke-dashoffset" from="-26" to="-${rectPerim + 26}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
        `</rect>`,
    );
  }

  const ovalPerim = 1765;
  for (let i = 0; i < 4; i++) {
    const col = i % 2 === 0 ? giltHi : priHi;
    const dur = (5.6 + i * 0.8).toFixed(1);
    const dir = i % 2 === 0 ? '-' : '';
    o.push(
      `<ellipse cx="${CX}" cy="${CY}" rx="236" ry="342" stroke="${col}" stroke-opacity="0.52" stroke-width="9" stroke-dasharray="95 ${ovalPerim}">` +
        `<animate attributeName="stroke-dashoffset" from="0" to="${dir}${ovalPerim}" dur="${dur}s" begin="${(-i * 1.4).toFixed(1)}s" repeatCount="indefinite"/>` +
        `</ellipse>`,
      `<ellipse cx="${CX}" cy="${CY}" rx="236" ry="342" stroke="#fffef8" stroke-opacity="0.92" stroke-width="2.6" stroke-dasharray="44 ${ovalPerim}">` +
        `<animate attributeName="stroke-dashoffset" from="-22" to="${dir}${ovalPerim + (dir ? 22 : -22)}" dur="${dur}s" begin="${(-i * 1.4).toFixed(1)}s" repeatCount="indefinite"/>` +
        `</ellipse>`,
    );
  }

  // Sparkling glints on the ten crown gems (brighter on the deck's lit colors).
  const crownOffsets = [-0.72, -0.36, 0, 0.36, 0.72];
  [false, true].forEach((bottom, rowIdx) => {
    const order = bottom ? [...COLORS].reverse() : COLORS;
    order.forEach((c, idx) => {
      const off = crownOffsets[idx]!;
      const a = (bottom ? Math.PI / 2 : -Math.PI / 2) + off;
      const gx = CX + Math.cos(a) * 226;
      const gy = CY + Math.sin(a) * 332;
      const lit = active.has(c);
      const peak = lit ? '0.95' : '0.32';
      const dur = (3.1 + ((idx + rowIdx * 2) % 5) * 0.55).toFixed(2);
      const begin = (-(idx * 0.65 + rowIdx * 1.1)).toFixed(2);
      o.push(
        `<circle class="fine" cx="${f1(gx)}" cy="${f1(gy)}" r="${lit ? 20 : 11}" fill="url(#glint)">` +
          `<animate attributeName="opacity" values="0.06;${peak};0.06" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
          `</circle>`,
      );
    });
  });

  o.push(`</g></svg>`);
  return o.join('\n');
}

const cache = new Map<string, { back: string; lights: string }>();

function pictureUrl(svg: string): string {
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob !== 'undefined') {
      return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    }
  } catch {
    // fall back to a data: URL below
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function pictures(id: string | null | undefined): { back: string; lights: string } {
  const sleeve = sleeveById(id);
  const key = sleeve?.id ?? 'classic';
  let got = cache.get(key);
  if (!got) {
    const colors = sleeve?.colors ?? [];
    const name = sleeve?.name ?? 'Colorless';
    got = { back: pictureUrl(sanctumSleeveSvg(colors, name)), lights: pictureUrl(sanctumLightsSvg(colors, name)) };
    cache.set(key, got);
  }
  return got;
}

export function sanctumSleeveUrl(id: string | null | undefined): string {
  return pictures(id).back;
}

export function sanctumLightsUrl(id: string | null | undefined): string {
  return pictures(id).lights;
}
