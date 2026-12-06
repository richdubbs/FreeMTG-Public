/**
 * "{G}: ~ gains trample until end of turn" (Thorn-Thrash Viashino): a keyword that only matters in combat is worth nothing once combat is over, so the computer
 * does not spend mana on it in the opponent's end step.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const card = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const said = (s: GameState, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => re.test(t));

function drive(s: GameState, go: (s: GameState) => boolean): GameState {
  for (let n = 0; n < 600 && !s.result && go(s); n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a: Action = d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}
const defs = ['Thorn-Thrash Viashino', 'Forest', 'Island'].map(card);

describe('no combat keyword after combat', () => {
  it('Thorn-Thrash Viashino does not gain trample in the opponent\'s turn', () => {
    let s = scenario(['Forest'], {
      defs,
      p1: { battlefield: ['Island'] },
      p2: { battlefield: ['Thorn-Thrash Viashino', 'Forest', 'Forest'], library: ['Forest', 'Forest', 'Forest'] },
    });
    s = drive(s, (x) => x.turn.number < 2);
    expect(said(s, /activates Thorn-Thrash Viashino/)).toEqual([]);
  });
});
