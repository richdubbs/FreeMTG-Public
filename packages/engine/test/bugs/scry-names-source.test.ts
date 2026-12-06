/**
 * CR 701.22a, 701.25a: a scry or surveil question names the spell or ability that makes the player scry or surveil, so two in a row (a draw, then a
 * "whenever you draw" scry) say which is which.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { castAuto, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const LIB = ['Alpha Card', 'Beta Card', 'Gamma Card'].map((n) => card(n, 'Sorcery', ''));

function firstQuestion(name: string, text: string): GameState {
  const s0 = scenario([], { p1: { hand: [name], library: LIB.map((d) => d.name) }, defs: [...LIB, card(name, 'Sorcery', text)] });
  let s = castAuto(s0, name);
  for (let i = 0; i < 5 && s.pending?.kind === 'priority'; i++) s = pass(s);
  return s;
}

describe('scry and surveil questions name their source', () => {
  it('CR 701.22a: "Scry 2 (Test Glance): ..."', () => {
    expect(firstQuestion('Test Glance', 'Scry 2.').pending?.prompt).toBe('Scry 2 (Test Glance): choose the cards to put on the bottom of your library, in order (the first one ends up highest).');
  });
  it('CR 701.25a: "Surveil 2 (Test Look): ..."', () => {
    expect(firstQuestion('Test Look', 'Surveil 2.').pending?.prompt).toBe('Surveil 2 (Test Look): choose the cards to put into your graveyard.');
  });
});
