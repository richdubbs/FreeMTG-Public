/**
 * A crowded board stays playable when a spell in hand has an optional "sacrifice one or more creatures" cost and a "Sacrifice a creature: Add {C}{C}" altar is
 * out: the castability check tried every announced number (1 to 20), each trying the altar again and again, and each try of the altar checked every creature
 * against the whole cost again, so with 80 creatures one list of actions took about 30 s. A larger number with the same mana to pay only gives up more creatures,
 * so it is no easier to pay and is not tried; creatures that matter to no other part of the cost and to no mana are checked once for all of them.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type OracleCard } from '../../src/index';
import { find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const ALTAR = card('Test Altar', 'Artifact', 'Sacrifice a creature: Add {C}{C}.', '{3}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
const PLUMB = card('Test Plumb', 'Instant', 'As an additional cost to cast this spell, you may sacrifice one or more creatures. When you do, copy this spell for each creature sacrificed this way.\nYou draw a card and you lose 1 life.', '{1}{B}');
const SPLINTERS = card('Test Splinters', 'Sorcery', 'As an additional cost to cast this spell, you may sacrifice any number of creatures. This spell costs {1} less to cast for each creature sacrificed this way.\nYou draw a card.', '{4}{W}');
const DEFS = [ALTAR, BEAR, PLUMB, SPLINTERS];

const castable = (s: ReturnType<typeof scenario>, name: string): boolean => legalActions(s, 'p1').some((a) => a.action.type === 'cast' && a.object === find(s, name, 'hand'));

describe('an optional sacrifice cost on a crowded board', () => {
  it('80 creatures, an altar and no black mana: the spell is not castable, and finding that out takes well under 3 s', () => {
    const s = scenario(['Plains'], { p1: { hand: ['Test Plumb'], battlefield: ['Test Altar', ...Array(80).fill('Test Bear'), ...Array(6).fill('Plains')] }, defs: DEFS });
    const t0 = Date.now();
    expect(castable(s, 'Test Plumb')).toBe(false);
    // before: about 30 s; with only the first change, about 6 s
    expect(Date.now() - t0).toBeLessThan(3000);
  }, 60_000);

  it('with a Swamp it is castable', () => {
    const s = scenario(['Plains', 'Swamp'], { p1: { hand: ['Test Plumb'], battlefield: ['Test Altar', ...Array(10).fill('Test Bear'), 'Swamp', 'Plains'] }, defs: DEFS });
    expect(castable(s, 'Test Plumb')).toBe(true);
  });

  it('a reduction that reads the number is still tried with each number: {4}{W} with one Plains is castable by sacrificing four creatures', () => {
    const s = scenario(['Plains'], { p1: { hand: ['Test Splinters'], battlefield: [...Array(5).fill('Test Bear'), 'Plains'] }, defs: DEFS });
    expect(castable(s, 'Test Splinters')).toBe(true);
  });
});
