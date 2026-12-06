/** Decklist text as players copy it (plain, Arena, MTGO text and .dek, Moxfield/Archidekt, two-faced and accented names, messy spacing). */
import { describe, expect, it } from 'vitest';
import { isMtgoDek, parseDecklist } from '../src/decklist';

const rows = (l: { count: number; name: string; set?: string; collectorNumber?: string }[]) =>
  l.map((e) => `${e.count} ${e.name}${e.set ? ` (${e.set}) ${e.collectorNumber ?? ''}`.trimEnd() : ''}`);

describe('decklist import samples', () => {
  it('a plain list spaced out with a blank line before the lands keeps the lands in the main deck', () => {
    const d = parseDecklist('4 lightning bolt\n4   Goblin Guide  \n4 monastery swiftspear\n\n20 Mountain\n');
    expect(rows(d.main)).toEqual(['4 lightning bolt', '4 Goblin Guide', '4 monastery swiftspear', '20 Mountain']);
    expect(d.sideboard).toEqual([]);
  });

  it('spells, creatures and lands spaced into groups stay in the main deck', () => {
    const d = parseDecklist('4 Shock\n4 Lightning Bolt\n\n4 Goblin Guide\n\n\n24 Mountain\n');
    expect(d.main.map((e) => e.count)).toEqual([4, 4, 4, 24]);
    expect(d.sideboard).toEqual([]);
  });

  it('the MTGO sideboard is still the group after the blank line: 15 cards or fewer, or after a full deck (a Limited sideboard)', () => {
    const constructed = parseDecklist('4 Shock\n36 Mountain\n20 Island\n\n15 Pyroblast\n');
    expect(rows(constructed.sideboard)).toEqual(['15 Pyroblast']);
    const limited = parseDecklist('23 Grizzly Bears\n17 Forest\n\n30 Hill Giant\n');
    expect(rows(limited.sideboard)).toEqual(['30 Hill Giant']);
    const commander = parseDecklist('99 Mountain\n\n1 Krenko, Mob Boss\n');
    expect(rows(commander.sideboard)).toEqual(['1 Krenko, Mob Boss']);
  });

  it('only the last group is the MTGO sideboard when the main deck is spaced into groups', () => {
    const d = parseDecklist('20 Grizzly Bears\n\n20 Forest\n\n2 Naturalize\n');
    expect(d.main.map((e) => e.count)).toEqual([20, 20]);
    expect(rows(d.sideboard)).toEqual(['2 Naturalize']);
  });

  it('Arena export keeps set codes, collector numbers and the sections', () => {
    const d = parseDecklist('Commander\n1 Krenko, Mob Boss (M13) 141\n\nDeck\n1 Sol Ring (CMR) 472\n30 Mountain (DOM) 262\n\nSideboard\n2 Negate (M20) 69\n');
    expect(rows(d.commander)).toEqual(['1 Krenko, Mob Boss (M13) 141']);
    expect(rows(d.main)).toEqual(['1 Sol Ring (CMR) 472', '30 Mountain (DOM) 262']);
    expect(rows(d.sideboard)).toEqual(['2 Negate (M20) 69']);
  });

  it('Arena companion is in the Companion block and the sideboard', () => {
    const d = parseDecklist('Companion\n1 Lurrus of the Dream-Den (IKO) 226\n\nDeck\n20 Mountain (ZNR) 279\n\nSideboard\n1 Lurrus of the Dream-Den (IKO) 226\n');
    expect(rows(d.companion)).toEqual(['1 Lurrus of the Dream-Den (IKO) 226']);
    expect(rows(d.sideboard)).toEqual(['1 Lurrus of the Dream-Den (IKO) 226']);
  });

  it('reads an MTGO .dek file (XML), sideboard included, and decodes entities', () => {
    const dek = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<Deck xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
      '  <NetDeckID>0</NetDeckID>',
      '  <Cards CatID="1" Quantity="4" Sideboard="false" Name="Lightning Bolt" Annotation="0" />',
      '  <Cards CatID="2" Quantity="20" Sideboard="false" Name="Mountain" Annotation="0" />',
      '  <Cards CatID="3" Quantity="1" Sideboard="false" Name="Lim-D&#251;l&apos;s Vault" Annotation="0" />',
      '  <Cards CatID="4" Quantity="2" Sideboard="true" Name="Fire/Ice" Annotation="0" />',
      '</Deck>',
    ].join('\r\n');
    expect(isMtgoDek(dek)).toBe(true);
    const d = parseDecklist(dek);
    expect(rows(d.main)).toEqual(['4 Lightning Bolt', '20 Mountain', "1 Lim-Dûl's Vault"]);
    expect(rows(d.sideboard)).toEqual(['2 Fire/Ice']);
    expect(d.main.map((e) => e.line)).toEqual([4, 5, 6]);
    expect(d.errors).toEqual([]);
  });

  it('a .dek card without a name or with a bad count is reported by line', () => {
    const d = parseDecklist('<Deck>\n<Cards Quantity="0" Sideboard="false" Name="Shock" />\n<Cards Quantity="1" Name="" />\n</Deck>');
    expect(d.errors.map((e) => e.line)).toEqual([2, 3]);
    expect(isMtgoDek('4 Lightning Bolt')).toBe(false);
  });

  it('MTGO text split cards with one slash, and Moxfield/Archidekt "1x", lowercase set codes and markers', () => {
    expect(rows(parseDecklist('4 Fire/Ice\n4 Wear/Tear\n').main)).toEqual(['4 Fire/Ice', '4 Wear/Tear']);
    const d = parseDecklist('1x Sol Ring (cmr) 472 [Ramp]\n1x Arcane Signet (cmr) 297 *F*\n1x Atraxa, Praetors’ Voice (2xm) 190 [Commander{top}]\n');
    expect(rows(d.main)).toEqual(['1 Sol Ring (cmr) 472', '1 Arcane Signet (cmr) 297']);
    expect(rows(d.commander)).toEqual(['1 Atraxa, Praetors’ Voice (2xm) 190']);
  });

  it('two-faced names with " // ", accented names, comments, tabs and Windows line ends', () => {
    expect(rows(parseDecklist('1 Delver of Secrets // Insectile Aberration\n1 Lim-Dûl\'s Vault\n1 Jötun Grunt\n').main)).toEqual([
      '1 Delver of Secrets // Insectile Aberration',
      "1 Lim-Dûl's Vault",
      '1 Jötun Grunt',
    ]);
    const d = parseDecklist('// My Burn Deck\n# a comment\n4 Lightnig Bolt\r\n4\tGoblin Guide\r\n\r\n\r\n4 Lava Spike\r\n');
    expect(rows(d.main)).toEqual(['4 Lightnig Bolt', '4 Goblin Guide']);
    expect(rows(d.sideboard)).toEqual(['4 Lava Spike']);
  });
});
