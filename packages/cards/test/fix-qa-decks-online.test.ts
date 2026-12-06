/** Deck-site markers on import lines, and the Commander sideboard rule's wording. */
import { describe, expect, it } from 'vitest';
import { parseDecklist } from '../src/decklist';

describe('deck-site markers are not part of the card name', () => {
  it('Archidekt categories, the Commander category marks the commander', () => {
    const d = parseDecklist("1x Sol Ring (c21) 263 [Ramp]\n1x Atraxa, Praetors' Voice (cm2) 10 [Commander{top}]\n1x Arcane Signet (eld) 331 [Ramp,Draw] ^Have,#37d67a^");
    expect(d.main.map((e) => [e.name, e.set, e.collectorNumber])).toEqual([['Sol Ring', 'c21', '263'], ['Arcane Signet', 'eld', '331']]);
    expect(d.commander.map((e) => e.name)).toEqual(["Atraxa, Praetors' Voice"]);
    expect(d.errors).toEqual([]);
  });

  it('TappedOut *CMDR*, Deckstats #!Commander, a bare *F*', () => {
    expect(parseDecklist("1x Atraxa, Praetors' Voice *CMDR*\n1x Sol Ring").commander.map((e) => e.name)).toEqual(["Atraxa, Praetors' Voice"]);
    const ds = parseDecklist("//Main\n1 Sol Ring\n1 Atraxa, Praetors' Voice #!Commander");
    expect(ds.commander.map((e) => e.name)).toEqual(["Atraxa, Praetors' Voice"]);
    expect(ds.main.map((e) => e.name)).toEqual(['Sol Ring']);
    expect(parseDecklist('1 Arcane Signet *F*').main.map((e) => e.name)).toEqual(['Arcane Signet']);
    // A category that only starts with the word is not the commander.
    expect(parseDecklist('1 Sol Ring [Commander Staples]').main.map((e) => e.name)).toEqual(['Sol Ring']);
  });

  it('a set written before the name (Magic Workstation) is still read', () => {
    expect(parseDecklist('4 [M10] Lightning Bolt').main[0]).toMatchObject({ name: 'Lightning Bolt', set: 'M10' });
  });
});

describe('Commander games do not use sideboards (CR 903.5f)', () => {
  it('cites 903.5f and counts one card in the singular', async () => {
    const { validateDeck } = await import('../src/formats');
    const legal = { commander: 'legal' } as never;
    const c = (name: string, type = 'Instant') => ({ name, layout: 'normal', type_line: type, oracle_text: '', color_identity: [], legalities: legal });
    const deck = {
      main: [{ count: 99, card: c('Wastes', 'Basic Land') }],
      commander: [{ count: 1, card: c('Kozilek', 'Legendary Creature — Eldrazi') }],
      sideboard: [{ count: 1, card: c('Swords') }],
    };
    const p = validateDeck(deck as never, 'commander').problems.find((x) => x.code === 'sideboard-not-allowed');
    expect(p).toMatchObject({ rule: 'CR 903.5f', message: 'Commander decks have no sideboard (1 card found).' });
  });
});

describe('deck-site markers: sections and odd tags', () => {
  it('a commander line first, then a blank line, keeps the deck in the main deck', () => {
    const d = parseDecklist("1x Atraxa, Praetors' Voice (cm2) 10 [Commander{top}]\n\n1x Sol Ring (c21) 263 [Ramp]\n1x Arcane Signet (eld) 331");
    expect(d.commander.map((e) => e.name)).toEqual(["Atraxa, Praetors' Voice"]);
    expect(d.main.map((e) => e.name)).toEqual(['Sol Ring', 'Arcane Signet']);
    expect(d.sideboard).toEqual([]);
    const t = parseDecklist("1 Atraxa, Praetors' Voice *CMDR*\n\n1 Sol Ring\n1 Arcane Signet");
    expect(t.main.map((e) => e.name)).toEqual(['Sol Ring', 'Arcane Signet']);
  });

  it('Archidekt Maybeboard, Sideboard and {noDeck} categories are not in the main deck', () => {
    const d = parseDecklist('1x Lightning Bolt (m10) 146 [Maybeboard{noDeck}{noPrice}]\n1x Shock (m19) 156 [Sideboard{noDeck}]\n1x Opt (xln) 65 [Later{noDeck}]\n1x Sol Ring [Ramp]');
    expect(d.maybeboard.map((e) => e.name)).toEqual(['Lightning Bolt', 'Opt']);
    expect(d.sideboard.map((e) => e.name)).toEqual(['Shock']);
    expect(d.main.map((e) => e.name)).toEqual(['Sol Ring']);
  });

  it('a tag with a space inside is dropped whole', () => {
    expect(parseDecklist('1 Arcane Signet ^Have, #37d67a^').main.map((e) => e.name)).toEqual(['Arcane Signet']);
  });
});
