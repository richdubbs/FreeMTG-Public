/**
 * No internet connection: the online-play errors a player without a connection meets name the internet connection.
 * (Card pictures need no connection: Scryfall pictures are never shown, only uploads and our own frames and art.)
 */
import { describe, expect, it } from 'vitest';
import { explainOnlineError } from '../../src/online/errors';

describe('online play without a connection', () => {
  it('a name that cannot be found and a host that does not answer both mention the internet connection', () => {
    expect(explainOnlineError({ code: 'hostNotFound', message: 'Cannot find the host "example.org".' }).hint).toMatch(/connected to the internet/);
    expect(explainOnlineError({ code: 'timeout', message: 'No answer from 203.0.113.5:47620.' }, { port: 47620 }).hint).toMatch(
      /connected to the internet \(or to the same home network/,
    );
    // The own-server timeout is not about the internet.
    expect(explainOnlineError({ code: 'timeout', message: 'The local FreeMTG server did not answer in time.' }).hint).not.toMatch(/internet/);
  });
});
