/**
 * The folders of earlier builds in the server's version-keyed compiled-card cache (`<compiledDir>/<COMPILER_VERSION>-<fingerprint>/`, compiled.ts). A build reads
 * only its own folder, so at start the others are removed, except the most recently used one (going back to the build before reads its folder again). Only
 * folders that look like a compiled-card cache are touched: the compiled folder also holds the rules-text cache (`entries/`, `index.json`), which is left alone. A failure is not an error (the caches are an
 * optimization).
 */
import { readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { versionDir } from './compiled';

/** How many folders of other builds are kept besides this build's. */
export const KEEP_OTHER_BUILDS = 1;

/** A folder of a version-keyed cache: its name and what it must hold to be taken for one. */
interface CacheKind {
  name: RegExp;
  holds: (entries: readonly string[]) => boolean;
}

const COMPILED: CacheKind = {
  name: /^[A-Za-z0-9._+-]+-[0-9a-f]{12}$/,
  holds: (entries) => entries.length > 0 && entries.every((e) => e === 'defs' || e.startsWith('classification.jsonl')),
};

/** The last time a folder or one of its entries changed (ms; 0 when it cannot be read). */
async function lastUsed(dir: string, entries: readonly string[]): Promise<number> {
  const times = await Promise.all([dir, ...entries.map((e) => path.join(dir, e))].map((p) => stat(p).then((s) => s.mtimeMs, () => 0)));
  return Math.max(0, ...times);
}

/** Remove the folders of `kind` in `parent` other than `current` and the `keep` most recently used of them; the paths removed. */
export async function pruneOtherBuilds(parent: string, current: string, kind: CacheKind, keep = KEEP_OTHER_BUILDS): Promise<string[]> {
  let names: string[];
  try {
    names = (await readdir(parent, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== current && kind.name.test(d.name)).map((d) => d.name);
  } catch {
    return [];
  }
  const found: { dir: string; used: number }[] = [];
  for (const name of names) {
    const dir = path.join(parent, name);
    const entries = await readdir(dir).catch(() => null);
    if (entries === null || !kind.holds(entries)) continue;
    found.push({ dir, used: await lastUsed(dir, entries) });
  }
  found.sort((a, b) => b.used - a.used);
  const removed: string[] = [];
  for (const { dir } of found.slice(keep)) {
    try {
      await rm(dir, { recursive: true, force: true });
      removed.push(dir);
    } catch {
      // kept: another process may hold it open
    }
  }
  return removed;
}

/** Remove the compiled-card folders of earlier builds (see the file comment). */
export async function pruneStaleCaches(compiledDir: string): Promise<string[]> {
  return pruneOtherBuilds(compiledDir, path.basename(versionDir(compiledDir)), COMPILED);
}
