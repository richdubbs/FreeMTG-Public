/**
 * The shared group picture of a card that has no picture of its own: one picture per card type, color mix and mana value (8 and up shared),
 * drawn in scripts/card-art and stored in public/group-art. A card without a group for its exact cost takes the nearest cost of the same group.
 * Lands have one picture per color mix of the mana they make (no cost).
 */
import type { Color } from '@openmtg/engine';
import { artTypesOf, landColorsOf } from './artSeed';
import { CREATURE_KINDS, GROUP_ART_NAMES } from './groupArtNames';

const NAMES = new Set(GROUP_ART_NAMES);
/** Each creature kind's place in the list, most common first: a card with several kinds uses its least common one that has a picture. */
const KIND_RANK = new Map(CREATURE_KINDS.map((k, i) => [k, i]));
const ORDER: readonly Color[] = ['W', 'U', 'B', 'R', 'G'];

/** The mana value of a printed cost such as "{2}{W}{W}" (CR 202.3): X counts 0, a {2/W} symbol 2, every other symbol 1. */
export function manaValueOf(manaCost: string | null | undefined): number {
  if (!manaCost) return 0;
  let total = 0;
  for (const [, sym] of manaCost.matchAll(/\{([^}]+)\}/g)) {
    const s = sym!.toUpperCase();
    if (/^\d+$/.test(s)) total += Number(s);
    else if (s === 'X' || s === 'Y' || s === 'Z') continue;
    else if (/^2\//.test(s)) total += 2;
    else total += 1;
  }
  return total;
}

/** The type letter of a card's group, or '' for creatures (whose pictures are named by colors alone); undefined: no group pictures for this type. */
function typeLetterOf(typeLine: string): string | undefined {
  const types = artTypesOf(typeLine);
  if (types.includes('land')) return 'l';
  if (types.includes('battle')) return 't';
  if (types.includes('planeswalker')) return 'p';
  if (types.includes('creature')) return '';
  if (types.includes('instant')) return 'i';
  if (types.includes('sorcery')) return 's';
  if (types.includes('enchantment')) return 'e';
  if (types.includes('artifact')) return 'a';
  return undefined;
}

/** The land picture: l plus the colors of mana the land makes (any color, or four colors: the five-color picture). */
function landArtOf(typeLine: string, oracleText: string): string | undefined {
  let cs: readonly Color[] = /\bany (?:one )?color\b/i.test(oracleText) ? ORDER : landColorsOf(typeLine, oracleText);
  if (cs.length === 4) cs = ORDER;
  const name = `l${cs.length > 0 ? cs.join('').toLowerCase() : 'c'}`;
  return NAMES.has(name) ? `/group-art/${name}.svg` : undefined;
}

/**
 * The picture of a token by its name: the whole name ("Treasure", "Elf Warrior" as kelfwarrior), else the first of its words that has one
 * ("Zombie Army" as kzombie). Undefined when none is drawn.
 */
export function tokenArtOf(name: string): string | undefined {
  const words = name.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (const k of [words.join(''), ...words]) if (k && NAMES.has(`k${k}`)) return `/group-art/k${k}.svg`;
  return undefined;
}

/**
 * The creature-kind picture of a creature: n plus a kind from its type line plus one color letter (w u b r g, c colorless, m two or more colors).
 * A creature of several kinds ("Human Wizard") uses the least common kind that has a picture in its colors. Undefined when none does.
 */
export function kindArtOf(typeLine: string, colors: readonly Color[]): string | undefined {
  const dash = typeLine.split('//')[0]!.split(/\s[—-]\s/);
  if (dash.length < 2) return undefined;
  const cs = ORDER.filter((c) => colors.includes(c));
  const color = cs.length > 1 ? 'm' : cs.length === 1 ? cs[0]!.toLowerCase() : 'c';
  const kinds = dash[1]!.toLowerCase().split(/[^a-z]+/).filter((k) => KIND_RANK.has(k));
  kinds.sort((a, b) => KIND_RANK.get(b)! - KIND_RANK.get(a)!);
  for (const k of kinds) if (NAMES.has(`n${k}${color}`)) return `/group-art/n${k}${color}.svg`;
  return undefined;
}

/** The URL of the group picture for a card, or undefined when its group has none. */
export function groupArtOf(typeLine: string, colors: readonly Color[], manaCost: string | null | undefined, oracleText = ''): string | undefined {
  const letter = typeLetterOf(typeLine);
  if (letter === undefined) return undefined;
  if (letter === 'l') return landArtOf(typeLine, oracleText);
  if (letter === '') {
    const kind = kindArtOf(typeLine, colors);
    if (kind) return kind;
  }
  const cs = ORDER.filter((c) => colors.includes(c));
  const key = letter + (cs.length > 0 ? cs.join('').toLowerCase() : 'c');
  const cost = Math.min(8, manaValueOf(manaCost));
  for (let d = 0; d <= 8; d++) {
    for (const c of d === 0 ? [cost] : [cost - d, cost + d]) {
      if (c < 0 || c > 8) continue;
      if (NAMES.has(`${key}${c}`)) return `/group-art/${key}${c}.svg`;
    }
  }
  return undefined;
}
