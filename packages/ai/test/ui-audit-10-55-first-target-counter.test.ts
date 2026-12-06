/**
 * "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability" (Glyph Keeper; the ability
 * Kira, Great Glass-Spinner gives each creature its controller controls, CR 603.2): the computer does not throw its only removal at such a creature while
 * nothing has targeted it yet this turn; once something has, the shield is down and the removal goes through.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const KIRA = card({ name: 'Kira, Great Glass-Spinner', mana_cost: '{1}{U}{U}', cmc: 3, type_line: 'Legendary Creature — Spirit', colors: ['U'], power: '2', toughness: '2', keywords: ['Flying'],
  oracle_text: 'Flying\nCreatures you control have "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability."' } as never);
const KEEPER = card({ name: 'Glyph Keeper', mana_cost: '{3}{U}{U}', cmc: 5, type_line: 'Creature — Sphinx', colors: ['U'], power: '5', toughness: '3', keywords: ['Flying'],
  oracle_text: 'Flying\nWhenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability.' } as never);
const defs = [KIRA, KEEPER];
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

/** The computer (p1) plays its whole turn 1; Bob only passes (and answers his own triggers' questions the computer's way). */
function computerTurn(s: GameState): GameState {
  for (let n = 0; n < 120 && !s.result && s.turn.number === 1 && s.pending; n++) {
    const d = s.pending; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k' + n) : { type: 'pass', player: d.player }).state;
  }
  return s;
}

describe('the computer and "counter the first spell or ability that targets it each turn"', () => {
  it('Murder with Kira and Serra Angel across the table: not cast into the counter', () => {
    const s = computerTurn(scenario(['Murder', 'Swamp', 'Serra Angel'], { defs, p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Kira, Great Glass-Spinner', 'Serra Angel'] } }));
    expect(texts(s).some((t) => /is countered/.test(t))).toBe(false);
    expect(battlefieldNames(s, 'p2')).toEqual(['Kira, Great Glass-Spinner', 'Serra Angel']);
  });
  it('Lightning Bolt and Glyph Keeper: not cast into the counter', () => {
    const s = computerTurn(scenario(['Lightning Bolt', 'Mountain'], { defs, p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Glyph Keeper'] } }));
    expect(texts(s).some((t) => /Lightning Bolt is countered/.test(t))).toBe(false);
  });
  it('Glyph Keeper already targeted this turn: Murder kills it', () => {
    let s = scenario(['Murder', 'Swamp', 'Shock', 'Mountain'], { defs, p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { hand: ['Shock'], battlefield: ['Glyph Keeper', 'Mountain'] } });
    // Bob aims Shock at his own Glyph Keeper first: its trigger counters the Shock and the shield is used up for the turn
    const shock = s.zones.hand.p2!.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Shock')!;
    const keeper = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Glyph Keeper')!;
    s = applyAction(s, { type: 'pass', player: 'p1' }).state; // Bob gets priority in Alice's main phase
    s = applyAction(s, { type: 'cast', player: 'p2', card: shock }).state;
    s = applyAction(s, { type: 'answer', player: 'p2', decisionId: s.pending!.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: keeper }] } }).state;
    while (s.pending?.kind === 'payCost') s = applyAction(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } }).state;
    s = computerTurn(s);
    expect(texts(s)).toContain('The ability of Glyph Keeper resolves: Shock is countered.');
    expect(battlefieldNames(s, 'p2')).not.toContain('Glyph Keeper');
  });
});
