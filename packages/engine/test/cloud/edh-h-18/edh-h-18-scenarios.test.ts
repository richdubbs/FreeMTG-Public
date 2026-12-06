/**
 * Commander group F, part 18, round edh-h-18 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), each with its negative cases. CR cites from memory (unverified).
 *
 *   CR 205.3m, 701.8, 701.19c            "destroy all Djinns and Efreets. They can't be regenerated."                                   (Suleiman's Legacy)
 *   CR 402.3, 701.20e, 608.2d, 701.9a    "Look at target player's hand and choose up to two cards from it. That player discards those cards."  (Extortion)
 *   CR 702.95b-d, 608.2c, 611.2a         "If it's paired with a creature, that creature also gets +2/+2 until end of turn."                (Joint Assault)
 *   CR 701.9a, 603.7a, 400.7, 113.6k     "... you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step."  (Mangara's Blessing)
 *   CR 603.12, 122.1, 115.1, 115.3       "When you do, you may remove a counter from another target permanent or opponent."               (Etched Slith)
 *   CR 508.1, 310.5, 611.3a, 702.12b     "This creature has indestructible as long as it attacked a battle this turn."                    (War Historian)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { charsOfObject, hasKeyword } from '../../../src/rules/characteristics';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toStep } from '../../m4/helpers';
import { put } from '../../m3/scenario';
import { act, answer, card, cast, drive, find, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const pl = (id: PlayerId) => ({ kind: 'player', id }) as never;
const obj = (id: ObjectId) => ({ kind: 'object', id }) as never;
const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard' | 'battlefield' | 'exile', p: PlayerId): boolean =>
  zone === 'battlefield' ? s.zones.battlefield.some((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p)
    : zone === 'exile' ? s.zones.exile.some((id) => s.objects[id]!.defId === name && s.objects[id]!.owner === p) : s.zones[zone][p]!.some((id) => s.objects[id]!.defId === name);
const handNames = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => s.objects[id]!.defId).sort();
const pt = (s: GameState, id: ObjectId): [number, number] => { const c = charsOfObject(s, s.objects[id]!); return [Number(c.power ?? 0), Number(c.toughness ?? 0)]; };
/** Pass priority, declaring no attackers and no blockers, until the state is as asked. */
function onward(s0: GameState, done: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let i = 0; i < 80 && !done(s); i++) {
    const d = s.pending;
    if (d === null || d === undefined) break;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  expect(done(s), 'the state asked for was reached').toBe(true);
  return s;
}
/** p2 gets priority (p1 passes) and casts the instant, then both pass until the stack is empty. */
const p2Casts = (s0: GameState, name: string, targets: unknown[]): GameState => resolveAll(cast(act(s0, { type: 'pass', player: 'p1' }), name, { targets: [targets as never] }, 'p2'));

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OX = card('Test Ox', 'Creature — Ox', '', '{0}', ['2', '4']);
const ROT = card('Test Mind Rot', 'Instant', 'Target player discards a card.');
const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');

// ---- Suleiman's Legacy --------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 205.3m, 701.8: "When this enchantment enters, destroy all Djinns and Efreets. They can\'t be regenerated. Whenever a Djinn or Efreet enters, destroy it. It can\'t be regenerated."', () => {
  const LEGACY = card('Test Legacy', 'Enchantment', "When this enchantment enters, destroy all Djinns and Efreets. They can't be regenerated.\nWhenever a Djinn or Efreet enters, destroy it. It can't be regenerated.");
  const DJINN = card('Test Djinn', 'Creature — Djinn', '{0}: Regenerate this creature.', '{0}', ['3', '3']);
  const EFREET = card('Test Efreet', 'Creature — Efreet', '', '{0}', ['2', '2']);
  const defs = [LEGACY, DJINN, EFREET, BEAR];
  it('is automated', () => expect(full(LEGACY)).toBe(true));
  it('every Djinn and every Efreet is destroyed, whoever controls it; another creature stays (the negative case)', () => {
    const s0 = scenario([], { p1: { hand: ['Test Legacy'], battlefield: ['Test Djinn', 'Test Bear'] }, p2: { battlefield: ['Test Efreet', 'Test Djinn', 'Test Bear'] }, defs });
    const s = resolveAll(cast(s0, 'Test Legacy'));
    expect(inZone(s, 'Test Djinn', 'battlefield', 'p1')).toBe(false);
    expect(inZone(s, 'Test Djinn', 'battlefield', 'p2')).toBe(false);
    expect(inZone(s, 'Test Efreet', 'battlefield', 'p2')).toBe(false);
    expect(inZone(s, 'Test Djinn', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Bear', 'battlefield', 'p1')).toBe(true);
    expect(inZone(s, 'Test Bear', 'battlefield', 'p2')).toBe(true);
  });
  it('CR 701.19c: a regeneration shield does not save a Djinn ("They can\'t be regenerated")', () => {
    const s0 = scenario([], { p1: { hand: ['Test Legacy'], battlefield: ['Test Djinn'] }, p2: {}, defs });
    let s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Djinn', 'battlefield'), ability: 'p:0:0' } as never));
    s = resolveAll(cast(s, 'Test Legacy'));
    expect(inZone(s, 'Test Djinn', 'battlefield', 'p1')).toBe(false);
    expect(inZone(s, 'Test Djinn', 'graveyard', 'p1')).toBe(true);
  });
  it('a Djinn that enters later is destroyed; a Bear that enters is not', () => {
    const s0 = scenario([], { p1: { hand: ['Test Djinn', 'Test Bear'], battlefield: ['Test Legacy'] }, p2: {}, defs });
    let s = resolveAll(cast(s0, 'Test Djinn'));
    expect(inZone(s, 'Test Djinn', 'graveyard', 'p1')).toBe(true);
    s = resolveAll(cast(s, 'Test Bear'));
    expect(inZone(s, 'Test Bear', 'battlefield', 'p1')).toBe(true);
  });
});

// ---- Extortion ----------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 701.20e, 608.2d: "Look at target player\'s hand and choose up to two cards from it. That player discards those cards."', () => {
  const GRIP = card('Test Grip', 'Sorcery', "Look at target player's hand and choose up to two cards from it. That player discards those cards.");
  const defs = [GRIP, BEAR, OX, DOOM];
  const start = (hand: string[]): GameState => scenario([], { p1: { hand: ['Test Grip'] }, p2: { hand }, defs });
  /** Cast at p2 and stop at the choice of cards. */
  const toChoice = (s0: GameState): GameState => {
    let s = cast(s0, 'Test Grip', { targets: [[pl('p2')]] });
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending.player });
    return s;
  };
  it('is automated', () => expect(full(GRIP)).toBe(true));
  it('the caster chooses, from none to two of the cards in that hand; the two chosen cards are discarded and the third stays', () => {
    const s0 = start(['Test Bear', 'Test Ox', 'Test Doom']);
    const s1 = toChoice(s0);
    expect(s1.pending?.kind).toBe('chooseObjects');
    const d = s1.pending as { player: PlayerId; min: number; max: number; options: ObjectId[] };
    expect([d.player, d.min, d.max, d.options.length]).toEqual(['p1', 0, 2, 3]);
    const s = resolveAll(drive(s1, { objects: [[find(s1, 'Test Bear', 'hand', 'p2'), find(s1, 'Test Doom', 'hand', 'p2')]] }));
    expect(handNames(s, 'p2')).toEqual(['Test Ox']);
    expect(inZone(s, 'Test Bear', 'graveyard', 'p2')).toBe(true);
    expect(inZone(s, 'Test Doom', 'graveyard', 'p2')).toBe(true);
  });
  it('choosing no card: nothing is discarded (the negative case of "up to")', () => {
    const s1 = toChoice(start(['Test Bear', 'Test Ox', 'Test Doom']));
    const s = resolveAll(drive(s1, { objects: [[]] }));
    expect(handNames(s, 'p2')).toEqual(['Test Bear', 'Test Doom', 'Test Ox']);
  });
  it('choosing one card: only that card is discarded; a hand of one card offers at most that card', () => {
    const s1 = toChoice(start(['Test Bear', 'Test Ox', 'Test Doom']));
    const s = resolveAll(drive(s1, { objects: [[find(s1, 'Test Ox', 'hand', 'p2')]] }));
    expect(handNames(s, 'p2')).toEqual(['Test Bear', 'Test Doom']);
    const t1 = toChoice(start(['Test Bear']));
    const t = resolveAll(drive(t1, { objects: [[find(t1, 'Test Bear', 'hand', 'p2')]] }));
    expect(handNames(t, 'p2')).toEqual([]);
  });
  it('the caster\'s own hand is not touched', () => {
    const s0 = scenario([], { p1: { hand: ['Test Grip', 'Test Bear'] }, p2: { hand: ['Test Ox'] }, defs });
    const s1 = toChoice(s0);
    const s = resolveAll(drive(s1, { objects: [[find(s1, 'Test Ox', 'hand', 'p2')]] }));
    expect(handNames(s, 'p1')).toEqual(['Test Bear']);
    expect(handNames(s, 'p2')).toEqual([]);
  });
});

// ---- Joint Assault ------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 702.95b-d: "Target creature gets +2/+2 until end of turn. If it\'s paired with a creature, that creature also gets +2/+2 until end of turn."', () => {
  const ASSAULT = card('Test Assault', 'Instant', "Target creature gets +2/+2 until end of turn. If it's paired with a creature, that creature also gets +2/+2 until end of turn.");
  const defs = [ASSAULT, BEAR, OX];
  const pairUp = (s: GameState, a: ObjectId, b: ObjectId): GameState => {
    const t = structuredClone(s);
    const x = t.objects[a]!, y = t.objects[b]!;
    x.pairedWith = y.id; y.pairedWith = x.id; x.pairedBy = y.pairedBy = 'p1';
    return t;
  };
  it('is automated', () => expect(full(ASSAULT)).toBe(true));
  it('a paired target: it and the creature it is paired with each get +2/+2; a third creature gets nothing', () => {
    const s0 = scenario([], { p1: { hand: ['Test Assault'], battlefield: ['Test Bear', 'Test Ox', 'Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const [ox, other] = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Ox');
    const s = resolveAll(cast(pairUp(s0, bear, ox!), 'Test Assault', { targets: [[obj(bear)]] }));
    expect(pt(s, bear)).toEqual([4, 4]);
    expect(pt(s, ox!)).toEqual([4, 6]);
    expect(pt(s, other!)).toEqual([2, 4]);
    expect(pt(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toEqual([2, 2]);
  });
  it('the partner may be the target: then the first creature is "that creature"', () => {
    const s0 = scenario([], { p1: { hand: ['Test Assault'], battlefield: ['Test Bear', 'Test Ox'] }, p2: {}, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1'), ox = find(s0, 'Test Ox', 'battlefield', 'p1');
    const s = resolveAll(cast(pairUp(s0, bear, ox), 'Test Assault', { targets: [[obj(ox)]] }));
    expect(pt(s, ox)).toEqual([4, 6]);
    expect(pt(s, bear)).toEqual([4, 4]);
  });
  it('an unpaired target: only it gets +2/+2 (the negative case), also next to a pair of two other creatures', () => {
    const s0 = scenario([], { p1: { hand: ['Test Assault'], battlefield: ['Test Bear', 'Test Ox', 'Test Ox'] }, p2: {}, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const [ox1, ox2] = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Ox');
    const s = resolveAll(cast(pairUp(s0, ox1!, ox2!), 'Test Assault', { targets: [[obj(bear)]] }));
    expect(pt(s, bear)).toEqual([4, 4]);
    expect(pt(s, ox1!)).toEqual([2, 4]);
    expect(pt(s, ox2!)).toEqual([2, 4]);
  });
  it('CR 611.2c: the pair ending after the spell resolved does not take the bonus away', () => {
    const s0 = scenario([], { p1: { hand: ['Test Assault'], battlefield: ['Test Bear', 'Test Ox'] }, p2: {}, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1'), ox = find(s0, 'Test Ox', 'battlefield', 'p1');
    const s = structuredClone(resolveAll(cast(pairUp(s0, bear, ox), 'Test Assault', { targets: [[obj(bear)]] })));
    delete s.objects[bear]!.pairedWith; delete s.objects[ox]!.pairedWith;
    expect(pt(s, ox)).toEqual([4, 6]);
    expect(pt(s, bear)).toEqual([4, 4]);
  });
  it('CR 611.2c: the bonus stays until end of turn and is gone on the next turn', () => {
    const s0 = scenario([], { p1: { hand: ['Test Assault'], battlefield: ['Test Bear', 'Test Ox'] }, p2: {}, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1'), ox = find(s0, 'Test Ox', 'battlefield', 'p1');
    let s = resolveAll(cast(pairUp(s0, bear, ox), 'Test Assault', { targets: [[obj(bear)]] }));
    s = onward(s, (x) => x.turn.step === 'end');
    expect(pt(s, ox)).toEqual([4, 6]);
    s = onward(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'upkeep');
    expect(pt(s, ox)).toEqual([2, 4]);
    expect(pt(s, bear)).toEqual([2, 2]);
  });
});

// ---- Mangara's Blessing -------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 701.9a, 603.7a, 400.7: "When a spell or ability an opponent controls causes you to discard this card, you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step."', () => {
  const BLESSING = card('Test Blessing', 'Instant', 'You gain 5 life.\nWhen a spell or ability an opponent controls causes you to discard this card, you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step.', '{2}');
  const RIP = card('Test Void', 'Enchantment', 'If a card or token would be put into a graveyard from anywhere, exile it instead.');
  const SCOOP = card('Test Scoop', 'Instant', 'Exile target card from a graveyard.');
  const defs = [BLESSING, ROT, RIP, SCOOP];
  it('is automated', () => expect(full(BLESSING)).toBe(true));
  it('discarded by an opponent\'s spell: you gain 2 life at once, and the card comes back to your hand at the beginning of the next end step (not before)', () => {
    const s0 = scenario([], { p1: { hand: ['Test Blessing'] }, p2: { hand: ['Test Mind Rot'] }, defs });
    let s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    expect(inZone(s, 'Test Blessing', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Blessing', 'hand', 'p1')).toBe(false);
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Blessing', 'hand', 'p1')).toBe(true);
    expect(inZone(s, 'Test Blessing', 'graveyard', 'p1')).toBe(false);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
  });
  it('the negative case: discarded to your own spell, no life and it stays in the graveyard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Blessing', 'Test Mind Rot'] }, p2: {}, defs });
    let s = resolveAll(cast(s0, 'Test Mind Rot', { targets: [[pl('p1')]], objects: [[find(s0, 'Test Blessing', 'hand', 'p1')]] }));
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1'));
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Blessing', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Blessing', 'hand', 'p1')).toBe(false);
  });
  it('CR 400.7: the card left the graveyard before the end step (exiled from it): it does not come back', () => {
    const s0 = scenario([], { p1: { hand: ['Test Blessing'] }, p2: { hand: ['Test Mind Rot', 'Test Scoop'] }, defs });
    let s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    s = p2Casts(s, 'Test Scoop', [obj(find(s, 'Test Blessing', 'graveyard', 'p1'))]);
    expect(inZone(s, 'Test Blessing', 'exile', 'p1')).toBe(true);
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Blessing', 'hand', 'p1')).toBe(false);
    expect(inZone(s, 'Test Blessing', 'exile', 'p1')).toBe(true);
  });
  it('CR 701.9a, 614.1: a discard replaced by exile is still a discard: you gain 2 life, but nothing returns "from your graveyard"', () => {
    const s0 = scenario([], { p1: { hand: ['Test Blessing'] }, p2: { hand: ['Test Mind Rot'], battlefield: ['Test Void'] }, defs });
    let s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Blessing', 'hand', 'p1')).toBe(false);
    expect(inZone(s, 'Test Blessing', 'exile', 'p1')).toBe(true);
  });
  it('cast normally, it only gains 5 life and stays in the graveyard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Blessing'], battlefield: ['Plains', 'Plains'] }, p2: {}, defs });
    let s = resolveAll(cast(s0, 'Test Blessing'));
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 5);
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Blessing', 'graveyard', 'p1')).toBe(true);
  });
});

// ---- Etched Slith -------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 603.12, 122.1, 115.3: "Whenever this creature deals combat damage to a player, put a +1/+1 counter on it. When you do, you may remove a counter from another target permanent or opponent."', () => {
  const SLITH = card('Test Slith', 'Artifact Creature — Slith', 'Whenever this creature deals combat damage to a player, put a +1/+1 counter on it. When you do, you may remove a counter from another target permanent or opponent.', '{0}', ['1', '1']);
  const defs = [SLITH, BEAR, OX];
  /** The Slith attacks p2 unblocked; stops at the reflexive trigger's target choice. */
  const hit = (s0: GameState): GameState => {
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Slith', 'battlefield', 'p1')]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.pending?.kind === 'chooseTargets', 'blockers', 10);
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    return passUntil(s, (x) => x.pending?.kind === 'chooseTargets' || x.turn.step === 'endCombat', 'the reflexive trigger', 20);
  };
  const withPoison = (s: GameState, p: PlayerId, n: number): GameState => { const t = structuredClone(s); t.players.find((x) => x.id === p)!.poison = n; return t; };
  it('is automated', () => expect(full(SLITH)).toBe(true));
  it('it gets its counter, then a counter may be removed from a target opponent: one poison counter of two goes', () => {
    const s0 = withPoison(scenario([], { p1: { battlefield: ['Test Slith'] }, p2: {}, defs }), 'p2', 2);
    const s1 = hit(s0);
    const slith = find(s1, 'Test Slith', 'battlefield', 'p1');
    expect(s1.objects[slith]!.counters['+1/+1']).toBe(1);
    expect(s1.pending?.kind).toBe('chooseTargets');
    const s = resolveAll(drive(s1, { targets: [[pl('p2')]], yes: [true] }), { yes: [true] });
    expect(s.players.find((x) => x.id === 'p2')!.poison).toBe(1);
    expect(s.objects[slith]!.counters['+1/+1']).toBe(1);
  });
  it('a counter is removed from another target permanent (an opponent\'s or your own); "you may": answering no removes nothing', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Slith', { name: 'Test Ox', counters: { '-1/-1': 2 } }] }, p2: { battlefield: [{ name: 'Test Bear', counters: { '+1/+1': 1 } }] }, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2'), ox = find(s0, 'Test Ox', 'battlefield', 'p1');
    const yes = resolveAll(drive(hit(s0), { targets: [[obj(bear)]], yes: [true] }), { yes: [true] });
    expect(yes.objects[bear]!.counters['+1/+1'] ?? 0).toBe(0);
    const own = resolveAll(drive(hit(s0), { targets: [[obj(ox)]], yes: [true] }), { yes: [true] });
    expect(own.objects[ox]!.counters['-1/-1']).toBe(1);
    const no = resolveAll(drive(hit(s0), { targets: [[obj(bear)]], yes: [false] }), { yes: [false] });
    expect(no.objects[bear]!.counters['+1/+1']).toBe(1);
  });
  it('CR 115.3 "another", "opponent": neither the Slith itself nor its controller is a legal target (the negative cases)', () => {
    const s0 = withPoison(scenario([], { p1: { battlefield: ['Test Slith'] }, p2: { battlefield: ['Test Bear'] }, defs }), 'p1', 1);
    const s1 = hit(s0);
    expect(s1.pending?.kind).toBe('chooseTargets');
    const slith = find(s1, 'Test Slith', 'battlefield', 'p1');
    const d = s1.pending as { objects: ObjectId[]; players: PlayerId[] };
    expect(d.objects).toContain(find(s1, 'Test Bear', 'battlefield', 'p2'));
    expect(d.objects).not.toContain(slith);
    expect(d.players).toEqual(['p2']);
  });
  it('blocked: no damage to a player, no counter and no reflexive trigger', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Slith'] }, p2: { battlefield: ['Test Ox'] }, defs });
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Slith', 'battlefield', 'p1')]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers', 10);
    s = declareBlockers(s, [[find(s, 'Test Ox', 'battlefield', 'p2'), find(s, 'Test Slith', 'battlefield', 'p1')]]);
    s = passUntil(s, (x) => x.pending?.kind === 'chooseTargets' || x.turn.step === 'main2', 'after combat', 30);
    expect(s.pending?.kind).not.toBe('chooseTargets');
  });
});

// ---- War Historian ------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 508.1, 310.5, 611.3a: "This creature has indestructible as long as it attacked a battle this turn."', () => {
  const HISTORIAN = card('Test Historian', 'Creature — Human Monk', 'Reach\nThis creature has indestructible as long as it attacked a battle this turn.', '{0}', ['3', '3']);
  const SIEGE = compileCard({ name: 'Test Siege', layout: 'normal', mana_cost: '{1}', type_line: 'Battle — Siege', oracle_text: '', colors: [], keywords: [], defense: '9' } as unknown as OracleCard);
  const defs: CardDef[] = [HISTORIAN, SIEGE, BEAR, DOOM];
  const start = (): { s: GameState; siege: ObjectId } => {
    const s = scenario([], { p1: { hand: ['Test Doom'], battlefield: ['Test Historian', 'Test Bear'] }, p2: {}, defs });
    const siege = put(s, 'p1', 'battlefield', 'Test Siege');
    s.objects[siege]!.protector = 'p2';
    s.objects[siege]!.counters = { ...s.objects[siege]!.counters, defense: 9 };
    return { s, siege };
  };
  const indestructible = (s: GameState, id: ObjectId): boolean => hasKeyword(charsOfObject(s, s.objects[id]!), 'indestructible');
  it('is automated', () => expect(full(HISTORIAN)).toBe(true));
  it('before attacking it is not indestructible; once it attacked a battle it is, for the rest of the turn, and a destroy effect does not destroy it; next turn it is not', () => {
    const { s: s0, siege } = start();
    const hist = find(s0, 'Test Historian', 'battlefield', 'p1');
    expect(indestructible(s0, hist)).toBe(false);
    let s = declareAttackers(toDeclareAttackers(s0), [[hist, siege as unknown as PlayerId]]);
    expect(indestructible(s, hist)).toBe(true);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers or damage', 10);
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    s = toStep(s, 'main2');
    expect(indestructible(s, hist)).toBe(true);
    s = resolveAll(cast(s, 'Test Doom', { targets: [[obj(hist)]] }));
    expect(inZone(s, 'Test Historian', 'battlefield', 'p1')).toBe(true);
    s = onward(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'upkeep');
    expect(indestructible(s, hist)).toBe(false);
  });
  it('the negative case: attacking a planeswalker does not make it indestructible', () => {
    const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{1}', type_line: 'Legendary Planeswalker — Test', oracle_text: '', colors: [], keywords: [], loyalty: '5' } as unknown as OracleCard);
    const s0 = scenario([], { p1: { battlefield: ['Test Historian'] }, p2: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 5 } }] }, defs: [...defs, WALKER] });
    const hist = find(s0, 'Test Historian', 'battlefield', 'p1');
    const s = declareAttackers(toDeclareAttackers(s0), [[hist, find(s0, 'Test Walker', 'battlefield', 'p2') as unknown as PlayerId]]);
    expect(s.pending?.kind).not.toBe('declareAttackers'); // (the attack on the planeswalker was accepted)
    expect(indestructible(s, hist)).toBe(false);
  });
  it('the negative cases: attacking a player does not make it indestructible; another creature attacking the battle does not either', () => {
    const { s: s0, siege } = start();
    const hist = find(s0, 'Test Historian', 'battlefield', 'p1'), bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[hist, 'p2'], [bear, siege as unknown as PlayerId]]);
    expect(indestructible(s, hist)).toBe(false);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers or damage', 10);
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    s = toStep(s, 'main2');
    s = resolveAll(cast(s, 'Test Doom', { targets: [[obj(hist)]] }));
    expect(inZone(s, 'Test Historian', 'battlefield', 'p1')).toBe(false);
  });
});
