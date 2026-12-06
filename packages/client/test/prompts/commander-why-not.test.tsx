/**
 * A click on the player's own commander in the command zone when it can't be cast now (CR 903.8 commander tax, CR 601.3 an effect such as Drannith
 * Magistrate, CR 117.1a timing) says why and sends nothing, as a click on a card in the hand does.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { applyAction, compileCard, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, StateConnection } from './harness';
import { commanderId, commanderState } from '../m11/fixtures';

afterEach(cleanup);

const DRANNITH = compileCard({
  name: 'Drannith Magistrate', layout: 'normal', mana_cost: '{1}{W}', type_line: 'Creature — Human Wizard', power: '1', toughness: '3',
  oracle_text: "Your opponents can't cast spells from anywhere other than their hands.",
} as OracleCard) as CardDef;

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

/** Alice in her first main phase with `lands` untapped Forests, Test Titania ({3}{G}) cast `casts` times before; Bob controls Drannith Magistrate if asked. */
function ready(lands: number, casts: number, drannith = false): GameState {
  let s = commanderState();
  for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) {
    const r = applyAction(s, { type: 'pass', player: s.pending!.player });
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  s = structuredClone(s);
  const forests = s.zones.library.p1!.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Forest').slice(0, lands);
  s.zones.library.p1 = s.zones.library.p1!.filter((id) => !forests.includes(id));
  for (const id of forests) s.objects[id] = { ...s.objects[id]!, zone: 'battlefield', tapped: false };
  s.zones.battlefield = [...s.zones.battlefield, ...forests];
  s.players.find((p) => p.id === 'p1')!.commanders![0]!.casts = casts;
  if (drannith) {
    s.defs[DRANNITH.id] = DRANNITH;
    const bear = s.zones.library.p2![0]!;
    s.zones.library.p2 = s.zones.library.p2!.slice(1);
    s.objects[bear] = { ...s.objects[bear]!, defId: DRANNITH.id, zone: 'battlefield', tapped: false };
    s.zones.battlefield = [...s.zones.battlefield, bear];
  }
  return s;
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;

describe('why the commander in the command zone can\'t be cast', () => {
  it('CR 903.8: the commander tax makes it cost more than the lands make: the click says so, names the tax, and sends nothing', async () => {
    const s = ready(5, 1);
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, commanderId(s, 'Test Titania')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText("You can't cast it right now: You can't pay {5}{G} with the mana you can produce. That total includes {2} commander tax.")).toBeTruthy();
  });

  it('CR 601.3: Drannith Magistrate on the other side is named', async () => {
    const s = ready(8, 0, true);
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, commanderId(s, 'Test Titania')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText(/^You can't cast it right now: Not allowed: "Your opponents can't cast spells from anywhere other than their hands\." \(Drannith Magistrate\)/)).toBeTruthy();
  });
});
