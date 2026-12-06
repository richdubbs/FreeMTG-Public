/**
 * The computer does not cast a spell into a Chalice of the Void that counters it at once (CR 603.2, 701.6a). The trigger reads the spell's mana value as it
 * is on the stack (CR 202.3): 0 for a face-down spell (morph, CR 708.4, 708.2), the half cast of a split card (CR 709.3b), the Adventure cast (CR 715.3b).
 * A spell of another mana value is still cast.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type OracleCard, type GameState, type PlayerId } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const CHALICE = compileCard({ layout: 'normal', colors: [], name: 'Chalice of the Void', mana_cost: '{X}{X}', cmc: 0, type_line: 'Artifact',
  oracle_text: 'This artifact enters with X charge counters on it.\nWhenever a player casts a spell with mana value equal to the number of charge counters on this artifact, counter that spell.' } as unknown as OracleCard);
const LIB = Array(10).fill('Grizzly Bears');
const CARDS = ['Mountain', 'Plains', 'Grizzly Bears', 'Hill Giant', 'Exalted Angel', 'Bonecrusher Giant // Stomp', 'Fire // Ice'];

const choice = (s: GameState, p: PlayerId) => { const v = viewFor(s, p); return chooseAction(v, v.pending!, 'x'); };
const playOut = (s: GameState, p: PlayerId): GameState => {
  for (let n = 0; n < 40 && s.pending && !s.result; n++) {
    const d = s.pending;
    if (d.player !== p) { if (d.kind !== 'priority') break; s = act(s, { type: 'pass', player: d.player }); continue; }
    const a = choice(s, p);
    if (a.type === 'pass' && s.zones.stack.length === 0) break;
    s = applyAction(s, a).state;
  }
  return s;
};
const casts = (s: GameState): string[] => s.log.map((l) => l.text).filter((t) => /^Alice casts /.test(t));
const chalice = (n: number) => ({ name: 'Chalice of the Void', counters: { charge: n } });
const start = (hand: string[], lands: string[], n: number): GameState =>
  scenario(CARDS, { defs: [CHALICE], p1: { hand, battlefield: lands, library: LIB }, p2: { battlefield: [chalice(n)], library: LIB } });

describe('the computer and a Chalice of the Void already on the battlefield', () => {
  it('Chalice on 0: Exalted Angel is not cast face down (a face-down spell has mana value 0)', () => {
    expect(casts(playOut(start(['Exalted Angel'], ['Plains', 'Plains', 'Plains'], 0), 'p1'))).toEqual([]);
  });
  it('Chalice on 1: Exalted Angel is cast face down', () => {
    expect(casts(playOut(start(['Exalted Angel'], ['Plains', 'Plains', 'Plains'], 1), 'p1'))).toEqual(['Alice casts a face-down spell with morph.']);
  });
  it('Chalice on 2: Grizzly Bears stays in hand, Hill Giant (3) is cast', () => {
    const s = playOut(start(['Grizzly Bears', 'Hill Giant'], ['Mountain', 'Mountain', 'Mountain', 'Plains', 'Plains'], 2), 'p1');
    expect(casts(s).some((t) => /Grizzly Bears/.test(t))).toBe(false);
    expect(casts(s).some((t) => /Hill Giant/.test(t))).toBe(true);
  });
  it('Chalice on 3: Bonecrusher Giant is not cast as a creature (3)', () => {
    const s = playOut(start(['Bonecrusher Giant // Stomp'], ['Mountain', 'Mountain', 'Mountain'], 3), 'p1');
    expect(casts(s).some((t) => /casts Bonecrusher Giant/.test(t))).toBe(false);
  });
});
