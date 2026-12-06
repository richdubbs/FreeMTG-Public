/**
 * edh-j-26 (Commander worker 6, round edh-j-26): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10). Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified.
 *
 *   CR 508.1, 603.4, 208.1  "Whenever one or more creatures attack one of your opponents, if any of those creatures have power or toughness equal to the chosen number, ~ deals
 *                           damage equal to its power to defending player." (the number chosen as ~ entered; power OR toughness; a creature attacking nobody of yours doesn't count)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full';

let respondOn: ObjectId | undefined;
function drive(s0: GameState, n?: number): GameState {
  let s = s0;
  for (let guard = 0; guard < 40 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: n ?? p.max });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: respondOn! }] });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const resolveAll = (s0: GameState, n?: number): GameState => {
  let s = s0;
  for (let i = 0; i < 16 && s.zones.stack.length > 0; i++) s = drive(pass(s), n);
  return s;
};

describe('CR 508.1, 603.4, 208.1: "if any of those creatures have power or toughness equal to the chosen number"', () => {
  const DUELIST = card('Test Duelist', 'Creature — Human Soldier',
    'First strike\nAs this creature enters, choose a number.\nWhenever one or more creatures attack one of your opponents, if any of those creatures have power or toughness equal to the chosen number, this creature deals damage equal to its power to defending player.', { pt: ['3', '3'] });
  const SMALL = card('Test Small', 'Creature — Elf', '', { pt: ['1', '2'] });
  const WALL = card('Test Wall', 'Creature — Wall', '', { pt: ['0', '5'] });
  const DEFS = [DUELIST, SMALL, WALL];

  /** Cast the duelist choosing `n`, attack with the named creatures, and return p2's life once the triggers have resolved (before combat damage). */
  const run = (n: number, attackers: string[]): number => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Duelist'], battlefield: attackers }, p2: {} });
    let s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Duelist', 'hand', 'p1') }), n), n);
    s = declareAttackers(toDeclareAttackers(s), attackers.map((a) => [find(s, a, 'battlefield', 'p1')] as [ObjectId]));
    s = resolveAll(s);
    return life(s, 'p2');
  };

  it('is understood', () => expect(noManual(DUELIST), JSON.stringify(DUELIST.automation)).toBe(true));
  it('an attacker whose power is the chosen number triggers it: 3 damage to the defending player', () => expect(run(1, ['Test Small'])).toBe(17));
  it('an attacker whose toughness is the chosen number triggers it', () => expect(run(2, ['Test Small'])).toBe(17));
  it('one matching attacker among several is enough (any, not all)', () => expect(run(5, ['Test Small', 'Test Wall'])).toBe(17));
  it('no attacker with power or toughness equal to the chosen number: nothing happens (negative)', () => expect(run(3, ['Test Small', 'Test Wall'])).toBe(20));

  /** As `run`, but p1 casts `spell` on the first listed attacker while the trigger is on the stack; returns p2's life after everything resolved. */
  const respond = (n: number, attackers: string[], spell: string): number => {
    const defs = [...DEFS, card('Test Bounce', 'Instant', "Return target creature to its owner's hand."), card('Test Pump', 'Instant', 'Target creature gets +5/+5 until end of turn.')];
    const s0 = scenario([], { defs, p1: { hand: ['Test Duelist', spell], battlefield: attackers }, p2: {} });
    let s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Duelist', 'hand', 'p1') }), n), n);
    s = declareAttackers(toDeclareAttackers(s), attackers.map((a) => [find(s, a, 'battlefield', 'p1')] as [ObjectId]));
    expect(s.zones.stack.length).toBeGreaterThan(0);
    respondOn = find(s, attackers[0]!, 'battlefield', 'p1');
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') }), n);
    s = resolveAll(s, n);
    return life(s, 'p2');
  };
  it('ruling 2025-10-02: a matching attacker that left the battlefield before the ability resolves is read as it last existed (bounced: still 3 damage)', () => expect(respond(1, ['Test Small'], 'Test Bounce')).toBe(17));
  it('CR 603.4: the condition is checked again as it resolves with current statistics (pumped so nothing matches: no damage)', () => expect(respond(1, ['Test Small'], 'Test Pump')).toBe(20));
});
