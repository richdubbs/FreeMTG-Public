/**
 * Group E, round edh-n-9: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games. CR cites are from memory and unverified.
 *
 *   CR 614.12a, 701.21a, 613.4b   "As ~ enters, sacrifice any number of creatures. ~'s power becomes the total power of those creatures and its toughness becomes their total toughness."
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario } from '../../m12/rules/helpers';
import { pass } from '../../m3/scenario';
import { card, full, named, pt } from '../cmd3/helpers';

type Dec = { kind: string; options?: ObjectId[] | { id: string }[]; min?: number };
type Pick = (d: Dec) => Parameters<typeof answer>[1] | undefined;
/** Pass priority until the stack is empty, answering every decision with `pick` (undefined: the first legal answer). */
function drive(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let g = 0; g < 80; g++) {
    const d = s.pending as unknown as Dec | undefined;
    if (d === undefined) break;
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    const a = pick(d);
    if (a !== undefined) { s = answer(s, a); continue; }
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options as ObjectId[]).slice(0, d.min ?? 0) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
const inYard = (s: GameState, p: string, defId: string): boolean => (s.zones.graveyard[p] ?? []).some((id) => s.objects[id]!.defId === defId);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '3']);
const OX = card('Test Ox', 'Creature — Ox', '', ['4', '1']);
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1']);
const RELIC = card('Test Relic', 'Artifact', '');
const GLUE = card('Test Glue', 'Creature — Shapeshifter', 'As ~ enters, sacrifice any number of creatures. ~\'s power becomes the total power of those creatures and its toughness becomes their total toughness.', ['0', '0']);
const defs = [GLUE, BEAR, OX, IMP, RELIC];
const start = (): GameState => mpScenario({ defs, zones: { p1: { hand: ['Test Glue'], battlefield: ['Test Bear', 'Test Ox', 'Test Imp', 'Test Relic'] }, p2: { battlefield: ['Test Bear'] } } });

/** Cast the card and answer the "sacrifice any number" choice with the creatures named (an empty list: none). */
function castSacrificing(s0: GameState, names: string[]): { s: GameState; offered: ObjectId[] } {
  let offered: ObjectId[] = [];
  const s1 = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Glue', 'hand', 'p1') });
  const s = drive(s1, (d) => {
    if (d.kind !== 'chooseObjects') return undefined;
    offered = d.options as ObjectId[];
    return { kind: 'chooseObjects', ids: offered.filter((id) => names.includes(s0.objects[id]!.defId)) };
  });
  return { s, offered };
}

describe('CR 614.12a, 701.21a, 613.4b: "As ~ enters, sacrifice any number of creatures. ~\'s power becomes the total power of those creatures and its toughness becomes their total toughness."', () => {
  it('is automated', () => expect(full(GLUE)).toBe(true));
  it('sacrificing a 2/3 and a 4/1 makes it a 6/4; only your creatures are offered (not the relic, not the opponent\'s bear)', () => {
    const s0 = start();
    const { s, offered } = castSacrificing(s0, ['Test Bear', 'Test Ox']);
    expect(offered.length).toBe(3);
    expect(offered.every((id) => s0.objects[id]!.controller === 'p1' && s0.objects[id]!.defId !== 'Test Relic')).toBe(true);
    expect(named(s, 'Test Glue').length).toBe(1);
    expect(pt(s, named(s, 'Test Glue')[0]!)).toBe('6/4');
    expect(inYard(s, 'p1', 'Test Bear') && inYard(s, 'p1', 'Test Ox')).toBe(true);
    expect(named(s, 'Test Imp').length).toBe(1);
    expect(named(s, 'Test Relic').length).toBe(1);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.defId === 'Test Bear').length).toBe(1);
  });
  it('sacrificing none leaves it 0/0, so it dies as a state-based action (CR 704.5f)', () => {
    const { s } = castSacrificing(start(), []);
    expect(named(s, 'Test Glue').length).toBe(0);
    expect(inYard(s, 'p1', 'Test Glue')).toBe(true);
    expect(named(s, 'Test Bear').filter((id) => s.objects[id]!.controller === 'p1').length).toBe(1);
  });
  it('the totals are the sizes the creatures had on the battlefield, counters and all (CR 608.2h)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Glue'], battlefield: [{ name: 'Test Imp', counters: { '+1/+1': 2 } } as never, 'Test Imp'] } } });
    const { s } = castSacrificing(s0, ['Test Imp']);
    expect(pt(s, named(s, 'Test Glue')[0]!)).toBe('4/4');
  });
  it('an earlier "creatures have base power and toughness 1/1" effect still wins over its entry-set size (CR 613.2a, 613.4b)', () => {
    const FLAT = card('Test Flat', 'Enchantment', 'Creatures have base power and toughness 1/1.');
    const s0 = mpScenario({ defs: [...defs, FLAT], zones: { p1: { hand: ['Test Glue'], battlefield: ['Test Flat', 'Test Bear', 'Test Ox'] } } });
    const { s } = castSacrificing(s0, ['Test Bear', 'Test Ox']);
    expect(pt(s, named(s, 'Test Glue')[0]!)).toBe('1/1');
  });
  it('the sacrificed creatures count once each: three creatures give 7/5', () => {
    const { s } = castSacrificing(start(), ['Test Bear', 'Test Ox', 'Test Imp']);
    expect(pt(s, named(s, 'Test Glue')[0]!)).toBe('7/5');
  });
});

describe('CR 614.12a, 701.21a, 604.3: "As ~ enters, sacrifice any number of untapped Forests." / "~\'s power and toughness are each equal to the number of Forests sacrificed as it entered."', () => {
  const STUMP = card('Test Stump', 'Creature — Elemental', "As ~ enters, sacrifice any number of untapped Forests.\n~'s power and toughness are each equal to the number of Forests sacrificed as it entered.");
  const WORLD = [STUMP, card('Test Hound', 'Creature — Hound', '', ['2', '2'])];
  const forests = (s: GameState, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Forest' && s.objects[id]!.controller === p);
  const start2 = (): GameState => mpScenario({ cards: ['Forest'], defs: WORLD, zones: { p1: { hand: ['Test Stump'], battlefield: ['Forest', 'Forest', 'Forest', { name: 'Forest', tapped: true }, 'Test Hound'] }, p2: { battlefield: ['Forest'] } } });
  function cast2(s0: GameState, take: number): { s: GameState; offered: ObjectId[] } {
    let offered: ObjectId[] = [];
    const s1 = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Stump', 'hand', 'p1') });
    const s = drive(s1, (d) => { if (d.kind !== 'chooseObjects') return undefined; offered = d.options as ObjectId[]; return { kind: 'chooseObjects', ids: offered.slice(0, take) }; });
    return { s, offered };
  }
  it('is automated', () => expect(full(STUMP)).toBe(true));
  it('sacrificing two of the three untapped Forests makes it a 2/2; the tapped Forest, the opponent\'s Forest and the Hound are not offered', () => {
    const s0 = start2();
    const { s, offered } = cast2(s0, 2);
    expect(offered.length).toBe(3);
    expect(offered.every((id) => s0.objects[id]!.defId === 'Forest' && s0.objects[id]!.controller === 'p1' && !s0.objects[id]!.tapped)).toBe(true);
    expect(pt(s, named(s, 'Test Stump')[0]!)).toBe('2/2');
    expect(forests(s, 'p1').length).toBe(2);
    expect(forests(s, 'p2').length).toBe(1);
  });
  it('sacrificing three gives a 3/3', () => {
    const { s } = cast2(start2(), 3);
    expect(pt(s, named(s, 'Test Stump')[0]!)).toBe('3/3');
  });
  it('sacrificing none makes it 0/0, so it dies (CR 704.5f)', () => {
    const { s } = cast2(start2(), 0);
    expect(named(s, 'Test Stump').length).toBe(0);
    expect(forests(s, 'p1').length).toBe(4);
  });
});
