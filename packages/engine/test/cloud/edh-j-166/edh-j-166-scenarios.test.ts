/**
 * Commander effort, round edh-j-166: the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler.
 * Alice (p1) and Bob (p2). CR cites are from memory of the Comprehensive Rules and unverified.
 *
 *   CR 613.1f, 702.16a, 201.2         "As long as an opponent controls a creature with flying not named ~, ~ has flying. The same is true for first strike, trample, and protection from any color." (Escaped Shapeshifter)
 *   CR 122.1, 122.6, 608.2d          "When this creature enters, for each kind of counter on permanents you control, you may put your choice of a +1/+1 counter or a counter of that kind on this creature." (Bribe Taker)
 *   CR 602.2, 602.2a, 605.1a, 605.3b   "Remove a charge counter from ~: Add {C}. Any player may activate this ability but only during their turn before the end step." (Mana Cache)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { activatedAbilities } from '../../../src/rules/abilities';
import { localIndex } from '../../m5/parser/support';
import { settle } from '../cmd3/helpers';
import { act, advanceTo, answer, find, pass, reject, scenario } from '../../m3/scenario';

function mk(name: string, type: string, text: string, o: { cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const localCard = (name: string): OracleCard => localIndex()!.find((c) => c.name === name)!;
const poolOf = (s: GameState, i: number): string => s.players[i]!.manaPool.map((u) => u.type).sort().join('');

describe('CR 602.2, 605.1a: "Remove a charge counter from ~: Add {C}. Any player may activate this ability but only during their turn before the end step."', () => {
  const CACHE = mk('Test Cache', 'Enchantment', 'Remove a charge counter from this enchantment: Add {C}. Any player may activate this ability but only during their turn before the end step.');
  const TAPPER = mk('Test Tapper', 'Artifact', '{T}, Remove a charge counter from this artifact: Add {C}. Any player may activate this ability.');
  const board = (): GameState => {
    const s = scenario([], { defs: [CACHE, TAPPER], p1: { battlefield: ['Test Cache', 'Test Tapper'] } });
    const c = find(s, 'Test Cache', 'battlefield', 'p1');
    s.objects[c]!.counters['charge'] = 2;
    s.objects[find(s, 'Test Tapper', 'battlefield', 'p1')]!.counters['charge'] = 2;
    return s;
  };
  const key = (s: GameState, id: ObjectId): string => activatedAbilities(s, s.objects[id]!)[0]!.key;
  const go = (s: GameState, who: string, id: ObjectId): GameState => act(s, { type: 'activate', player: who, source: id, ability: key(s, id) } as never);
  it('is automated; a mana ability with {T} that any player may activate is not', () => {
    expect(full(CACHE), JSON.stringify(CACHE.automation)).toBe(true);
    expect(full(TAPPER)).toBe(false);
  });
  it('the opponent (not the controller) adds {C} to their own pool during their own turn, before the end step', () => {
    let s = advanceTo(board(), 4, 'main1'); // p2's turn
    const cache = find(s, 'Test Cache', 'battlefield', 'p1');
    s = go(s, 'p2', cache);
    expect(poolOf(s, 1)).toBe('C');
    expect(poolOf(s, 0)).toBe('');
    expect(s.objects[cache]!.counters['charge']).toBe(1);
    expect(s.objects[cache]!.controller).toBe('p1');
  });
  it('the controller may use it in their own turn (any step before the end step)', () => {
    for (const step of ['upkeep', 'main1', 'declareAttackers', 'main2'] as const) {
      const s0 = advanceTo(board(), 3, step);
      const cache = find(s0, 'Test Cache', 'battlefield', 'p1');
      expect(poolOf(go(s0, 'p1', cache), 0), step).toBe('C');
    }
  });
  it('nobody may use it in the end step, and the opponent may not use it during the controller\'s turn', () => {
    const e = advanceTo(board(), 3, 'end');
    const cache = find(e, 'Test Cache', 'battlefield', 'p1');
    expect(reject(e, { type: 'activate', player: 'p1', source: cache, ability: key(e, cache) } as never).message).toMatch(/condition/i);
    const m = pass(advanceTo(board(), 3, 'main1')); // p2 holds priority in p1's main phase
    expect(reject(m, { type: 'activate', player: 'p2', source: cache, ability: key(m, cache) } as never).message).toMatch(/condition/i);
    const o = advanceTo(board(), 4, 'end');
    expect(reject(o, { type: 'activate', player: 'p2', source: cache, ability: key(o, cache) } as never).message).toMatch(/condition/i);
  });
  it('it cannot be activated with no charge counter left', () => {
    const s = advanceTo(board(), 4, 'main1');
    const cache = find(s, 'Test Cache', 'battlefield', 'p1');
    s.objects[cache]!.counters['charge'] = 0;
    expect(reject(s, { type: 'activate', player: 'p2', source: cache, ability: key(s, cache) } as never).message.length).toBeGreaterThan(0);
  });
});

describe('CR 613.1f, 702.16a, 201.2: Escaped Shapeshifter shares the keywords of the creatures its opponents control', () => {
  const kwOf = (s: GameState, id: ObjectId): string[] => getChars(s, id).keywords.map((k) => (k.quality !== undefined ? `${k.keyword} ${k.quality}` : k.keyword)).sort();
  const creature = (name: string, text: string, kws: string[]): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bird', oracle_text: text, colors: [], keywords: kws, power: '1', toughness: '1' } as OracleCard);
  const FLIER = creature('Test Flier', 'Flying', ['Flying']);
  const MULTI = creature('Test Duelist', 'First strike\nTrample\nReach', ['First strike', 'Trample', 'Reach']);
  const PRO = creature('Test Warden', 'Protection from red', ['Protection']);
  const board = (mine: string[], theirs: string[]): GameState => scenario(['Escaped Shapeshifter'], { defs: [FLIER, MULTI, PRO], p1: { battlefield: ['Escaped Shapeshifter', ...mine] }, p2: { battlefield: theirs } });
  it('is automated, from the card itself', () => {
    const d = compileCard(JSON.parse(JSON.stringify(localCard('Escaped Shapeshifter'))) as OracleCard);
    expect(full(d), JSON.stringify(d.automation)).toBe(true);
  });
  it('an opponent\'s flier, first striker and trampler give it flying, first strike and trample, but not reach', () => {
    const s = board([], ['Test Flier', 'Test Duelist']);
    const me = find(s, 'Escaped Shapeshifter', 'battlefield', 'p1');
    expect(kwOf(s, me)).toEqual(['first strike', 'flying', 'trample']);
  });
  it('a creature of its own controller shares nothing, and with no opposing creature it has no keyword', () => {
    const s = board(['Test Flier'], []);
    expect(kwOf(s, find(s, 'Escaped Shapeshifter', 'battlefield', 'p1'))).toEqual([]);
  });
  it('protection: the colors an opposing creature is protected from', () => {
    const s = board([], ['Test Warden']);
    expect(kwOf(s, find(s, 'Escaped Shapeshifter', 'battlefield', 'p1')).join()).toMatch(/protection/);
  });
  it('protection from a color is shared; protection from artifacts or from everything is not (colors only)', () => {
    const ART = creature('Test Plated', 'Protection from artifacts', ['Protection']);
    const ALL = creature('Test Ghost', 'Protection from everything', ['Protection']);
    const red = board([], ['Test Warden']);
    expect(kwOf(red, find(red, 'Escaped Shapeshifter', 'battlefield', 'p1'))).toEqual(['protection color:R']);
    for (const d of [ART, ALL]) {
      const s = scenario(['Escaped Shapeshifter'], { defs: [d], p1: { battlefield: ['Escaped Shapeshifter'] }, p2: { battlefield: [d.name] } });
      expect(kwOf(s, find(s, 'Escaped Shapeshifter', 'battlefield', 'p1')), d.name).toEqual([]);
    }
  });
  it('another Escaped Shapeshifter (same name) of an opponent shares nothing (not named)', () => {
    const s = scenario(['Escaped Shapeshifter'], { defs: [FLIER], p1: { battlefield: ['Escaped Shapeshifter'] }, p2: { battlefield: ['Escaped Shapeshifter', 'Test Flier'] } });
    const other = Object.values(s.objects).find((o) => o.defId === 'Escaped Shapeshifter' && o.controller === 'p2')!;
    expect(kwOf(s, other.id)).toEqual([]); // the only creature of its opponent is the first Shapeshifter, which has no keyword itself
  });
});

describe('CR 122.1, 122.6, 608.2d: "for each kind of counter on permanents you control, you may put your choice of a +1/+1 counter or a counter of that kind on this creature."', () => {
  const TAKER = compileCard({ name: 'Test Taker', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Human Rogue', oracle_text: 'Trample\nWhen this creature enters, for each kind of counter on permanents you control, you may put your choice of a +1/+1 counter or a counter of that kind on this creature.', colors: [], keywords: ['Trample'], power: '1', toughness: '1' } as OracleCard);
  const IDOL = compileCard({ name: 'Test Idol', layout: 'normal', mana_cost: '{0}', type_line: 'Artifact', oracle_text: '', colors: [], keywords: [] } as OracleCard);
  const cnt = (s: GameState, id: ObjectId, k: string): number => s.objects[id]!.counters[k] ?? 0;
  const board = (): GameState => {
    const s = scenario([], { defs: [TAKER, IDOL], p1: { hand: ['Test Taker'], battlefield: ['Test Idol', 'Test Idol'] }, p2: { battlefield: ['Test Idol'] } });
    const idols = Object.values(s.objects).filter((o) => o.defId === 'Test Idol');
    const mine = idols.filter((o) => o.controller === 'p1');
    mine[0]!.counters['charge'] = 2;
    mine[1]!.counters['charge'] = 1; // the same kind twice counts once
    mine[1]!.counters['+1/+1'] = 1;
    idols.find((o) => o.controller === 'p2')!.counters['doom'] = 3; // an opponent's counters are not read
    return advanceTo(s, 3, 'main1');
  };
  /** Casts the creature and answers each per-kind question with the next scripted pick (a kind label fragment, or null to decline). */
  const run = (picks: (string | null)[]): { s: GameState; asked: string[][] } => {
    let s = settle(act(board(), { type: 'cast', player: 'p1', card: find(board(), 'Test Taker', 'hand', 'p1') } as never));
    const asked: string[][] = [];
    for (let guard = 0; guard < 40 && (s.pending !== undefined && s.pending !== null || s.zones.stack.length > 0); guard++) {
      const d = s.pending as { kind: string; options?: { id: string; label: string }[]; prompt?: string } | null | undefined;
      if (d?.kind === 'chooseOption') {
        asked.push(d.options!.map((o) => o.label));
        const want = picks.shift() ?? null;
        const o = want === null ? undefined : d.options!.find((x) => x.label.includes(want));
        s = answer(s, { kind: 'chooseOption', ids: o === undefined ? [] : [o.id] });
      } else if (d !== undefined && d !== null && d.kind !== 'priority') s = settle(s);
      else s = pass(s);
    }
    return { s, asked };
  };
  it('is automated', () => {
    expect(full(TAKER), JSON.stringify(TAKER.automation)).toBe(true);
  });
  it('asks once per kind of counter among the controller\'s permanents (two kinds: charge and +1/+1; the opponent\'s doom is not read) and puts what was chosen', () => {
    const { s, asked } = run(['a charge', 'a +1/+1']);
    expect(asked.length).toBe(2);
    expect(asked[0]!.some((l) => l.includes('charge'))).toBe(true);
    expect(asked[0]!.some((l) => l.includes('+1/+1'))).toBe(true);
    expect(asked[1]!.length).toBe(1); // for the +1/+1 kind, the one option
    const taker = find(s, 'Test Taker', 'battlefield', 'p1');
    expect(cnt(s, taker, 'charge')).toBe(1);
    expect(cnt(s, taker, '+1/+1')).toBe(1);
    expect(cnt(s, taker, 'doom')).toBe(0);
  });
  it('the +1/+1 option for a kind and declining the other: one +1/+1 counter, no charge counter', () => {
    const { s } = run(['a +1/+1', null]);
    const taker = find(s, 'Test Taker', 'battlefield', 'p1');
    expect(cnt(s, taker, '+1/+1')).toBe(1);
    expect(cnt(s, taker, 'charge')).toBe(0);
  });
  it('declining both: no counters at all', () => {
    const { s } = run([null, null]);
    const taker = find(s, 'Test Taker', 'battlefield', 'p1');
    expect(Object.values(s.objects[taker]!.counters).reduce((a, b) => a + b, 0)).toBe(0);
  });
});
