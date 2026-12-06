/**
 * Group E, round edh-e-132: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in 4-player
 * games. Each group has its negative cases. CR cites are from the Comprehensive Rules text of 2026-09-25 (cites not re-checked against the text are listed in the record).
 *
 *   CR 702.16a, 202.3, 613.1f   "Artifacts you control have protection from each mana value among artifacts you control."
 *   CR 702.16a, 202.3, 607.2d   "As ~ enters, choose odd or even. ~ has protection from each mana value of the chosen quality."
 *   CR 702.16a, 614.12a, 608.2d "As ~ enters, choose 2, 3, or 4 at random. ~ has protection from each mana value other than the chosen number."
 *   CR 608.2d, 701.20a, 111.1   "Choose a card type. Target opponent reveals their hand. Create N tokens for each card of the chosen type revealed this way."
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario } from '../../m12/rules/helpers';
import { pass } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { hasQuality, qualityText } from '../../../src/rules/quality';
import { canBeTargeted } from '../../../src/rules/protection';
import { card, full, named, tokens } from '../cmd3/helpers';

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
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options as { id: string }[])[0]!.id] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else break;
  }
  return s;
}

const prot = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.filter((k) => k.keyword === 'protection').map((k) => k.quality ?? '').sort();

describe('CR 702.16a, 202.3: the mana value qualities of rules/quality.ts', () => {
  const at = (manaValue: number) => ({ colors: [], types: [], subtypes: [], supertypes: [], manaValue });
  it('mv:odd / mv:even test the parity of the mana value (zero is even); a source without a mana value matches none', () => {
    expect([0, 2, 4].map((n) => hasQuality(at(n), 'mv:even'))).toEqual([true, true, true]);
    expect([1, 3].map((n) => hasQuality(at(n), 'mv:odd'))).toEqual([true, true]);
    expect([0, 2].map((n) => hasQuality(at(n), 'mv:odd'))).toEqual([false, false]);
    expect([1, 3].map((n) => hasQuality(at(n), 'mv:even'))).toEqual([false, false]);
    expect(hasQuality({ colors: [], types: [], subtypes: [], supertypes: [] }, 'mv:even')).toBe(false);
  });
  it('mv:eq:N and mv:ne:N test one mana value exactly; the old mv:le and mv:ge are unchanged', () => {
    expect(hasQuality(at(3), 'mv:eq:3')).toBe(true);
    expect(hasQuality(at(2), 'mv:eq:3')).toBe(false);
    expect(hasQuality(at(2), 'mv:ne:3')).toBe(true);
    expect(hasQuality(at(3), 'mv:ne:3')).toBe(false);
    expect(hasQuality(at(3), 'mv:le:3') && hasQuality(at(3), 'mv:ge:3') && !hasQuality(at(4), 'mv:le:3')).toBe(true);
    expect(qualityText('mv:ne:3')).toBe('mana value other than 3');
  });
});

describe('CR 702.16a, 202.3, 613.1f: "Artifacts you control have protection from each mana value among artifacts you control."', () => {
  const WARDEN = card('Test Vault Warden', 'Artifact Creature — Construct', 'Artifacts you control have protection from each mana value among artifacts you control.', ['2', '2'], '{2}');
  const TRINKET = card('Test Brass Trinket', 'Artifact', '', undefined, '{1}');
  const IDOL = card('Test Iron Idol', 'Artifact', '', undefined, '{3}');
  const BIG = card('Test Huge Engine', 'Artifact', '', undefined, '{5}');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2'], '{4}');
  const ZERO_ART = card('Test Free Charm', 'Artifact', '', undefined, '{0}');
  const defs = [WARDEN, TRINKET, IDOL, BIG, BEAR];
  it('is automated', () => expect(full(WARDEN)).toBe(true));
  it('every artifact you control has one protection per different mana value among your artifacts (its own included, ascending); other players\' artifacts and non-artifacts count for nothing and get nothing', () => {
    const s = mpScenario({ defs, zones: { p1: { battlefield: ['Test Vault Warden', 'Test Brass Trinket', 'Test Iron Idol', 'Test Plain Bear'] }, p2: { battlefield: ['Test Huge Engine'] } } });
    expect(prot(s, named(s, 'Test Brass Trinket')[0]!)).toEqual(['mv:eq:1', 'mv:eq:2', 'mv:eq:3']);
    expect(prot(s, named(s, 'Test Iron Idol')[0]!)).toEqual(['mv:eq:1', 'mv:eq:2', 'mv:eq:3']);
    expect(prot(s, named(s, 'Test Plain Bear')[0]!)).toEqual([]); // not an artifact
    // a mana value 0 artifact adds protection from mana value 0 (a token's mana value is 0, rulings 2020-11-10); it follows the artifacts as they change
    const s2 = mpScenario({ defs: [...defs, ZERO_ART], zones: { p1: { battlefield: ['Test Vault Warden', 'Test Free Charm'] } } });
    expect(prot(s2, named(s2, 'Test Vault Warden')[0]!)).toEqual(['mv:eq:0', 'mv:eq:2']);
    const s3 = mpScenario({ defs: [...defs, ZERO_ART], zones: { p1: { battlefield: ['Test Vault Warden'] } } });
    expect(prot(s3, named(s3, 'Test Vault Warden')[0]!)).toEqual(['mv:eq:2']);
    expect(prot(s, named(s, 'Test Huge Engine')[0]!)).toEqual([]); // an opponent's artifact: neither gets nor gives
  });
});

describe('CR 702.16a, 202.3, 607.2d: "As ~ enters, choose odd or even. ~ has protection from each mana value of the chosen quality."', () => {
  const VENTURER = card('Test Parity Guard', 'Creature — Knight', 'As ~ enters, choose odd or even.\n~ has protection from each mana value of the chosen quality.', ['2', '2']);
  it('is automated', () => expect(full(VENTURER)).toBe(true));
  for (const [pick, want] of [['odd', 'mv:odd'], ['even', 'mv:even']] as const) {
    it(`chosen ${pick}: the creature has protection from ${want} only`, () => {
      const s0 = mpScenario({ defs: [VENTURER], zones: { p1: { hand: ['Test Parity Guard'] } } });
      const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Parity Guard', 'hand', 'p1') }), (d) => (d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [pick] } as never : undefined));
      const g = named(s1, 'Test Parity Guard')[0]!;
      expect(prot(s1, g)).toEqual([want]);
    });
  }
  it('the protection is played: a mana value 2 source cannot target it when even is chosen (nor a 0), a mana value 3 source can; with odd chosen it is the other way round', () => {
    const EVEN = card('Test Even Spell', 'Instant', 'Test Even Spell deals 1 damage to target creature.', undefined, '{1}{1}');
    const ODD = card('Test Odd Spell', 'Instant', 'Test Odd Spell deals 1 damage to target creature.', undefined, '{3}');
    const ZERO = card('Test Zero Spell', 'Instant', 'Test Zero Spell deals 1 damage to target creature.', undefined, '{0}');
    for (const [pick, blocked, open] of [['even', ['Test Even Spell', 'Test Zero Spell'], ['Test Odd Spell']], ['odd', ['Test Odd Spell'], ['Test Even Spell', 'Test Zero Spell']]] as const) {
      const s0 = mpScenario({ defs: [VENTURER, EVEN, ODD, ZERO], zones: { p1: { hand: ['Test Parity Guard'] }, p2: { hand: ['Test Even Spell', 'Test Odd Spell', 'Test Zero Spell'] } } });
      const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Parity Guard', 'hand', 'p1') }), (d) => (d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [pick] } as never : undefined));
      const guard = getChars(s1, named(s1, 'Test Parity Guard')[0]!)!;
      for (const n of [...blocked, ...open]) {
        const src = getChars(s1, find(s1, n, 'hand', 'p2'))!;
        expect(canBeTargeted(guard, 'p1', src, 'p2'), `${pick}: ${n}`).toBe(!(blocked as readonly string[]).includes(n));
      }
    }
  });
  it('negative: with no choice made (it never entered) there is no protection at all, never protection from everything', () => {
    const s0 = mpScenario({ defs: [VENTURER], zones: { p1: { battlefield: ['Test Parity Guard'] } } });
    expect(prot(s0, named(s0, 'Test Parity Guard')[0]!)).toEqual([]);
  });
});

describe('CR 702.16a, 614.12a, 608.2d: "As ~ enters, choose 2, 3, or 4 at random. ~ has protection from each mana value other than the chosen number."', () => {
  const HAKTOS = card('Test Number Guard', 'Creature — Giant', 'As ~ enters, choose 2, 3, or 4 at random.\n~ has protection from each mana value other than the chosen number.', ['2', '2']);
  it('is automated', () => expect(full(HAKTOS)).toBe(true));
  it('the game picks 2, 3 or 4 (nobody is asked) and the creature has protection from every other mana value: over many games all three numbers come up and only those', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s0 = mpScenario({ defs: [HAKTOS], seed: `edh-e-132-${seed}`, zones: { p1: { hand: ['Test Number Guard'] } } });
      let asked = false;
      const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Number Guard', 'hand', 'p1') }), (d) => { if (d.kind === 'chooseNumber' || d.kind === 'chooseOption') asked = true; return undefined; });
      expect(asked).toBe(false);
      const q = prot(s1, named(s1, 'Test Number Guard')[0]!);
      expect(q.length).toBe(1);
      expect(q[0]).toMatch(/^mv:ne:[234]$/);
      seen.add(q[0]!);
    }
    expect([...seen].sort()).toEqual(['mv:ne:2', 'mv:ne:3', 'mv:ne:4']);
  });
});

describe('CR 608.2d, 701.20a, 111.1: "Choose a card type. Target opponent reveals their hand. Create two 1/1 Saproling tokens for each card of the chosen type revealed this way."', () => {
  const PLAN = card('Test Seed Plan', 'Sorcery', 'Choose a card type. Target opponent reveals their hand. Create two 1/1 green Saproling creature tokens for each card of the chosen type revealed this way.');
  const CRE = card('Test Hand Creature', 'Creature — Bear', '', ['1', '1']);
  const LAND = card('Test Hand Land', 'Land', '');
  it('is automated', () => expect(full(PLAN)).toBe(true));
  const play = (typeName: string) => {
    const s0 = mpScenario({ defs: [PLAN, CRE, LAND], zones: { p1: { hand: ['Test Seed Plan'] }, p2: { hand: ['Test Hand Creature', 'Test Hand Creature', 'Test Hand Land'] } } });
    return drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Seed Plan', 'hand', 'p1') }), (d) => {
      if (d.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never;
      if (d.kind === 'chooseName') return { kind: 'chooseName', name: typeName } as never;
      return undefined;
    });
  };
  it('two tokens for each creature card in the revealed hand', () => expect(tokens(play('Creature')).length).toBe(4));
  it('the chosen type counts only cards of that type: one land card, two tokens', () => expect(tokens(play('Land')).length).toBe(2));
  it('negative: a type no card in the hand has makes no token', () => expect(tokens(play('Instant')).length).toBe(0));
});
