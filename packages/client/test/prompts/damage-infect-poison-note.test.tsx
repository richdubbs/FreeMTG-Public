/**
 * The damage screen's note under the attacked player: damage from a creature with infect gives poison counters, not life loss (CR 702.90b), so the
 * note counts poison; a creature without infect still shows the life the player is left with.
 */
import { render } from '@testing-library/react';
import { compileCard, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { declareAttackers, declareBlockers, find, passUntil, scenario, StateConnection, toDeclareAttackers, toDeclareBlockers } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

const creature = (name: string, text: string, pt: [string, string]) =>
  compileCard({ name, layout: 'normal', mana_cost: '{3}', type_line: 'Creature — Test', oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard) as CardDef;
const DEFS = [
  creature('Test Blight Beast', 'Infect, trample', ['3', '1']),
  creature('Test Trample Beast', 'Trample', ['4', '2']),
  creature('Test Toxic Beast', 'Trample\nToxic 1', ['4', '4']),
  creature('Test Toxic Blight', 'Infect, trample\nToxic 2', ['4', '1']),
];

/** `attacker` attacks and is blocked by Grizzly Bears; returns the text beside the attacked player on the damage screen. */
function damageScreen(attacker: string) {
  let s: GameState = scenario(['Grizzly Bears'], { defs: DEFS, p1: { battlefield: [attacker] }, p2: { battlefield: ['Grizzly Bears'] } });
  const a = find(s, attacker, 'battlefield', 'p1');
  s = declareAttackers(toDeclareAttackers(s), [[a]]);
  s = toDeclareBlockers(s);
  s = declareBlockers(s, [[find(s, 'Grizzly Bears', 'battlefield', 'p2'), a]]);
  s = passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
  const conn = new StateConnection(s);
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
  return document.querySelector<HTMLElement>('.prompt-stage .prompt-dmg-target')!.textContent!;
}

describe('the damage screen counts poison for infect', () => {
  it('a 3/1 with infect and trample blocked by a 2/2: the attacked player is shown with the poison they get, not lost life', () => {
    const t = damageScreen('Test Blight Beast');
    expect(t).toContain('poison after: 1');
    expect(t).not.toContain('life after');
  });

  it('a 4/2 with trample and no infect blocked by a 2/2: the note is still the life after', () => {
    const t = damageScreen('Test Trample Beast');
    expect(t).toContain('life after: 18');
  });

  it('a 4/4 with trample and toxic 1 blocked by a 2/2: the player loses 2 life and also gets the toxic poison counter (CR 702.164c)', () => {
    const t = damageScreen('Test Toxic Beast');
    expect(t).toContain('life after: 18');
    expect(t).toContain('poison after: 1');
  });

  it('a 4/1 with infect, trample and toxic 2 blocked by a 2/2: 2 poison from infect plus 2 from toxic', () => {
    const t = damageScreen('Test Toxic Blight');
    expect(t).toContain('poison after: 4');
    expect(t).not.toContain('life after');
  });
});
