/**
 * Choosing what each attacker attacks when only some targets cost something to attack (CR 508.1h): the screen names the taxed targets before any creature is
 * aimed at them, and each entry of the attack menu says its cost, so the player does not learn it only after picking.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mpScenario, act } from '../../../engine/test/m12/rules/helpers';
import { click, find, renderPrompt, scenario, toDeclareAttackers } from './harness';

const lines = (): string[] => screen.queryAllByTestId('combat-tax').map((e) => e.textContent ?? '');
const options = (): string[] => [...document.querySelectorAll('select option')].map((o) => o.textContent ?? '');

describe('attack targets that cost something to attack', () => {
  it('two players, Propaganda and a planeswalker: the player costs {2}, the planeswalker is free, both said before and while choosing', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears', 'Propaganda', 'Jace Beleren'], {
      p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Propaganda', { name: 'Jace Beleren', counters: { loyalty: 3 } }] } }));
    renderPrompt(s);
    expect(lines()).toEqual(["Attacking Bob costs {2} per creature (Propaganda). Attacking anyone else is free."]);
    await click(/^Grizzly Bears/);
    expect(options()).toEqual(['Bob (costs {2}: Propaganda)', "Jace Beleren (Bob's)"]);
  });

  it('four players, Propaganda on one opponent: the line and the menu name that opponent only', async () => {
    let s = mpScenario({ cards: ['Grizzly Bears', 'Propaganda'], zones: { p1: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Propaganda'] } } });
    while (s.pending?.kind !== 'declareAttackers') s = act(s, { type: 'pass', player: s.pending!.player });
    const carol = s.players[2]!.name;
    renderPrompt(s);
    expect(lines()).toEqual([`Attacking ${carol} costs {2} per creature (Propaganda). Attacking anyone else is free.`]);
    await click(/^Grizzly Bears/);
    expect(options().filter((o) => o.includes('costs'))).toEqual([`${carol} (costs {2}: Propaganda)`]);
    expect(find(s, 'Grizzly Bears', 'battlefield', 'p1')).toBeTruthy();
  });

  it('every target taxed alike: the chip says it, no extra line', () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears', 'Propaganda'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Propaganda'] } }));
    renderPrompt(s);
    expect(lines()).toEqual([]);
    expect(screen.getByRole('button', { name: /Grizzly Bears.*costs 2 generic mana to attack/ })).toBeTruthy();
  });
});
