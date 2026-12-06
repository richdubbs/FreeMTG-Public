import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { GameEvent, GameObject, GameView } from '@openmtg/engine';
import type { CardSummary } from '@openmtg/server/api';
import { planBatch } from '../src/board/fx/plan';
import { ReadyDeckCards } from '../src/game/ReadyDeckCards';
import type { GameDeck } from '../src/game/services';

const SIGNET: CardSummary = {
  name: 'Arcane Signet',
  manaCost: '{2}',
  manaValue: 2,
  typeLine: 'Artifact',
  colors: [],
  colorIdentity: [],
  layout: 'normal',
  automation: 'full',
  unsupported: [],
  legalities: { commander: 'legal' },
  faces: [{ name: 'Arcane Signet', manaCost: '{2}', typeLine: 'Artifact', oracleText: '{T}: Add one mana of any color in your commander\'s color identity.', colors: [] }],
};

describe('ReadyDeckCards hover popup', () => {
  it('opens a readable CardZoom popup when hovering a card in the deck preview list and closes it on mouse leave', async () => {
    const deck: GameDeck = {
      id: 'precon:test',
      name: 'Test Precon',
      builtIn: true,
      deck: { main: [{ count: 1, name: 'Arcane Signet' }], sideboard: [] },
    };
    const loadCards = vi.fn(async () => new Map([[SIGNET.name, SIGNET]]));
    render(<ReadyDeckCards deck={deck} loadCards={loadCards} />);

    fireEvent.click(screen.getByText('See the cards (1)'));
    await waitFor(() => expect(loadCards).toHaveBeenCalledTimes(1));

    const item = screen.getByText('1 Arcane Signet');
    fireEvent.mouseEnter(item);
    expect(await screen.findByRole('dialog', { name: 'Arcane Signet (zoomed)' })).toBeTruthy();

    fireEvent.mouseLeave(item.closest('ul')!);
    expect(screen.queryByRole('dialog', { name: 'Arcane Signet (zoomed)' })).toBeNull();
  });
});

describe('Attack declaration taps before combat swing', () => {
  it('places an attackers step with tapped ids before combat damage when both happen in the same batch', () => {
    const attacker: GameObject = {
      id: 'c1',
      cardId: 'c1',
      name: 'Grizzly Bears',
      kind: 'card',
      owner: 'p1',
      controller: 'p1',
      zone: 'battlefield',
      tapped: false,
      faceDown: false,
      flipped: false,
      phasedOut: false,
      summoningSick: false,
      face: 0,
      damage: 0,
      counters: {},
      attachments: [],
      attachedTo: null,
      chosen: {},
    };
    const makeView = (tapped: boolean): GameView =>
      ({
        viewer: 'p1',
        turn: { number: 2, activePlayer: 'p1', step: 'declareAttackers', priority: 'p1' },
        players: [
          { id: 'p1', name: 'Alice', life: 20, poison: 0, mana: {}, lost: false },
          { id: 'p2', name: 'Bob', life: 20, poison: 0, mana: {}, lost: false },
        ],
        objects: { c1: { ...attacker, tapped } },
        zones: { battlefield: ['c1'], stack: [], exile: [], command: [], hands: { p1: [], p2: [] }, graveyards: { p1: [], p2: [] }, libraries: { p1: 10, p2: 10 } },
        defs: {},
        combat: null,
        pending: null,
        result: null,
        log: [],
      }) as unknown as GameView;
    const from = makeView(false);
    const to = makeView(true);
    const events: GameEvent[] = [
      { type: 'attackersDeclared', attackers: [{ attacker: 'c1', defender: 'p2' }] },
      { type: 'tapped', objectId: 'c1' },
      { type: 'damageDealt', source: 'c1', target: 'p2', amount: 2, combat: true, deathtouch: false, lifelink: false },
    ];
    const plan = planBatch(events, from, to);
    const attackIdx = plan.a.findIndex((s) => s.kind === 'attackers');
    const combatIdx = plan.a.findIndex((s) => s.kind === 'combat');
    expect(attackIdx).toBeGreaterThanOrEqual(0);
    expect(combatIdx).toBeGreaterThan(attackIdx);
    expect(plan.a[attackIdx]).toEqual({ kind: 'attackers', attackers: ['c1'], tapped: ['c1'] });
    expect(plan.b.attackers).toEqual([]);
  });
});

describe('Prepared card inset layout', () => {
  it('uses compact header/mana sizing without mid-word breaks and clears the bottom-right P/T plate', () => {
    const css = readFileSync(path.join(process.cwd(), 'packages/client/src/cards/cards.css'), 'utf8');
    expect(css).toMatch(/\.frame-inset \.frame-title\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/\.frame-inset \.frame-name[\s\S]*?overflow-wrap:\s*normal/);
    expect(css).toMatch(/\.frame-prepare \.frame-text\s*\{[^}]*padding-bottom:\s*1\.35em/);
  });
});
