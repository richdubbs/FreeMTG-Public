/**
 * A creature the computer loses at the next end step whatever it does (Hellspark Elemental's "At the beginning of the end step, sacrifice ~", CR 603.7)
 * is cast to attack: it attacks even into blockers that would kill it, since staying home keeps nothing.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const card = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const said = (s: GameState, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => re.test(t));

/** p2 = the computer (every decision of p2, and every non-priority decision of p1); p1 passes priority. */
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
const defs = ['Hellspark Elemental', 'Grizzly Bears', 'Mountain', 'Island'].map(card);

describe('a creature sacrificed at the end step attacks', () => {
  it('Hellspark Elemental attacks into two untapped Grizzly Bears instead of being cast and sacrificed for nothing', () => {
    let s = scenario(['Mountain'], {
      defs,
      p1: { battlefield: ['Island', { name: 'Grizzly Bears', since: 1 }, { name: 'Grizzly Bears', since: 1 }] },
      p2: { hand: ['Hellspark Elemental'], battlefield: ['Mountain', 'Mountain'], library: ['Mountain', 'Mountain', 'Mountain'] },
    });
    s = drive(s, (x) => x.turn.number < 3);
    const cast = said(s, /^Bob casts Hellspark Elemental/).length;
    if (cast > 0) expect(said(s, /^Bob attacks with Hellspark Elemental/)).toHaveLength(1);
    else expect(said(s, /Hellspark Elemental/)).toEqual([]);
    expect(said(s, /^Bob attacks with Hellspark Elemental|^Bob casts Hellspark Elemental/).length).toBeGreaterThan(0);
  });
});
