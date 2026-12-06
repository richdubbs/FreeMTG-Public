/**
 * A guest's server keeps a recording of the views its host sends (online/guestRecording.ts). Whatever a host sends, the recording never throws into the
 * game and never rejects (its promises are not awaited by the bridge), and it stops growing at its frame and byte limits.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReplayFile } from '@openmtg/engine';
import { GuestRecording, type OnlineLibrary } from '../../src/online/guestRecording';

const APP = { version: '9.9.9', commit: null };
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});
const fresh = () => {
  const d = mkdtempSync(path.join(tmpdir(), 'guest-rec-'));
  dirs.push(d);
  return d;
};
class Library implements OnlineLibrary {
  readonly files: ReplayFile[] = [];
  async add(file: ReplayFile): Promise<void> {
    this.files.push(file);
  }
}
const view = (turn: number, extra: Record<string, unknown> = {}) =>
  ({ players: [{ id: 'p1', name: 'Hana', hasLost: false, conceded: false }, { id: 'p2', name: 'Gus', hasLost: false, conceded: false }], turn: { number: turn }, defs: {}, ...extra }) as never;

describe('the guest recording against a hostile host', () => {
  it('a view without seats neither throws nor makes close() or sharedGame() reject', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rec = new GuestRecording({ dir: fresh(), id: 'r-' + 'b'.repeat(20), me: 'p2', format: 'casual', app: APP, library: new Library() });
    expect(() => rec.shown(0, { defs: {} } as never, [])).not.toThrow();
    expect(() => rec.soFar()).not.toThrow();
    await expect(rec.sharedGame('AAAA')).resolves.toBeUndefined();
    await expect(rec.close()).resolves.toBeUndefined();
  });

  it('a recording stops adding frames at its frame limit and at its byte limit, and keeps what it has', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const library = new Library();
    const byFrames = new GuestRecording({ dir: null, id: 'r-' + 'c'.repeat(20), me: 'p2', format: 'casual', app: APP, library, limits: { frames: 5 } });
    for (let seq = 0; seq < 50; seq++) byFrames.shown(seq, view(1 + seq), []);
    expect(byFrames.soFar()!.recording!.frames).toHaveLength(5);

    const dir = fresh();
    const id = 'r-' + 'd'.repeat(20);
    const byBytes = new GuestRecording({ dir, id, me: 'p2', format: 'casual', app: APP, library, limits: { bytes: 20_000 } });
    for (let seq = 0; seq < 50; seq++) byBytes.shown(seq, view(1, { junk: 'x'.repeat(1_000 + seq) }), []);
    const kept = byBytes.soFar()!.recording!.frames.length;
    expect(kept).toBeGreaterThan(0);
    expect(kept).toBeLessThan(50);
    expect(readFileSync(path.join(dir, `${id}.jsonl`), 'utf8').length).toBeLessThan(21_000);
    await byBytes.close();
    expect(library.files.at(-1)!.recording!.frames).toHaveLength(kept);
  });
});
