/**
 * What a cast from exile costs, in the words the player reads before paying (CR 118.9, 601.2f, 609.4b), with real Oracle wordings:
 * - Fiery Temper's madness question names the madness cost ("for its madness cost {R}?", CR 702.35a);
 * - Gonti, Lord of Luxury's exiled card is paid with mana of any type, and the payment says so (CR 609.4b);
 * - a foretold card's action carries its foretell cost, a plotted card's says it is free (CR 702.143a, 702.170d).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, legalActions } from '../../src/index';
import { act, answer, drive, find, lands, pass, scenario, until } from '../m6/dfc/support';

const C = (o: Partial<OracleCard> & { name: string }): CardDef => compileCard({ layout: 'normal', colors: [], keywords: [], ...o } as OracleCard);
const DOOMSKAR = C({ name: 'Doomskar', mana_cost: '{3}{W}{W}', type_line: 'Sorcery', oracle_text: 'Destroy all creatures.\nForetell {1}{W}{W} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)' });
const SHOWOFF = C({ name: 'Slickshot Show-Off', mana_cost: '{1}{R}', type_line: 'Creature — Bird Wizard', power: '1', toughness: '2', oracle_text: 'Flying, haste\nWhenever you cast a noncreature spell, this creature gets +2/+0 until end of turn.\nPlot {1}{R} (You may pay {1}{R} and exile this card from your hand. Cast it as a sorcery on a later turn without paying its mana cost. Plot only as a sorcery.)' });
const TEMPER = C({ name: 'Fiery Temper', mana_cost: '{1}{R}{R}', type_line: 'Instant', oracle_text: 'Fiery Temper deals 3 damage to any target.\nMadness {R} (If you discard this card, discard it into exile. When you do, cast it for its madness cost or put it into your graveyard.)' });
const LOOTER = C({ name: 'Test Looter', mana_cost: '{R}', type_line: 'Sorcery', oracle_text: 'Discard a card, then draw a card.' });
const GONTI = C({ name: 'Gonti, Lord of Luxury', mana_cost: '{2}{B}{B}', type_line: 'Legendary Creature — Aetherborn Rogue', power: '2', toughness: '3', oracle_text: "Deathtouch\nWhen Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell." });

const mainOf = (s: GameState, p: 'p1' | 'p2'): GameState => until(s, (t) => t.turn.activePlayer === p && t.turn.step === 'main1' && t.pending?.kind === 'priority');
const prompt = (s: GameState): string => (s.pending as { prompt?: string } | null)?.prompt ?? '';

describe('a cast from exile names what it costs', () => {
  it('CR 702.35a, 118.9: the madness question names the madness cost', () => {
    let s = scenario(['Mountain'], { p1: { hand: ['Test Looter', 'Fiery Temper'], battlefield: lands('Mountain', 3), library: ['Mountain', 'Mountain'] }, defs: [TEMPER, LOOTER] });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Looter', 'hand', 'p1') }));
    for (let i = 0; i < 8 && s.pending?.kind === 'priority'; i++) s = drive(pass(s));
    expect(s.pending?.kind).toBe('yesNo');
    expect(prompt(s)).toBe('Cast Fiery Temper for its madness cost {R}?');
  });

  it('CR 609.4b: the payment for a card Gonti exiled says mana of any type can be spent', () => {
    let s = scenario(['Swamp', 'Grizzly Bears'], { p1: { hand: ['Gonti, Lord of Luxury'], battlefield: lands('Swamp', 6) }, p2: { library: Array(4).fill('Grizzly Bears') }, defs: [GONTI] });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Gonti, Lord of Luxury', 'hand', 'p1') }));
    for (let i = 0; i < 12 && s.zones.exile.length === 0; i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = drive(pass(s));
      else if (p.kind === 'chooseTargets') s = drive(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }));
      else if (p.kind === 'chooseObjects') { const o = (p as unknown as { options: (string | { id: string })[] }).options[0]!; s = drive(answer(s, { kind: 'chooseObjects', ids: [typeof o === 'string' ? o : o.id] })); }
      else throw new Error(`unexpected ${p.kind}`);
    }
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = drive(pass(s));
    const castIt = legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.label === 'Cast Grizzly Bears from exile');
    expect(castIt).toBeDefined();
    s = act(s, castIt!.action);
    expect(s.pending?.kind).toBe('payCost');
    expect(prompt(s)).toBe('Pay {1}{G} for Grizzly Bears. Mana of any type can be spent.');
  });

  it('CR 702.143a, 702.170d: a foretold card shows its foretell cost; a plotted card shows that it is free', () => {
    let s = scenario(['Plains', 'Mountain'], { p1: { hand: ['Doomskar', 'Slickshot Show-Off'], battlefield: [...lands('Plains', 6), ...lands('Mountain', 2)] }, defs: [DOOMSKAR, SHOWOFF] });
    s = drive(act(s, { type: 'special', player: 'p1', kind: 'foretell', object: find(s, 'Doomskar', 'hand', 'p1') }));
    s = drive(act(s, { type: 'special', player: 'p1', kind: 'plot', object: find(s, 'Slickshot Show-Off', 'hand', 'p1') }));
    s = mainOf(mainOf(s, 'p2'), 'p1');
    const casts = legalActions(s, 'p1').filter((a) => a.kind === 'cast').map((a) => [a.label, a.cost]);
    expect(casts).toContainEqual(['Cast Doomskar (foretell)', '{1}{W}{W}']);
    expect(casts).toContainEqual(['Cast Slickshot Show-Off (plot)', 'without paying its mana cost']);
  });
});
