import { render } from '@testing-library/react';
import type { GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameLog, logAsText } from '../src/board/GameLog';
import { BoardContext } from '../src/board/context';
import { stripRuleCitations } from '../src/cards/stripRules';
import { chooseCardImage } from '../src/cards/useCardImage';
import { shownRules } from '../src/decks/formats';
import { pickScryfallUrl, safeScryfallUrl } from '../src/images/scryfall';
import { getShowScryfallImages, scryfallImagesFrom } from '../src/images/settings';
import { Rules } from '../src/prompts/Chips';

describe('Scryfall images removed', () => {
  it('chooseCardImage never selects Scryfall images even if passed a URL and true flag', () => {
    expect(chooseCardImage('blob:custom', 'https://cards.scryfall.io/normal/front/a/b/1.jpg', true)).toEqual({ kind: 'upload', src: 'blob:custom' });
    expect(chooseCardImage(null, 'https://cards.scryfall.io/normal/front/a/b/1.jpg', true)).toEqual({ kind: 'placeholder' });
  });

  it('Scryfall image settings and URL helpers stay disabled', () => {
    expect(getShowScryfallImages()).toBe(false);
    expect(scryfallImagesFrom({ showScryfallImages: true, scryfallDefaultOn: true })).toBe(false);
    expect(safeScryfallUrl('https://cards.scryfall.io/normal/front/a/b/1.jpg')).toBeNull();
    expect(pickScryfallUrl({ normal: 'https://cards.scryfall.io/normal/front/a/b/1.jpg', large: 'https://cards.scryfall.io/large/front/a/b/1.jpg' }, 'large')).toBeNull();
  });
});

describe('rulesbook citations removed from game UI and log', () => {
  it('stripRuleCitations cleans parenthetical, inline, and prefixed CR citations', () => {
    expect(stripRuleCitations('You conceded (CR 104.3a).')).toBe('You conceded.');
    expect(stripRuleCitations('In a band (blocking one blocks the whole band, CR 702.22h).')).toBe('In a band (blocking one blocks the whole band).');
    expect(stripRuleCitations('CR 613.1f: abilities an effect gave it')).toBe('Abilities an effect gave it');
    expect(stripRuleCitations('Grizzly Bears merged (CR 702.140e, 713.1b). Check its abilities.')).toBe('Grizzly Bears merged. Check its abilities.');
    expect(stripRuleCitations('CR 701.26')).toBe('');
  });

  it('Rules component renders nothing and shownRules returns empty', () => {
    const { container } = render(<Rules rules={['CR 601.2c', 'CR 115.1']} />);
    expect(container.textContent).toBe('');
    expect(container.querySelector('.prompt-rules')).toBeNull();
    expect(shownRules(['CR 100.2a', 'CR 702.124f'])).toEqual([]);
  });

  it('GameLog and logAsText omit rule chips and strip inline CR citations', () => {
    const view = {
      viewer: 'p1',
      players: [
        { id: 'p1', name: 'Alice', life: 20, handCount: 0, libraryCount: 0, graveyardCount: 0, exileCount: 0, manaPool: [], counters: {} },
        { id: 'p2', name: 'Bob', life: 20, handCount: 0, libraryCount: 0, graveyardCount: 0, exileCount: 0, manaPool: [], counters: {} },
      ],
      turn: { number: 1, activePlayer: 'p1', step: 'main1', phase: 'main1' },
      zones: { stack: [], battlefield: [], hand: {}, library: {}, graveyard: {}, exile: {}, command: {} },
      objects: {},
      defs: {},
      log: [
        { seq: 1, turn: 1, text: 'Alice casts Shock targeting Bob.', level: 'action', rules: ['CR 601.2', 'CR 115.1'] },
        { seq: 2, turn: 1, text: 'Bear merged (CR 702.140e, 713.1b). Check its abilities.', level: 'info', rules: ['CR 702.140e'] },
      ],
    } as unknown as GameView;

    const { container } = render(
      <BoardContext.Provider value={{ view, watching: false, setZoom: () => {} } as never}>
        <GameLog />
      </BoardContext.Provider>,
    );
    expect(container.querySelector('.log-rules')).toBeNull();
    expect(container.querySelectorAll('.rule-chip')).toHaveLength(0);
    expect(container.textContent).not.toMatch(/CR\s+\d/);
    expect(container.textContent).toContain('Bear merged. Check its abilities.');
    const plain = logAsText(view, view.log);
    expect(plain).not.toMatch(/CR\s+\d/);
    expect(plain).toContain('Bear merged. Check its abilities.');
  });
});
