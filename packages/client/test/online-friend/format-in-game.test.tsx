/** A two-player online game names the host's format on both players' game screens (the joiner is never shown it before the game starts). */
import { act as reactAct, render, screen } from '@testing-library/react';
import type { OnlineStatus } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { OnlineGamePanel } from '../../src/online/OnlineGamePanel';
import { fakeLink, flush } from '../online-fakes';

const guest: OnlineStatus = { role: 'guest', phase: 'playing', me: 'p2', opponent: 'Alice', opponentConnected: true, format: 'legacy', warnings: [] };

async function panel(status: OnlineStatus) {
  const f = fakeLink({ initial: [{ t: 'status', status }] });
  await f.link.connect();
  render(<OnlineGamePanel link={f.link} />);
  await reactAct(flush);
  return f;
}

describe('the format on the online game screen', () => {
  it('the guest of a two-player game sees the format the host picked', async () => {
    await panel(guest);
    expect(screen.getByText(/^Format:/).textContent).toBe('Format: Legacy');
  });

  it('the host sees it too, and casual reads as such', async () => {
    await panel({ ...guest, role: 'host', me: 'p1', opponent: 'Bob', format: 'casual' });
    expect(screen.getByText(/^Format:/).textContent).toBe('Format: Casual (no restrictions)');
  });

  it('stays after the link closes and the status forgets the format', async () => {
    const f = await panel(guest);
    await reactAct(async () => {
      f.socket().push({ t: 'status', status: { role: 'none', phase: 'idle', warnings: [] } });
      await flush();
    });
    expect(screen.getByText(/^Format:/).textContent).toBe('Format: Legacy');
  });

  it('no line when the server sent no format', async () => {
    const { format: _f, ...noFormat } = guest;
    await panel(noFormat);
    expect(screen.queryByText(/^Format:/)).toBeNull();
  });
});
