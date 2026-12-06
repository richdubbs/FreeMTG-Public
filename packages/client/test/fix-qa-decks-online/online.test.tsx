/** Online play: the rejection reason, the closed table's leftover prompt, the leaver's replay, the chat a dropped link missed. */
import { describe, expect, it } from 'vitest';
import { outcomeText } from '../../src/online/OnlineGamePanel';
import { fakeLink } from '../online-fakes';
import { statusMsg, tableStatus } from '../m12-online/fixtures';

describe('a rejected by-hand change says why', () => {
  it('the reason the rejecting player typed is kept and shown', async () => {
    const f = fakeLink({ initial: [statusMsg(tableStatus({ role: 'guest', me: 'p3' }))] });
    await f.link.connect();
    const s = f.socket();
    s.push({ t: 'manualProposal', proposal: { id: 4, sourceName: 'Shahrazad', text: '', lines: ["Ben's life -1."], player: 'p1', waiting: ['p2', 'p3'] } });
    s.push({ t: 'manualClosed', proposal: 4, outcome: 'rejected', by: 'p2', reason: 'we did not play the subgame' });
    const o = f.link.manualOutcome()!;
    expect(o).toMatchObject({ outcome: 'rejected', by: 'p2', reason: 'we did not play the subgame' });
    const name = (id: string | undefined) => ({ p1: 'Ann', p2: 'Ben', p3: 'Cat' })[id as 'p1'] ?? '?';
    expect(outcomeText(o, 'p3', name)).toBe("Ann's adjustments by hand for Shahrazad were rejected by Ben: we did not play the subgame.");
    expect(outcomeText({ ...o, reason: undefined }, 'p3', name)).toBe("Ann's adjustments by hand for Shahrazad were rejected by Ben.");
  });
});

describe('a closed table leaves no live question on the guests\' pages', () => {
  it('after the host stops the game: no prompt, no presence list, no chat; only the closed message', async () => {
    const { act: reactAct, render, screen } = await import('@testing-library/react');
    const { RemoteConnection } = await import('../../src/connection/RemoteConnection');
    const { renderGameApp } = await import('../game-fixtures');
    const { tableViews } = await import('../m12-online/fixtures');
    const g = tableViews(3);
    const f = fakeLink({ initial: [statusMsg(tableStatus({ role: 'guest', me: 'p1' })), g.msg('p1')] });
    await f.link.connect();
    render(renderGameApp(new RemoteConnection(f.link), { online: f.link }));
    await screen.findByLabelText('Online game');
    expect(screen.queryByRole('button', { name: /Pass priority/i }) ?? screen.queryByText(/Waiting for/)).toBeTruthy();
    expect(f.link.gameClosed()).toBe(false);
    reactAct(() => f.socket().push(statusMsg(tableStatus({ role: 'guest', me: 'p1', phase: 'closed', closedReason: 'host left: the host stopped running the game (it ends without a result)' }))));
    expect(f.link.gameClosed()).toBe(true);
    expect(screen.queryByRole('button', { name: /Pass priority/i })).toBeNull();
    expect(screen.queryByText(/Waiting for/)).toBeNull();
    expect(screen.queryByRole('list', { name: 'Players online' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Table chat/ })).toBeNull();
    expect(screen.getAllByText(/The game is closed: the host stopped running the game/).length).toBeGreaterThan(0);
  });
});
