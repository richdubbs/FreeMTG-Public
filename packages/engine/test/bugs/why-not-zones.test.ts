/**
 * Why a card outside the hand can't be cast now: the notes the graveyard and exile viewers show under a card that has a way to be cast from there (engine
 * `graveyardWaits`, `exileWaits`), with real card wordings. A card with no such way gets no note.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, exileWaits, graveyardWaits, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, drive, find, lands, scenario, until } from '../m6/dfc/support';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Divination', 'Sorcery', 'Draw two cards.', { cost: '{2}{U}' }),
  card('Faithless Looting', 'Sorcery', 'Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', { cost: '{R}' }),
  card('Ox of Agonas', 'Creature — Ox', 'When Ox of Agonas enters, discard your hand, then draw three cards.\nEscape—{R}{R}, Exile eight other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)\nOx of Agonas escapes with a +1/+1 counter on it.', { cost: '{3}{R}{R}', pt: ['4', '2'] }),
  card('Dregscape Zombie', 'Creature — Zombie', 'Unearth {B} ({B}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)', { cost: '{1}{B}', pt: ['2', '1'] }),
  card('Saw It Coming', 'Instant', 'Counter target spell.\nForetell {1}{U} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)', { cost: '{1}{U}{U}' }),
  card('Slickshot Show-Off', 'Creature — Bird Wizard', 'Flying, haste\nWhenever you cast a noncreature spell, Slickshot Show-Off gets +2/+0 until end of turn.\nPlot {1}{R} (You may pay {1}{R} and exile this card from your hand. Cast it as a sorcery on a later turn without paying its mana cost. Plotting is only as a sorcery.)', { cost: '{1}{R}', pt: ['1', '2'] }),
];
const notes = (m: Map<string, string>, s: GameState): Record<string, string> => Object.fromEntries([...m].map(([id, why]) => [s.defs[s.objects[id]!.defId]!.name, why]));
const special = (s: GameState, name: string) => legalActions(s, 'p1').find((a) => a.action.type === 'special' && a.object !== undefined && s.defs[s.objects[a.object]!.defId]!.name === name)!.action;
const mainOf = (s: GameState, player: 'p1' | 'p2'): GameState => until(s, (t) => t.turn.activePlayer === player && t.turn.step === 'main1' && t.pending?.kind === 'priority' && t.zones.stack.length === 0);

describe('graveyardWaits: only cards with a way to be cast from the graveyard, and the real reason', () => {
  it('CR 601.3: a plain sorcery in the graveyard gets no note (it never said more than "only from your hand")', () => {
    const s = scenario(['Island'], { defs: DEFS, p1: { graveyard: ['Divination'], battlefield: lands('Island', 3) } });
    expect(notes(graveyardWaits(s, 'p1'), s)).toEqual({});
  });

  it('CR 702.34a, 601.2h, 702.138a, 602.5d: flashback without the mana, escape without the cards, unearth without {B}', () => {
    const s = scenario(['Island'], { defs: DEFS, p1: { graveyard: ['Faithless Looting', 'Ox of Agonas', 'Dregscape Zombie', 'Divination'], battlefield: lands('Island', 2) } });
    expect(notes(graveyardWaits(s, 'p1'), s)).toEqual({
      'Faithless Looting': "You can't pay {2}{R} with the mana you can produce. It needs {R}, but none of your untapped mana sources can make red mana.",
      'Ox of Agonas': "You don't have enough permanents or cards to pay: Exile 8 cards from your graveyard.",
      'Dregscape Zombie': "You can't pay {B} with the mana you can produce. It needs {B}, but none of your untapped mana sources can make black mana.",
    });
  });
});

describe('exileWaits: a foretold or plotted card says why it waits', () => {
  it('CR 702.143a, 702.170d: the turn it was foretold or plotted; a plotted card on the other player\'s turn; a foretold counterspell with nothing to counter', () => {
    let s = scenario(['Island', 'Mountain'], { defs: DEFS, p1: { hand: ['Saw It Coming', 'Slickshot Show-Off'], battlefield: [...lands('Island', 3), ...lands('Mountain', 3)] } });
    s = drive(act(s, special(s, 'Saw It Coming')));
    s = drive(act(s, special(s, 'Slickshot Show-Off')));
    expect(s.zones.exile).toHaveLength(2);
    expect(notes(exileWaits(s, 'p1'), s)).toEqual({
      'Saw It Coming': 'It was foretold this turn: it can be cast on a later turn.',
      'Slickshot Show-Off': 'It was plotted this turn: it can be cast on a later turn, during your main phase.',
    });
    expect(exileWaits(s, 'p2').size).toBe(0); // the other player's exile pile, and a face-down card they can't see
    const theirs = mainOf(s, 'p2');
    expect(notes(exileWaits(theirs, 'p1'), theirs)['Slickshot Show-Off']).toBe('You can only cast a plotted card during your own turn.');
    expect(notes(exileWaits(theirs, 'p1'), theirs)['Saw It Coming']).toBe('Saw It Coming needs a target but there is no legal one.'); // a later turn: the counterspell waits for a spell
  });

  it('no note once it can be cast', () => {
    let s = scenario(['Island', 'Mountain'], { defs: DEFS, p1: { hand: ['Slickshot Show-Off'], battlefield: lands('Mountain', 2) } });
    s = drive(act(s, special(s, 'Slickshot Show-Off')));
    s = mainOf(mainOf(s, 'p2'), 'p1');
    expect(exileWaits(s, 'p1').size).toBe(0);
    expect(find(s, 'Slickshot Show-Off', 'exile', 'p1')).toBeDefined();
  });
});
