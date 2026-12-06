/**
 * How the server's recorder says a game ended (library/replays.ts): 'conceded' when the last player to leave the game conceded (CR 104.3a; in a
 * two-player game, the loser), 'finished' otherwise, as the browser's recorder says it (client replays/file.ts `endingOf`).
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyAction, createGame, type Action, type GameConfig, type GameState, type PlayerId } from '@openmtg/engine';
import type { ServerContext } from '../src/context';
import { endingOf as netEndingOf } from '@openmtg/net';
import { endingOfView } from '@openmtg/play/replay/recording';
import { GameRecording } from '../src/library/replays';
import { bearsConfig } from './table/helpers';

let dir: string;
let ctx: ServerContext;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'openmtg-ending-'));
  ctx = { cacheDir: path.join(dir, 'scryfall'), compiledDir: path.join(dir, 'compiled'), version: '1.2.3' };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A free-for-all of `n` players, recorded as the server records a hot-seat table. */
function table(n: number) {
  const two = bearsConfig('ending', { skipMulligans: true, startingPlayer: 'p1' });
  const names = ['Alice', 'Bob', 'Carol', 'Dan'];
  const config: GameConfig = {
    ...two,
    players: names.slice(0, n).map((name, i) => ({ ...two.players[0]!, id: `p${i + 1}`, name })),
    options: { ...two.options, ...(n > 2 ? { multiplayer: { variant: 'freeForAll', attack: 'multiple' } } : {}) },
  };
  const seated = config.players.map((p) => p.id!);
  const rec = new GameRecording(ctx, { config, mode: 'hotseat', format: 'casual', seated, version: '1.2.3' });
  let s = createGame(config);
  let i = 0;
  const play = (a: Action) => {
    const before = s;
    const r = applyAction(s, a);
    expect(r.error, JSON.stringify(a)).toBeUndefined();
    s = r.state;
    rec.applied(a, i++, before, s);
  };
  /** `p` drops to 0 life and the next pass checks it (CR 704.5a). */
  const dies = (p: PlayerId) => {
    s = structuredClone(s);
    s.players.find((x) => x.id === p)!.life = 0;
    play({ type: 'pass', player: s.pending!.player });
  };
  return { rec, play, dies, state: (): GameState => s };
}

describe('the recorder\'s ending of a game', () => {
  it('four players: Bob concedes, then Carol and Dan lose to 0 life: finished, not conceded', () => {
    const t = table(4);
    t.play({ type: 'concede', player: 'p2' });
    t.dies('p3');
    t.dies('p4');
    expect(t.state().result?.winner).toBe('p1');
    expect(t.rec.file()!.game.ended).toBe('finished');
  });

  it('four players: Carol and Dan lose to 0 life, then Bob concedes: conceded', () => {
    const t = table(4);
    t.dies('p3');
    t.dies('p4');
    t.play({ type: 'concede', player: 'p2' });
    expect(t.state().result?.winner).toBe('p1');
    expect(t.rec.file()!.game.ended).toBe('conceded');
  });

  it('four players: Carol loses to 0 life, Bob concedes, then Dan loses to 0 life: finished (Dan, who lost as the game ended, left last)', () => {
    const t = table(4);
    t.dies('p3');
    t.play({ type: 'concede', player: 'p2' });
    t.dies('p4');
    expect(t.state().result?.winner).toBe('p1');
    expect(t.rec.file()!.game.ended).toBe('finished');
  });

  it('the browser\'s and the host\'s recorders say the same', () => {
    const t = table(4);
    t.dies('p3');
    t.dies('p4');
    t.play({ type: 'concede', player: 'p2' });
    expect(netEndingOf(t.state())!.ended).toBe('conceded');
    expect(endingOfView(t.state() as never, 'p1').ended).toBe('conceded');
  });

  it('two players: the loser concedes: conceded; the loser drops to 0 life: finished', () => {
    const a = table(2);
    a.play({ type: 'concede', player: 'p2' });
    expect(a.rec.file()!.game.ended).toBe('conceded');
    const b = table(2);
    b.dies('p2');
    expect(b.rec.file()!.game.ended).toBe('finished');
  });
});
