/**
 * Undo across the other player's automatic pass, and the reason shown before the game proper has begun.
 * - A spell that resolved because the engine passed for the other player (they had nothing to answer with) can never be taken back: the pass told the
 *   caster about the other player's hand (CR 400.2) and the spell resolved because of it (CR 117.4, CR 734.1).
 * - With only the opening-hand decisions made, Undo says there is nothing to take back yet, not that the other player "acted after you".
 */
import { compileCard, type Action, type GameConfig } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { irreversibleReason } from '../../src/connection/undoFloor';

const forest = compileCard({ name: 'Forest', layout: 'normal', type_line: 'Basic Land — Forest', oracle_text: '' });
const bear = compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Bear', power: '2', toughness: '2', oracle_text: '' });
const zap = compileCard({ name: 'Test Zap', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Test Zap deals 2 damage to any target.' });

function zapGame(fullControl: boolean, skipMulligans = true): LocalConnection {
  const cfg: GameConfig = {
    seed: `undo-10-53-${fullControl}`,
    players: [
      { name: 'Alice', deck: [...Array<string>(20).fill('Forest'), ...Array<string>(20).fill('Test Zap')], ...(fullControl ? { stops: { fullControl: true } } : {}) },
      { name: 'Bob', deck: Array<string>(40).fill('Test Bear') },
    ],
    defs: [forest, bear, zap],
    options: { skipMulligans, startingPlayer: 'p1' },
  };
  const conn = new LocalConnection(cfg);
  conn.acceptHandoff();
  return conn;
}

async function ok(conn: LocalConnection, a: Action): Promise<void> {
  const r = await conn.act(a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error.message}`);
}

/** Alice plays a Forest in her first main phase and casts Test Zap at Bob, answering its target and payment. */
async function zapBob(conn: LocalConnection): Promise<void> {
  while (conn.view().turn.step !== 'main1') await ok(conn, { type: 'pass', player: 'p1' });
  const card = (name: string) => conn.view().zones.hand.p1!.find((id) => conn.view().objects[id]!.defId === name)!;
  await ok(conn, { type: 'playLand', player: 'p1', card: card('Forest') });
  await ok(conn, { type: 'cast', player: 'p1', card: card('Test Zap') });
  for (let i = 0; i < 5; i++) {
    const d = conn.view().pending;
    if (d?.kind === 'chooseTargets') await ok(conn, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } });
    else if (d?.kind === 'payCost') await ok(conn, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'payCost', auto: true } });
    else break;
  }
}

const life = (conn: LocalConnection, p: 'p1' | 'p2') => conn.session.state.players.find((x) => x.id === p)!.life;

describe('undo after the other player passed with something on the stack (10-53)', () => {
  it('a spell that resolved through the other player\'s automatic pass stays: Undo is off and says why', async () => {
    const conn = zapGame(false);
    await zapBob(conn);
    // default stops: the engine passed for Alice right after her spell and for Bob, who holds only creatures; the spell resolved inside her payment.
    // Alice can still cast another (free) Zap, so she keeps priority in her main phase.
    expect(conn.handoff()).toBeNull();
    expect(conn.view().turn.step).toBe('main1');
    expect(conn.view().zones.stack).toHaveLength(0);
    expect(life(conn, 'p2')).toBe(18);
    expect(conn.canUndo()).toBe(false);
    expect(conn.undo()).toBe(false);
    expect(life(conn, 'p2')).toBe(18);
    expect(conn.undoBlocked()).toBe("Can't take back: Bob passed priority with something on the stack (CR 117.3d, CR 734.1).");
  });

  it('the spell still on the stack (Full control) can be taken back; once Bob passed it stays', async () => {
    const conn = zapGame(true);
    await zapBob(conn);
    expect(conn.view().zones.stack).toHaveLength(1);
    expect(conn.canUndo()).toBe(true);
    await ok(conn, { type: 'pass', player: 'p1' });
    expect(conn.view().zones.stack).toHaveLength(0);
    expect(life(conn, 'p2')).toBe(18);
    expect(conn.canUndo()).toBe(false);
    expect(conn.undoBlocked()).toMatch(/Bob passed priority with something on the stack/);
  });

  it('a pass line Alice joins herself, or one already there before the action, is not a reason', () => {
    const conn = zapGame(true);
    const prev = conn.session.state;
    const last = prev.log.at(-1)!;
    const joined = structuredClone(prev);
    joined.log[joined.log.length - 1] = { ...last, passes: ['p1'] };
    expect(irreversibleReason(prev, joined, 'p1')).toBeNull();
    const bobPassed = structuredClone(prev);
    bobPassed.log.push({ seq: last.seq + 1, turn: last.turn, text: 'Alice and Bob pass.', passes: ['p1', 'p2'] });
    expect(irreversibleReason(prev, bobPassed, 'p1')).toMatch(/^Bob passed priority/);
    // Alice's pass line was there before Bob's own action joined it: his pass is his to take back
    const alicePassed = structuredClone(prev);
    alicePassed.log.push({ seq: last.seq + 1, turn: last.turn, text: 'Alice passes.', passes: ['p1'] });
    const bobJoins = structuredClone(alicePassed);
    bobJoins.log[bobJoins.log.length - 1] = { ...bobJoins.log.at(-1)!, text: 'Alice and Bob pass.', passes: ['p1', 'p2'] };
    expect(irreversibleReason(alicePassed, bobJoins, 'p2')).toBeNull();
    expect(irreversibleReason(alicePassed, bobJoins, 'p1')).toMatch(/^Bob passed priority/);
  });
});

describe('Undo before the game proper has begun (10-53)', () => {
  it('after both opening hands are kept, Undo says there is nothing to take back yet', async () => {
    const conn = zapGame(true, false);
    for (let i = 0; i < 4 && conn.view().pending?.kind === 'mulligan'; i++) {
      if (conn.handoff()) conn.acceptHandoff();
      const d = conn.view().pending!;
      await ok(conn, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'mulligan', keep: true } });
      if (conn.handoff()) conn.acceptHandoff();
    }
    expect(conn.view().pending?.kind).not.toBe('mulligan');
    expect(conn.canUndo()).toBe(false);
    expect(conn.undoBlocked()).toBe('Nothing to take back yet.');
  });
});
