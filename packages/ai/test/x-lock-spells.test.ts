/**
 * The computer's X for a permanent that counters every spell with mana value X (Chalice of the Void, CR 107.3m, 603.2): never a number that stops
 * the cards in its own hand, never X = 0 for nothing, and the mana value its opponent's spells have shown when it can.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type OracleCard, type GameState, type PlayerId } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction, explainPriority } from '../src/index';

const CHALICE = compileCard({ layout: 'normal', colors: [], name: 'Chalice of the Void', mana_cost: '{X}{X}', cmc: 0, type_line: 'Artifact',
  oracle_text: 'This artifact enters with X charge counters on it.\nWhenever a player casts a spell with mana value equal to the number of charge counters on this artifact, counter that spell.' } as unknown as OracleCard);
const CARDS = ['Mountain', 'Lightning Bolt', 'Grizzly Bears'];
const LIB = Array(10).fill('Grizzly Bears');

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
const castLine = (s: GameState): string | undefined => s.log.map((l) => l.text).find((t) => /casts Chalice of the Void/.test(t));
const offered = (s: GameState): boolean => explainPriority(viewFor(s, 'p1'), 'x').some((x) => x.label === 'Cast Chalice of the Void' && x.score > 0);

describe('Chalice of the Void X', () => {
  it('two Mountains and two Lightning Bolts in hand: not cast at X = 1, which would counter its own Bolts', () => {
    const s = scenario(CARDS, { defs: [CHALICE], p1: { hand: ['Chalice of the Void', 'Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain'], library: LIB }, p2: { library: LIB } });
    expect(offered(s)).toBe(false);
    expect(castLine(playOut(s, 'p1'))).toBeUndefined();
  });

  it('four Mountains and two Lightning Bolts in hand, Bears seen in the opponent\'s graveyard: cast at X = 2', () => {
    const s = scenario(CARDS, { defs: [CHALICE], p1: { hand: ['Chalice of the Void', 'Lightning Bolt', 'Lightning Bolt'], battlefield: Array(4).fill('Mountain'), library: LIB }, p2: { library: LIB, graveyard: ['Grizzly Bears'] } });
    expect(castLine(playOut(s, 'p1'))).toBe('Alice casts Chalice of the Void with X = 2.');
  });

  it('no mana: not cast at X = 0, which stops nothing', () => {
    const s = scenario(CARDS, { defs: [CHALICE], p1: { hand: ['Chalice of the Void'], battlefield: [], library: LIB }, p2: { library: LIB } });
    expect(offered(s)).toBe(false);
    expect(castLine(playOut(s, 'p1'))).toBeUndefined();
  });

  it('two Mountains and nothing else in hand: cast at X = 1', () => {
    const s = scenario(CARDS, { defs: [CHALICE], p1: { hand: ['Chalice of the Void'], battlefield: ['Mountain', 'Mountain'], library: LIB }, p2: { library: LIB } });
    expect(castLine(playOut(s, 'p1'))).toBe('Alice casts Chalice of the Void with X = 1.');
  });
});
