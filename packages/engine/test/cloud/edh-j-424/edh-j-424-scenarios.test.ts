/**
 * Round edh-j-424: Land Equilibrium played through the engine with a synthetic card (invented name, design 6.10). Alice (p1) is the active player of turn 1.
 * CR cites are from memory of the Comprehensive Rules (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, card, find, full, scenario } from '../r3-cost/support';

const EQ = card('Test Balance Ward', 'Enchantment', 'If an opponent who controls at least as many lands as you do would put a land onto the battlefield, that player instead puts that land onto the battlefield then sacrifices a land of their choice.', '{0}');
const lands = (s: GameState, p: 'p1' | 'p2'): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId.match(/Forest|Island/)).length;

function play(setup: { p1: string[]; p2: string[] }, mine = false): GameState {
  const s0 = scenario(['Forest', 'Island'], { p1: { hand: ['Forest'], battlefield: mine ? ['Test Balance Ward', ...setup.p1] : setup.p1 }, p2: { battlefield: mine ? setup.p2 : ['Test Balance Ward', ...setup.p2] }, defs: [EQ] });
  let s = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Forest', 'hand', 'p1') });
  for (let i = 0; i < 5 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, 1) });
    else break;
  }
  return s;
}

describe('"If an opponent who controls at least as many lands as you do would put a land onto the battlefield, ..." (CR 614.1a, 305.1; Land Equilibrium)', () => {
  it('has no manual part', () => expect(full(EQ)).toBe(true));
  it('an opponent with as many lands as you plays a land and then sacrifices a land', () => {
    const s = play({ p1: ['Island'], p2: ['Island'] });
    expect(lands(s, 'p1')).toBe(1);
  });
  it('the negative case: its own controller playing a land is not affected, whatever the land counts', () => {
    const s = play({ p1: ['Island'], p2: ['Island'] }, true);
    expect(lands(s, 'p1')).toBe(2);
  });
  it('the negative case: an opponent with fewer lands than you keeps the land', () => {
    const s = play({ p1: ['Island'], p2: ['Island', 'Island'] });
    expect(lands(s, 'p1')).toBe(2);
  });
});
