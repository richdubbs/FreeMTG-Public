/**
 * Commander worker edh-j-187: "Foretelling cards from your hand costs {1} less and can be done on any player's turn." played through the engine with synthetic cards (invented
 * names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 702.143a, 116.2h  the foretell special action costs {2}; with the static it costs {1} and may be taken on any player's turn (never without priority)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, legal, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{1}{U}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const CHARGER = card('Test Foretell Charger', 'Creature — Horse', "Foretelling cards from your hand costs {1} less and can be done on any player's turn.");
const SEER = card('Test Foretell Seer', 'Creature — Human', 'Foretell {G}', '{4}{G}');
const foretells = (s: GameState, p: 'p1' | 'p2' = 'p1') => legal(s, p, 'special').filter((a) => a.label.startsWith('Foretell'));
const setup = (withCharger: boolean | number, lands: number, opp = 0): GameState =>
  scenario([], { defs: [CHARGER, SEER], p2: { battlefield: Array(opp).fill('Test Foretell Charger') as string[] }, p1: { battlefield: [...(Array(withCharger === true ? 1 : withCharger === false ? 0 : withCharger).fill('Test Foretell Charger') as string[]), ...Array(lands).fill('Plains') as string[]], hand: ['Test Foretell Seer'] } });
const toOpponentsTurn = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 80 && !(s.turn.activePlayer === 'p2' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
  return s;
};

describe('CR 702.143a, 116.2h: foretelling costs {1} less and may be done on any player\'s turn', () => {
  it('is automated', () => expect(CHARGER.automation.level).toBe('full'));
  it('without the static, foretelling is offered only on your own turn and needs {2}', () => {
    expect(foretells(setup(false, 1))).toHaveLength(0); // one land: {2} unpayable
    expect(foretells(setup(false, 2))).toHaveLength(1);
    const s = toOpponentsTurn(setup(false, 2));
    expect(s.turn.activePlayer).toBe('p2');
    expect(foretells(s)).toHaveLength(0);
  });
  it('with the static, one land pays for it and the card is exiled foretold', () => {
    const s0 = setup(true, 1);
    const a = foretells(s0);
    expect(a).toHaveLength(1);
    let s = act(s0, a[0]!.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    const id = s.zones.exile.find((x) => s.objects[x]!.owner === 'p1');
    expect(id).toBeDefined();
    expect(typeof s.objects[id!]!.chosen?.['foretold']).toBe('number');
  });
  it('with the static it is offered on the opponent\'s turn too, but only when the owner has the permanent', () => {
    const s = toOpponentsTurn(setup(true, 1));
    expect(s.turn.activePlayer).toBe('p2');
    expect(foretells(s)).toHaveLength(1);
    expect(foretells(s, 'p2')).toHaveLength(0); // the opponent has neither the static nor a card
  });
  it('two of them make it cost nothing (no mana, no payment), a third changes nothing', () => {
    const s0 = setup(2, 0);
    const a = foretells(s0);
    expect(a).toHaveLength(1);
    const s = act(s0, a[0]!.action);
    expect(s.pending?.kind).not.toBe('payCost');
    expect(s.zones.exile.some((x) => s.objects[x]!.owner === 'p1')).toBe(true);
    expect(foretells(setup(3, 0))).toHaveLength(1);
  });
  it('one Charger and no land cannot pay {1}; an opponent\'s Charger gives you nothing, on either turn', () => {
    expect(foretells(setup(1, 0))).toHaveLength(0);
    expect(foretells(setup(0, 1, 1))).toHaveLength(0);
    expect(foretells(toOpponentsTurn(setup(0, 2, 1)))).toHaveLength(0);
  });
});
