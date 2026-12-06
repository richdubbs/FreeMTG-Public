/**
 * The names at an online table: a guest's name never reads as another player's. Characters that show nothing (zero-width spaces, joiners, direction
 * marks, the byte order mark, a soft hyphen, Hangul fillers) do not make a name different, and a name of nothing but them is no name.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { GameHost, GUEST_MESSAGE_BYTES, GUEST_MESSAGE_DEPTH, type HostOptions } from '../src/game/host';
import { PROTOCOL_VERSION, type ViewMessage } from '../src/protocol/messages';
import { localVersions } from '../src/protocol/versions';
import { helloProof } from '../src/wire/crypto';
import { deck, FAST_LINK, fixtureDb, until } from './helpers';
import { MemoryTransport, wiredPair } from './memory';

const HOST_DECK = deck({ Forest: 20, 'Grizzly Bears': 20 });
const GUEST_DECK = deck({ Mountain: 20, 'Hill Giant': 20 });
const HOST_LINK = { maxReceiveBytes: GUEST_MESSAGE_BYTES, maxReceiveDepth: GUEST_MESSAGE_DEPTH };

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const c of cleanups.splice(0)) await c();
});

/** A two-seat table of `hostName` joined by a guest called `guestName`: the names of the game's players. */
async function seat(hostName: string, guestName: string, o: Partial<HostOptions> = {}): Promise<string[]> {
  const transport = new MemoryTransport();
  const host = await GameHost.attach({ name: hostName, deck: HOST_DECK, cards: fixtureDb(), seed: 'names-1', ...o }, transport);
  cleanups.push(() => host.close());
  const { host: hostEnd, guest } = wiredPair(FAST_LINK, HOST_LINK);
  cleanups.push(() => {
    guest.destroy();
    hostEnd.destroy();
  });
  transport.accept(hostEnd);
  const inbox: Record<string, unknown>[] = [];
  guest.onMessage((m) => inbox.push(m as Record<string, unknown>));
  void guest.send({ v: PROTOCOL_VERSION, type: 'hello', versions: localVersions(null), name: guestName, deck: GUEST_DECK, proof: helloProof(guest.keys, guest.connId) });
  await until(() => inbox.some((m) => m['type'] === 'view'), 5000, 'the first view');
  const view = (inbox.find((m) => m['type'] === 'view') as unknown as ViewMessage).view;
  return view.players.map((p) => p.name);
}

describe('names that show nothing', () => {
  const INVISIBLE = ['\u200b', '\u200c', '\u200d', '\u200e', '\u200f', '\u2060', '\ufeff', '\u00ad', '\u061c', '\u3164', '\u2800'];

  it('a guest cannot take the host\'s name with a character that shows nothing', async () => {
    for (const ch of INVISIBLE) {
      const [hana, gus] = await seat('Hana', `Hana${ch}`);
      expect(hana).toBe('Hana');
      expect(gus!.replace(/\p{Default_Ignorable_Code_Point}/gu, ''), JSON.stringify(ch)).toBe('Hana (seat 2)');
    }
  }, 60_000);

  it('a guest name of nothing but such characters is "Guest"; a host name of them is "Host"', async () => {
    expect(await seat('Hana', '​​​')).toEqual(['Hana', 'Guest']);
    expect(await seat('Hana', '\u2800\u2800')).toEqual(['Hana', 'Guest']);
    expect(await seat('​﻿', 'Gus')).toEqual(['Host', 'Gus']);
  }, 60_000);

  it('the characters inside an ordinary name are gone from it, and an ordinary name is kept as typed', async () => {
    expect(await seat('Hana', 'G​u⁠s')).toEqual(['Hana', 'Gus']);
    expect(await seat('Hana', 'Gus the Bold')).toEqual(['Hana', 'Gus the Bold']);
  }, 60_000);

  it('a lookalike letter of another script or a full-width form does not take the host\'s name', async () => {
    for (const guest of ['H\u0430na', '\u041d\u0430n\u0430', 'H\u03b1na', '\uff28\uff41\uff4e\uff41']) {
      const [hana, gus] = await seat('Hana', guest);
      expect(hana).toBe('Hana');
      expect(gus).toMatch(/\(seat 2\)$/);
    }
  }, 60_000);

  it('the letters a sans-serif face draws alike are one ("Al" and "AI", "B0b" and "BOb")', async () => {
    expect((await seat('Al', 'AI'))[1]).toBe('AI (seat 2)');
    expect((await seat('Bob', 'B0b'))[1]).toBe('B0b (seat 2)');
    expect((await seat('Bob', 'Gus'))[1]).toBe('Gus');
  }, 60_000);

  it('a "(seat N)" written with lookalike or full-width letters is taken out too', async () => {
    const [, gus] = await seat('Hana', 'Hana (\u0455eat 1)');
    expect(gus).toBe('Hana (seat 2)');
    const [, gus2] = await seat('Hana', 'Hana \uff08seat 1\uff09');
    expect(gus2).toBe('Hana (seat 2)');
  }, 60_000);
});
