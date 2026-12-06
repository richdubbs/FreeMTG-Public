/**
 * The computer and "You may shuffle" after Ponder (CR 401.4, 701.24a): it knows the cards it just put back on top, so it shuffles only when the card it
 * is about to draw is not one it wants (as for clash: a land it needs, a spell it can cast soon). The other player's view of those cards stays blank.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const PONDER = card('Ponder', '{0}', 'Sorcery', 'Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.');
const BEAR = card('Test Bear', '{1}{G}', 'Creature — Bear', '', ['2', '2']);

/** p1 is the computer: it casts Ponder and answers every question; returns the state with the answer to "do you shuffle?" in the log. */
function ponder(library: string[], lands: number): GameState {
  let s = scenario(['Island'], { p1: { hand: ['Ponder'], library: [...library, 'Island', 'Island', 'Island'], battlefield: Array(lands).fill('Island') as string[] }, defs: [PONDER, BEAR] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ponder', 'hand', 'p1') });
  for (let i = 0; i < 80 && s.pending && !s.log.some((l) => /shuffle their library \(Ponder\)/.test(l.text)); i++) {
    const p = s.pending;
    if (p.player === 'p1') { const v = viewFor(s, 'p1'); s = act(s, chooseAction(v, v.pending!, 'seed')); }
    else s = act(s, { type: 'pass', player: p.player });
  }
  return s;
}
const shuffled = (s: GameState): boolean => s.log.some((l) => /chooses to: shuffle their library \(Ponder\)/.test(l.text));
const kept = (s: GameState): boolean => s.log.some((l) => /chooses not to: shuffle their library \(Ponder\)/.test(l.text));

describe('fix-ai-ponder', () => {
  it('two lands out, a Bear it can cast on top: it keeps the cards it arranged (does not shuffle)', () => {
    const s = ponder(['Test Bear', 'Island', 'Test Bear'], 2);
    expect(kept(s)).toBe(true);
  });

  it('seven lands out, only lands on top: it shuffles them away', () => {
    const s = ponder(['Island', 'Island', 'Island'], 7);
    expect(shuffled(s)).toBe(true);
  });
});
