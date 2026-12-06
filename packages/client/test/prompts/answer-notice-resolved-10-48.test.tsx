/**
 * The "in answer to your ..." notice: a spell the viewer cast that has already resolved is off the stack (CR 117.4, 608.2n), so an opponent's later spell
 * is not an answer to it, even when the resolution is told only by its effect ("Shock deals 2 damage to Bob.").
 */
import type { CardDef, DecisionAnswer, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { answerNoticeLines } from '../../src/game/AnswerNotice';
import { act, advanceTo, answer, find, pass, scenario } from './harness';

const card = (name: string, cost: string, type: string, text: string, colors: string[]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [] } as unknown as OracleCard) as CardDef;
const SHOCK = card('Shock', '{R}', 'Instant', 'Shock deals 2 damage to any target.', ['R']);
const GIANT_GROWTH = card('Giant Growth', '{G}', 'Instant', 'Target creature gets +3/+3 until end of turn.', ['G']);

function castWith(s: ReturnType<typeof scenario>, player: 'p1' | 'p2', name: string, target: { kind: 'player' | 'object'; id: string }): ReturnType<typeof scenario> {
  s = act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [target] } as DecisionAnswer);
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
  return s;
}

describe('AnswerNotice and spells that have resolved', () => {
  const start = () => advanceTo(scenario(['Mountain', 'Forest', 'Grizzly Bears'], {
    defs: [SHOCK, GIANT_GROWTH],
    p1: { hand: ['Shock'], battlefield: ['Mountain'] },
    p2: { hand: ['Giant Growth'], battlefield: ['Forest', 'Grizzly Bears'] },
  }), 1, 'main1');

  it('a spell cast after the Shock resolved is not "in answer to your Shock"', () => {
    let s = castWith(start(), 'p1', 'Shock', { kind: 'player', id: 'p2' });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.stack.length).toBe(0);
    s = pass(s); // Alice passes with an empty stack: Bob has priority
    s = castWith(s, 'p2', 'Giant Growth', { kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') });
    expect(answerNoticeLines(viewFor(s, 'p1')).filter((l) => /in answer to/.test(l))).toEqual([]);
  });

  it('a spell cast while the Shock is still on the stack is', () => {
    let s = castWith(start(), 'p1', 'Shock', { kind: 'player', id: 'p2' });
    s = pass(s); // Alice passes: Bob has priority with Shock on the stack
    s = castWith(s, 'p2', 'Giant Growth', { kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') });
    expect(answerNoticeLines(viewFor(s, 'p1')).some((l) => /^Bob cast Giant Growth targeting Grizzly Bears.* in answer to your Shock\.$/.test(l))).toBe(true);
  });
});
