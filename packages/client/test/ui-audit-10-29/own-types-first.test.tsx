/**
 * "Choose a creature type" (Door of Destinies, Cavern of Souls, CR 607.2d): the long closed list puts the types of the player's own creatures (battlefield and
 * hand) first, most common first; a changeling (every creature type, CR 702.73a) favours none. The opponent's creatures do not count.
 */
import { screen } from '@testing-library/react';
import { compileCard, viewFor, type AbilityDef, type GameState, type OracleCard, type ReplacementDef } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ownCreatureTypes } from '../../src/prompts/cardNames';
import { castAuto, passBoth, renderPrompt, scenario } from '../prompts/harness';

function namer(): ReturnType<typeof compileCard> {
  const ability: AbilityDef = {
    kind: 'static', text: 'As this artifact enters, choose a creature type.',
    effects: [{ s: 'replace', replaces: { ev: 'zoneChange', subject: { self: true }, to: 'battlefield' }, body: { b: 'enters', choose: [{ what: 'creatureType', link: 'n' }] } } as ReplacementDef],
  } as AbilityDef;
  const card = { name: 'Test Namer', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', oracle_text: ability.text } as OracleCard;
  return compileCard(card, () => ({ abilities: [ability], unsupported: [] }));
}

function toName(): GameState {
  let s = scenario(['Plains', 'Raging Goblin', 'Llanowar Elves', 'Changeling Berserker', 'Grizzly Bears'], {
    p1: { hand: ['Test Namer', 'Raging Goblin', 'Changeling Berserker'], battlefield: ['Plains', 'Raging Goblin', 'Llanowar Elves'] },
    p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] },
    defs: [namer()],
  });
  s = passBoth(castAuto(s, 'Test Namer'));
  expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'creatureType' });
  return s;
}

describe('the creature type question lists your own types first', () => {
  it("Raging Goblin's Goblin and Berserker (two cards each) before Llanowar Elves' Elf and Druid; no Bear (the opponent's) and no changeling types", () => {
    const s = toName();
    const options = (s.pending as { options: string[] }).options;
    expect(ownCreatureTypes(viewFor(s, 'p1'), options)).toEqual(['Berserker', 'Goblin', 'Druid', 'Elf']);
  });
  it('the list on screen starts with them, with a hint naming them', () => {
    renderPrompt(toName());
    expect(screen.getAllByRole('option').slice(0, 5).map((o) => o.textContent)).toEqual(['Berserker', 'Goblin', 'Druid', 'Elf', 'Advisor']);
    expect(screen.getByText(/The types of your creatures come first: Berserker, Goblin, Druid, Elf\./)).toBeTruthy();
  });
});
