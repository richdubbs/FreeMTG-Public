/** Home and About wording: the play modes, and Scryfall images on by default. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const src = (p: string) => readFileSync(path.resolve(__dirname, '..', '..', 'src', p), 'utf8');

describe('player-facing wording', () => {
  it('omits the old tagline from the Home screen', () => {
    const home = src('screens/HomeScreen.tsx');
    expect(home).not.toContain('Hot-seat play for two');
    expect(home).not.toContain('home-tagline');
  });

  it('About says cards use the built-in art (no Scryfall images); no server setting is named to the player', () => {
    expect(src('screens/AboutScreen.tsx')).not.toMatch(/turn on Scryfall images|Scryfall images are shown/);
    expect(src('screens/AboutScreen.tsx')).toMatch(/Cards use FreeMTG&apos;s built-in art and frames/);
    expect(src('screens/UpdatePanel.tsx')).not.toMatch(/The owner turns it on by setting OPENMTG_PACK_URL/);
  });
});

describe('the empty deck section hint offers only what works', () => {
  it('search results are clicked; only cards already in the deck are dragged', () => {
    const list = src('decks/DeckSectionList.tsx');
    expect(list).not.toContain('Click a card to add it, or drag it here.');
    expect(list).toContain('No cards yet. Tap or click a search result to add it, or move a card here from another section.');
  });
});
