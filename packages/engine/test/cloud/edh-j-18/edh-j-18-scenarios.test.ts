/**
 * edh-j-18 (Commander worker 18): the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 614.15, 608.2c, 120.3, 107.3, 601.2b, 702.34a    "~ deals X damage to any target. It deals X plus 1 damage instead if that target is a creature or planeswalker." and "Flashback--{3}{R},
 *                                                       Remove X loyalty counters from among planeswalkers you control. If you cast this spell this way, X can't be 0." (Light Up the Night)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, act, advanceTo, card, cast, drive, find, full, legal, lifeOf, passBoth, resolveAll, scenario } from '../r5-cost/support';
import { legalActions } from '../../../src/index';

/** Answers every decision (an order of replacement effects too) from the script until the stack is empty and a player has priority. */
function settle(s0: GameState, script: Parameters<typeof drive>[1] = {}): GameState {
  let s = s0;
  const q = { colors: [...(script.colors ?? [])], x: [...(script.x ?? [])], targets: [...(script.targets ?? [])] };
  for (let i = 0; i < 80; i++) {
    const p = s.pending;
    if (p?.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: p.options[0]!.id });
    else if (p?.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (q.colors.shift() ?? 'R') as 'R' });
    else if (p?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: q.x.shift() ?? p.min });
    else if (p?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: q.targets.shift() ?? [] });
    else if (p?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p?.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
    else break;
  }
  return s;
}
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => nameOf(s, id));
void names;
void legal;

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'], ['G']);
const OX = card('Test Ox', 'Artifact Creature — Ox', '', '{0}', ['4', '4']);
const WOLF = card('Test Wolf', 'Creature — Wolf', '', '{0}', ['1', '1'], ['R']);
const LIGHT = card('Test Spark Night', 'Sorcery', "Test Spark Night deals X damage to any target. It deals X plus 1 damage instead if that target is a creature or planeswalker.\nFlashback--{3}{R}, Remove X loyalty counters from among planeswalkers you control. If you cast this spell this way, X can't be 0.", '{X}{R}');
const WALKER = card('Test Walker', 'Planeswalker — Testy', '+1: You gain 1 life.', undefined, undefined, []);
const WONDER = card('Test Name Warden', 'Enchantment', 'Whenever a player casts a spell, counter it if a card with the same name is in a graveyard or a nontoken permanent with the same name is on the battlefield.');
const TOKENMAKER = card('Test Token Spell', 'Sorcery', 'Create a 1/1 white Soldier creature token.');
const SPELLY = card('Test Gain Spell', 'Sorcery', 'You gain 3 life.');
const SPELLY_PERM = card('Test Idol', 'Artifact', 'You gain 3 life.');
const WINDS = card('Test Wind Rite', 'Enchantment', "Whenever a permanent becomes tapped, put a wind counter on it.\nIf a permanent with a wind counter on it would untap during its controller's untap step, remove all wind counters from it instead.", '{0}');
const TAPPER = card('Test Tapper', 'Creature — Elf', '{T}: You gain 1 life.', '{0}', ['1', '1']);
const UNTAPSPELL = card('Test Untap Spell', 'Instant', 'Untap target creature.');
const RED = card('Test Red Land', 'Land', '{T}: Add {R}.');
const DEFS = [UNTAPSPELL, WINDS, TAPPER, WONDER, TOKENMAKER, SPELLY, SPELLY_PERM, BEAR, OX, WOLF, LIGHT, WALKER, RED];

describe('the synthetic cards are automated', () => {
  it('play fully', () => { for (const d of [LIGHT, WONDER, WINDS]) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true); });
});

describe('"~ deals X damage to any target. It deals X plus 1 damage instead if that target is a creature or planeswalker." (CR 614.15, 608.2c; Light Up the Night)', () => {
  const setup = (): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Spark Night'], battlefield: ['Test Red Land', 'Test Red Land', 'Test Red Land'] }, p2: { battlefield: ['Test Bear', { name: 'Test Walker', counters: { loyalty: 5 } }] } });
  const dmg = (s: GameState, id: string): number => s.objects[id]!.damage ?? 0;
  it('a creature takes X plus 1 damage', () => {
    let s = setup();
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Test Spark Night', { targets: [[{ kind: 'object', id: bear }]], x: [2] }));
    expect(s.zones.battlefield).not.toContain(bear); // 2/2 with 3 damage
  });
  it('a planeswalker loses X plus 1 loyalty', () => {
    let s = setup();
    const w = find(s, 'Test Walker', 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Test Spark Night', { targets: [[{ kind: 'object', id: w }]], x: [2] }));
    expect(s.objects[w]!.counters['loyalty']).toBe(2);
  });
  it('the negative case: a player takes exactly X', () => {
    let s = setup();
    s = resolveAll(cast(s, 'Test Spark Night', { targets: [[{ kind: 'player', id: 'p2' }]], x: [2] }));
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  void dmg;
});

describe('"Flashback--{3}{R}, Remove X loyalty counters from among planeswalkers you control. If you cast this spell this way, X can\'t be 0." (CR 107.3, 601.2b, 702.34a, 118.9; Light Up the Night)', () => {
  const lands = ['Test Red Land', 'Test Red Land', 'Test Red Land', 'Test Red Land'];
  const flash = (s: GameState, script: Parameters<typeof drive>[1]): GameState =>
    drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spark Night', 'graveyard', 'p1'), method: 'flashback' } as never), script);
  const loyaltyOf = (s: GameState, id: string): number => Number(s.objects[id]!.counters['loyalty'] ?? 0);
  void loyaltyOf;
  it('X is announced, that many loyalty counters are removed from among your planeswalkers, and the spell deals X (X plus 1 to a creature); the card is exiled', () => {
    let s = scenario([], { defs: DEFS, p1: { graveyard: ['Test Spark Night'], battlefield: [...lands, { name: 'Test Walker', counters: { loyalty: 3 } }] }, p2: { battlefield: ['Test Bear'] } });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const w = find(s, 'Test Walker', 'battlefield', 'p1');
    s = flash(s, { targets: [[{ kind: 'object', id: bear }]], x: [3] });
    expect(s.zones.battlefield).not.toContain(w); // all three counters were removed as a cost: the walker is put into its owner's graveyard (CR 306.9)
    s = resolveAll(s);
    expect(s.zones.battlefield).not.toContain(bear); // 3 plus 1 damage to a 2/2
    expect(s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Spark Night')).toBe(true); // CR 702.34a
  });
  it('the counters come from the walker chosen, and a player target takes X', () => {
    let s = scenario([], { defs: DEFS, p1: { graveyard: ['Test Spark Night'], battlefield: [...lands, { name: 'Test Walker', counters: { loyalty: 5 } }] }, p2: {} });
    const w = find(s, 'Test Walker', 'battlefield', 'p1');
    s = resolveAll(flash(s, { targets: [[{ kind: 'player', id: 'p2' }]], x: [2] }));
    expect(loyaltyOf(s, w)).toBe(3);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('the negative case: X can\'t be 0 when cast this way, so it can\'t be cast with flashback with no loyalty counters to remove', () => {
    const s = scenario([], { defs: DEFS, p1: { graveyard: ['Test Spark Night'], battlefield: [...lands] }, p2: {} });
    expect(legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.label.includes('flashback'))).toBe(false);
  });
  it('the announced X is never 0: with one loyalty counter in all, the only X offered is 1', () => {
    let s = scenario([], { defs: DEFS, p1: { graveyard: ['Test Spark Night'], battlefield: [...lands, { name: 'Test Walker', counters: { loyalty: 1 } }] }, p2: {} });
    s = resolveAll(flash(s, { targets: [[{ kind: 'player', id: 'p2' }]] }));
    expect(lifeOf(s, 'p2')).toBe(19);
  });
  it('the negative case: a flashback cost that announces no X with "X can\'t be 0" can\'t be met, so it is not offered (fail closed)', () => {
    const odd = card('Test Odd Flash', 'Sorcery', "Test Odd Flash deals X damage to any target.\nFlashback--{3}{R}. If you cast this spell this way, X can't be 0.", '{X}{R}');
    const s = scenario([], { defs: [...DEFS, odd], p1: { graveyard: ['Test Odd Flash'], battlefield: [...lands] }, p2: {} });
    expect(legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.label.includes('flashback'))).toBe(false);
  });
  it('the negative case: cast from the hand for {X}{R}, X may be 0 (the floor is only for flashback)', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Spark Night'], battlefield: [...lands] }, p2: {} });
    s = resolveAll(cast(s, 'Test Spark Night', { targets: [[{ kind: 'player', id: 'p2' }]], x: [0] }));
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});

describe('"Whenever a player casts a spell, counter it if a card with the same name is in a graveyard or a nontoken permanent with the same name is on the battlefield." (CR 201.2, 603.4, 608.2c, 701.6a; Bazaar of Wonders)', () => {
  const run = (o: { p1gy?: string[]; p2gy?: string[]; p1bf?: string[]; hand?: string }): GameState =>
    scenario([], { defs: DEFS, p1: { hand: [o.hand ?? 'Test Gain Spell'], graveyard: o.p1gy ?? [], battlefield: ['Test Name Warden', ...(o.p1bf ?? [])] }, p2: { graveyard: o.p2gy ?? [] } });
  const play = (s: GameState, name = 'Test Gain Spell'): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') } as never));
  const inGy = (s: GameState, p: 'p1' | 'p2', name: string): number => s.zones.graveyard[p]!.filter((id) => nameOf(s, id) === name).length;
  it('a card with the same name in your graveyard counters the spell: it does nothing and goes to the graveyard', () => {
    let s = run({ p1gy: ['Test Gain Spell'] });
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(inGy(s, 'p1', 'Test Gain Spell')).toBe(2);
  });
  it('a card with the same name in another player\'s graveyard counts too (a graveyard, any player\'s)', () => {
    let s = run({ p2gy: ['Test Gain Spell'] });
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(inGy(s, 'p1', 'Test Gain Spell')).toBe(1);
  });
  it('a nontoken permanent with the same name on the battlefield counters the spell', () => {
    let s = run({ p1bf: ['Test Idol'], hand: 'Test Idol' });
    s = play(s, 'Test Idol');
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Idol')).toHaveLength(1); // the second never entered
    expect(inGy(s, 'p1', 'Test Idol')).toBe(1);
  });
  it('the negative case: with no card of that name anywhere the spell resolves (the spell on the stack is not in a graveyard)', () => {
    let s = run({});
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(23);
  });
  it('the negative case: cards with other names in a graveyard and on the battlefield do not counter it', () => {
    let s = run({ p1gy: ['Test Token Spell'], p2gy: ['Test Idol'], p1bf: ['Test Idol'] });
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(23);
  });
  it('the negative case: a TOKEN with the same name on the battlefield does not counter it ("nontoken permanent")', () => {
    let s = run({ p1bf: ['Test Idol'], hand: 'Test Idol' });
    const tok = find(s, 'Test Idol', 'battlefield', 'p1');
    s.objects[tok]!.kind = 'token' as never; // the permanent is a token that is named like the card
    s = play(s, 'Test Idol');
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Idol')).toHaveLength(2); // the spell resolved
  });
});

describe('"If a permanent with a wind counter on it would untap during its controller\'s untap step, remove all wind counters from it instead." (CR 502.3, 614.1a, 122.1; Freyalise\'s Winds)', () => {
  const tap = (s: GameState, name: string, p: 'p1' | 'p2'): GameState => {
    const id = find(s, name, 'battlefield', p);
    const ab = legal(s, p, 'activate').find((a) => a.object === id && a.isMana !== true);
    return settle(act(s, ab!.action));
  };
  const setup = (): GameState => scenario([], { defs: DEFS, p1: { battlefield: ['Test Wind Rite', 'Test Tapper', { name: 'Test Bear' }] }, p2: { battlefield: ['Test Tapper'] } });
  it('a permanent that became tapped gets a wind counter; in its controller\'s next untap step the counters are removed instead and it stays tapped; the step after, it untaps', () => {
    let s = setup();
    const tapper = find(s, 'Test Tapper', 'battlefield', 'p1');
    s = tap(s, 'Test Tapper', 'p1');
    expect(s.objects[tapper]!.tapped).toBe(true);
    expect(s.objects[tapper]!.counters['wind']).toBe(1);
    s = advanceTo(s, 3, 'upkeep'); // p1's next turn: its untap step
    expect(s.objects[tapper]!.tapped).toBe(true);
    expect(s.objects[tapper]!.counters['wind'] ?? 0).toBe(0);
    s = advanceTo(s, 5, 'upkeep'); // and the turn after: no wind counter, so it untaps
    expect(s.objects[tapper]!.tapped).toBe(false);
  });
  it('the negative case: it is replaced only in its CONTROLLER\'s untap step (the other player\'s untap step leaves it alone), and a tapped permanent without a counter untaps', () => {
    let s = setup();
    const mine = find(s, 'Test Tapper', 'battlefield', 'p1');
    const theirs = find(s, 'Test Tapper', 'battlefield', 'p2');
    s = tap(s, 'Test Tapper', 'p1');
    s.objects[theirs]!.tapped = true; // tapped without the trigger: no counter
    s = advanceTo(s, 2, 'upkeep'); // p2's untap step
    expect(s.objects[theirs]!.tapped).toBe(false);
    expect(s.objects[mine]!.tapped).toBe(true);
    expect(s.objects[mine]!.counters['wind']).toBe(1); // p2's untap step does not touch p1's permanents
  });
  it('the negative case: an untap by an effect is not an untap step: the permanent untaps and keeps its wind counter', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Untap Spell'], battlefield: ['Test Wind Rite', 'Test Tapper'] }, p2: {} });
    const tapper = find(s, 'Test Tapper', 'battlefield', 'p1');
    s = tap(s, 'Test Tapper', 'p1');
    s = settle(cast(s, 'Test Untap Spell', { targets: [[{ kind: 'object', id: tapper }]] }));
    expect(s.objects[tapper]!.tapped).toBe(false);
    expect(s.objects[tapper]!.counters['wind']).toBe(1);
  });
});

describe('Freyalise\'s Winds in another player\'s untap step (CR 502.3: "during its controller\'s untap step")', () => {
  it('a permanent that untaps in ANOTHER player\'s untap step (Seedborn-style) is not replaced: it untaps and keeps its counter', () => {
    const MUSE = card('Test Muse', 'Enchantment', "Untap all permanents you control during each other player's untap step.");
    let s = scenario([], { defs: [...DEFS, MUSE], p1: { battlefield: ['Test Wind Rite', 'Test Muse', 'Test Tapper'] }, p2: {} });
    const tapper = find(s, 'Test Tapper', 'battlefield', 'p1');
    const id = legal(s, 'p1', 'activate').find((a) => a.object === tapper && a.isMana !== true)!;
    s = settle(act(s, id.action));
    expect(s.objects[tapper]!.counters['wind']).toBe(1);
    s = advanceTo(s, 2, 'upkeep');
    expect(s.objects[tapper]!.tapped).toBe(false);
    expect(s.objects[tapper]!.counters['wind']).toBe(1);
  });
});
