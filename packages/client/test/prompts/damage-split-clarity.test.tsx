/**
 * The damage screen says what the numbers mean: a free division (Butcher Orgg, CR 510.1a) shows the defending player by name and life and no lethal
 * hints, and an attacker with deathtouch says why each blocker's lethal damage is 1 (CR 702.2c).
 */
import { render, within } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { answer, declareAttackers, declareBlockers, find, findAll, passUntil, scenario, StateConnection, toDeclareAttackers, toDeclareBlockers } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function show(s: GameState) {
  const conn = new StateConnection(s);
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
  return conn;
}

const stage = () => document.querySelector<HTMLElement>('.prompt-stage')!;

describe('the damage screen explains its numbers', () => {
  it('Butcher Orgg divides its damage: the defending player is shown with their life, and nothing claims lethal damage', () => {
    let s = scenario(['Butcher Orgg', 'Grizzly Bears'], { p1: { battlefield: ['Butcher Orgg'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = declareAttackers(toDeclareAttackers(s), [[find(s, 'Butcher Orgg', 'battlefield', 'p1')]]);
    s = declareBlockers(toDeclareBlockers(s), []);
    s = passUntil(s, (x) => x.pending?.kind === 'yesNo', 'the offer to divide');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('assignDamage');
    show(s);
    const table = document.querySelector('.prompt-table')!.textContent!;
    expect(table).toContain('Bob (the defending player)');
    expect(table).not.toMatch(/lethal/);
    expect(document.querySelector('.prompt-detail')!.textContent).toMatch(/no creature needs lethal damage first\./);
    const st = stage();
    const player = st.querySelector<HTMLElement>('.prompt-dmg-row .prompt-dmg-player')!;
    expect(player.textContent).toContain('Bob');
    expect(player.textContent).toContain('20');
    expect(player.textContent).toContain('life after: 14');
    expect(within(st).queryByText('lethal')).toBeNull();
  });

  it('a deathtouch attacker blocked by two 3/3s: the screen says 1 damage is lethal because of deathtouch', () => {
    let s = scenario(['Deathmist Raptor', 'Hill Giant'], { p1: { battlefield: ['Deathmist Raptor'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } });
    const a = find(s, 'Deathmist Raptor', 'battlefield', 'p1');
    s = declareAttackers(toDeclareAttackers(s), [[a]]);
    s = toDeclareBlockers(s);
    s = declareBlockers(s, findAll(s, 'Hill Giant', 'battlefield', 'p2').map((b) => [b, a] as [string, string]));
    s = passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
    show(s);
    expect(document.querySelector('.prompt-detail')!.textContent).toContain('It has deathtouch: 1 damage is lethal damage.');
    expect(document.querySelector('.prompt-table')!.textContent).toContain('lethal: 1');
  });

  it('a plain attacker blocked by two creatures says nothing about deathtouch or dividing freely', () => {
    let s = scenario(['Craw Wurm', 'Grizzly Bears'], { p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    const a = find(s, 'Craw Wurm', 'battlefield', 'p1');
    s = declareAttackers(toDeclareAttackers(s), [[a]]);
    s = toDeclareBlockers(s);
    s = declareBlockers(s, findAll(s, 'Grizzly Bears', 'battlefield', 'p2').map((b) => [b, a] as [string, string]));
    s = passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
    show(s);
    const detail = document.querySelector('.prompt-detail')!.textContent!;
    expect(detail).not.toMatch(/deathtouch|Divide it/);
    expect(document.querySelector('.prompt-table')!.textContent).toContain('lethal: 2');
  });
});
