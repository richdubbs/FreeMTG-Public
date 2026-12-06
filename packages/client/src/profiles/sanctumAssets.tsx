/**
 * Original vector artwork, forged gold-and-ivory DigiDice crest, and fantasy iconography crafted exclusively for the Arcane Sanctum UI template.
 * Zero assets or image files are shared with Neon Grid, LCARS, or Reality Fracture, and zero trademarked symbols are used.
 */
import type { ReactNode } from 'react';
import type { Color } from '@openmtg/engine';

export const SANCTUM_MANA: Readonly<Record<Color, string>> = {
  W: '#fff1b8',
  U: '#38b6ff',
  B: '#b975ff',
  R: '#ff5733',
  G: '#3cd070',
};

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixSanctumHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  const ch = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`;
}

/**
 * Forged gold-and-ivory DigiDice vector emblem in local [-100..100, -100..100] coordinates:
 * - Chamfered octagonal brass-and-obsidian reliquary plaque with corner rivets,
 * - Top row "Digi" in burnished gold with twin left arcane leyline conduits and faceted diamond rune-nodes,
 * - Bottom row "Dice" in enchanted warm ivory with twin right arcane leyline conduits and faceted diamond rune-nodes.
 */
export interface DigiDicePlaqueColors {
  goldFill: string;
  ivoryFill: string;
  frameStroke: string;
  outerHairline: string;
  plaqueFill: string;
  glyphStroke: string;
  compact?: boolean;
}

export function sanctumDigiDicePlaqueMarkup(c: DigiDicePlaqueColors): string {
  const sw = c.compact ? '1.8' : '2.1';
  const frameW = c.compact ? '8.5' : '6.5';
  const conduitW = c.compact ? '4.4' : '3.4';

  // Top row "Digi" (burnished gold): open-left chamfered D, i, chamfered descender g, i — optically centered at y = -57..-9.
  const digiD =
    'M-62,-57 L-24,-57 L-11,-44 L-11,-22 L-24,-9 L-62,-9 L-62,-40 L-52,-40 ' +
    'L-52,-19 L-28,-19 L-21,-26 L-21,-40 L-28,-47 L-62,-47 Z';
  const digiI1 = 'M-2,-57 L8,-57 L8,-47 L-2,-47 Z M-2,-40 L8,-40 L8,-9 L-2,-9 Z';
  const digiG =
    'M24,-40 L46,-40 L54,-32 L54,-3 L46,5 L19,5 L19,-3.5 L42.5,-3.5 L44,-5 L44,-11 ' +
    'L24,-11 L16,-19 L16,-32 Z ' +
    'M28,-31 L42,-31 L44,-29 L44,-22 L42,-20 L28,-20 L26,-22 L26,-29 Z';
  const digiI2 = 'M62,-57 L72,-57 L72,-47 L62,-47 Z M62,-40 L72,-40 L72,-9 L62,-9 Z';

  // Bottom row "Dice" (warm enchanted ivory): open-left chamfered D, i, chamfered c, compact runic e ending at x = 62 (y = 9..57).
  const diceD =
    'M-72,9 L-34,9 L-21,22 L-21,44 L-34,57 L-72,57 L-72,26 L-62,26 ' +
    'L-62,47 L-38,47 L-31,40 L-31,26 L-38,19 L-72,19 Z';
  const diceI = 'M-12,9 L-2,9 L-2,19 L-12,19 Z M-12,26 L-2,26 L-2,57 L-12,57 Z';
  const diceC =
    'M32,26 L32,35 L16.5,35 L15,36.5 L15,46.5 L16.5,48 L32,48 L32,57 ' +
    'L14,57 L6,49 L6,34 L14,26 Z';
  const diceE =
    'M46,25 L55,25 L62,32 L62,43.5 L48.5,43.5 L48.5,37.5 L53.5,37.5 L53.5,34.5 L52,33 ' +
    'L48,33 L46.5,34.5 L46.5,47.5 L48,49 L62,49 L62,57 L46,57 L38,49 L38,33 Z';

  // Twin left & right arcane leyline conduits; diamond rune-nodes sit completely clear of glyphs and render on top.
  const conduits = c.compact
    ? `<path d="M-89,-30 L-68,-30 M-89,-16 L-68,-16 M69,39 L89,39 M69,51 L89,51" fill="none" stroke="${c.goldFill}" stroke-width="${conduitW}" stroke-linecap="round"/>`
    : `<path d="M-90,-34 L-80,-34 L-74,-28 L-69,-28 M-90,-10 L-80,-10 L-74,-16 L-69,-16 M71,39 L79,39 L85,35 L90,35 M71,51 L79,51 L85,55 L90,55" fill="none" stroke="${c.goldFill}" stroke-width="${conduitW}" stroke-linecap="round" stroke-linejoin="round"/>`;

  const runeNodes = c.compact
    ? ''
    : [
        `<path d="M-69,-32.2 L-64.8,-28 L-69,-23.8 L-73.2,-28 Z M-69,-20.2 L-64.8,-16 L-69,-11.8 L-73.2,-16 Z" fill="${c.ivoryFill}" stroke="${c.glyphStroke}" stroke-width="1.2"/>`,
        `<path d="M70,34.8 L74.2,39 L70,43.2 L65.8,39 Z M70,46.8 L74.2,51 L70,55.2 L65.8,51 Z" fill="${c.goldFill}" stroke="${c.glyphStroke}" stroke-width="1.2"/>`,
      ].join('');

  const outerRim = c.compact
    ? ''
    : `<rect x="-100" y="-94" width="200" height="188" rx="22" fill="none" stroke="${c.outerHairline}" stroke-width="2.4" stroke-opacity="0.78"/>`;

  const rivets = c.compact
    ? ''
    : `<g fill="${c.ivoryFill}" stroke="${c.glyphStroke}" stroke-width="1.2">` +
      `<circle cx="-68" cy="-84" r="3.2"/><circle cx="68" cy="-84" r="3.2"/>` +
      `<circle cx="-68" cy="84" r="3.2"/><circle cx="68" cy="84" r="3.2"/>` +
      `</g>`;

  return [
    outerRim,
    `<path d="M-68,-84 L68,-84 L90,-62 L90,62 L68,84 L-68,84 L-90,62 L-90,-62 Z" fill="${c.plaqueFill}" stroke="${c.frameStroke}" stroke-width="${frameW}" stroke-linejoin="round"/>`,
    c.compact
      ? ''
      : `<path d="M-64,-76 L64,-76 L82,-58 L82,58 L64,76 L-64,76 L-82,58 L-82,-58 Z" fill="none" stroke="${c.outerHairline}" stroke-width="1.5" stroke-opacity="0.5"/>`,
    conduits,
    `<path fill-rule="evenodd" d="${digiD} ${digiI1} ${digiG} ${digiI2}" fill="${c.goldFill}" stroke="${c.glyphStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    `<path d="${diceD} ${diceI} ${diceC} ${diceE}" fill="${c.ivoryFill}" stroke="${c.glyphStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    runeNodes,
    rivets,
  ].join('');
}

function starOctagramPath(cx: number, cy: number, rMaj: number, rMin: number, rValley: number): string {
  const f1 = (n: number) => n.toFixed(1);
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 1 ? rValley : i % 4 === 0 ? rMaj : rMin;
    pts.push(`${f1(cx + Math.cos(a) * r)},${f1(cy + Math.sin(a) * r)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/**
 * The Arcane Sanctum 3D Relic Seal (512x512 transparent SVG):
 * An eight-pointed gilded bronze octagram medallion inlaid with dark obsidian and crimson enamel, an engraved astrolabe ring carrying five faceted
 * mana gemstones in a pentagon (ivory-gold, sapphire, amethyst, ruby, emerald), and a forged gold-and-ivory Magic-styled DigiDice reliquary seal crowned
 * by a radiant spellfire soulstone.
 */
export function sanctumCrestSvg(): string {
  const cx = 256;
  const cy = 256;
  const f1 = (n: number) => n.toFixed(1);

  // Five faceted mana gems arranged around the astrolabe ring at 72-degree intervals starting at 12 o'clock.
  const pentagonGems: { color: string; core: string; rim: string }[] = [
    { color: SANCTUM_MANA.W, core: '#ffffff', rim: '#f7d87c' },
    { color: SANCTUM_MANA.U, core: '#e6f8ff', rim: '#7bd4ff' },
    { color: SANCTUM_MANA.B, core: '#f3e6ff', rim: '#d09eff' },
    { color: SANCTUM_MANA.R, core: '#fff0e6', rim: '#ff9466' },
    { color: SANCTUM_MANA.G, core: '#eafff0', rim: '#7ef0a6' },
  ];

  const gemsMarkup = pentagonGems
    .map((g, idx) => {
      const a = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
      const gx = cx + Math.cos(a) * 176;
      const gy = cy + Math.sin(a) * 176;
      const deg = (idx * 72).toFixed(1);
      return (
        `<g transform="translate(${f1(gx)} ${f1(gy)}) rotate(${deg})">` +
        `<circle r="22" fill="#100b08" stroke="url(#sc-gold)" stroke-width="3.8"/>` +
        `<path d="M0,-16.5 L13,0 L0,16.5 L-13,0 Z" fill="${g.color}" stroke="${g.rim}" stroke-width="2"/>` +
        `<path d="M0,-9 L6.8,0 L0,9 L-6.8,0 Z" fill="${g.core}"/>` +
        `</g>`
      );
    })
    .join('');

  // Twenty-four astrolabe degree ticks around the brass ring.
  const ticks: string[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const r0 = i % 3 === 0 ? 142 : 147;
    const r1 = 155;
    ticks.push(`M${f1(cx + Math.cos(a) * r0)},${f1(cy + Math.sin(a) * r0)} L${f1(cx + Math.cos(a) * r1)},${f1(cy + Math.cos(a) * 0 + Math.sin(a) * r1)}`);
  }

  const plaque = sanctumDigiDicePlaqueMarkup({
    goldFill: 'url(#sc-digi-gold)',
    ivoryFill: 'url(#sc-dice-ivory)',
    frameStroke: 'url(#sc-gold)',
    outerHairline: '#f2b857',
    plaqueFill: 'url(#sc-plaque)',
    glyphStroke: '#241104',
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">`,
    `<defs>`,
    `  <linearGradient id="sc-gold" x1="0" y1="0" x2="1" y2="1">`,
    `    <stop offset="0" stop-color="#fff8df"/>`,
    `    <stop offset="0.26" stop-color="#f2c464"/>`,
    `    <stop offset="0.54" stop-color="#c9882c"/>`,
    `    <stop offset="0.78" stop-color="#f5cf76"/>`,
    `    <stop offset="1" stop-color="#6e4112"/>`,
    `  </linearGradient>`,
    `  <linearGradient id="sc-digi-gold" x1="0" y1="0" x2="0" y2="1">`,
    `    <stop offset="0" stop-color="#fffdf2"/>`,
    `    <stop offset="0.32" stop-color="#ffd97d"/>`,
    `    <stop offset="0.72" stop-color="#e09b35"/>`,
    `    <stop offset="1" stop-color="#9e5c14"/>`,
    `  </linearGradient>`,
    `  <linearGradient id="sc-dice-ivory" x1="0" y1="0" x2="0" y2="1">`,
    `    <stop offset="0" stop-color="#ffffff"/>`,
    `    <stop offset="0.48" stop-color="#fbf0d9"/>`,
    `    <stop offset="1" stop-color="#d7b67b"/>`,
    `  </linearGradient>`,
    `  <linearGradient id="sc-bronze" x1="0" y1="0" x2="0" y2="1">`,
    `    <stop offset="0" stop-color="#d89d43"/>`,
    `    <stop offset="0.5" stop-color="#7c4b18"/>`,
    `    <stop offset="1" stop-color="#3b2008"/>`,
    `  </linearGradient>`,
    `  <radialGradient id="sc-enamel" cx="50%" cy="42%" r="60%">`,
    `    <stop offset="0" stop-color="#3d1b0e"/>`,
    `    <stop offset="0.55" stop-color="#1a0e0a"/>`,
    `    <stop offset="1" stop-color="#090605"/>`,
    `  </radialGradient>`,
    `  <radialGradient id="sc-plaque" cx="50%" cy="38%" r="65%">`,
    `    <stop offset="0" stop-color="#2c140b"/>`,
    `    <stop offset="0.58" stop-color="#120a07"/>`,
    `    <stop offset="1" stop-color="#070403"/>`,
    `  </radialGradient>`,
    `  <linearGradient id="sc-flame" x1="0" y1="0" x2="0" y2="1">`,
    `    <stop offset="0" stop-color="#ffffff"/>`,
    `    <stop offset="0.35" stop-color="#ffe18c"/>`,
    `    <stop offset="0.75" stop-color="#f06d24"/>`,
    `    <stop offset="1" stop-color="#9e2a0b"/>`,
    `  </linearGradient>`,
    `</defs>`,
    // Outer forged octagram star crest.
    `<path d="${starOctagramPath(cx, cy, 246, 214, 156)}" fill="url(#sc-gold)" stroke="#2b1606" stroke-width="6" stroke-linejoin="round"/>`,
    `<path d="${starOctagramPath(cx, cy, 226, 196, 146)}" fill="url(#sc-enamel)" stroke="url(#sc-bronze)" stroke-width="5" stroke-linejoin="round"/>`,
    // Engraved brass astrolabe band.
    `<circle cx="256" cy="256" r="186" fill="none" stroke="url(#sc-gold)" stroke-width="7.5"/>`,
    `<circle cx="256" cy="256" r="158" fill="url(#sc-enamel)" stroke="url(#sc-gold)" stroke-width="5.5"/>`,
    `<path d="${ticks.join(' ')}" stroke="#f6d584" stroke-opacity="0.72" stroke-width="2.5" stroke-linecap="round"/>`,
    // Crown spellfire soulstone and lower filigree flourish framing the DigiDice seal.
    `<path d="M256,112 L274,136 L256,160 L238,136 Z" fill="url(#sc-flame)" stroke="#fff9e6" stroke-width="3" stroke-linejoin="round"/>`,
    `<path d="M212,374 Q256,392 300,374" fill="none" stroke="url(#sc-gold)" stroke-width="4" stroke-linecap="round"/>`,
    `<path d="M256,374 L265,386 L256,398 L247,386 Z" fill="url(#sc-gold)" stroke="#2b1606" stroke-width="2"/>`,
    // Forged gold-and-ivory DigiDice Relic Plaque at the heart of the crest.
    `<g transform="translate(256 260) scale(1.06)">${plaque}</g>`,
    // Five orbiting mana gemstones on the astrolabe crown.
    gemsMarkup,
    `</svg>`,
  ].join('');
}

/**
 * Dedicated small-scale optical LOD (<56px, used in TopNav at 36px and GameBar at 30px):
 * Strips sub-pixel ticks and tiny outer gems, thickening the 8-point gilded octagram and scaling up the gold-and-ivory DigiDice seal for razor-sharp reading.
 */
export function sanctumCrestSmallSvg(): string {
  const cx = 256;
  const cy = 256;
  const plaque = sanctumDigiDicePlaqueMarkup({
    goldFill: 'url(#scs-gold-ink)',
    ivoryFill: '#fffaf0',
    frameStroke: 'url(#scs-gold)',
    outerHairline: '#f2c464',
    plaqueFill: '#120a07',
    glyphStroke: '#1c0c03',
    compact: true,
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">`,
    `<defs>`,
    `  <linearGradient id="scs-gold" x1="0" y1="0" x2="1" y2="1">`,
    `    <stop offset="0" stop-color="#fff8df"/>`,
    `    <stop offset="0.45" stop-color="#f2c464"/>`,
    `    <stop offset="1" stop-color="#9b5c18"/>`,
    `  </linearGradient>`,
    `  <linearGradient id="scs-gold-ink" x1="0" y1="0" x2="0" y2="1">`,
    `    <stop offset="0" stop-color="#fffbe8"/>`,
    `    <stop offset="0.55" stop-color="#ffd269"/>`,
    `    <stop offset="1" stop-color="#d98c26"/>`,
    `  </linearGradient>`,
    `</defs>`,
    `<path d="${starOctagramPath(cx, cy, 248, 218, 174)}" fill="url(#scs-gold)" stroke="#241104" stroke-width="12" stroke-linejoin="round"/>`,
    `<g transform="translate(256 256) scale(1.26)">${plaque}</g>`,
    `</svg>`,
  ].join('');
}

let cachedCrestUrl: string | null = null;
let cachedCrestSmallUrl: string | null = null;

export function sanctumCrestUrl(): string {
  if (cachedCrestUrl) return cachedCrestUrl;
  cachedCrestUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanctumCrestSvg())}`;
  return cachedCrestUrl;
}

export function sanctumCrestSmallUrl(): string {
  if (cachedCrestSmallUrl) return cachedCrestSmallUrl;
  cachedCrestSmallUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanctumCrestSmallSvg())}`;
  return cachedCrestSmallUrl;
}

// ---- Bespoke Arcane Sanctum UI Icon Paths (24x24, currentColor; rendered inside each package's own SVG wrapper) ----

export type SanctumNavIconName = 'play' | 'decks' | 'replays' | 'images' | 'settings' | 'about';

export const SANCTUM_NAV_PATHS: Readonly<Record<SanctumNavIconName, ReactNode>> = {
  // Crossed broadswords / spellblades with clean depth occlusion (front sword crosses unbroken over rear sword).
  play: (
    <>
      <path d="M19.8 4.2 17.2 4.8 7.1 14.7 9.3 16.9 19.2 6.8Z" fill="currentColor" fillOpacity="0.22" />
      <path d="M5.4 13 11 18.6M8.2 15.8 4.5 19.5" />
      <path d="M4.2 4.2 6.8 4.8 10.2 8.2 8.2 10.2 4.8 6.8Z" fill="currentColor" fillOpacity="0.22" stroke="none" />
      <path d="M8.2 10.2 4.8 6.8 4.2 4.2 6.8 4.8 10.2 8.2" />
      <path d="M15.4 13.2 16.9 14.7M13.2 15.4 14.7 16.9M18.6 13 13 18.6M15.8 15.8l3.7 3.7" />
    </>
  ),
  // Bound leather grimoire tome with spine bands and cover crystal.
  decks: (
    <>
      <path d="M5.5 3.5h12a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V5a1.5 1.5 0 0 1 1.5-1.5Z" />
      <path d="M7.5 3.5v17M4 7.5h3.5M4 16.5h3.5" />
      <path d="M13.2 8.2 16 12l-2.8 3.8L10.4 12Z" fill="currentColor" fillOpacity="0.25" />
    </>
  ),
  // Winged arcane hourglass with falling golden sand.
  replays: (
    <>
      <path d="M6 3.5h12M6 20.5h12" />
      <path d="M7.5 3.5c0 4.5 4.5 6.2 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 6.2-4.5 8.5s4.5 4 4.5 8.5" />
      <path d="M12 11.5v3" />
      <path d="M9.6 18.2h4.8L12 15.8Z" fill="currentColor" stroke="none" />
    </>
  ),
  // Horizontal gilded art frame with radiant star-sun and twin mountain peaks.
  images: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M8 7.2 8.9 8.5 10.2 9.4 8.9 10.3 8 11.6 7.1 10.3 5.8 9.4 7.1 8.5Z" fill="currentColor" stroke="none" />
      <path d="M3.6 17.8 9.6 13l2.6 2.4 3.4-4.6 4.8 7" />
    </>
  ),
  // Eight-spoke alchemical astrolabe wheel & compass rose.
  settings: (
    <>
      <circle cx="12" cy="12" r="7.2" />
      <path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
      <path d="M12 8.2 15.8 12 12 15.8 8.2 12Z" fill="currentColor" fillOpacity="0.22" />
    </>
  ),
  // Slanted unfurled parchment scroll with rolled spiral cylinder ends and script lines.
  about: (
    <>
      <path d="M18.5 3.8H8.2a1.8 1.8 0 0 0 0 3.6h10.3" />
      <circle cx="18.5" cy="5.6" r="1.8" />
      <path d="M8.4 7.4 6.8 16.6M17.2 7.4l-1.6 9.2" />
      <path d="M5.5 16.6h10.3a1.8 1.8 0 0 1 0 3.6H5.5" />
      <circle cx="5.5" cy="18.4" r="1.8" />
      <path d="M10.2 10.6h4.4M9.6 13.5h4.4" />
    </>
  ),
};

export type DeckActionIconName = 'edit' | 'copy' | 'export' | 'trash' | 'search' | 'clear' | 'filter' | 'check' | 'cross' | 'close';

export const SANCTUM_DECK_PATHS: Readonly<Record<DeckActionIconName, ReactNode>> = {
  // Open-right nameplate plaque with wide negative space before an I-beam rename cursor (distinct from adjacent Edit button at 18px).
  edit: (
    <>
      <path d="M12 7.5H4.8A1.8 1.8 0 0 0 3 9.3v5.4a1.8 1.8 0 0 0 1.8 1.8H12" />
      <path d="M6 12h4.5" />
      <path d="M18.2 4.8v14.4M15.6 4.8h5.2M15.6 19.2h5.2" />
    </>
  ),
  // Twin overlapping dog-eared grimoire pages for Duplicate Deck.
  copy: (
    <>
      <path d="M8.5 6.5h6.8L19 10.2V20H8.5Z" />
      <path d="M15.3 6.5v3.7H19" />
      <path d="M5 16.5V3.5h9.5" />
    </>
  ),
  // Unsealing reliquary chest with rising sigil.
  export: (
    <>
      <path d="M12 14.5V4M12 4 8.2 7.8M12 4l3.8 3.8" />
      <path d="M4.5 13.5l2 6h11l2-6" />
    </>
  ),
  // Lidded reliquary trash vessel with top handle and banishing X mark.
  trash: (
    <>
      <path d="M4 6.5h16M9.5 6.5V4.6a1.1 1.1 0 0 1 1.1-1.1h2.8a1.1 1.1 0 0 1 1.1 1.1v1.9" />
      <path d="M6.2 6.5 7.4 19.2a1.5 1.5 0 0 0 1.5 1.3h6.2a1.5 1.5 0 0 0 1.5-1.3L17.8 6.5" />
      <path d="m9.8 11 4.4 4.4M14.2 11l-4.4 4.4" />
    </>
  ),
  // Scrying crystal orb on an ornate wand handle.
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="5.8" />
      <path d="M10.5 7.5 12.5 10.5l-2 3-2-3Z" fill="currentColor" stroke="none" />
      <path d="m14.8 14.8 4.7 4.7" />
    </>
  ),
  clear: <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />,
  // Alchemical chalice filter.
  filter: (
    <>
      <path d="M4.5 5h15l-5.8 7.2V19l-3.4-1.8v-5L4.5 5Z" />
      <path d="M7.5 8.2h9" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.2" />,
  cross: <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />,
  close: <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />,
};

export const SANCTUM_BACK_PATH: ReactNode = (
  <path d="M15.5 4.5 7 12l8.5 7.5L12.8 12Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
);
