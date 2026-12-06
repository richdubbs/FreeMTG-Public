import { createServer, type Server } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { APP_PORT, portInUseMessage, startOnAppPort } from '../src/port';

const servers: Server[] = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await new Promise<void>((r) => s.close(() => r()));
});
/** A start that listens on 127.0.0.1 at the port it is given. */
const listen = (port: number) =>
  new Promise<Server>((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(port, '127.0.0.1', () => {
      servers.push(s);
      resolve(s);
    });
  });

describe('the desktop app starts its server on its own port or not at all', () => {
  it('asks for port 47600 and never another', async () => {
    const asked: number[] = [];
    await startOnAppPort(async (port) => asked.push(port));
    expect(asked).toEqual([47600]);
    expect(APP_PORT).toBe(47600);
  });

  it('a port in use is a message for the player, with no second start on a random port', async () => {
    const asked: number[] = [];
    const busy = Object.assign(new Error('listen EADDRINUSE'), { code: 'EADDRINUSE' });
    await expect(startOnAppPort(async (port) => {
      asked.push(port);
      throw busy;
    })).rejects.toThrow(portInUseMessage());
    expect(asked).toEqual([47600]);
    expect(portInUseMessage()).toMatch(/^Another program is already using port 47600, which FreeMTG needs\./);
    expect(portInUseMessage()).toMatch(/Close that program and start FreeMTG again/);
  });

  it('a real listener on the port in use gives the same message; another failure is passed on as it is', async () => {
    const held = await listen(0);
    const port = (held.address() as { port: number }).port;
    await expect(startOnAppPort(() => listen(port))).rejects.toThrow(portInUseMessage());
    const other = new Error('disk full');
    await expect(startOnAppPort(async () => { throw other; })).rejects.toBe(other);
  });
});
