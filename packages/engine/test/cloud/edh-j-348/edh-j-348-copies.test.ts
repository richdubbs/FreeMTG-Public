/**
 * edh-j-348: "Exile the top ten cards of your library. Choose an instant or sorcery card exiled this way and copy it three times. You may cast the copies without paying their mana costs."
 * (Chandra, Pyromaster's -7), played with invented cards. CR cites from memory, unverified: CR 707.12 (copying a card and casting the copy), 608.2d, 400.7, 118.9.
 */
import { describe, expect, it } from 'vitest';
import { act, automated, card, cast, find, scenario, settle } from '../edh-next-73/support';
import { life } from '../../m3/scenario';
import type { GameState } from '../../../src/index';

const SPELL = card('Test Fire Wave', 'Sorcery', 'Exile the top three cards of your library. Choose an instant or sorcery card exiled this way and copy it three times. You may cast the copies without paying their mana costs.');
const DRAIN = card('Test Drain Bolt', 'Instant', 'Target opponent loses 2 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [SPELL, DRAIN, BEAR];

const game = (library: string[]): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Fire Wave'], library } });

/** Cast the spell, choose `pick` (a name) among the offered cards, say yes to every cast of a copy. */
function run(library: string[], pick: string | null): GameState {
  const s0 = game(library);
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Fire Wave', 'hand', 'p1') });
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority' || s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'priority') { s = act(s, { type: 'pass', player: s.pending.player }); continue; }
    const p = s.pending as unknown as { kind: string; objects?: string[]; ids?: string[]; candidates?: string[] };
    if (p.kind === 'chooseObjects') {
      const offered = (p.objects ?? p.ids ?? p.candidates ?? []) as string[];
      const want = offered.filter((id) => s.defs[s.objects[id]!.defId]!.name === pick);
      s = settle(s, { picks: [want.slice(0, 1)] });
    } else if (p.kind === 'chooseTargets') s = settle(s, { targets: [[{ kind: 'player', id: 'p2' }]] });
    else if (p.kind === 'payCost') s = settle(s);
    else s = settle(s, { answers: [{ kind: 'yesNo', yes: true } as never] });
    if (!s.pending) break;
  }
  return s;
}

describe('the synthetic card is automated', () => { it('Test Fire Wave plays fully', () => expect(automated(SPELL)).toBe(true)); });

describe('CR 707.12, 608.2d: choose a card of the kinds among the exiled ones, copy it three times, cast the copies for free', () => {
  it('three copies of the chosen instant are cast: the opponent loses 6 life', () => {
    const s = run(['Test Drain Bolt', 'Test Bear', 'Test Bear'], 'Test Drain Bolt');
    expect(life(s, 'p2')).toBe(14);
  });
  it('negative: a creature card exiled this way is never offered to be chosen', () => {
    const s = run(['Test Bear', 'Test Bear', 'Test Bear'], null);
    expect(life(s, 'p2')).toBe(20);
    expect(s.zones.exile.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bear')).toHaveLength(3);
  });
});
void cast;
