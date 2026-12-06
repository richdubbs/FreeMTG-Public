/**
 * A click on the player's own permanent whose activated ability can't be used now says why (CR 302.6 summoning sickness, CR 602.5 an effect that stops it,
 * naming Null Rod) and sends nothing, one line for each ability.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, find, scenario, StateConnection } from './harness';

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  const utils = render(
    <PromptSelectionProvider store={store}>
      <Screen />
    </PromptSelectionProvider>,
  );
  return { conn, ...utils };
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;
function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard) as CardDef;
}
const PYRO = card('Prodigal Pyromancer', 'Creature — Human Wizard', '{T}: Prodigal Pyromancer deals 1 damage to any target.', { pt: ['1', '1'], cost: '{2}{R}' });
const BONESPLITTER = card('Bonesplitter', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}', { cost: '{1}' });
const NULL_ROD = card('Null Rod', 'Artifact', "Activated abilities of artifacts can't be activated.", { cost: '{2}' });
const ROOTWALLA = card('Basking Rootwalla', 'Creature — Lizard', '{1}{G}: Basking Rootwalla gets +2/+2 until end of turn. Activate only once each turn.\n{T}: Basking Rootwalla deals 1 damage to any target.', { pt: ['1', '1'], cost: '{G}' });
const defs = [PYRO, BONESPLITTER, NULL_ROD, ROOTWALLA];

describe("why a permanent's ability can't be used", () => {
  it('CR 302.6: a click on a creature that arrived this turn says its {T} ability waits, and sends nothing', async () => {
    const s = scenario([], { p1: { battlefield: [{ name: 'Prodigal Pyromancer', since: 1 }] }, defs });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Prodigal Pyromancer', 'battlefield', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText(/^"\{T\}: Prodigal Pyromancer deals 1 damage to any target\." can't be used right now: Prodigal Pyromancer came under your control this turn.*summoning sickness/)).toBeTruthy();
  });

  it('CR 602.5: Null Rod on the other side: the click on Bonesplitter names Null Rod', async () => {
    const s = scenario([], { p1: { battlefield: ['Bonesplitter', 'Prodigal Pyromancer', 'Plains'] }, p2: { battlefield: ['Null Rod'] }, defs });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Bonesplitter', 'battlefield', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText(/^"Equip \{1\}" can't be used right now: .*Null Rod/)).toBeTruthy();
  });

  it('two abilities, neither usable (no mana; summoning sick): the click gives one line for each', async () => {
    const s = scenario([], { p1: { battlefield: [{ name: 'Basking Rootwalla', since: 1 }] }, defs });
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Basking Rootwalla', 'battlefield', 'p1')));
    expect(screen.getByText(/^"\{1\}\{G\}: Basking Rootwalla gets \+2\/\+2 until end of turn\. Activate only once each turn\." can't be used right now: You can't pay \{1\}\{G\}/)).toBeTruthy();
    expect(screen.getByText(/^"\{T\}: Basking Rootwalla deals 1 damage to any target\." can't be used right now: .*summoning sickness/)).toBeTruthy();
  });
});
