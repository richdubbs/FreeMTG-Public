/**
 * Costs to attack and block (CR 508.1h, 509.1d) on the declaring screen: each taxed creature's chip says what it costs, and the line under the chips gives
 * each attacker's cost, the total and the cards asking, before the player confirms.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../engine/src/index';
import { totalCost } from '../../src/prompts/combat';
import { click, declareAttackers, find, findAll, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from './harness';

const taxLine = (): string => screen.getByTestId('combat-tax').textContent ?? '';
const TITHES = compileCard({
  name: 'Archangel of Tithes', layout: 'normal', mana_cost: '{1}{W}{W}{W}', type_line: 'Creature — Angel', colors: ['W'], keywords: ['Flying'], power: '3', toughness: '5',
  oracle_text: "Flying\nAs long as this creature is untapped, creatures can't attack you or planeswalkers you control unless their controller pays {1} for each of those creatures.\nAs long as this creature is attacking, creatures can't block unless their controller pays {1} for each of those creatures.",
} as unknown as OracleCard);

describe('costs to attack and block on the declaring screen', () => {
  it('Ghostly Prison and Propaganda: each chip says its cost; the line gives each attacker, the total and the cards', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears', 'Hill Giant', 'Ghostly Prison', 'Propaganda', 'Mountain'], {
      p1: { battlefield: ['Grizzly Bears', 'Hill Giant', 'Mountain'] }, p2: { battlefield: ['Ghostly Prison', 'Propaganda'] } }));
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    const { conn } = renderPrompt(s);
    expect(screen.getByRole('button', { name: /Grizzly Bears.*costs (?:\{4\}|4 generic mana) to attack/ })).toBeTruthy();
    expect(screen.queryByTestId('combat-tax')).toBeNull();
    await click('Attack with all');
    expect(taxLine()).toBe('Ghostly Prison, Propaganda put a cost on attacking: Grizzly Bears {4}, Hill Giant {4}. Total {8}, paid after you confirm (you may then declare again instead).');
    expect(screen.getByRole('button', { name: /Grizzly Bears.*attacking .*costs (?:\{4\}|4 generic mana)/ })).toBeTruthy();
    await click(/^Attack with 2/);
    expect(conn.lastAnswer()).toEqual({ kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }, { attacker: giant, defender: 'p2' }] });
  });

  it('Archangel of Tithes attacking: blocking with Serra Angel says it costs {1}, and the line gives the total', async () => {
    let s = toDeclareAttackers(scenario(['Serra Angel', 'Plains'], { p1: { battlefield: ['Archangel of Tithes', 'Plains'] }, p2: { battlefield: ['Serra Angel', 'Plains'] }, defs: [TITHES] } as never));
    s = declareAttackers(s, [[find(s, 'Archangel of Tithes', 'battlefield', 'p1')]]);
    s = toDeclareBlockers(s);
    expect(findAll(s, 'Serra Angel', 'battlefield').length).toBe(1);
    renderPrompt(s);
    expect(screen.getByRole('button', { name: /Serra Angel.*costs (?:\{1\}|1 generic mana) to block/ })).toBeTruthy();
    await click(/Serra Angel.*costs/);
    await click(/^Archangel of Tithes/);
    expect(taxLine()).toMatch(/^Archangel of Tithes puts a cost on blocking: Serra Angel \{1\}\. Total \{1\}/);
  });

  it('totals add the generic mana and keep the other symbols', () => {
    expect(totalCost(['{2}', '{2}{W/P}', '{W/P}'])).toBe('{4}{W/P}{W/P}');
    expect(totalCost(['{W/P}'])).toBe('{W/P}');
    expect(totalCost(['{1}', 'Pay 2 life'])).toBe('{1} + Pay 2 life');
  });
});
