/**
 * A 4-player Free-for-All (CR 806): while another player decides, the deciding badge on that player's disc says who decides and, when the kind is
 * public, what (CR 117 priority; CR 509.1 declaring blockers), never the view stand-in's "Waiting for the other player", which reads wrong with three
 * opponents.
 */
import { render } from '@testing-library/react';
import { GameSession, applyAction, viewFor, type Action, type DecisionAnswer, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { othersDecisionTitle } from '../../src/board/PlayerPanel';
import { config, DEFS } from '../m12-board/fixtures';

const BEAR = DEFS.find((d) => d.name === 'Test Bear')!;

function act(s: GameState, a: Action): GameState {
  const r = applyAction(s, a);
  if (r.error) throw new Error(r.error.message);
  return r.state;
}
const answer = (s: GameState, a: DecisionAnswer): GameState => act(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a });

function game(): GameState {
  const cfg = config(4, 'mp-waiting');
  for (const p of cfg.players) p.stops = { fullControl: true };
  const s = structuredClone(new GameSession(cfg).state) as GameState;
  // two Bears for Alice, one for Bianca and one for Carol (each defender can block)
  for (const p of ['p1', 'p1', 'p2', 'p3']) {
    const oid = s.zones.library[p]!.shift()!;
    Object.assign(s.objects[oid]!, { defId: BEAR.id, zone: 'battlefield', controller: p, controlledSinceTurn: 0 });
    s.zones.battlefield.push(oid);
  }
  return s;
}

const badgeTitle = (s: GameState, viewer: string, seat: string): string | null => {
  const { container, unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
  const t = container.querySelector(`[data-player-id="${seat}"] .badge-deciding`)?.getAttribute('title') ?? null;
  unmount();
  return t;
};

describe('multiplayer: the deciding badge names who decides and what', () => {
  it('priority passing around the table: each seat sees "<name> has priority" on the disc of the player who holds it', () => {
    let s = game();
    for (let i = 0; i < 80 && !(s.turn.step === 'upkeep' && s.pending?.player === 'p2'); i++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    for (const viewer of ['p1', 'p3', 'p4']) {
      const title = badgeTitle(s, viewer, 'p2');
      expect(title).toBe('Bianca has priority: they may act or pass');
      expect(title).not.toMatch(/the other player/);
    }
    expect(badgeTitle(s, 'p2', 'p2')).toBe('You must act or decide now');
  });

  it('two defending players declare blockers in turn: the others see "<name> is deciding: declare blockers"', () => {
    let s = game();
    for (let i = 0; i < 80 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: mine[0]!, defender: 'p2' }, { attacker: mine[1]!, defender: 'p3' }] });
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'declareBlockers', player: 'p2' });
    expect(othersDecisionTitle(viewFor(s, 'p4'))).toBe('Bianca is deciding: declare blockers');
    expect(badgeTitle(s, 'p3', 'p2')).toBe('Bianca is deciding: declare blockers');
    s = answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
    expect(s.pending).toMatchObject({ kind: 'declareBlockers', player: 'p3' });
    expect(badgeTitle(s, 'p1', 'p3')).toBe('Carol is deciding: declare blockers');
  });
});
