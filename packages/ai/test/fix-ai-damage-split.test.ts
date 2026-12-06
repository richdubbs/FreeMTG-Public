/**
 * How the computer divides damage:
 *  - combat damage among several blockers (CR 510.1c): the most valuable blockers it can destroy; an indestructible blocker (CR 702.12b) is not one of them;
 *  - trample (CR 702.19b): lethal damage to each blocker, indestructible or not, the rest to the player; with deathtouch 1 is lethal (CR 702.2c);
 *  - damage divided on cast (CR 601.2d): Forked Bolt and Arc Lightning destroy what they can.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, answer, find, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const C = (name: string, p: number, t: number, keywords: string[] = [], cost = '{1}{G}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: keywords.join(', '), colors: [], keywords, power: String(p), toughness: String(t) } as never);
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

/** Alice's computer casts `card` with six Mountains against Bob's creatures; its targets and division, by name. */
function divided(card: string, opp: CardDef[]): Record<string, number> {
  let s = scenario(['Mountain'], { defs: [indexCard(card), ...opp], p1: { hand: [card], battlefield: Array(6).fill('Mountain') as string[] }, p2: { battlefield: opp.map((o) => o.name) } });
  let targets: string[] = [];
  for (let i = 0; i < 30 && s.pending?.player === 'p1'; i++) {
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'seed') as { type: string; answer?: { kind: string; targets?: { id: string }[]; amounts?: number[] } };
    if (a.answer?.kind === 'chooseTargets') targets = a.answer.targets!.map((t) => t.id);
    if (a.answer?.kind === 'chooseDivision') return Object.fromEntries(targets.map((t, k) => [nameOf(s, t), a.answer!.amounts![k]!]));
    if (a.type === 'pass') break;
    s = act(s, a as never);
  }
  return Object.fromEntries(targets.map((t) => [nameOf(s, t), -1]));
}

describe('the computer divides damage', () => {
  it('CR 510.1c, 702.12b: 3/3 blocked by an indestructible 2/2 and a 3/3: all 3 to the 3/3, which dies', () => {
    const out = assign(C('Test Attacker', 3, 3), [C('Test Darksteel', 2, 2, ['Indestructible'], '{4}{W}{W}'), C('Test Ogre', 3, 3, [], '{2}{R}')]);
    expect(out['Test Ogre']).toBe(3);
    expect(out['Test Darksteel']).toBe(0);
  });
  it('CR 702.19b: 6/6 trample blocked by an indestructible 2/2 and a 2/2: lethal to both, 2 to the player', () => {
    expect(assign(C('Test Trampler', 6, 6, ['Trample']), [C('Test Darksteel', 2, 2, ['Indestructible'], '{4}{W}{W}'), C('Test Bear', 2, 2)]))
      .toEqual({ 'Test Darksteel': 2, 'Test Bear': 2, p2: 2 });
  });
  it('CR 510.1c: 5/5 blocked by a 2/2 and a 3/3: both die', () => {
    expect(assign(C('Test Attacker', 5, 5), [C('Test Bear', 2, 2), C('Test Ogre', 3, 3)])).toEqual({ 'Test Bear': 2, 'Test Ogre': 3 });
  });
  it('CR 702.19b, 702.2c: 4/4 deathtouch trample blocked by three 3/3s: 1 to each, 1 to the player', () => {
    expect(assign(C('Test Wurm', 4, 4, ['Trample', 'Deathtouch']), [C('Test A', 3, 3), C('Test B', 3, 3), C('Test D', 3, 3)]))
      .toEqual({ 'Test A': 1, 'Test B': 1, 'Test D': 1, p2: 1 });
  });
  it('CR 601.2d: Forked Bolt against two 1/1s: 1 to each', () => {
    expect(divided('Forked Bolt', [C('Test Elf', 1, 1), C('Test Imp', 1, 1)])).toEqual({ 'Test Elf': 1, 'Test Imp': 1 });
  });
  it('CR 601.2d: Arc Lightning against two 2/2s and a 1/1: a 2/2 and the 1/1 die', () => {
    const out = divided('Arc Lightning', [C('Test Bear', 2, 2), C('Test Cub', 2, 2), C('Test Elf', 1, 1, [], '{G}')]);
    expect(out['Test Elf']).toBe(1);
    expect(Object.values(out).sort()).toEqual([1, 2]);
  });
});
