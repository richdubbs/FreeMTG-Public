/**
 * The computer and Curses (Auras with enchant player, CR 303.4, 702.5a) at a table of several players (CR 800.1):
 *  - a Curse goes on an opponent, never on the computer itself;
 *  - when the computer attacks and its creatures would do as well against several opponents, they go at the opponent whose Curse pays out when that
 *    player is attacked (Curse of Opulence: a Gold token; Curse of Shallow Graves: a 2/2 Zombie), CR 508.1, 603.2.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, find } from '../../engine/test/m3/scenario';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
import { chooseAction } from '../src/index';

const CARDS = ['Plains', 'Mountain', 'Swamp', 'Grizzly Bears', 'Curse of Opulence', 'Curse of Shallow Graves', 'Curse of the Pierced Heart'];

/** The computer (p1) plays until it has declared its attackers (or the turn moves on); who each attacker attacks. */
function attacksOf(s: GameState): Record<string, string> {
  for (let i = 0; i < 60 && s.turn.number === 1; i++) {
    const d = s.pending!;
    if (d.player !== 'p1') { s = act(s, { type: 'pass', player: d.player }); continue; }
    s = act(s, chooseAction(viewFor(s, 'p1'), d, 'audit-9-19'));
    const atk = s.combat?.attackers;
    if (atk && atk.length > 0) return Object.fromEntries(atk.map((a) => [a.id, String(a.defender)]));
  }
  return {};
}

/** The computer casts from its first main phase; the player its spell targets. */
function targetOfCast(s: GameState): string[] {
  for (let i = 0; i < 30 && s.pending?.player === 'p1'; i++) {
    s = act(s, chooseAction(viewFor(s, 'p1'), s.pending, 'audit-9-19'));
    if (s.zones.stack.length > 0 && s.pending?.kind === 'priority') return s.objects[s.zones.stack.at(-1)!]!.stack!.targets.flat().map((t) => t.id);
  }
  throw new Error('nothing cast');
}

describe('the computer\'s Curses with three opponents', () => {
  it('Curse of the Pierced Heart goes on an opponent', () => {
    const t = targetOfCast(mpScenario({ cards: CARDS, zones: { p1: { hand: ['Curse of the Pierced Heart'], battlefield: ['Mountain', 'Mountain'] } } }));
    expect(t).toHaveLength(1);
    expect(t[0]).not.toBe('p1');
  });

  for (const curse of ['Curse of Opulence', 'Curse of Shallow Graves']) {
    it(`its Bears attack the player under its ${curse}, not the first open opponent (CR 508.1)`, () => {
      const s = mpScenario({
        cards: CARDS,
        zones: { p1: { battlefield: ['Grizzly Bears', curse] } },
        setup: (x) => { x.objects[find(x, curse, 'battlefield', 'p1')]!.attachedTo = 'p3'; },
      });
      expect(Object.values(attacksOf(s))).toEqual(['p3']);
    });
  }
});
