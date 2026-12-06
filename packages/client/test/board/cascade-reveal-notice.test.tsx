/**
 * The reveal notice above the prompt (game/RevealNotice.tsx) for cascade (CR 702.85a) and discover (CR 701.57a): the cards exiled, the card found and the
 * rest put on the bottom are named to both players, while the "cast it?" question is open and after it; the line that only announces the ability is left out.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { RevealNotice, cardRevealLines } from '../../src/game/RevealNotice';
import { answer, castAuto, pass, scenario } from '../../../engine/test/m3/scenario';

afterEach(() => {
  document.body.innerHTML = '';
});

const ELF: CardDef = compileCard({
  name: 'Bloodbraid Elf', layout: 'normal', mana_cost: '{2}{R}{G}', type_line: 'Creature — Elf Berserker', colors: [], keywords: [], power: '3', toughness: '2',
  oracle_text: 'Cascade (When you cast this spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom of your library in a random order.)\nHaste',
} as OracleCard);

function cascaded(): GameState {
  let s = scenario(['Mountain', 'Forest', 'Hill Giant', 'Grizzly Bears'], { defs: [ELF], p1: { hand: ['Bloodbraid Elf'], battlefield: ['Mountain', 'Mountain', 'Forest', 'Forest'], library: ['Forest', 'Hill Giant', 'Grizzly Bears'] } });
  s = castAuto(s, 'Bloodbraid Elf');
  for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

function shownTo(s: GameState, player: 'p1' | 'p2'): string {
  const { unmount } = render(<RevealNotice view={viewFor(s, player)} />);
  const text = screen.getByRole('status', { name: 'Revealed cards' }).textContent ?? '';
  unmount();
  return text;
}

describe('CR 702.85a: cascade is named above the prompt, to every player', () => {
  it('while "Cast Grizzly Bears without paying its mana cost?" is open, both players see every card exiled and the card found', () => {
    const s = cascaded();
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1' });
    for (const p of ['p1', 'p2'] as const) expect(shownTo(s, p)).toContain('Alice cascades (mana value less than 4): 3 cards exiled (Forest, Hill Giant, Grizzly Bears), stopping at Grizzly Bears.');
    expect(cardRevealLines(viewFor(s, 'p2')).some((t) => /: cascade\.$/.test(t))).toBe(false);
  });

  it('after the cast is declined, the notice says the exiled cards went to the bottom in a random order', () => {
    const s = answer(cascaded(), { kind: 'yesNo', yes: false });
    const text = shownTo(s, 'p2');
    expect(text).toContain('3 exiled cards are put on the bottom of the library in a random order.');
    expect(text).toContain('stopping at Grizzly Bears');
  });
});
