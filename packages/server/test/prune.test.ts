/**
 * The compiled-card folders of earlier builds (prune.ts): removed at start, except the most recently used one; this build's folder and
 * everything that does not look like one of these caches (other files in the same folder) are left alone.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { versionDir } from '../src/compiled';
import { startServer, type RunningServer } from '../src/http';
import { pruneStaleCaches } from '../src/prune';

function folder(parent: string, name: string, files: Record<string, string>, ageS: number): string {
  const dir = path.join(parent, name);
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    writeFileSync(path.join(dir, f), text);
  }
  const t = Date.now() / 1000 - ageS;
  for (const f of [...Object.keys(files).map((f) => path.join(dir, f)), ...Object.keys(files).map((f) => path.dirname(path.join(dir, f))), dir]) utimesSync(f, t, t);
  return dir;
}

describe('the folders of earlier builds are removed at start', () => {
  let srv: RunningServer | null = null;
  afterEach(async () => {
    await srv?.close();
    srv = null;
  });

  it('compiled cards: the older stale folders go, the newest other one and this build\'s stay; other folders and files are not touched', async () => {
    const compiled = mkdtempSync(path.join(tmpdir(), 'prune-compiled-'));
    const current = folder(compiled, path.basename(versionDir(compiled)), { 'defs/a.json': '{}' }, 0);
    const old1 = folder(compiled, 'm5-wp17.1+w3b.1+m6.0-000000000000', { 'defs/old.json': 'x'.repeat(1000), 'classification.jsonl': '' }, 3000);
    const old2 = folder(compiled, 'm5-wp17.1+w3b.1+m6.0-111111111111', { 'defs/old.json': 'x' }, 2000);
    const recent = folder(compiled, 'm5-wp17.1+w3b.1+m6.0-222222222222', { 'defs/old.json': 'x' }, 100);
    const odd = folder(compiled, 'notes-333333333333', { 'readme.txt': 'mine' }, 5000); // not a compiled-card folder
    const other = folder(compiled, 'entries', { 'ab/abc.json': '{}' }, 5000);
    writeFileSync(path.join(compiled, 'index.json'), '{}');

    const removed = await pruneStaleCaches(compiled);
    expect(removed.sort()).toEqual([old1, old2].sort());
    for (const kept of [current, recent, odd, other, path.join(compiled, 'index.json')]) expect(existsSync(kept)).toBe(true);
    // A second start removes nothing more.
    expect(await pruneStaleCaches(compiled)).toEqual([]);
  });

  it('the server does it as it starts', async () => {
    const compiled = mkdtempSync(path.join(tmpdir(), 'prune-compiled-'));
    const cache = mkdtempSync(path.join(tmpdir(), 'prune-cache-'));
    const old1 = folder(compiled, 'm5-wp17.1+w3b.1+m6.0-000000000000', { 'defs/old.json': 'x'.repeat(1_000_000) }, 3000);
    const recent = folder(compiled, 'm5-wp17.1+w3b.1+m6.0-222222222222', { 'defs/old.json': 'x' }, 100);
    srv = await startServer({ port: 0, clientDist: null, cacheDir: cache, compiledDir: compiled, libraryDir: mkdtempSync(path.join(tmpdir(), 'prune-lib-')), online: false, table: false });
    for (let i = 0; i < 100 && existsSync(old1); i++) await new Promise((r) => setTimeout(r, 50));
    expect(existsSync(old1)).toBe(false);
    expect(readdirSync(compiled)).toEqual([path.basename(recent)]);
  });
});
