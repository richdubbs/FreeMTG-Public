/** Hot-seat "while you were away": the player who takes the screen back is told what the other player did meanwhile, from their own log only (CR 400.2). */
import { act, render, screen } from '@testing-library/react';
import { compileCard, type Action, type GameConfig, type GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { useGameView, useHandoff } from '../../src/connection/useGame';
import { AwayNotice, awayLines, useAwaySpan } from '../../src/game/AwayNotice';

const forest = compileCard({ name: 'Forest', layout: 'normal', type_line: 'Basic Land — Forest', oracle_text: '' });
const elf = compileCard({ name: 'Test Elf', layout: 'normal', mana_cost: '{G}', type_line: 'Creature — Elf', power: '1', toughness: '1', oracle_text: '' });

function game(): LocalConnection {
  const deck = [...Array<string>(20).fill('Forest'), ...Array<string>(20).fill('Test Elf')];
  const cfg: GameConfig = {
    seed: 'away-notice',
    players: [
      { name: 'Alice', deck },
      { name: 'Bob', deck },
    ],
    defs: [forest, elf],
    options: { skipMulligans: true, startingPlayer: 'p1' },
  };
  return new LocalConnection(cfg);
}

function Harness({ conn }: { conn: LocalConnection }) {
  const view = useGameView(conn);
  const handoff = useHandoff(conn);
  const [span, hide] = useAwaySpan(view, handoff, true);
  return handoff !== null ? <p>cover</p> : <AwayNotice view={view} span={span} onHide={hide} />;
}

async function ok(conn: LocalConnection, a: Action): Promise<void> {
  const r = await act(() => conn.act(a));
  if (!r.ok) throw new Error(`${a.type}: ${r.error.message}`);
}

/** Accept every pass cover and pass for the player on screen until `done`. */
async function drive(conn: LocalConnection, done: (v: GameView) => boolean): Promise<void> {
  for (let i = 0; i < 200 && !done(conn.view()); i++) {
    if (conn.handoff() !== null) act(() => conn.acceptHandoff());
    else await ok(conn, { type: 'pass', player: conn.view().viewer! });
  }
  if (conn.handoff() !== null) act(() => conn.acceptHandoff());
}

const card = (conn: LocalConnection, p: string, name: string) => conn.view().zones.hand[p]!.find((id) => conn.view().objects[id]!.defId === name)!;

describe('hot-seat: while you were away', () => {
  it('the player who sits down again reads the other player plays and casts, without mana lines, and can hide it', async () => {
    const conn = game();
    render(<Harness conn={conn} />);
    act(() => conn.acceptHandoff());
    expect(conn.view().viewer).toBe('p1');
    // Bob's turn 2: he plays a Forest and casts a Test Elf.
    await drive(conn, (v) => v.turn.number === 2 && v.turn.step === 'main1' && v.viewer === 'p2' && v.zones.stack.length === 0);
    expect(conn.view().viewer).toBe('p2');
    await ok(conn, { type: 'playLand', player: 'p2', card: card(conn, 'p2', 'Forest') });
    await ok(conn, { type: 'cast', player: 'p2', card: card(conn, 'p2', 'Test Elf') });
    while (conn.view().pending?.kind === 'payCost' && conn.handoff() === null) {
      await ok(conn, { type: 'answer', player: 'p2', decisionId: conn.view().pending!.id, answer: { kind: 'payCost', auto: true } });
    }
    // Alice takes the screen back (when Bob's Elf asks her to pass, or on her turn 3).
    await drive(conn, (v) => v.viewer === 'p1' || (conn.handoff() === 'p1'));
    expect(conn.view().viewer).toBe('p1');
    const notice = screen.getByRole('status', { name: 'While you were away' });
    expect(notice.textContent).toContain('Bob plays Forest.');
    expect(notice.textContent).toMatch(/Bob casts Test Elf/);
    expect(notice.textContent).not.toMatch(/taps|passes/);
    act(() => screen.getByRole('button', { name: 'Hide' }).click());
    expect(screen.queryByRole('status', { name: 'While you were away' })).toBeNull();
  });

  it('awayLines keeps only the missed span, drops mana and pass lines, and counts what does not fit', () => {
    const log = [
      { seq: 1, turn: 1, text: 'Alice plays Forest.', level: 'action' as const },
      { seq: 2, turn: 2, text: 'Bob taps Forest for {G}.', level: 'action' as const },
      { seq: 3, turn: 2, text: 'Bob pays {G} with {G}.', level: 'action' as const },
      { seq: 4, turn: 2, text: 'Bob passes.', level: 'info' as const },
      { seq: 5, turn: 2, text: 'Alice loses 2 life (damage from Test Elf). Life: 18.', level: 'info' as const },
      ...Array.from({ length: 7 }, (_, i) => ({ seq: 6 + i, turn: 2, text: `Bob casts Spell ${i}.`, level: 'action' as const })),
    ];
    const players = [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob' }];
    const view = { log, viewer: 'p1', result: null, players } as unknown as GameView;
    expect(awayLines(view, { player: 'p1', from: 1, to: 6 }).lines).toEqual(['Alice loses 2 life (damage from Test Elf). Life: 18.', 'Bob casts Spell 0.']);
    // Alice's own play is not news to her; Bob reads it.
    expect(awayLines(view, { player: 'p1', from: 0, to: 1 }).lines).toEqual([]);
    expect(awayLines(view, { player: 'p2', from: 0, to: 1 }).lines).toEqual(['Alice plays Forest.']);
    const many = awayLines(view, { player: 'p1', from: 1, to: 12 });
    expect(many.lines).toHaveLength(6);
    expect(many.more).toBe(2);
    expect(many.lines.at(-1)).toBe('Bob casts Spell 6.');
  });
});
