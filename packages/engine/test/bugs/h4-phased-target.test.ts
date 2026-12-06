/**
 * A target that phased out in response is illegal on resolution (CR 608.2b, 702.26b): the spell does not resolve (or ignores that target).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, life, passBoth, scenario } from '../m3/scenario';

const spell = (name: string, text: string, type = 'Sorcery'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [] } as OracleCard);

const KILL = spell('Kill Draw', 'Destroy target creature. You draw a card. You gain 3 life.');
const PUMP = spell('Pump Two', 'Put two +1/+1 counters on target creature.');

function castAt(s0: GameState, name: string, target: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind !== 'priority') {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}

const phaseOut = (s: GameState, id: string): GameState => { const t = structuredClone(s); t.objects[id]!.phasedOut = true; return t; };

describe('H4: a target that phased out in response', () => {
  it('CR 608.2b, 702.26b: a spell whose only target phased out does not resolve at all', () => {
    const s0 = scenario(['Grizzly Bears'], { defs: [KILL], p1: { hand: ['Kill Draw'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const bear = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    const l0 = life(s0, 'p1');
    const s = passBoth(phaseOut(castAt(s0, 'Kill Draw', bear), bear));
    expect(life(s, 'p1')).toBe(l0); // no "gain 3 life"
    expect(s.log.some((e) => /fizzles/.test(e.text))).toBe(true);
    expect(s.objects[bear]!.zone).toBe('battlefield');
  });
  it('CR 608.2b: counters are not put on a phased-out creature', () => {
    const s0 = scenario(['Grizzly Bears'], { defs: [PUMP], p1: { hand: ['Pump Two'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const bear = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    const s = passBoth(phaseOut(castAt(s0, 'Pump Two', bear), bear));
    expect(s.objects[bear]!.counters['+1/+1'] ?? 0).toBe(0);
  });
});
