/** CR 508.1c: the declare-attackers prompt says, without a click, which creatures another card keeps from attacking and that card's words. */
import { readFileSync } from 'node:fs';
import { screen } from '@testing-library/react';
import { compileCard, type CardDef } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { find, renderPrompt, scenario, toDeclareAttackers } from './harness';

const indexCard = (name: string): CardDef => {
  const l = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').find((x) => x.includes(`"name":"${name}"`))!;
  return compileCard(JSON.parse(l));
};
const line = (): string | null => screen.queryByTestId('combat-held-back')?.textContent ?? null;

describe('creatures another card keeps from attacking', () => {
  it('Ensnaring Bridge with two cards in its controller\'s hand: Hill Giant is named with the rule and the hand count; Grizzly Bears can attack', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant', 'Ensnaring Bridge', 'Island'], { p1: { battlefield: ['Grizzly Bears', 'Hill Giant'] }, p2: { battlefield: ['Ensnaring Bridge'], hand: ['Island', 'Island'] } });
    s = toDeclareAttackers(s);
    renderPrompt(s);
    expect(line()).toBe('Ensnaring Bridge keeps Hill Giant from attacking: "Creatures with power greater than the number of cards in your hand can\'t attack." (Bob has 2 cards in hand.)');
    expect(screen.getByRole('group', { name: 'Creatures that can attack' }).textContent).toContain('Grizzly Bears');
  });

  it('Moat: the ground creatures are named, the flyer can attack', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant', 'Serra Angel'], { p1: { battlefield: ['Grizzly Bears', 'Hill Giant', 'Serra Angel'] }, p2: { battlefield: ['Moat'] }, defs: [indexCard('Moat')] });
    s = toDeclareAttackers(s);
    renderPrompt(s);
    expect(line()).toMatch(/^Moat keeps (Grizzly Bears, Hill Giant|Hill Giant, Grizzly Bears) from attacking: "Creatures without flying can't attack\."/);
    expect(line()).not.toMatch(/in hand/);
  });

  it('no line when the only creature held back is tapped (no other card stops it)', () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', { name: 'Grizzly Bears', tapped: true }] } });
    s = toDeclareAttackers(s);
    expect(find(s, 'Grizzly Bears', 'battlefield', 'p1')).toBeDefined();
    renderPrompt(s);
    expect(line()).toBeNull();
  });
});
