/**
 * How close a "you win the game" condition is, on the card (board/win-hints.ts, CR 104.2a): life, library, counters, graveyard, devotion, the casts of
 * Approach of the Second Sun this game. Real card wordings, driven with the real engine.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { conditionMarkers } from '../../src/board/conditions';
import { winMarkers } from '../../src/board/win-hints';
import { castAuto, find, passBoth, put, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, opts: { cost?: string; colors?: string[]; pt?: [string, string] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}
const DEFS = [
  card('Felidar Sovereign', 'Creature — Cat Beast', 'Vigilance (Attacking doesn\'t cause this creature to tap.)\nLifelink (Damage dealt by this creature also causes you to gain that much life.)\nAt the beginning of your upkeep, if you have 40 or more life, you win the game.', { pt: ['4', '6'] }),
  card('Test of Endurance', 'Enchantment', 'At the beginning of your upkeep, if you have 50 or more life, you win the game.'),
  card('Laboratory Maniac', 'Creature — Human Wizard', 'If you would draw a card while your library has no cards in it, you win the game instead.', { pt: ['2', '2'] }),
  card('Jace, Wielder of Mysteries', 'Legendary Planeswalker — Jace', 'If you would draw a card while your library has no cards in it, you win the game instead.\n+1: Target player mills two cards. Draw a card.\n−8: Draw seven cards. Then if your library has no cards in it, you win the game.'),
  card('Thassa\'s Oracle', 'Creature — Merfolk Wizard', 'When this creature enters, look at the top X cards of your library, where X is your devotion to blue. Put up to one of them on top of your library and the rest on the bottom of your library in a random order. If X is greater than or equal to the number of cards in your library, you win the game. (Each {U} in the mana costs of permanents you control counts toward your devotion to blue.)', { cost: '{U}{U}', colors: ['U'], pt: ['1', '3'] }),
  card('Helix Pinnacle', 'Enchantment', 'Shroud (This enchantment can\'t be the target of spells or abilities.)\n{X}: Put X tower counters on this enchantment.\nAt the beginning of your upkeep, if there are 100 or more tower counters on this enchantment, you win the game.'),
  card('Mortal Combat', 'Enchantment', 'At the beginning of your upkeep, if twenty or more creature cards are in your graveyard, you win the game.'),
  card('Battle of Wits', 'Enchantment', 'At the beginning of your upkeep, if you have 200 or more cards in your library, you win the game.'),
  card('Mechanized Production', 'Enchantment — Aura', 'Enchant artifact you control\nAt the beginning of your upkeep, create a token that\'s a copy of enchanted artifact. Then if you control eight or more artifacts with the same name as one another, you win the game.'),
  card('Coalition Victory', 'Sorcery', 'You win the game if you control a land of each basic land type and a creature of each color.'),
  card('Approach of the Second Sun', 'Sorcery', 'If this spell was cast from your hand and you\'ve cast another spell named Approach of the Second Sun this game, you win the game. Otherwise, put Approach of the Second Sun into its owner\'s library seventh from the top and you gain 7 life.'),
  card('Ersta, Friend to All', 'Legendary Planeswalker — Ersta', '+1: Create a 1/1 Human Wizard creature token that\'s all colors.\n−8: You get an emblem with "At the beginning of your upkeep, if you control twenty or more Wizards, you win the game."'),
  card('Test Rock', 'Artifact', ''),
  card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] }),
  card('Test Island', 'Basic Land — Island', ''),
  card('Grizzly Bears', 'Creature — Bear', '', { pt: ['2', '2'] }),
];

// the card's whole condition hints: the life line of conditions.ts and the win lines
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? [...conditionMarkers(v, v.objects[id]), ...winMarkers(v, v.objects[id])].map((m) => m.text) : []);
function setLife(s: GameState, p: string, n: number): void {
  s.players.find((x) => x.id === p)!.life = n;
}
function setLibrary(s: GameState, p: string, n: number): void {
  const lib = s.zones.library[p]!;
  for (const id of lib.splice(n)) delete s.objects[id];
}

describe('how close a card\'s win condition is', () => {
  it('CR 104.2a: Felidar Sovereign and Test of Endurance get the one life line, no second win line; the opponent sees the controller named', () => {
    const s = scenario([], { p1: { battlefield: ['Felidar Sovereign'], hand: ['Test of Endurance'] }, defs: DEFS });
    setLife(s, 'p1', 34);
    const v = viewFor(s, 'p1');
    const felidar = find(s, 'Felidar Sovereign', 'battlefield', 'p1');
    expect(texts(v, felidar)).toEqual(['40 or more life: not met (you have 34 life, needs 40)']);
    expect(texts(v, find(s, 'Test of Endurance', 'hand', 'p1'))).toEqual(['50 or more life: not met (you have 34 life, needs 50)']);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('40 or more life: not met (you have 34 life, needs 40)').length).toBeGreaterThan(0);
    const v2 = viewFor(s, 'p2');
    expect(texts(v2, felidar)).toEqual(['40 or more life: not met (Alice has 34 life, needs 40)']);
    // the card in Alice's hand is hidden from Bob: no hint for it
    expect(texts(v2, find(s, 'Test of Endurance', 'hand', 'p1'))).toEqual([]);
    setLife(s, 'p1', 41);
    expect(texts(viewFor(s, 'p1'), felidar)).toEqual(['40 or more life: met (you have 41 life)']);
  });

  it('CR 121.4: Laboratory Maniac and Jace count the library; Jace shows the one line', () => {
    const s = scenario([], { p1: { battlefield: ['Laboratory Maniac'] }, defs: DEFS });
    put(s, 'p1', 'battlefield', { name: 'Jace, Wielder of Mysteries', counters: { loyalty: 4 } });
    setLibrary(s, 'p1', 3);
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Laboratory Maniac', 'battlefield', 'p1'))).toEqual(['Win on a draw from an empty library: not met (3 cards in your library)']);
    expect(texts(v, find(s, 'Jace, Wielder of Mysteries', 'battlefield', 'p1'))).toEqual(['Win on a draw from an empty library: not met (3 cards in your library)']);
    expect(texts(viewFor(s, 'p2'), find(s, 'Laboratory Maniac', 'battlefield', 'p1'))).toEqual(['Win on a draw from an empty library: not met (3 cards in Alice\'s library)']);
  });

  it('CR 700.5: Thassa\'s Oracle in hand counts its own devotion against the library size', () => {
    const s = scenario([], { p1: { hand: ['Thassa\'s Oracle'] }, defs: DEFS });
    setLibrary(s, 'p1', 2);
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Thassa\'s Oracle', 'hand', 'p1'))).toEqual(['Win as it enters, devotion to blue at least the library: met (devotion 2 with it, 2 cards in your library)']);
  });

  it('CR 122.1: Helix Pinnacle counts its tower counters; Mortal Combat the creature cards; Battle of Wits the library', () => {
    const s = scenario([], {
      p1: { battlefield: [{ name: 'Helix Pinnacle', counters: { tower: 37 } }, 'Mortal Combat', 'Battle of Wits'], graveyard: ['Test Bear', 'Test Bear', 'Test Rock'] },
      defs: DEFS,
    });
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Helix Pinnacle', 'battlefield', 'p1'))).toEqual(['Win at your upkeep, 100 or more tower counters: not met (it has 37, needs 100)']);
    expect(texts(v, find(s, 'Mortal Combat', 'battlefield', 'p1'))).toEqual(['Win at your upkeep, 20 or more creature cards in graveyard: not met (you have 2, needs 20)']);
    expect(texts(v, find(s, 'Battle of Wits', 'battlefield', 'p1'))).toEqual(['Win at your upkeep, 200 or more cards in library: not met (you have 20, needs 200)']);
  });

  it('Mechanized Production counts the artifacts of one name; Coalition Victory the land types and creature colors', () => {
    const s = scenario([], { p1: { battlefield: ['Test Rock', 'Test Rock', 'Test Rock', 'Test Island', 'Grizzly Bears'], hand: ['Coalition Victory'] }, defs: DEFS });
    put(s, 'p1', 'battlefield', 'Mechanized Production');
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Mechanized Production', 'battlefield', 'p1'))).toEqual(['Win at your upkeep, 8 or more artifacts of one name: not met (you have 3, needs 8)']);
    expect(texts(v, find(s, 'Coalition Victory', 'hand', 'p1'))).toEqual(['Win, every basic land type and a creature of each color: not met (you have 1 of 5 land types, 0 of 5 colors)']);
  });

  it('CR 601.2: Approach of the Second Sun in hand says whether the first one was cast this game', () => {
    let s = scenario([], { p1: { hand: ['Approach of the Second Sun', 'Approach of the Second Sun'] }, defs: DEFS });
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Approach of the Second Sun', 'hand', 'p1'))).toEqual(['Win if cast from hand after another Approach of the Second Sun: not met (none cast yet this game)']);
    s = passBoth(castAuto(s, 'Approach of the Second Sun'));
    const v2 = viewFor(s, 'p1');
    expect(texts(v2, find(s, 'Approach of the Second Sun', 'hand', 'p1'))).toEqual(['Win if cast from hand after another Approach of the Second Sun: met (you cast it once this game)']);
  });

  it('the close-up of a permanent shows the line (the battlefield\'s marker strip is for screen readers only), for both players', () => {
    const s = scenario([], { p1: { battlefield: ['Felidar Sovereign', { name: 'Helix Pinnacle', counters: { tower: 37 } }] }, defs: DEFS });
    setLife(s, 'p1', 34);
    const felidar = find(s, 'Felidar Sovereign', 'battlefield', 'p1');
    const pinnacle = find(s, 'Helix Pinnacle', 'battlefield', 'p1');
    const zoomOf = (seat: string, id: ObjectId): string => {
      const { container, unmount } = render(<GameBoard view={viewFor(s, seat)} />);
      // keyboard focus opens the close-up of a card on the battlefield and in the hand alike (the hand follows the pointer itself)
      fireEvent.focus(container.querySelector(`.board-card[data-object-id="${id}"]`)!);
      const text = screen.getByLabelText('Card zoom').querySelector('.zoom-status')?.textContent ?? '';
      unmount();
      return text;
    };
    expect(zoomOf('p1', felidar)).toContain('✗ 40 or more life: not met (you have 34 life, needs 40)');
    expect(zoomOf('p2', felidar)).toContain('✗ 40 or more life: not met (Alice has 34 life, needs 40)');
    expect(zoomOf('p2', pinnacle)).toContain('✗ Win at Alice\'s upkeep, 100 or more tower counters: not met (it has 37, needs 100)');
    // a card in hand: its owner's close-up shows the line too
    put(s, 'p1', 'hand', 'Test of Endurance');
    expect(zoomOf('p1', find(s, 'Test of Endurance', 'hand', 'p1'))).toContain('✗ 50 or more life: not met (you have 34 life, needs 50)');
  });

  it('a card without a known win condition shows nothing', () => {
    const s = scenario([], { p1: { battlefield: ['Test Bear'] }, defs: DEFS });
    put(s, 'p1', 'battlefield', 'Test Rock');
    put(s, 'p1', 'battlefield', { name: 'Ersta, Friend to All', counters: { loyalty: 4 } });
    expect(texts(viewFor(s, 'p1'), find(s, 'Test Bear', 'battlefield', 'p1'))).toEqual([]);
    // the emblem's quoted condition is not the planeswalker's own
    expect(texts(viewFor(s, 'p1'), find(s, 'Ersta, Friend to All', 'battlefield', 'p1'))).toEqual([]);
  });
});
