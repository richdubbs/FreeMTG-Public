/**
 * Commander group F, part 4, round edh-f-14 (2026-11-10): the round's reading parsed and played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 115.1, 601.2c, 701.26a, 502.3  "When ~ enters, choose target creature you don't control and tap it. If you control a creature with a counter on it, the chosen creature doesn't
 *                                      untap during its controller's next untap step."                                                                  (Celestial Regulator)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });

const REG = card('Test Regulator', 'Creature — Angel', "Flying\nWhen this creature enters, choose target creature you don't control and tap it. If you control a creature with a counter on it, the chosen creature doesn't untap during its controller's next untap step.", ['3', '3']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);

/** p1 casts the Regulator targeting p2's Bear; `counter`: p1 controls a creature with a +1/+1 counter. Returns the state after the trigger resolved. */
function play(counter: boolean): { s: GameState; bear: ObjectId; ogre: ObjectId } {
  const s0 = mpScenario({ players: 3, defs: [REG, BEAR, OGRE], zones: { p1: { hand: ['Test Regulator'], battlefield: [counter ? { name: 'Test Ogre', counters: { '+1/+1': 1 } } : 'Test Ogre'] }, p2: { battlefield: ['Test Bear', 'Test Ogre'] } } });
  const bear = on(s0, 'Test Bear', 'p2')[0]!, ogre = on(s0, 'Test Ogre', 'p2')[0]!;
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Regulator', 'hand', 'p1') });
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [obj(bear)] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { s, bear, ogre };
}
/** Pass (no attacks) to the first main phase of turn 2 (p2's turn, after p2's untap step). */
function toTurn2(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 300 && !(s.turn.number === 2 && s.turn.step === 'main1'); guard++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
  return s;
}
/** ... and on to the first main phase of turn 5 (p2's next turn). */
function toTurn5(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 900 && !(s.turn.number === 5 && s.turn.step === 'main1'); guard++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
  return s;
}

describe('CR 115.1, 601.2c, 701.26a, 502.3: "choose target creature you don\'t control and tap it. If you control a creature with a counter on it, the chosen creature doesn\'t untap during its controller\'s next untap step."', () => {
  it('is automated; the target is announced as the ability is put on the stack and the instructions are a tap and a guarded untap ban of that target', () => {
    expect(full(REG)).toBe(true);
    const trig = REG.faces[0]!.abilities.find((a) => a.kind === 'triggered')!;
    const j = JSON.stringify(trig);
    expect(j).toContain('"targets":[{"id":"t0","kind":"object","min":1,"max":1');
    expect(j).toContain('{"op":"tap","what":{"ref":"target","id":"t0"}}');
    expect(j).toContain('"action":"untapDuringUntapStep"');
  });
  it('a creature of your own is no legal target ("you don\'t control")', () => {
    const s0 = mpScenario({ players: 3, defs: [REG, BEAR, OGRE], zones: { p1: { hand: ['Test Regulator'], battlefield: ['Test Ogre'] }, p2: { battlefield: ['Test Bear'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Regulator', 'hand', 'p1') });
    for (let guard = 0; guard < 30 && s.pending?.kind !== 'chooseTargets'; guard++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(() => answer(s, { kind: 'chooseTargets', targets: [obj(on(s, 'Test Ogre', 'p1')[0]!)] })).toThrow();
  });
  it('with a creature of yours that has a counter: the chosen creature is tapped and stays tapped through its controller\'s next untap step, then untaps the turn after; their other creature is untouched', () => {
    const p = play(true);
    expect(p.s.objects[p.bear]!.tapped).toBe(true);
    expect(p.s.objects[p.ogre]!.tapped).toBe(false);
    const t2 = toTurn2(p.s);
    expect(t2.objects[p.bear]!.tapped).toBe(true);
    expect(toTurn5(t2).objects[p.bear]!.tapped).toBe(false);
  });
  it('negative: with no counter on a creature of yours it is only tapped: it untaps during its controller\'s next untap step', () => {
    const p = play(false);
    expect(p.s.objects[p.bear]!.tapped).toBe(true);
    expect(toTurn2(p.s).objects[p.bear]!.tapped).toBe(false);
  });
});
