/**
 * Losing by surprise: the library pile flags a library of 5 cards or fewer for every player, and casting or activating something that has the player draw
 * more cards than their library holds (CR 121.4, 704.5b), or pay their last life (CR 119.4, 704.5a), asks once first. No warning when a draw from an empty
 * library wins instead (Laboratory Maniac, CR 614.1a) or the player can't lose (Platinum Angel, CR 104.3). Real Oracle wordings.
 */
import { render, screen, within } from '@testing-library/react';
import { compileCard, listLegalActions, viewFor, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { loseWarning } from '../../src/prompts/loseWarning';
import { click, find, renderPrompt, scenario } from '../prompts/harness';

const card = (name: string, type_line: string, mana_cost: string, oracle_text: string) =>
  compileCard({ name, layout: 'normal', type_line, mana_cost, oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const DIVINATION = card('Divination', 'Sorcery', '{2}{U}', 'Draw two cards.');
const WHISPER = card("Night's Whisper", 'Sorcery', '{1}{B}', 'You draw two cards and lose 2 life.');
const ARCANIS = card('Arcanis the Omnipotent', 'Legendary Creature — Wizard', '{3}{U}{U}{U}', "{T}: Draw three cards.\n{2}{U}{U}: Return Arcanis the Omnipotent to its owner's hand.");
const MANIAC = card('Laboratory Maniac', 'Creature — Human Wizard', '{2}{U}', 'If you would draw a card while your library has no cards in it, you win the game instead.');
const ANGEL = card('Platinum Angel', 'Artifact Creature — Angel', '{7}', "Flying\nYou can't lose the game and your opponents can't win the game.");
const defs = [DIVINATION, WHISPER, ARCANIS, MANIAC, ANGEL];

function game(library: number, extra: { battlefield?: string[]; life?: number } = {}) {
  const s = scenario(['Island', 'Swamp'], { defs, p1: { hand: ['Divination', "Night's Whisper"], battlefield: ['Island', 'Island', 'Island', 'Swamp', ...(extra.battlefield ?? [])] } });
  s.zones.library['p1'] = s.zones.library['p1']!.slice(0, library);
  if (extra.life !== undefined) s.players[0]!.life = extra.life;
  return s;
}
const castOf = (s: ReturnType<typeof game>, name: string) => listLegalActions(s, 'p1').find((a) => a.kind === 'cast' && a.object === find(s, name, 'hand', 'p1'))!.action;

describe('warning before a draw from an empty library (CR 121.4, 704.5b)', () => {
  it('Divination with 1 card left: the cast asks once, then goes ahead on "Cast it anyway"', async () => {
    const s = game(1);
    expect(loseWarning(viewFor(s, 'p1'), 'p1', castOf(s, 'Divination'))).toBe(
      'Divination has you draw 2 cards, but your library has only 1 card: you would lose the game when you draw from the empty library.',
    );
    const { conn } = renderPrompt(s);
    await click(/^Divination \(in hand\)/);
    await click(/^Cast Divination/);
    expect(conn.sent).toEqual([]);
    expect(screen.getByRole('alert').textContent).toContain('you would lose the game');
    await click('Cast it anyway');
    expect(conn.sent).toEqual([castOf(s, 'Divination')]);
  });

  it('Cancel sends nothing; with 2 cards left there is no warning', async () => {
    const s = game(1);
    const { conn } = renderPrompt(s);
    await click(/^Divination \(in hand\)/);
    await click(/^Cast Divination/);
    await click('Cancel');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(conn.sent).toEqual([]);
    const ok = game(2);
    expect(loseWarning(viewFor(ok, 'p1'), 'p1', castOf(ok, 'Divination'))).toBeNull();
  });

  it('an activated ability ({T}: Draw three cards.) is checked too', () => {
    const s = game(2, { battlefield: ['Arcanis the Omnipotent'] });
    const arcanis = find(s, 'Arcanis the Omnipotent', 'battlefield', 'p1');
    const draw = listLegalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === arcanis && a.label.includes('Draw three'))!;
    expect(loseWarning(viewFor(s, 'p1'), 'p1', draw.action)).toMatch(/^Arcanis the Omnipotent has you draw 3 cards, but your library has only 2 cards/);
  });

  it('no warning with Laboratory Maniac (wins instead) or Platinum Angel (can\'t lose)', () => {
    for (const keeper of ['Laboratory Maniac', 'Platinum Angel']) {
      const s = game(0, { battlefield: [keeper] });
      expect(loseWarning(viewFor(s, 'p1'), 'p1', castOf(s, 'Divination'))).toBeNull();
    }
  });
});

describe('warning before losing the last life (CR 119.4, 704.5a)', () => {
  it("Night's Whisper at 2 life warns; at 3 it doesn't; Laboratory Maniac does not stop the life warning", () => {
    expect(loseWarning(viewFor(game(10, { life: 2 }), 'p1'), 'p1', castOf(game(10, { life: 2 }), "Night's Whisper"))).toBe(
      "Night's Whisper costs or loses you 2 life and you have 2: you would lose the game at 0 life.",
    );
    const three = game(10, { life: 3 });
    expect(loseWarning(viewFor(three, 'p1'), 'p1', castOf(three, "Night's Whisper"))).toBeNull();
    const maniac = game(10, { life: 1, battlefield: ['Laboratory Maniac'] });
    expect(loseWarning(viewFor(maniac, 'p1'), 'p1', castOf(maniac, "Night's Whisper"))).not.toBeNull();
  });
});

describe('low library flag', () => {
  it('5 cards or fewer is flagged "Low" for every viewer; 6 is not; 0 stays "Empty"', () => {
    const s = game(5);
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, 6);
    for (const who of ['p1', 'p2']) {
      const { container, unmount } = render(<GameBoard view={viewFor(s, who)} legalActions={[]} />);
      const mine = container.querySelector<HTMLElement>('.pile-library[data-player-id="p1"]')!;
      expect(mine.className).toContain('is-low-library');
      expect(within(mine).getByText('Low')).toBeTruthy();
      expect(mine.getAttribute('aria-label')).toBe('Library: 5 cards; low: a draw from an empty library loses the game');
      expect(container.querySelector('.pile-library[data-player-id="p2"]')!.className).not.toContain('is-low-library');
      unmount();
    }
    s.zones.library['p1'] = [];
    const { container } = render(<GameBoard view={viewFor(s, 'p2')} legalActions={[]} />);
    const empty = container.querySelector<HTMLElement>('.pile-library[data-player-id="p1"]')!;
    expect(empty.className).toContain('is-empty-library');
    expect(empty.className).not.toContain('is-low-library');
  });
});
