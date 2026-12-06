/**
 * The online table's news line in a 3-4 player game names a player who conceded or lost, and why (the game log's "Name loses the game: reason." line,
 * CR 104.3, 800.4a): the server only sends notices for links (joined, dropped, left, forfeited), so a concession by the Concede button and a loss to
 * life, poison, an empty library or commander damage were in the log and on the plates only.
 */
import { GameSession, applyAction, viewFor, type GameState, type GameView, type ServerMessage } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { fakeLink, gameViews } from '../online-fakes';
import { config } from '../m12-board/fixtures';

type ViewMsg = { t: 'view'; seq: number; view: GameView; events: []; legal: [] };

function table() {
  let s = structuredClone(new GameSession(config(4, 'online-news-out')).state) as GameState;
  let seq = 0;
  const msg = (): ViewMsg => ({ t: 'view', seq: seq++, view: viewFor(s, 'p1'), events: [], legal: [] });
  const concede = (p: string) => {
    const r = applyAction(s, { type: 'concede', player: p });
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  };
  return { msg, concede, state: () => s };
}

/** A view with one more log line (a loss the state-based actions wrote, CR 704.5). */
function withLine(m: ViewMsg, text: string): ViewMsg {
  const v = structuredClone(m.view);
  const last = v.log.at(-1)!;
  v.log.push({ seq: last.seq + 1, turn: last.turn, text, level: 'warning' });
  return { ...m, view: v };
}

describe('online news line: players out of a 3-4 player game', () => {
  it('a concession becomes the latest news, with the cards leaving and the game going on', async () => {
    const f = fakeLink();
    await f.link.connect();
    const t = table();
    f.socket().push(t.msg() as unknown as ServerMessage);
    expect(f.link.notices()).toEqual([]);
    t.concede('p3');
    f.socket().push(t.msg() as unknown as ServerMessage);
    const name = t.state().players.find((p) => p.id === 'p3')!.name;
    expect(f.link.notices().at(-1)).toMatchObject({ kind: 'playerOut', player: 'p3', text: `${name} conceded. Their cards leave the game; it goes on for the others.` });
  });

  it('says why a player lost: life, poison, an empty library, commander damage', async () => {
    const f = fakeLink();
    await f.link.connect();
    const t = table();
    const first = t.msg();
    f.socket().push(first as unknown as ServerMessage);
    const n = first.view.players.find((p) => p.id === 'p2')!.name;
    let m = first;
    for (const why of ['has 0 or less life', 'has ten or more poison counters', 'attempted to draw from an empty library', 'has been dealt 21 combat damage by the commander Zurgo']) {
      m = withLine({ ...m, seq: m.seq + 1 }, `${n} loses the game: ${why}.`);
      f.socket().push(m as unknown as ServerMessage);
    }
    expect(f.link.notices().map((x) => x.text)).toEqual([
      `${n} has 0 or less life, and lost the game. Their cards leave the game; it goes on for the others.`,
      `${n} has ten or more poison counters, and lost the game. Their cards leave the game; it goes on for the others.`,
      `${n} attempted to draw from an empty library, and lost the game. Their cards leave the game; it goes on for the others.`,
      `${n} has been dealt 21 combat damage by the commander Zurgo, and lost the game. Their cards leave the game; it goes on for the others.`,
    ]);
  });

  it('several losses in one change each get a line; a reloaded page (first view) does not repeat old ones', async () => {
    const f = fakeLink();
    await f.link.connect();
    const t = table();
    t.concede('p3');
    f.socket().push(t.msg() as unknown as ServerMessage);
    expect(f.link.notices()).toEqual([]);
    t.concede('p2');
    t.concede('p4');
    f.socket().push(t.msg() as unknown as ServerMessage);
    const texts = f.link.notices().map((x) => x.text);
    expect(texts).toHaveLength(2);
    expect(texts[1]).toMatch(/conceded\. The game is over\.$/);
  });

  it('the server line about a player who left or forfeited replaces the shorter log line, and is not followed by one', async () => {
    const f = fakeLink();
    await f.link.connect();
    const t = table();
    f.socket().push(t.msg() as unknown as ServerMessage);
    t.concede('p3');
    f.socket().push(t.msg() as unknown as ServerMessage);
    f.socket().push({ t: 'notice', kind: 'opponentLeft', text: 'Carol left the game and conceded (CR 104.3a).', player: 'p3' } as ServerMessage);
    expect(f.link.notices().map((x) => x.kind)).toEqual(['opponentLeft']);
    f.socket().push({ t: 'notice', kind: 'opponentLeft', text: 'Dmitri forfeits.', player: 'p4' } as ServerMessage);
    t.concede('p4');
    f.socket().push(t.msg() as unknown as ServerMessage);
    expect(f.link.notices().map((x) => x.kind)).toEqual(['opponentLeft', 'opponentLeft']);
  });

  it('a two-player game adds nothing (the end of the game says it)', async () => {
    const f = fakeLink();
    await f.link.connect();
    const g = gameViews('online-news-two');
    f.socket().push(g.msg(g.ids[0]!) as unknown as ServerMessage);
    g.session.apply({ type: 'concede', player: g.ids[1]! });
    f.socket().push({ ...g.msg(g.ids[0]!), seq: 1 } as unknown as ServerMessage);
    expect(f.link.notices()).toEqual([]);
  });
});
