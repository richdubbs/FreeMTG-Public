/**
 * Round edh-j-411 (code edhj411): Bludgeon Brawl played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 301.5, 702.6a, 613.1d, 613.1f, 202.3   "Each noncreature, non-Equipment artifact is an Equipment with equip {X} and "Equipped creature gets +X/+0," where X is that artifact's mana value."
 */
import { describe, expect, it } from 'vitest';
import { getChars, legalActions, type GameState, type ObjectId } from '../../../src/index';
import { act, card, drive, find, full, resolveAll, scenario } from '../r4-cost/support';

const BRAWL = card('Test Brawl Field', 'Enchantment', 'Each noncreature, non-Equipment artifact is an Equipment with equip {X} and "Equipped creature gets +X/+0," where X is that artifact\'s mana value.', '{2}{R}');
const GIZMO = card('Test Gizmo', 'Artifact', '', '{3}');
const TRINKET = card('Test Trinket', 'Artifact', '', '{0}');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', '{4}', ['2', '2']);
const SWORD = card('Test Sword', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}', '{2}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
const defs = [BRAWL, GIZMO, TRINKET, GOLEM, SWORD, BEAR];

const lands = (n: number): string[] => Array.from({ length: n }, () => 'Mountain');
const board = (extra: string[], withBrawl: boolean, n: number): GameState =>
  scenario(['Mountain'], { defs, p1: { battlefield: [...lands(n), ...(withBrawl ? ['Test Brawl Field'] : []), ...extra] } });
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const tappedLands = (s: GameState): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Mountain' && s.objects[id]!.tapped).length;
/** Activate the first equip ability of `name` targeting `bear` (the cost paid automatically) and let it resolve. */
const equipTo = (s: GameState, name: string, bear: ObjectId): GameState => resolveAll(drive(act(s, equips(s, name)[0]!.action), { targets: [[{ kind: 'object', id: bear }]] }));
const equips = (s: GameState, name: string) => legalActions(s, 'p1').filter((a) => a.kind === 'activate' && a.object === find(s, name, 'battlefield', 'p1'));

describe('CR 301.5, 702.6a, 613.1d, 613.1f, 202.3: Bludgeon Brawl makes each noncreature, non-Equipment artifact an Equipment with equip {X}', () => {
  it('is full', () => expect(full(BRAWL)).toBe(true));
  it('the artifact is an Equipment with an equip ability; without the enchantment it is neither', () => {
    const s = board(['Test Gizmo', 'Test Bear'], true, 3);
    expect(getChars(s, find(s, 'Test Gizmo', 'battlefield', 'p1'))!.subtypes).toContain('Equipment');
    expect(equips(s, 'Test Gizmo')).toHaveLength(1);
    const t = board(['Test Gizmo', 'Test Bear'], false, 3);
    expect(getChars(t, find(t, 'Test Gizmo', 'battlefield', 'p1'))!.subtypes).not.toContain('Equipment');
    expect(equips(t, 'Test Gizmo')).toHaveLength(0);
  });
  it('equip {3} for a mana value 3 artifact: paying it attaches to the creature, which gets +3/+0 (the artifact\'s mana value)', () => {
    let s = board(['Test Gizmo', 'Test Bear'], true, 3);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    expect(pt(s, bear)).toBe('2/2');
    s = equipTo(s, 'Test Gizmo', bear);
    expect(tappedLands(s)).toBe(3);
    expect(s.objects[find(s, 'Test Gizmo', 'battlefield', 'p1')]!.attachedTo).toBe(bear);
    expect(pt(s, bear)).toBe('5/2');
  });
  it('negative: with only two lands the {3} equip cannot be paid', () => {
    const s = board(['Test Gizmo', 'Test Bear'], true, 2);
    expect(equips(s, 'Test Gizmo')).toHaveLength(0);
  });
  it('a mana value 0 artifact has equip {0} and gives +0/+0', () => {
    let s = board(['Test Trinket', 'Test Bear'], true, 0);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    expect(equips(s, 'Test Trinket')).toHaveLength(1);
    s = equipTo(s, 'Test Trinket', bear);
    expect(tappedLands(s)).toBe(0);
    expect(s.objects[find(s, 'Test Trinket', 'battlefield', 'p1')]!.attachedTo).toBe(bear);
    expect(pt(s, bear)).toBe('2/2');
  });
  it('negative: an artifact creature is not an Equipment and has no equip ability', () => {
    const s = board(['Test Golem', 'Test Bear'], true, 4);
    expect(getChars(s, find(s, 'Test Golem', 'battlefield', 'p1'))!.subtypes).not.toContain('Equipment');
    expect(equips(s, 'Test Golem')).toHaveLength(0);
  });
  it('negative: a real Equipment keeps only its own equip {1}', () => {
    let s = board(['Test Sword', 'Test Bear'], true, 4);
    expect(equips(s, 'Test Sword')).toHaveLength(1);
    s = equipTo(s, 'Test Sword', find(s, 'Test Bear', 'battlefield', 'p1'));
    expect(tappedLands(s)).toBe(1);
  });
  it('the pump is the mana value of the Equipment, not of another artifact', () => {
    let s = board(['Test Gizmo', 'Test Trinket', 'Test Bear'], true, 3);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = equipTo(s, 'Test Trinket', bear);
    expect(pt(s, bear)).toBe('2/2');
    s = equipTo(s, 'Test Gizmo', bear);
    expect(pt(s, bear)).toBe('5/2');
  });
});
