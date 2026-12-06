/**
 * Proliferate (CR 701.34a): the choice lists each permanent and player with the counters it has and how many ("Test Bear (2 +1/+1)"), and the permanents and
 * players it offers are lit and clickable on the board, so two permanents of one name (Grim Affliction's own creatures) are told apart.
 */
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { act, answer, clickEl, find, findAll, passBoth, renderPrompt, scenario } from '../prompts/harness';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const GRIM = card('Grim Affliction', 'Instant', 'Put a -1/-1 counter on target creature, then proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['3', '3']);

/** Alice casts Grim Affliction on Bob's bear with two bears of her own (two and one +1/+1 counters); the proliferate choice is up. */
function proliferating(): GameState {
  let s = scenario([], { p1: { hand: ['Grim Affliction'], battlefield: [{ name: 'Test Bear', counters: { '+1/+1': 2 } }, { name: 'Test Bear', counters: { '+1/+1': 1 } }] }, p2: { battlefield: ['Test Bear'] }, defs: [GRIM, BEAR] });
  const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
  s = act(s, legalActions(s, 'p1').find((a) => a.label.startsWith('Cast Grim'))!.action);
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: theirs }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  s = passBoth(s);
  expect(s.pending?.kind).toBe('chooseOption');
  return s;
}

describe('the proliferate choice (CR 701.34a)', () => {
  it('each option gives the number of each kind of counter', () => {
    const s = proliferating();
    const labels = (s.pending as unknown as { options: { label: string }[] }).options.map((o) => o.label).sort();
    expect(labels).toEqual(['Test Bear (1 +1/+1)', 'Test Bear (1 -1/-1)', 'Test Bear (2 +1/+1)']);
  });

  it('the permanents offered are lit on the board, and a click there picks that one', async () => {
    const s = proliferating();
    const [big, small] = findAll(s, 'Test Bear', 'battlefield', 'p1').sort((a, b) => s.objects[b]!.counters['+1/+1']! - s.objects[a]!.counters['+1/+1']!);
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    renderPrompt(s);
    const tile = (id: string) => screen.getByRole('button', { name: `Board ${id}` });
    for (const id of [big!, small!, theirs]) expect(tile(id)).toBeTruthy();
    await clickEl(tile(big!));
    expect(tile(big!).getAttribute('data-selected')).toBe('true');
    expect(tile(small!).getAttribute('data-selected')).toBe('false');
    expect(screen.getByRole('button', { name: 'Test Bear (2 +1/+1)' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Test Bear (1 +1/+1)' }).getAttribute('aria-pressed')).toBe('false');
  });
});
