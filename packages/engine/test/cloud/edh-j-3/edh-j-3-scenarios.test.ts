/**
 * edh-j-3 (Commander group B/D, part 3, first round): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10). CR cites from memory (unverified).
 *
 *   CR 508.1, 115.1, 602.2b, 611.2a, 500.1   "This turn and next turn, creatures can't attack, and players and permanents can't be the targets of spells or activated abilities."
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { tweak } from '../../m4/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

/**
 * Everyone passes (no attackers, no blockers, no optional effects) until the declare attackers decision of `turn` is asked; null when that turn passes without one (the engine asks it
 * only when some creature can attack).
 */
function toDeclaration(s0: GameState, turn: number): GameState | null {
  let s = s0;
  for (let guard = 0; guard < 1200; guard++) {
    const d = s.pending;
    if (s.turn.number > turn) return null;
    if (d?.kind === 'declareAttackers' && s.turn.number === turn) return s;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d?.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else s = pass(s);
  }
  throw new Error(`could not reach the attackers of turn ${turn}`);
}
const attackOk = (s: GameState, attacker: ObjectId, defender: PlayerId): boolean => {
  const d = s.pending;
  if (!d || d.kind !== 'declareAttackers') throw new Error(`no declaration pending: ${d?.kind}`);
  return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [{ attacker, defender }] } }).error === undefined;
};
/** Resolve the stack: everyone passes until it is empty and a priority decision is pending again. */
function resolveStack(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.zones.stack.length > 0; guard++) s = pass(s);
  return s;
}

/** Everyone passes until main phase 1 of `turn`. */
function advanceTurn(s0: GameState, turn: number): GameState {
  let s = s0;
  for (let guard = 0; guard < 1200 && !(s.turn.number === turn && s.turn.step === 'main1' && s.pending?.kind === 'priority'); guard++) {
    const d = s.pending;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else s = pass(s);
  }
  return s;
}

// ---- Peace Talks ------------------------------------------------------------------------------------------------------------------------------------------------

const TALKS = card('Test Truce', 'Sorcery', "This turn and next turn, creatures can't attack, and players and permanents can't be the targets of spells or activated abilities.");
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 2 damage to any target.');
const PING = card('Test Pinger', 'Artifact', '{T}: Test Pinger deals 1 damage to any target.');
const FLAME = card('Test Flame', 'Creature — Elemental', 'When this creature enters, it deals 1 damage to any target.', { pt: ['1', '1'] });
const TALK_DEFS = [TALKS, BEAR, BOLT, PING, FLAME];

describe('CR 508.1, 115.1, 602.2b, 611.2a, 500.1: "This turn and next turn, creatures can\'t attack, and players and permanents can\'t be the targets of spells or activated abilities."', () => {
  const setup = (): GameState => mpScenario({ players: 3, defs: TALK_DEFS, zones: { p1: { hand: ['Test Truce'], battlefield: ['Test Bear', 'Test Pinger'] }, p2: { hand: ['Test Bolt'], battlefield: ['Test Bear', 'Test Pinger'] }, p3: { battlefield: ['Test Bear'] } } });
  const cast = (s: GameState): GameState => resolveStack(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Truce', 'hand', 'p1') }));
  it('is automated', () => expect(full(TALKS)).toBe(true));
  it('control: without the spell, the attackers are asked in turn 1 and an attack is legal', () => {
    const s = toDeclaration(setup(), 1)!;
    expect(attackOk(s, on(s, 'Test Bear', 'p1')[0]!, 'p2')).toBe(true);
  });
  it('this turn: nobody can attack (no declaration is asked)', () => {
    expect(toDeclaration(cast(setup()), 1)).toBeNull();
  });
  it('the next turn (another player\'s): that player\'s creatures cannot attack either', () => {
    expect(toDeclaration(cast(setup()), 2)).toBeNull();
  });
  it('negative: the turn after the next one (turn 3, then turn 4), creatures attack again', () => {
    const s = toDeclaration(cast(setup()), 3)!;
    expect(s.turn.activePlayer).toBe('p3');
    const s1 = toDeclaration(cast(setup()), 4)!;
    expect(s1.turn.activePlayer).toBe('p1');
    expect(attackOk(s1, on(s1, 'Test Bear', 'p1')[0]!, 'p2')).toBe(true);
  });
  it('a player and a permanent cannot be targeted by a spell this turn (the spell is not even castable: no legal target)', () => {
    let s = cast(setup());
    // p2 holds priority in p1's turn only after passing; give p1 a Bolt instead
    const s0 = mpScenario({ players: 3, defs: TALK_DEFS, zones: { p1: { hand: ['Test Truce', 'Test Bolt'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } } });
    s = cast(s0);
    const r = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bolt', 'hand', 'p1') });
    if (r.error === undefined) {
      const d = r.state.pending as { kind: string; objects?: ObjectId[]; players?: string[] } | null;
      expect(d?.kind).toBe('chooseTargets');
      expect(d?.objects ?? []).toEqual([]);
      expect(d?.players ?? []).toEqual([]);
    } else expect(r.error).toBeDefined();
  });
  it('the next turn, an activated ability cannot target (no legal target); the turn after that it can (control)', () => {
    const s0 = mpScenario({ players: 3, defs: TALK_DEFS, zones: { p1: { hand: ['Test Truce'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Pinger'] } } });
    const s2 = advanceTurn(cast(s0), 2);
    expect(s2.turn.number).toBe(2);
    const pinger = on(s2, 'Test Pinger', 'p2')[0]!;
    const r = applyAction(s2, { type: 'activate', player: 'p2', source: pinger, ability: 'p:0:0' });
    expect(r.error?.message).toMatch(/target/i);
    const s5 = advanceTurn(cast(s0), 5);
    expect(s5.turn.number).toBe(5);
    expect(s5.turn.activePlayer).toBe('p2');
    const r5 = applyAction(s5, { type: 'activate', player: 'p2', source: on(s5, 'Test Pinger', 'p2')[0]!, ability: 'p:0:0' });
    expect(r5.error).toBeUndefined();
  });
  it('negative: a triggered ability may still target (only spells and activated abilities are barred)', () => {
    const s0 = mpScenario({ players: 3, defs: TALK_DEFS, zones: { p1: { hand: ['Test Truce', 'Test Flame'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } } });
    let s = cast(s0);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Flame', 'hand', 'p1') });
    for (let guard = 0; guard < 20 && s.pending?.kind !== 'chooseTargets'; guard++) s = pass(s);
    const d = s.pending as { kind: string; objects?: ObjectId[]; players?: string[] } | null;
    expect(d?.kind).toBe('chooseTargets');
    expect((d?.objects?.length ?? 0) + (d?.players?.length ?? 0)).toBeGreaterThan(0);
  });
});

// ---- Total War --------------------------------------------------------------------------------------------------------------------------------------------------

const WAR = card('Test Conflict', 'Enchantment', "Whenever a player attacks with one or more creatures, destroy all untapped non-Wall creatures that player controls that didn't attack, except for creatures the player hasn't controlled continuously since the beginning of the turn.");
const WALL = card('Test Barrier', 'Creature — Wall', '', { pt: ['0', '4'] });
const FRESH = card('Test Recruit', 'Creature — Soldier', '', { pt: ['1', '1'] });
const WAR_DEFS = [WAR, BEAR, WALL, FRESH];
const exists = (s: GameState, name: string, who: PlayerId): boolean => on(s, name, who).length > 0;

describe('CR 508.1, 603.2, 302.6, 400.7, 701.8: "Whenever a player attacks with one or more creatures, destroy all untapped non-Wall creatures that player controls that didn\'t attack, except for ..."', () => {
  const setup = (): GameState => mpScenario({
    players: 3, defs: WAR_DEFS,
    zones: { p1: { hand: ['Test Recruit'], battlefield: ['Test Bear', 'Test Bear', 'Test Barrier'] }, p2: { battlefield: ['Test Bear', 'Test Barrier'] }, p3: { battlefield: ['Test Conflict'] } },
  });
  /** p1 casts the Recruit (it comes under their control this turn), taps one non-attacking Bear, then attacks p2 with one Bear. */
  function attackWithOne(): GameState {
    let s = setup();
    s = resolveStack(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Recruit', 'hand', 'p1') }));
    const bears = on(s, 'Test Bear', 'p1');
    s = toDeclaration(tweak(s, (x) => { x.objects[bears[1]!]!.tapped = true; }), 1)!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears[0]!, defender: 'p2' }] });
    for (let guard = 0; guard < 40 && s.zones.stack.length === 0 && s.pending?.kind !== 'declareBlockers'; guard++) s = pass(s);
    return resolveStack(s);
  }
  it('is automated', () => expect(full(WAR)).toBe(true));
  it('the attacker survives; a tapped non-attacker, a Wall and a creature that came under your control this turn survive too', () => {
    const s = attackWithOne();
    expect(on(s, 'Test Bear', 'p1').length).toBe(2); // the attacker and the tapped one
    expect(exists(s, 'Test Barrier', 'p1')).toBe(true);
    expect(exists(s, 'Test Recruit', 'p1')).toBe(true);
  });
  it('an untapped non-Wall creature that did not attack, controlled since the turn began, is destroyed', () => {
    let s = setup();
    const bears = on(s, 'Test Bear', 'p1');
    s = toDeclaration(s, 1)!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears[0]!, defender: 'p2' }] });
    for (let guard = 0; guard < 40 && s.zones.stack.length === 0 && s.pending?.kind !== 'declareBlockers'; guard++) s = pass(s);
    s = resolveStack(s);
    expect(on(s, 'Test Bear', 'p1')).toEqual([bears[0]]);
    expect(exists(s, 'Test Barrier', 'p1')).toBe(true);
  });
  it('negative: the other players\' creatures are not affected by this player\'s attack', () => {
    let s = setup();
    const bears = on(s, 'Test Bear', 'p1');
    s = toDeclaration(s, 1)!;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears[0]!, defender: 'p2' }] });
    for (let guard = 0; guard < 40 && s.zones.stack.length === 0 && s.pending?.kind !== 'declareBlockers'; guard++) s = pass(s);
    s = resolveStack(s);
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
  });
});

// ---- Meeting of the Five ----------------------------------------------------------------------------------------------------------------------------------------

function spell(name: string, cost: string, colors: string[], type = 'Sorcery', text = 'You gain 1 life.'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors } as never);
}
const MEETING = card('Test Council', 'Sorcery', 'Exile the top three cards of your library. You may cast spells with exactly three colors from among them this turn. Add {W}{W}{U}{U}{B}{B}{R}{R}{G}{G}. Spend this mana only to cast spells with exactly three colors.');
const TRIO = spell('Test Trio', '{W}{U}{B}', ['W', 'U', 'B']);
const DUO = spell('Test Duo', '{W}{U}', ['W', 'U']);
const MONO = spell('Test Mono', '{W}', ['W']);
const HAND_DUO = spell('Test Pair', '{W}{U}', ['W', 'U']);
const HAND_TRIO = spell('Test Triple', '{R}{G}{W}', ['R', 'G', 'W']);
const MEET_DEFS = [MEETING, TRIO, DUO, MONO, HAND_DUO, HAND_TRIO];

describe('CR 601.3, 105.1, 106.6, 609.4: "Exile the top three cards of your library. You may cast spells with exactly three colors from among them this turn. Add ... Spend this mana only to cast spells with exactly three colors."', () => {
  const setup = (): GameState => mpScenario({
    players: 3, defs: MEET_DEFS, zones: { p1: { hand: ['Test Council', 'Test Pair', 'Test Triple'], library: ['Plains', 'Test Trio', 'Test Duo', 'Test Mono'] } }, // (the Plains is drawn in turn 1: three players)
  });
  const run = (): GameState => resolveStack(act(setup(), { type: 'cast', player: 'p1', card: find(setup(), 'Test Council', 'hand', 'p1') }));
  const cast = (s: GameState, name: string, zone: 'hand' | 'exile'): string | undefined => applyAction(s, { type: 'cast', player: 'p1', card: find(s, name, zone, zone === 'hand' ? 'p1' : undefined) }).error?.message;
  it('is automated', () => expect(full(MEETING)).toBe(true));
  it('the three-color card exiled this way can be cast, the two-color and one-color cards cannot', () => {
    const s0 = setup();
    const s = resolveStack(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Council', 'hand', 'p1') }));
    for (const n of ['Test Trio', 'Test Duo', 'Test Mono']) expect(s.objects[find(s, n, 'exile')]!.zone).toBe('exile');
    expect(cast(s, 'Test Trio', 'exile')).toBeUndefined();
    expect(cast(s, 'Test Duo', 'exile')).toBeDefined();
    expect(cast(s, 'Test Mono', 'exile')).toBeDefined();
  });
  it('the mana pays for a three-color spell in your hand but not for a two-color one', () => {
    const s = run();
    expect(cast(s, 'Test Triple', 'hand')).toBeUndefined();
    expect(cast(s, 'Test Pair', 'hand')).toBeDefined();
  });
  it('negative: the permission lasts only this turn (a later turn cannot cast the exiled three-color card)', () => {
    const s = advanceTurn(run(), 4);
    expect(s.turn.activePlayer).toBe('p1');
    expect(cast(s, 'Test Trio', 'exile')).toBeDefined();
  });
});
