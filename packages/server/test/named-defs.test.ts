/** edh-k-38: a card that makes copies of other cards by name comes with their definitions in the definitions route (CardDef.named); the other cards come as they were. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { DefsResponse } from '../src/api';
import { closeCardStores } from '../src/cache';
import { startServer, type RunningServer } from '../src/http';
import { makeFixtureCache, type FixtureCache } from './fixture-cache';

vi.setConfig({ testTimeout: 60_000 });

let fx: FixtureCache;
let srv: RunningServer;

beforeAll(async () => {
  fx = makeFixtureCache();
  srv = await startServer({ port: 0, clientDist: null, cacheDir: fx.ctx.cacheDir, compiledDir: fx.ctx.compiledDir, version: '9.9.9' });
});
afterAll(async () => {
  await srv.close();
  await closeCardStores();
  fx.cleanup();
});

const defs = async (names: string[]): Promise<DefsResponse> => {
  const r = await fetch(`${srv.url}/api/cards/defs`, { method: 'POST', body: JSON.stringify({ names }), headers: { 'Content-Type': 'application/json' } });
  return (await r.json()) as DefsResponse;
};

describe('CR 707.12, 201.3: the cards a card copies by name (Garth One-Eye)', () => {
  it('its definition carries the definitions of the six cards its choice lists, each compiled for the game', async () => {
    const r = await defs(['Garth One-Eye']);
    const garth = r.defs['Garth One-Eye']!;
    expect(garth.automation.level).toBe('full');
    expect((garth.named ?? []).map((d) => d.name)).toEqual(['Disenchant', 'Braingeyser', 'Terror', 'Shivan Dragon', 'Regrowth', 'Black Lotus']);
    expect((garth.named ?? []).every((d) => d.faces.length === 1 && !d.isToken)).toBe(true);
  });
  it('negative: a card that copies nothing by name has no `named`', async () => {
    const r = await defs(['Lightning Bolt', 'Disenchant']);
    expect(r.defs['Lightning Bolt']!.named).toBeUndefined();
    expect(r.defs['Disenchant']!.named).toBeUndefined();
  });
});

describe('CR 712.4, 701.42a: a meld card comes with the definition of the permanent it melds into', () => {
  it('Graf Rats and Midnight Scavengers each carry Chittering Host, compiled for the game', async () => {
    const r = await defs(['Graf Rats', 'Midnight Scavengers']);
    for (const n of ['Graf Rats', 'Midnight Scavengers']) expect((r.defs[n]!.named ?? []).map((d) => d.name), n).toEqual(['Chittering Host']);
    expect(r.defs['Graf Rats']!.named![0]!.meld?.isResult).toBe(true);
  });
});

