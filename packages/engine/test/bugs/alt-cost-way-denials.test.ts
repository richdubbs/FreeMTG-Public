/**
 * CR 118.9, 601.2b, 601.3: a card in the hand with an alternative way to cast it (Fireblast's Mountains, Force of Negation's free cast off turn, surge,
 * spectacle, evoke, overload) says why that way is not offered now, so a player who knows the card can tell what is missing (`wayDenials`).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, legalActions, wayDenials } from '../../src/index';
import { advanceTo, find, scenario } from '../m3/scenario';

function card(name: string, cost: string, type: string, text: string, colors: string[], pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Fireblast', '{4}{R}{R}', 'Instant', "You may sacrifice two Mountains rather than pay this spell's mana cost.\nFireblast deals 4 damage to any target.", ['R']),
  card('Force of Negation', '{1}{U}{U}', 'Instant', "If it's not your turn, you may exile a blue card from your hand rather than pay this spell's mana cost.\nCounter target noncreature spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard.", ['U']),
  card('Reckless Bushwhacker', '{2}{R}', 'Creature — Goblin Shaman', "Surge {1}{R} (You may cast this spell for its surge cost if you or a teammate has cast another spell this turn.)\nHaste\nWhen this creature enters, if its surge cost was paid, other creatures you control get +1/+0 and gain haste until end of turn.", ['R'], ['2', '1']),
  card('Skewer the Critics', '{2}{R}', 'Sorcery', "Spectacle {R} (You may cast this spell for its spectacle cost rather than its mana cost if an opponent lost life this turn.)\nSkewer the Critics deals 3 damage to any target.", ['R']),
  card('Solitude', '{3}{W}{W}', 'Creature — Elemental Incarnation', "Flash\nLifelink\nWhen this creature enters, exile up to one other target creature. That creature's controller gains life equal to its power.\nEvoke—Exile a white card from your hand.", ['W'], ['3', '2']),
];
const msg = (s: GameState, name: string): string[] => wayDenials(s, 'p1', find(s, name, 'hand', 'p1')).map((w) => `${w.name}: ${w.message}`);

describe('why an alternative way to cast a card is not offered', () => {
  const s = scenario(['Mountain', 'Island', 'Plains'], { defs: DEFS, p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Island'], hand: DEFS.map((d) => d.name) } });

  it('Fireblast with Mountains: no reason (the way is offered); with one Mountain the sacrifice is named', () => {
    expect(msg(s, 'Fireblast')).toEqual([]);
    const one = scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Mountain'], hand: ['Fireblast'] } });
    expect(msg(one, 'Fireblast')).toEqual(['its alternative cost: You don\'t have enough permanents or cards to pay: Sacrifice 2 Mountains.']);
  });
  it("Force of Negation on its owner's turn: only if it's not your turn", () => {
    expect(msg(s, 'Force of Negation').join()).toContain("Force of Negation can't be cast with its alternative cost right now: only if it's not your turn.");
  });
  it('surge and spectacle say their condition', () => {
    expect(msg(s, 'Reckless Bushwhacker')).toEqual(["surge: Reckless Bushwhacker can't be cast with surge right now: only if you or a teammate has cast another spell this turn."]);
    expect(msg(s, 'Skewer the Critics')).toEqual(["spectacle: Skewer the Critics can't be cast with spectacle right now: only if an opponent lost life this turn."]);
  });
  it('evoke without another white card in the hand', () => {
    expect(msg(s, 'Solitude')).toEqual(["evoke: You don't have enough permanents or cards to pay: Exile 1 white card from your hand."]);
  });
  it('a card on the battlefield or another player\'s card has none', () => {
    expect(wayDenials(s, 'p2', find(s, 'Fireblast', 'hand', 'p1'))).toEqual([]);
  });
});

describe('the emerge price in the menu', () => {
  it('CR 702.119a: says the mana is reduced by the sacrificed creature\'s mana value', () => {
    const edf = card('Elder Deep-Fiend', '{8}', 'Creature — Eldrazi Octopus', "Flash\nEmerge {5}{U}{U} (You may cast this spell by sacrificing a creature and paying the emerge cost reduced by that creature's mana value.)\nWhen you cast this spell, tap up to four target permanents.", [], ['5', '6']);
    const md = card('Mulldrifter', '{4}{U}', 'Creature — Elemental', "Flying\nWhen this creature enters, draw two cards.\nEvoke {2}{U} (You may cast this spell for its evoke cost. If you do, it's sacrificed when it enters.)", ['U'], ['2', '2']);
    const s = advanceTo(scenario(['Island'], { defs: [edf, md], p1: { hand: ['Elder Deep-Fiend'], battlefield: ['Mulldrifter', 'Island', 'Island'] } }), 1, 'main1');
    const a = legalActions(s, 'p1').find((x) => /emerge/.test(x.label));
    expect(a?.cost).toBe("{5}{U}{U}, Sacrifice 1 creature (the mana is reduced by the sacrificed creature's mana value)");
  });
});
