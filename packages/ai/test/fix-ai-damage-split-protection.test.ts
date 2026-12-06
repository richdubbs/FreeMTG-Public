/**
 * How the computer divides combat damage when a blocker has protection from the attacker (CR 702.16e: the damage is prevented, so it destroys nothing),
 * and the cases around it that it already gets right (trample, double strike, first-strike blockers).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, answer, find, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const C = (name: string, p: number, t: number, keywords: string[] = [], cost = '{1}{G}', text?: string, colors: string[] = []): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: text ?? keywords.join(', '), colors, keywords, power: String(p), toughness: String(t) } as never);
const R = (name: string, p: number, t: number, keywords: string[] = []): CardDef => C(name, p, t, keywords, '{1}{R}', undefined, ['R']);
const PRO_RED = (p: number, t: number): CardDef => C('Test Pro Red', p, t, ['Protection'], '{4}{W}{W}', 'Protection from red');
const nameOf = (s: GameState, id: string): string => (s.objects[id] ? s.defs[s.objects[id]!.defId]!.name : id);
const until = (s: GameState, kind: string): GameState => {
  for (let i = 0; i < 40 && s.pending?.kind !== kind && s.turn.number === 1; i++) s = pass(s);
  expect(s.pending?.kind).toBe(kind);
  return s;
};

/** Alice's computer attacks with `attacker`, Bob blocks with all of `blockers`; the computer's assignment, by name. */
function assign(attacker: CardDef, blockers: CardDef[]): Record<string, number> {
  let s = until(scenario([], { defs: [attacker, ...blockers], p1: { battlefield: [attacker.name] }, p2: { battlefield: blockers.map((b) => b.name) } }), 'declareAttackers');
  const a = find(s, attacker.name, 'battlefield');
  s = until(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: a, defender: 'p2' }] }), 'declareBlockers');
  const bs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
  s = until(answer(s, { kind: 'declareBlockers', blocks: bs.map((b) => ({ blocker: b, attacker: a })) }), 'assignDamage');
  const v = viewFor(s, 'p1');
  const action = chooseAction(v, v.pending!, 'seed') as { answer: { amounts: { id: string; amount: number }[] } };
  act(s, action as never); // the engine accepts it
  return Object.fromEntries(action.answer.amounts.map((x) => [nameOf(s, x.id), x.amount]));
}


describe('the computer divides damage around protection', () => {
  it('CR 510.1c, 702.16e: red 2/2 blocked by a 2/2 with protection from red and a 2/2: all 2 to the one that can die', () => {
    expect(assign(R('Test Red', 2, 2), [PRO_RED(2, 2), C('Test Bear', 2, 2)])).toEqual({ 'Test Pro Red': 0, 'Test Bear': 2 });
  });
  it('CR 702.19b, 702.16e: red 6/6 trample blocked by a 2/2 with protection from red and a 3/3: lethal to both still, 1 to the player', () => {
    expect(assign(R('Test Red', 6, 6, ['Trample']), [PRO_RED(2, 2), C('Test Ogre', 3, 3, [], '{2}{R}')])).toEqual({ 'Test Pro Red': 2, 'Test Ogre': 3, p2: 1 });
  });
  it('CR 510.1c: a green 2/2 is not stopped by protection from red: the expensive one dies', () => {
    expect(assign(C('Test Green', 2, 2), [PRO_RED(2, 2), C('Test Bear', 2, 2)])).toEqual({ 'Test Pro Red': 2, 'Test Bear': 0 });
  });
  it('CR 702.4b, 510.1c: double strike 3/3 blocked by a 2/2 and a 4/4: first strike kills the 2/2, the 1 left on the 4/4', () => {
    expect(assign(R('Test Double', 3, 3, ['Double strike']), [C('Test Bear', 2, 2), C('Test Big', 4, 4, [], '{3}{G}{G}')])).toEqual({ 'Test Bear': 2, 'Test Big': 1 });
  });
});
