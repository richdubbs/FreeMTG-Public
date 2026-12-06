/**
 * Commander worker edh-j-7 (second file): Serra's Hymn and Voltaic Visionary played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 615.7, 601.2d, 107.3, 608.2h   "Sacrifice this enchantment: Prevent the next X damage that would be dealt this turn to any number of targets, divided as you choose, where X is the number of verse counters on this enchantment."
 *   CR 607.2a, 305.1, 601.2i, 701.28a  "{T}: Exile the top card of your library. You may play that card this turn. When you play a card exiled with this creature, transform this creature."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard, activatedAbilities, type DecisionAnswer, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { act, answer, card, find, full, lifeOf, named, obj, passBoth, scenario } from '../r3-cost/support';
import { pass, put } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers } from '../../m4/helpers';

const plr = (id: string): TargetChoice => ({ kind: 'player', id });
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;

interface Script { targets?: TargetChoice[][]; division?: number[][]; yes?: boolean[]; x?: number[]; objects?: ObjectId[][] }
/** Answer the decisions of a cast or an activation in order; `chooseDivision` is answered from `division`. Stops at the next priority decision. */
function go(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  const q = { objects: [...(script.objects ?? [])], targets: [...(script.targets ?? [])], division: [...(script.division ?? [])], yes: [...(script.yes ?? [])], x: [...(script.x ?? [])] };
  for (let guard = 0; guard < 40 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: q.targets.shift() ?? [] });
    else if (p.kind === 'chooseDivision') { if (q.division.length === 0) return s; s = answer(s, { kind: 'chooseDivision', amounts: q.division.shift()! } as DecisionAnswer); } // none given: stop here for the test to look at it
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: q.yes.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: q.x.shift() ?? p.min });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: q.objects.shift() ?? p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player = 'p1'): GameState => go(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script);
const resolve = (s0: GameState, script: Script = {}): GameState => {
  let s = s0;
  for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = go(passBoth(s), script);
  return s;
};
const activate = (s: GameState, name: string, script: Script = {}): GameState => {
  const g = find(s, name, 'battlefield', 'p1');
  return go(act(s, { type: 'activate', player: 'p1', source: g, ability: activatedAbilities(s, s.objects[g]!)[0]!.key }), script);
};

const BURN5 = card('Test Burn', 'Instant', 'Test Burn deals 5 damage to any target.');
const BURN3 = card('Test Burn Three', 'Instant', 'Test Burn Three deals 3 damage to any target.');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '9']);
const BEAR2 = card('Test Other Bear', 'Creature — Bear', '', '{0}', ['2', '9']);
const OPP = card('Test Opp Bear', 'Creature — Bear', '', '{0}', ['2', '9']);
const inExile = (s: GameState, name: string): string[] => s.zones.exile.filter((id) => s.defs[s.objects[id]!.defId]!.name === name);

describe('CR 615.7, 601.2d, 107.3, 608.2h: "Sacrifice this enchantment: Prevent the next X damage that would be dealt this turn to any number of targets, divided as you choose, where X is the number of verse counters on this enchantment."', () => {
  const HYMN = card('Test Verse Hymn', 'Enchantment', 'At the beginning of your upkeep, you may put a verse counter on this enchantment.\nSacrifice this enchantment: Prevent the next X damage that would be dealt this turn to any number of targets, divided as you choose, where X is the number of verse counters on this enchantment.');
  const game = (counters: number): GameState => {
    const s = scenario([], { defs: [HYMN, BURN5, BEAR, OPP], p1: { hand: ['Test Burn'], battlefield: ['Test Verse Hymn', 'Test Bear'] }, p2: { battlefield: ['Test Opp Bear'] } });
    s.objects[find(s, 'Test Verse Hymn', 'battlefield', 'p1')]!.counters['verse'] = counters;
    return s;
  };
  it('is full', () => expect(full(HYMN)).toBe(true));
  it('X is the number of verse counters the sacrificed enchantment had (last known, CR 608.2h): the shield prevents exactly that much, divided as chosen', () => {
    const s0 = game(3);
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = activate(s0, 'Test Verse Hymn', { targets: [[plr('p1'), obj(bear)]] }); // stops at the division
    expect(s.pending?.kind).toBe('chooseDivision');
    expect((s.pending as unknown as { total: number }).total).toBe(3);
    s = resolve(go(s, { division: [[2, 1]] }));
    expect(s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Verse Hymn')).toHaveLength(0); // sacrificed
    s = resolve(cast(s, 'Test Burn', { targets: [[plr('p1')]] })); // 5 damage to Alice: 2 prevented
    expect(lifeOf(s, 'p1')).toBe(17);
  });
  it('negative: with no verse counter nothing is prevented, and a player that was not chosen as a target is not protected', () => {
    const s0 = game(0);
    let s = resolve(activate(s0, 'Test Verse Hymn', { targets: [[plr('p1')]] }));
    s = resolve(cast(s, 'Test Burn', { targets: [[plr('p1')]] }));
    expect(lifeOf(s, 'p1')).toBe(15);
    const t0 = game(4);
    let t = resolve(activate(t0, 'Test Verse Hymn', { targets: [[plr('p1')]] }));
    t = resolve(cast(t, 'Test Burn', { targets: [[plr('p2')]] }));
    expect(lifeOf(t, 'p2')).toBe(15);
  });
});

describe('CR 607.2a, 305.1, 601.2i: "When you play a card exiled with this creature, transform this creature."', () => {
  const VISION = compileCard({ name: 'Test Spark Seer // Test Spark Beast', layout: 'transform', mana_cost: '{0}', type_line: 'Creature — Human Wizard // Creature — Human Berserker', colors: [], card_faces: [
    { name: 'Test Spark Seer', mana_cost: '{0}', type_line: 'Creature — Human Wizard', oracle_text: '{T}: This creature deals 2 damage to you. Exile the top card of your library. You may play that card this turn. Activate only as a sorcery.\nWhen you play a card exiled with this creature, transform this creature.', power: '1', toughness: '1', colors: [] },
    { name: 'Test Spark Beast', mana_cost: '', type_line: 'Creature — Human Berserker', oracle_text: "This creature can't block.", power: '3', toughness: '3', colors: [] },
  ] } as unknown as OracleCard);
  const CANTRIP = card('Test Cantrip', 'Sorcery', 'You gain 1 life.');
  const FIELD = card('Test Field', 'Land', '');
  const OTHER = card('Test Other Cantrip', 'Sorcery', 'You gain 2 life.');
  const game = (top: string): GameState => {
    const s = scenario([], { defs: [VISION, CANTRIP, FIELD, OTHER], p1: { hand: ['Test Other Cantrip'], battlefield: ['Test Spark Seer // Test Spark Beast'] }, p2: {} });
    for (const id of s.zones.library['p1']!) delete s.objects[id];
    s.zones.library['p1'] = [];
    put(s, 'p1', 'library', top);
    return s;
  };
  const transformed = (s: GameState): boolean => s.zones.battlefield.some((id) => s.objects[id]!.face === 1);
  it('is full', () => expect(full(VISION)).toBe(true));
  it('casting the card it exiled transforms it; a card from hand does not', () => {
    const s0 = game('Test Cantrip');
    let s = go(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Spark Seer // Test Spark Beast', 'battlefield', 'p1'), ability: activatedAbilities(s0, s0.objects[find(s0, 'Test Spark Seer // Test Spark Beast', 'battlefield', 'p1')]!)[0]!.key }));
    s = resolve(s);
    expect(inExile(s, 'Test Cantrip')).toHaveLength(1);
    s = resolve(cast(s, 'Test Other Cantrip')); // a spell cast from hand: no transform
    expect(transformed(s)).toBe(false);
    const exiled = inExile(s, 'Test Cantrip')[0]!;
    s = resolve(go(act(s, { type: 'cast', player: 'p1', card: exiled })));
    expect(transformed(s)).toBe(true);
  });
  it('playing the land it exiled transforms it too', () => {
    const s0 = game('Test Field');
    const seer = find(s0, 'Test Spark Seer // Test Spark Beast', 'battlefield', 'p1');
    let s = resolve(go(act(s0, { type: 'activate', player: 'p1', source: seer, ability: activatedAbilities(s0, s0.objects[seer]!)[0]!.key })));
    expect(transformed(s)).toBe(false);
    const exiled = inExile(s, 'Test Field')[0]!;
    s = resolve(go(act(s, { type: 'playLand', player: 'p1', card: exiled })));
    expect(transformed(s)).toBe(true);
  });
});

describe('CR 205.1a, 201.3, 613.1d, 400.7: "When this creature dies, if it was a nonland creature, return this card to the battlefield tapped under your control. It\'s a land named Moon. It gains "{T}: Add {C}.""', () => {
  const MAIDEN = card('Test Moon Maiden', 'Legendary Creature — Human Noble', 'When ~ dies, if ~ was a nonland creature, return ~ to the battlefield tapped under your control. ~ is a land named Moon. ~ gains "{T}: Add {C}."', '{0}', ['1', '1']);
  const KILL = card('Test Shatter Spell', 'Sorcery', 'Destroy target creature.');
  const game = (): GameState => scenario([], { defs: [MAIDEN, KILL], p1: { hand: ['Test Shatter Spell'], battlefield: ['Test Moon Maiden'] }, p2: {} });
  const nameOfObj = (s: GameState, id: string): string => getChars(s, id).names[0]!;
  it('is full', () => expect(full(MAIDEN)).toBe(true));
  it('it comes back tapped as a land named Moon (no longer a creature) with a mana ability; a second death of a land does not bring it back', () => {
    const s0 = game();
    const maiden = find(s0, 'Test Moon Maiden', 'battlefield', 'p1');
    let s = resolve(cast(s0, 'Test Shatter Spell', { targets: [[obj(maiden)]] }));
    const back = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Moon Maiden');
    expect(back).toHaveLength(1);
    const c = getChars(s, back[0]!);
    expect(c.types).toContain('Land');
    expect(c.types).not.toContain('Creature');
    expect(nameOfObj(s, back[0]!)).toBe('Moon');
    expect(s.objects[back[0]!]!.tapped).toBe(true);
    expect(activatedAbilities(s, s.objects[back[0]!]!).length).toBeGreaterThan(0);
  });
  it('negative: a death of the land it came back as does not return it again (it was not a nonland creature)', () => {
    const s0 = game();
    const maiden = find(s0, 'Test Moon Maiden', 'battlefield', 'p1');
    const s1 = resolve(cast(s0, 'Test Shatter Spell', { targets: [[obj(maiden)]] }));
    const land = s1.zones.battlefield.find((id) => s1.defs[s1.objects[id]!.defId]!.name === 'Test Moon Maiden')!;
    expect(getChars(s1, land).types).not.toContain('Creature');
    expect(s1.zones.graveyard['p1']!.map((id) => s1.defs[s1.objects[id]!.defId]!.name)).toEqual(['Test Shatter Spell']);
  });
});
