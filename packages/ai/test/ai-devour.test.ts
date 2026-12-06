/**
 * Devour (CR 702.82a): the computer sacrifices its small creatures with no other abilities (tokens, a 1/1 Raging Goblin) into a creature with devour N when
 * each one is no bigger than the N +1/+1 counters it gives; it keeps a creature worth more (Serra Angel).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const card = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const onField = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);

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
const defs = ['Thorn-Thrash Viashino', 'Raging Goblin', 'Serra Angel', 'Mountain', 'Island'].map(card);

describe('the computer devours', () => {
  it('Thorn-Thrash Viashino (devour 2) eats two Raging Goblins and keeps Serra Angel', () => {
    let s = scenario(['Mountain'], {
      defs,
      p1: { battlefield: ['Island'] },
      p2: { hand: ['Thorn-Thrash Viashino'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Raging Goblin', 'Raging Goblin', 'Serra Angel'], library: ['Mountain', 'Mountain', 'Mountain'] },
    });
    s = drive(s, (x) => x.turn.number < 3);
    const v = onField(s, 'Thorn-Thrash Viashino')[0];
    expect(v).toBeDefined();
    expect(s.objects[v!]!.counters['+1/+1']).toBe(4);
    expect(onField(s, 'Raging Goblin')).toHaveLength(0);
    expect(onField(s, 'Serra Angel')).toHaveLength(1);
  });
});
