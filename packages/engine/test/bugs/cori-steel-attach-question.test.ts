/**
 * Cori-Steel Cutter (CR 702.188a flurry, unverified cite; CR 608.2d, 301.5): "Flurry — Whenever you cast your second spell each turn, create a 1/1 white Monk
 * creature token with prowess. You may attach this Equipment to it." The "may" question names the token as "it", not the Equipment (the Equipment is named
 * already), and answering yes attaches the Equipment to the token.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const CUTTER = card('Cori-Steel Cutter', 'Artifact — Equipment', 'Equipped creature gets +1/+1 and has trample and haste.\nFlurry — Whenever you cast your second spell each turn, create a 1/1 white Monk creature token with prowess. You may attach this Equipment to it. (Whenever you cast a noncreature spell, the token gets +1/+1 until end of turn.)\nEquip {1}{R}');
const SPELL = card('Test Glimmer', 'Instant', 'You gain 1 life.');

function castGlimmer(s: GameState): GameState {
  const a = legal(s, 'p1').find((x) => x.label.includes('Test Glimmer'));
  expect(a).toBeDefined();
  s = act(s, a!.action);
  for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
  return s;
}

describe('Cori-Steel Cutter: the flurry question names the Monk token', () => {
  it('asks "you may attach Cori-Steel Cutter to it. (it: Monk ...)" and attaches it to the token on yes', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Cori-Steel Cutter'], hand: ['Test Glimmer', 'Test Glimmer'] }, defs: [CUTTER, SPELL] });
    for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
    s = castGlimmer(s);
    s = castGlimmer(s);
    let text = '';
    for (let i = 0; i < 20; i++) {
      if (s.pending?.kind === 'yesNo') { text = (s.pending as { prompt?: string }).prompt ?? ''; break; }
      s = pass(s);
    }
    expect(text).toMatch(/attach Cori-Steel Cutter to it\. \(it: Monk/);
    expect(text).not.toMatch(/\(it: Cori-Steel Cutter\)/);
    s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    const cutter = s.objects[find(s, 'Cori-Steel Cutter', 'battlefield', 'p1')]!;
    const host = cutter.attachedTo !== undefined && cutter.attachedTo !== null ? s.objects[cutter.attachedTo as string] : undefined;
    expect(host?.kind).toBe('token');
  });
});
