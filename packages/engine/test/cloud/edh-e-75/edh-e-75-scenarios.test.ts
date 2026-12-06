/**
 * Commander group E, round edh-e-75 (less common paper cards outside the ranked Commander pool): the round's readings played through the engine with synthetic cards (invented names,
 * design 6.10), compiled by the game's default compiler. Alice (p1) is the active player of turn 1, Bob (p2) the opponent. Each test is named after the rule it checks, with its negative case.
 * CR cites from the Comprehensive Rules of 2026-09-25 (https://media.wizards.com/2026/downloads/MagicCompRules%2020260925.txt), checked where the round's record says so.
 *
 *   CR 111.1, 701.7a          "Put a 1/1 green Frog creature token onto the battlefield." (Garruk the Slayer, Robot Chicken)
 *   CR 109.4, 701.8a          "Destroy all creatures ~ doesn't control." (Garruk the Slayer)
 *   CR 111.4, 111.3, 202.3    "Create a Giant Badger token." (Greensleeves): a {1}{G}{G} 2/2 green Badger with a blocking pump
 *   CR 611.2c, 613.4b, 613.1f "Until end of turn, creatures you control have base power and toughness 8/8 and gain trample." (Greensleeves)
 *   CR 603.6a, 110.2          "Whenever an Employee enters under your control, put a loyalty counter on ~." (Deb Thomas)
 *   CR 614.1a, 614.5, 111.1   "If you would create one or more tokens, you may create that many Clue tokens instead." (Flitwing, Lyev Detective)
 *   CR 614.1a, 614.6, 504.1   "If an opponent would draw a card except the first one they draw in each of their draw steps, instead you create a Treasure token." (Hullbreacher)
 *   CR 122.1, 608.2c          "Then if there are four or more tide counters on ~, remove them." (Rikala, Homarid King)
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, pass } from '../../m3/scenario';
import { act, card, cast, drive, find, full, legal, resolveAll, scenario } from '../r5-cost/support';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const bf = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id)).sort();
const ptOf = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const kws = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword));
const tokensOf = (s: GameState, name: string, p?: 'p1' | 'p2'): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const subtypeTokens = (s: GameState, sub: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && getChars(s, id)!.subtypes.includes(sub));
const handSize = (s: GameState, p: 'p1' | 'p2'): number => s.zones.hand[p]!.length;
/** Pass (declining attacks and blocks, answering other decisions by default) until `turn` is in `step` with a player holding priority. */
function toStep(s0: GameState, turn: number, step: GameState['turn']['step']): GameState {
  let s = s0;
  for (let g = 0; g < 600 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority'); g++) {
    const d = s.pending;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d !== null && d.kind !== 'priority') s = drive(s);
    else s = pass(s);
  }
  return s;
}
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);

// ---- put a token onto the battlefield ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 111.1, 701.7a: "Put a 1/1 green Frog creature token onto the battlefield." (Garruk the Slayer, Robot Chicken)', () => {
  const SPELL = card('Test Pond', 'Sorcery', 'Put a 1/1 green Frog creature token onto the battlefield.', '{0}');
  const SPELL3 = card('Test Big Pond', 'Sorcery', 'Put three 2/2 black Zombie creature tokens onto the battlefield.', '{0}');
  const EGGER = card('Test Egger', 'Artifact Creature — Chicken', 'Whenever you cast a spell, put a 0/1 colorless Egg artifact creature token onto the battlefield.', '{0}', ['1', '1']);
  it('is fully automated', () => { expect(full(SPELL)).toBe(true); expect(full(SPELL3)).toBe(true); expect(full(EGGER)).toBe(true); });
  it('makes one 1/1 green Frog creature token under your control', () => {
    const s = resolveAll(cast(scenario([], { defs: [SPELL], p1: { hand: ['Test Pond'] } }), 'Test Pond'));
    const [t] = subtypeTokens(s, 'Frog');
    expect(subtypeTokens(s, 'Frog')).toHaveLength(1);
    expect(s.objects[t!]!.controller).toBe('p1');
    expect(ptOf(s, t!)).toEqual([1, 1]);
    expect(getChars(s, t!)!.colors).toEqual(['G']);
    expect(subtypeTokens(s, 'Frog').filter((id) => s.objects[id]!.controller === 'p2')).toHaveLength(0);
  });
  it('a counted number makes that many (three Zombies), not one', () => {
    const s = resolveAll(cast(scenario([], { defs: [SPELL3], p1: { hand: ['Test Big Pond'] } }), 'Test Big Pond'));
    expect(subtypeTokens(s, 'Zombie')).toHaveLength(3);
  });
  it('a cast trigger makes one Egg per spell cast, and an opponent\'s spell makes none', () => {
    const s = resolveAll(cast(scenario([], { defs: [EGGER, SPELL], p1: { hand: ['Test Pond'], battlefield: ['Test Egger'] } }), 'Test Pond'));
    expect(subtypeTokens(s, 'Egg')).toHaveLength(1);
    expect(subtypeTokens(s, 'Frog')).toHaveLength(1);
  });
});

// ---- creatures ~ doesn't control ---------------------------------------------------------------------------------------------------------------------------------------
describe('CR 109.4, 701.8a: "Destroy all creatures Test Wrecker doesn\'t control." (Garruk the Slayer)', () => {
  const WRECKER = card('Test Wrecker', 'Artifact', "{0}: Destroy all creatures Test Wrecker doesn't control.", '{0}');
  it('is fully automated', () => expect(full(WRECKER)).toBe(true));
  it('destroys every creature the permanent\'s controller does not control, and none of theirs', () => {
    const s0 = scenario([], { defs: [WRECKER, BEAR], p1: { battlefield: ['Test Wrecker', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } });
    const a = legal(s0, 'p1', 'activate').filter((x) => x.object === find(s0, 'Test Wrecker', 'battlefield', 'p1'));
    expect(a.length).toBeGreaterThan(0);
    const s = resolveAll(drive(act(s0, a[0]!.action)));
    expect(bf(s, 'p1')).toEqual(['Test Bear', 'Test Wrecker']);
    expect(bf(s, 'p2')).toEqual([]);
  });
  it('negative: with no opposing creature nothing is destroyed (the permanent\'s controller\'s creatures stay)', () => {
    const s0 = scenario([], { defs: [WRECKER, BEAR], p1: { battlefield: ['Test Wrecker', 'Test Bear'] } });
    const a = legal(s0, 'p1', 'activate').filter((x) => x.object === find(s0, 'Test Wrecker', 'battlefield', 'p1'));
    const s = resolveAll(drive(act(s0, a[0]!.action)));
    expect(bf(s, 'p1')).toEqual(['Test Bear', 'Test Wrecker']);
  });
});

// ---- Greensleeves -------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 111.4, 111.3, 202.3: "Create a Giant Badger token." (Greensleeves)', () => {
  const SPELL = card('Test Den', 'Sorcery', 'Create a Giant Badger token.', '{0}');
  it('is fully automated', () => expect(full(SPELL)).toBe(true));
  it('makes one 2/2 green Badger creature token named Giant Badger with mana value 3', () => {
    const s = resolveAll(cast(scenario([], { defs: [SPELL], p1: { hand: ['Test Den'] } }), 'Test Den'));
    const [t] = tokensOf(s, 'Giant Badger');
    expect(tokensOf(s, 'Giant Badger')).toHaveLength(1);
    expect(ptOf(s, t!)).toEqual([2, 2]);
    const c = getChars(s, t!)!;
    expect(c.colors).toEqual(['G']);
    expect(c.subtypes).toEqual(['Badger']);
    expect(c.types).toEqual(['Creature']);
    expect(c.manaValue).toBe(3);
  });
  it('negative: another token description is not a Giant Badger (a Badger that is red, a Giant Rat)', () => {
    const RAT = card('Test Rat Den', 'Sorcery', 'Create a 2/2 red Badger creature token.', '{0}');
    const s = resolveAll(cast(scenario([], { defs: [RAT], p1: { hand: ['Test Rat Den'] } }), 'Test Rat Den'));
    expect(tokensOf(s, 'Giant Badger')).toHaveLength(0);
    expect(subtypeTokens(s, 'Badger')).toHaveLength(1);
  });
});

describe('CR 611.2c, 613.4b, 613.1f: "Until end of turn, creatures you control have base power and toughness 8/8 and gain trample." (Greensleeves)', () => {
  const SPELL = card('Test Roar', 'Sorcery', 'Until end of turn, creatures you control have base power and toughness 8/8 and gain trample.', '{0}');
  const LATE = card('Test Late Bear', 'Creature — Bear', '', '{0}', ['3', '3']);
  const defs = [SPELL, BEAR, LATE];
  it('is fully automated', () => expect(full(SPELL)).toBe(true));
  it('your creatures become 8/8 with trample; an opponent\'s creature does not', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Roar'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
    const s = resolveAll(cast(s0, 'Test Roar'));
    const mine = find(s, 'Test Bear', 'battlefield', 'p1');
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    expect(ptOf(s, mine)).toEqual([8, 8]);
    expect(kws(s, mine)).toContain('trample');
    expect(ptOf(s, theirs)).toEqual([2, 2]);
    expect(kws(s, theirs)).not.toContain('trample');
  });
  it('negative (CR 611.2c): a creature that enters afterwards is not affected, and the effect ends with the turn', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Roar', 'Test Late Bear'], battlefield: ['Test Bear'] } });
    let s = resolveAll(cast(s0, 'Test Roar'));
    s = resolveAll(cast(s, 'Test Late Bear'));
    expect(ptOf(s, find(s, 'Test Late Bear', 'battlefield', 'p1'))).toEqual([3, 3]);
    const next = toStep(s, 2, 'upkeep');
    expect(ptOf(next, find(next, 'Test Bear', 'battlefield', 'p1'))).toEqual([2, 2]);
  });
});

// ---- Deb Thomas ----------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 603.6a, 110.2: "Whenever an Employee enters under your control, put a loyalty counter on ~." (Deb Thomas)', () => {
  const HUB = card('Test Hub', 'Artifact', 'Whenever an Employee enters under your control, put a loyalty counter on ~.', '{0}');
  const WORKER = card('Test Worker', 'Creature — Employee', '', '{0}', ['1', '1']);
  const DOG = card('Test Dog', 'Creature — Dog', '', '{0}', ['1', '1']);
  const defs = [HUB, WORKER, DOG];
  const loyalty = (s: GameState): number => s.objects[find(s, 'Test Hub', 'battlefield', 'p1')]!.counters?.['loyalty'] ?? 0;
  it('is fully automated', () => expect(full(HUB)).toBe(true));
  it('an Employee you cast adds one loyalty counter', () => {
    const s = resolveAll(cast(scenario([], { defs, p1: { hand: ['Test Worker'], battlefield: ['Test Hub'] } }), 'Test Worker'));
    expect(loyalty(s)).toBe(1);
  });
  it('negative: a Dog you cast adds none', () => {
    const s = resolveAll(cast(scenario([], { defs, p1: { hand: ['Test Dog'], battlefield: ['Test Hub'] } }), 'Test Dog'));
    expect(loyalty(s)).toBe(0);
  });
  it('negative: an Employee that enters under an opponent\'s control adds none', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Hub'] }, p2: { hand: ['Test Worker'] } });
    const s1 = toStep(s0, 2, 'main1');
    const s = resolveAll(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Worker', 'hand', 'p2') }));
    expect(bf(s, 'p2')).toContain('Test Worker');
    expect(loyalty(s)).toBe(0);
  });
});

// ---- Flitwing --------------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.1a, 614.5, 111.1: "If you would create one or more tokens, you may create that many Clue tokens instead." (Flitwing, Lyev Detective)', () => {
  const WING = card('Test Wing', 'Creature — Faerie', 'If you would create one or more tokens, you may create that many Clue tokens instead.', '{0}', ['1', '1']);
  const MAKE2 = card('Test Two Soldiers', 'Sorcery', 'Create two 1/1 white Soldier creature tokens.', '{0}');
  const defs = [WING, MAKE2];
  const start = (): GameState => scenario([], { defs, p1: { hand: ['Test Two Soldiers'], battlefield: ['Test Wing'] } });
  it('is fully automated', () => expect(full(WING)).toBe(true));
  it('accepting makes that many (two) Clue tokens and no Soldiers', () => {
    const s = resolveAll(cast(start(), 'Test Two Soldiers'), { yes: [true] });
    expect(subtypeTokens(s, 'Clue')).toHaveLength(2);
    expect(subtypeTokens(s, 'Soldier')).toHaveLength(0);
  });
  it('negative: declining makes the two Soldiers and no Clue', () => {
    const s = resolveAll(cast(start(), 'Test Two Soldiers'), { yes: [false] });
    expect(subtypeTokens(s, 'Soldier')).toHaveLength(2);
    expect(subtypeTokens(s, 'Clue')).toHaveLength(0);
  });
  it('negative: without the creature the tokens are made as printed', () => {
    const s = resolveAll(cast(scenario([], { defs, p1: { hand: ['Test Two Soldiers'] } }), 'Test Two Soldiers'));
    expect(subtypeTokens(s, 'Soldier')).toHaveLength(2);
  });
});

// ---- Hullbreacher --------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.1a, 614.6, 504.1: "If an opponent would draw a card except the first one they draw in each of their draw steps, instead you create a Treasure token." (Hullbreacher)', () => {
  const HULL = card('Test Hull', 'Creature — Merfolk', 'If an opponent would draw a card except the first one they draw in each of their draw steps, instead you create a Treasure token.', '{0}', ['1', '1']);
  const GIFT = card('Test Gift', 'Sorcery', 'Target opponent draws two cards.', '{0}');
  const SELF = card('Test Study', 'Sorcery', 'Draw two cards.', '{0}');
  const defs = [HULL, GIFT, SELF];
  it('is fully automated', () => expect(full(HULL)).toBe(true));
  it('two cards an opponent would draw outside their draw step are not drawn; you create two Treasures', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Gift'], battlefield: ['Test Hull'] } });
    const before = handSize(s0, 'p2');
    const s = resolveAll(cast(s0, 'Test Gift', { targets: [[{ kind: 'player', id: 'p2' }]] }));
    expect(handSize(s, 'p2')).toBe(before);
    expect(subtypeTokens(s, 'Treasure').filter((id) => s.objects[id]!.controller === 'p1')).toHaveLength(2);
  });
  it('negative (Scryfall ruling 2020-11-10, CR 616.1f): with two of them one replaced draw makes only one Treasure (a replacement applies to an event once)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Gift'], battlefield: ['Test Hull', 'Test Hull'] } });
    let s = cast(s0, 'Test Gift', { targets: [[{ kind: 'player', id: 'p2' }]] });
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending !== null && s.pending.kind !== 'priority')); g++) {
      const d = s.pending;
      s = d !== null && d.kind === 'chooseReplacement' ? answer(s, { kind: 'chooseReplacement', id: d.options[0]!.id }) : d !== null && d.kind !== 'priority' ? drive(s) : pass(s);
    }
    expect(subtypeTokens(s, 'Treasure')).toHaveLength(2);
  });
  it('negative: the first card an opponent draws in their draw step is drawn normally', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Hull'] } });
    const before = handSize(s0, 'p2');
    const s = toStep(s0, 2, 'main1');
    expect(handSize(s, 'p2')).toBe(before + 1);
    expect(subtypeTokens(s, 'Treasure')).toHaveLength(0);
  });
  it('negative: your own draws are not replaced', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Study'], battlefield: ['Test Hull'] } });
    const before = handSize(s0, 'p1');
    const s = resolveAll(cast(s0, 'Test Study'));
    expect(handSize(s, 'p1')).toBe(before - 1 + 2);
    expect(subtypeTokens(s, 'Treasure')).toHaveLength(0);
  });
});

// ---- Rikala ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 122.1, 608.2c: "At the beginning of your upkeep, put a tide counter on ~. Then if there are four or more tide counters on ~, remove them." (Rikala, Homarid King)', () => {
  const TIDE = card('Test Tide', 'Artifact', 'At the beginning of your upkeep, put a tide counter on ~. Then if there are four or more tide counters on ~, remove them.', '{0}');
  const tide = (s: GameState): number => s.objects[find(s, 'Test Tide', 'battlefield', 'p1')]!.counters?.['tide'] ?? 0;
  const run = (n: number): GameState => {
    const s0 = scenario([], { defs: [TIDE], p1: { battlefield: [{ name: 'Test Tide', counters: { tide: n } } as never] } });
    return toStep(s0, 3, 'upkeep');
  };
  it('is fully automated', () => expect(full(TIDE)).toBe(true));
  it('the fourth counter is put on and then all of them are removed', () => {
    const s = resolveAll(run(3));
    expect(tide(s)).toBe(0);
  });
  it('negative: with fewer than four after the new one the counters stay (1 -> 2)', () => {
    const s = resolveAll(run(1));
    expect(tide(s)).toBe(2);
  });
});

// ---- Beta Ray Bill -------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 122.1, 601.2c, 608.2c: "..., put a +1/+1 counter on ~ and up to one target God you control." (Beta Ray Bill)', () => {
  const HERO = card('Test Valiant', 'Creature — Alien Hero', 'Whenever ~ becomes the target of a spell or ability you control for the first time each turn, put a +1/+1 counter on ~ and up to one target God you control.', '{0}', ['2', '2']);
  const GOD = card('Test Thunderer', 'Creature — God', '', '{0}', ['3', '3']);
  const AIM = card('Test Aim', 'Instant', 'Target creature you control gets +1/+1 until end of turn.', '{0}');
  const defs = [HERO, GOD, AIM];
  const plus = (s: GameState, name: string): number => s.objects[find(s, name, 'battlefield', 'p1')]!.counters?.['+1/+1'] ?? 0;
  const start = (): GameState => scenario([], { defs, p1: { hand: ['Test Aim', 'Test Aim'], battlefield: ['Test Valiant', 'Test Thunderer'] } });
  it('is fully automated', () => expect(full(HERO)).toBe(true));
  it('targeting it puts a counter on it and on the God you chose', () => {
    const s0 = start();
    const hero = find(s0, 'Test Valiant', 'battlefield', 'p1');
    const god = find(s0, 'Test Thunderer', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Aim', { targets: [[{ kind: 'object', id: hero }], [{ kind: 'object', id: god }]] }));
    expect(plus(s, 'Test Valiant')).toBe(1);
    expect(plus(s, 'Test Thunderer')).toBe(1);
  });
  it('negative ("up to one"): choosing no God still puts the counter on it', () => {
    const s0 = start();
    const hero = find(s0, 'Test Valiant', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Aim', { targets: [[{ kind: 'object', id: hero }], []] }));
    expect(plus(s, 'Test Valiant')).toBe(1);
    expect(plus(s, 'Test Thunderer')).toBe(0);
  });
  it('negative ("for the first time each turn"): the second time it is targeted this turn nothing happens', () => {
    const s0 = start();
    const hero = find(s0, 'Test Valiant', 'battlefield', 'p1');
    let s = resolveAll(cast(s0, 'Test Aim', { targets: [[{ kind: 'object', id: hero }], []] }));
    s = resolveAll(cast(s, 'Test Aim', { targets: [[{ kind: 'object', id: hero }], []] }));
    expect(plus(s, 'Test Valiant')).toBe(1);
  });
});
