/**
 * Joining an online game, in words (src/online/errors.ts, JoinScreen.tsx): why a player was turned away (a seat already taken, a full game, another
 * version); a refused deck names the format by its name; a game that already has its player does not tell a third player to ask the host to leave; a
 * closed lobby names the host once.
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import type { OnlineStatus, ServerMessage } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { NavProvider } from '../../src/app/nav';
import type { GameDeck } from '../../src/game/services';
import { JoinScreen } from '../../src/online/JoinScreen';
import { closedReasonText, explainOnlineError, refusedJoinText } from '../../src/online/errors';
import type { OnlineServices } from '../../src/online/setup';
import { testSettings } from '../game-fixtures';
import { IDLE, fakeLink, flush } from '../online-fakes';

const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };
const status = (s: Partial<OnlineStatus>): ServerMessage => ({ t: 'status', status: { ...IDLE, ...s } });

async function open() {
  const f = fakeLink();
  const services: OnlineServices = { listDecks: async () => [green], openLink: () => f.link };
  render(<NavProvider initial={{ screen: 'joinOnline' }}><JoinScreen services={services} settings={testSettings()} /></NavProvider>);
  await reactAct(flush);
  await reactAct(flush);
  return f;
}

describe('a player who was turned away, in words', () => {
  it('words for each refusal', () => {
    expect(refusedJoinText('Refused a connection: Seat 2 is taken (each join code admits one player).')).toMatch('the code of a seat that is already taken');
    expect(refusedJoinText('Refused a connection: This game already has two players.')).toBe('Another player tried to join, but this game already has its player.');
    expect(refusedJoinText('Refused a connection: Versions differ: 1.2 and 1.3.')).toBe('A player tried to join and was turned away: Versions differ: 1.2 and 1.3.');
  });
});

describe('the player who joins', () => {
  it('a refused deck names the format and says what to do', () => {
    const e = explainOnlineError({ code: 'deckRejected', message: 'Your deck cannot be used for standardbrawl.', details: ['No commander.'] });
    expect(e.hint).toBe('Your deck cannot be used for Standard Brawl. Choose another deck and join again.');
    expect(e.details).toEqual(['No commander.']);
  });

  it('a game that has its player already does not ask the host to leave', () => {
    const e = explainOnlineError({ code: 'gameFull', message: 'This game already has two players.' });
    expect(e.message).toBe('The host already has another player in this game.');
    expect(e.hint).toBe('The game may have started already. Ask the host to host a new game for you.');
  });

  it('a table the host closed names the host once', async () => {
    expect(closedReasonText('host left: the host left the game', 'x')).toBe('the host left the game');
    expect(closedReasonText('host left: shutting down', 'x')).toBe('the host left (shutting down)');
    expect(closedReasonText(undefined, 'the link to the host ended')).toBe('the link to the host ended');
    const f = await open();
    fireEvent.change(screen.getByLabelText('Server IP address'), { target: { value: '203.0.113.7:47620' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join lobby' }));
    await reactAct(flush);
    reactAct(() => {
      f.socket().push(status({ role: 'guest', phase: 'closed', me: 'p2', closedReason: 'host left: the host left the game' }));
      f.socket().reply('joinLobby');
    });
    await reactAct(flush);
    const alert = screen.getAllByRole('alert').find((a) => /lobby was closed/.test(a.textContent ?? ''))!;
    expect(alert.textContent).toBe('The lobby was closed: the host left the game.');
  });
});
