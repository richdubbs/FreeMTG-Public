/**
 * Group F, round edh-h-15: the round's readings and engine changes played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler, in two-player games (p1 is the active player of turn 1, p2 of turn 2). Each group has its negative cases. CR cites are from memory (unverified: this
 * session has no Comprehensive Rules text).
 *
 *   CR 205.3m, 613.1d, 613.1f   "Each Bear and Wolf creature you control is a Mount in addition to its other types and has flying." (Jandor, Fortuned Traveler)
 *   CR 205.1b, 613.1d, 613.4b   "This enchantment becomes a 3/2 Badger creature in addition to its other types until end of turn." (Still Life)
 *   CR 611.2a, 500.6            "Until the beginning of your next upkeep, you may play that card." (Elkin Bottle)
 *   CR 611.2a, 500.5, 613.4b    "... base power and toughness become equal to the power and toughness of target creature other than ~ until the end of your next upkeep." (Halfdane)
 *   CR 502.3, 500.1             "Enchanted creature doesn't untap during its controller's untap step if it attacked during its controller's last turn." (Tangle Kelp)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, find, legal, scenario } from '../../m3/scenario';
import { answer } from '../../m12/rules/helpers';
import { declareAttackers, toDeclareAttackers, tweak } from '../../m4/helpers';
import { full, named, pt, resolveAll, settle } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
/** Pass (declaring no attackers and no blockers) until `done`; stops at any other decision, which the caller answers. */
function go(s0: GameState, done: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let guard = 0; !done(s) && guard < 400; guard++) {
    const d = s.pending;
    if (!d || s.result) break;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else break;
  }
  return s;
}
const at = (turn: number, step: GameState['turn']['step']) => (s: GameState): boolean => s.turn.number === turn && s.turn.step === step;
const types = (s: GameState, id: ObjectId): string[] => [...getChars(s, id)!.types];
const subtypes = (s: GameState, id: ObjectId): string[] => [...getChars(s, id)!.subtypes];
const flies = (s: GameState, id: ObjectId): boolean => JSON.stringify(getChars(s, id)!.abilities).includes('"flying"');
const canCast = (s: GameState, who: string, name: string): boolean => legal(s, who, 'cast').some((x) => x.label.includes(name));

const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
const WOLF = mk('Test Wolf', 'Creature — Wolf', '', ['3', '1']);
const OX = mk('Test Ox', 'Creature — Ox', '', ['4', '4']);
const GUIDE = mk('Test Guide', 'Enchantment', 'Each Bear and Wolf creature you control is a Mount in addition to its other types and has flying.');
const STATUE = mk('Test Statue', 'Enchantment', '{0}: This enchantment becomes a 3/2 Badger creature in addition to its other types until end of turn.');
const BOTTLE = mk('Test Bottle', 'Artifact', '{0}: Exile the top card of your library. Until the beginning of your next upkeep, you may play that card.');
const MIMIC = mk('Test Mimic', 'Creature — Shapeshifter', "At the beginning of your upkeep, Test Mimic's base power and toughness become equal to the power and toughness of target creature other than Test Mimic until the end of your next upkeep.", ['1', '1']);
const BRIEF = mk('Test Brief Mimic', 'Creature — Shapeshifter', "At the beginning of your upkeep, Test Brief Mimic's base power and toughness become equal to the power and toughness of target creature other than Test Brief Mimic until your next upkeep.", ['1', '1']);
const KELP = mk('Test Kelp', 'Enchantment — Aura', "Enchant creature\nEnchanted creature doesn't untap during its controller's untap step if it attacked during its controller's last turn.");
const DEFS: CardDef[] = [BEAR, WOLF, OX, GUIDE, STATUE, BOTTLE, MIMIC, BRIEF, KELP];

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d) && !JSON.stringify(d.faces).includes('"op":"manual"'), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 205.3m, 613.1d, 613.1f: "Each Bear and Wolf creature you control is a Mount in addition to its other types and has flying." (Jandor, Fortuned Traveler)', () => {
  const s = scenario([], { p1: { battlefield: ['Test Guide', 'Test Bear', 'Test Wolf', 'Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  const mine = (name: string): ObjectId => find(s, name, 'battlefield', 'p1');
  it('a creature you control with either creature type is a Mount too, keeps its own type and has flying', () => {
    expect(subtypes(s, mine('Test Bear')).sort()).toEqual(['Bear', 'Mount']);
    expect(subtypes(s, mine('Test Wolf')).sort()).toEqual(['Mount', 'Wolf']);
    expect([flies(s, mine('Test Bear')), flies(s, mine('Test Wolf'))]).toEqual([true, true]);
  });
  it('negative: a creature of neither type, and an opponent\'s Bear, are unchanged', () => {
    expect(subtypes(s, mine('Test Ox'))).toEqual(['Ox']);
    expect(flies(s, mine('Test Ox'))).toBe(false);
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    expect(subtypes(s, theirs)).toEqual(['Bear']);
    expect(flies(s, theirs)).toBe(false);
  });
});

describe('CR 205.1b, 613.1d, 613.4b, 514.2: "This enchantment becomes a 3/2 Badger creature in addition to its other types until end of turn." (Still Life)', () => {
  const s0 = scenario([], { p1: { battlefield: ['Test Statue'] }, p2: { battlefield: [] }, defs: DEFS });
  const statue = named(s0, 'Test Statue')[0]!;
  it('negative: before the ability resolves it is only an enchantment', () => {
    expect(types(s0, statue)).toEqual(['Enchantment']);
  });
  it('after it resolves it is a 3/2 Badger creature and still an enchantment; at the next turn it is only an enchantment again', () => {
    const s = resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: statue, ability: 'p:0:0' } as never)));
    expect(types(s, statue).sort()).toEqual(['Creature', 'Enchantment']);
    expect(subtypes(s, statue)).toEqual(['Badger']);
    expect(pt(s, statue)).toBe('3/2');
    const next = go(s, at(2, 'upkeep'));
    expect(types(next, statue)).toEqual(['Enchantment']);
    expect(subtypes(next, statue)).toEqual([]);
  });
});

describe('CR 611.2a, 500.6: "Exile the top card of your library. Until the beginning of your next upkeep, you may play that card." (Elkin Bottle)', () => {
  const start = (): { s: GameState; bear: ObjectId } => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bottle'], library: ['Test Bear'] }, p2: { battlefield: [] }, defs: DEFS });
    const s = resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: named(s0, 'Test Bottle')[0]!, ability: 'p:0:0' } as never)));
    return { s, bear: find(s, 'Test Bear', 'exile', 'p1') };
  };
  it('the card is exiled and may be played this turn', () => {
    const { s, bear } = start();
    expect(s.objects[bear]!.zone).toBe('exile');
    expect(canCast(s, 'p1', 'Test Bear')).toBe(true);
    const played = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: bear } as never)));
    expect(named(played, 'Test Bear')).toHaveLength(1);
  });
  it('the permission lasts through the opponent\'s turn and ends as your next upkeep begins: the card stays exiled (negative)', () => {
    const { s, bear } = start();
    const theirs = go(s, at(2, 'main1'));
    expect(theirs.continuousEffects.length + theirs.reminders.length).toBeGreaterThan(0);
    const upkeep = go(s, at(3, 'upkeep'));
    const main = go(upkeep, at(3, 'main1'));
    expect(main.objects[bear]!.zone).toBe('exile');
    expect(canCast(main, 'p1', 'Test Bear')).toBe(false);
  });
});

describe('CR 611.2a, 500.5, 613.4b, 608.2h: "... become equal to the power and toughness of target creature other than ~ until the end of your next upkeep." (Halfdane)', () => {
  /** p1 controls the Mimic and an Ox (4/4), p2 a Bear (2/2). The upkeep trigger of turn 3 targets the Ox. Returns the state in turn 3's first main phase. */
  const turn3 = (name: string): { s: GameState; mimic: ObjectId; bear: ObjectId } => {
    let s = scenario([], { p1: { hand: [name], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') } as never)));
    const mimic = named(s, name)[0]!;
    s = go(s, (x) => x.turn.number === 3 && x.pending?.kind === 'chooseTargets');
    expect(s.turn.step).toBe('upkeep');
    s = resolveAll(settle(s, { targets: [obj(named(s, 'Test Ox')[0]!)] }));
    return { s: go(s, at(3, 'main1')), mimic, bear: named(s, 'Test Bear')[0]! };
  };
  it('it takes the target\'s power and toughness, and an effect that began during an upkeep does not end with that upkeep', () => {
    const { s, mimic } = turn3('Test Mimic');
    expect(pt(s, mimic)).toBe('4/4');
    expect(pt(go(s, at(4, 'main1')), mimic)).toBe('4/4');
  });
  it('it lasts THROUGH your next upkeep: still 4/4 while that upkeep\'s trigger waits for its target, and it ends as that upkeep ends', () => {
    const { s, mimic, bear } = turn3('Test Mimic');
    const waiting = go(s, (x) => x.turn.number === 5 && x.pending?.kind === 'chooseTargets');
    expect(waiting.turn.step).toBe('upkeep');
    expect(pt(waiting, mimic)).toBe('4/4');
    const resolved = resolveAll(settle(waiting, { targets: [obj(bear)] }));
    expect(resolved.turn.step).toBe('upkeep');
    expect(pt(resolved, mimic)).toBe('2/2'); // the newer effect wins (CR 613.7)
    const draw = go(resolved, at(5, 'draw'));
    expect(pt(draw, mimic)).toBe('2/2');
    expect(draw.continuousEffects.filter((e) => e.duration.d === 'endOfNextStep')).toHaveLength(1); // the effect of turn 3 is gone, the one of turn 5 waits for turn 7
  });
  it('negative: "until your next upkeep" ends as that upkeep begins, so the creature is 1/1 while the trigger waits', () => {
    const { s, mimic } = turn3('Test Brief Mimic');
    expect(pt(s, mimic)).toBe('4/4');
    const waiting = go(s, (x) => x.turn.number === 5 && x.pending?.kind === 'chooseTargets');
    expect(pt(waiting, mimic)).toBe('1/1');
  });
  it('the two values are read once as the ability resolves (CR 608.2h): a counter put on the target later changes nothing', () => {
    const { s, mimic } = turn3('Test Mimic');
    const ox = named(s, 'Test Ox')[0]!;
    const grown = tweak(s, (st) => { st.objects[ox]!.counters['+1/+1'] = 3; });
    expect(pt(grown, ox)).toBe('7/7');
    expect(pt(grown, mimic)).toBe('4/4');
  });
  it('negative: it cannot target itself ("other than ~")', () => {
    let s = scenario([], { p1: { hand: ['Test Mimic'] }, p2: { battlefield: [] }, defs: DEFS });
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Mimic', 'hand', 'p1') } as never)));
    const mimic = named(s, 'Test Mimic')[0]!;
    s = go(s, at(3, 'main1')); // no other creature: the trigger has no legal target and is removed (CR 603.3d)
    expect(s.turn.number).toBe(3);
    expect(pt(s, mimic)).toBe('1/1');
  });
});

describe('CR 502.3, 500.1: "Enchanted creature doesn\'t untap during its controller\'s untap step if it attacked during its controller\'s last turn." (Tangle Kelp)', () => {
  /** p1 puts the Aura on p2's Bear in turn 1. In turn 2 the Bear attacks (or not). Returns the state in p2's upkeep of turn 4. */
  const run = (attacks: boolean): { s: GameState; bear: ObjectId } => {
    let s = scenario([], { p1: { hand: ['Test Kelp'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kelp', 'hand', 'p1') } as never), { targets: [obj(bear)] }));
    expect(s.objects[named(s, 'Test Kelp')[0]!]!.attachedTo).toBe(bear);
    s = go(s, at(2, 'main1'));
    if (attacks) {
      s = declareAttackers(toDeclareAttackers(s), [[bear]]);
      expect(s.objects[bear]!.tapped).toBe(true);
    } else {
      s = tweak(s, (st) => { st.objects[bear]!.tapped = true; }); // tapped some other way
    }
    return { s: go(s, at(4, 'upkeep')), bear };
  };
  it('the opponent\'s enchanted creature attacked in ITS controller\'s last turn: it stays tapped in that player\'s next untap step', () => {
    const { s, bear } = run(true);
    expect(s.turn.activePlayer).toBe('p2');
    expect(s.objects[bear]!.tapped).toBe(true);
  });
  it('then it did not attack in that turn, so it untaps in the untap step after it', () => {
    const { s, bear } = run(true);
    const later = go(s, at(6, 'upkeep'));
    expect(later.objects[bear]!.tapped).toBe(false);
  });
  it('negative: tapped but it did not attack: it untaps', () => {
    const { s, bear } = run(false);
    expect(s.objects[bear]!.tapped).toBe(false);
  });
  it('negative: the attacks of the Aura\'s controller in their own last turn do not matter (the condition is read for the enchanted creature and its controller)', () => {
    let s = scenario([], { p1: { hand: ['Test Kelp'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s, 'Test Ox', 'battlefield', 'p1');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kelp', 'hand', 'p1') } as never), { targets: [obj(bear)] }));
    s = declareAttackers(toDeclareAttackers(s), [[ox]]); // p1 attacks in turn 1
    s = go(s, at(2, 'main1'));
    expect(s.objects[bear]!.tapped).toBe(false);
    s = tweak(s, (st) => { st.objects[bear]!.tapped = true; });
    s = go(s, at(4, 'upkeep'));
    expect(s.objects[bear]!.tapped).toBe(false);
    expect(s.objects[ox]!.tapped).toBe(false); // and the unenchanted attacker untapped in its own controller's untap step
  });
});
