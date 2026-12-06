/**
 * "X cast Y in answer to your Z": the notice followed only the spells and activations the viewer started, so a response to the viewer's triggered ability
 * (Venser's "enters" trigger on top of the viewer's Fork, a Guttersnipe trigger on top of the viewer's Shock) was told as an answer to the spell under it.
 * While the response is on the stack, what it answered is the object right under it.
 */
import { cleanup } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { answerNoticeLines } from '../../src/game/AnswerNotice';
import { act, advanceTo, answer, find, pass, scenario } from '../prompts/harness';

afterEach(() => cleanup());

function card(name: string, cost: string, type: string, text: string, o: { colors?: string[]; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard) as CardDef;
}

const SHOCK = card('Shock', '{R}', 'Instant', 'Shock deals 2 damage to any target.', { colors: ['R'] });
const GIANT_GROWTH = card('Giant Growth', '{G}', 'Instant', 'Target creature gets +3/+3 until end of turn.', { colors: ['G'] });
const SNIPE = card('Guttersnipe', '{2}{R}', 'Creature — Goblin Shaman', 'Whenever you cast an instant or sorcery spell, Guttersnipe deals 2 damage to each opponent.', { colors: ['R'], pt: ['2', '2'] });

function castWith(s: GameState, player: string, name: string, target: string): GameState {
  s = act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
  return s;
}

describe('AnswerNotice: what a response answered, read from the stack', () => {
  it('a response to the viewer\'s trigger on top of the viewer\'s spell is told as an answer to that trigger', () => {
    let s = scenario(['Mountain', 'Forest', 'Grizzly Bears'], {
      defs: [SHOCK, GIANT_GROWTH, SNIPE],
      p1: { hand: ['Shock'], battlefield: ['Mountain', 'Guttersnipe'] },
      p2: { hand: ['Giant Growth'], battlefield: ['Forest', 'Grizzly Bears'] },
    });
    s = advanceTo(s, 1, 'main1');
    const bear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = castWith(s, 'p1', 'Shock', bear);
    expect(s.zones.stack).toHaveLength(2); // Shock, and the Guttersnipe trigger on top of it
    if (s.pending?.kind === 'priority' && s.pending.player === 'p1') s = pass(s);
    s = castWith(s, 'p2', 'Giant Growth', bear);
    const lines = answerNoticeLines(viewFor(s, 'p1'));
    expect(lines.some((l) => /cast Giant Growth targeting Grizzly Bears.* in answer to your Guttersnipe's ability\./.test(l))).toBe(true);
    expect(lines.some((l) => /in answer to your Shock\./.test(l))).toBe(false);
  });

  it('a response right on top of the viewer\'s spell still names that spell', () => {
    let s = scenario(['Mountain', 'Forest', 'Grizzly Bears'], {
      defs: [SHOCK, GIANT_GROWTH],
      p1: { hand: ['Shock'], battlefield: ['Mountain'] },
      p2: { hand: ['Giant Growth'], battlefield: ['Forest', 'Grizzly Bears'] },
    });
    s = advanceTo(s, 1, 'main1');
    const bear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = castWith(s, 'p1', 'Shock', bear);
    if (s.pending?.kind === 'priority' && s.pending.player === 'p1') s = pass(s);
    s = castWith(s, 'p2', 'Giant Growth', bear);
    expect(answerNoticeLines(viewFor(s, 'p1')).some((l) => /cast Giant Growth targeting Grizzly Bears.* in answer to your Shock\./.test(l))).toBe(true);
  });
});
