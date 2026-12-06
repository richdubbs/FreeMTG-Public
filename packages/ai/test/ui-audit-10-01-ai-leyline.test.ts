/**
 * Under Leyline of Singularity every nonland permanent is legendary (CR 205.4d, 704.5j): a second copy of a permanent the computer already controls goes
 * to the graveyard at once, although the card in its hand is not legendary. The computer does not cast it.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const INDEX = fileURLToPath(new URL('../../../.cache/scryfall/cards.jsonl', import.meta.url));
const defs: CardDef[] = (() => {
  const want = new Set(['Leyline of Singularity', 'Blood Moon']);
  const out: CardDef[] = [];
  try {
    for (const line of readFileSync(INDEX, 'utf8').split('\n')) {
      const name = line.match(/"name":"((?:[^"\\]|\\.)*)"/)?.[1];
      if (name && want.has(name)) { out.push(compileCard(JSON.parse(line) as OracleCard)); want.delete(name); }
    }
  } catch { /* no card index here */ }
  return out.length === 2 ? out : [];
})();
const withIndex = defs.length ? it : it.skip;

describe('the computer and Leyline of Singularity', () => {
  withIndex('does not cast a second Blood Moon that the legend rule would put into the graveyard', () => {
    const s = scenario(['Mountain', 'Grizzly Bears'], { defs, p1: { battlefield: ['Leyline of Singularity', 'Blood Moon', ...Array(4).fill('Mountain')], hand: ['Blood Moon'] } });
    const v = viewFor(s, 'p1');
    const act = chooseAction(v, v.pending!, 'k') as { type: string; card?: string };
    expect(act.type).not.toBe('cast');
  });
  withIndex('casts its first Blood Moon under its own Leyline', () => {
    const s = scenario(['Mountain', 'Grizzly Bears'], { defs, p1: { battlefield: ['Leyline of Singularity', ...Array(4).fill('Mountain')], hand: ['Blood Moon'] } });
    const v = viewFor(s, 'p1');
    const act = chooseAction(v, v.pending!, 'k') as { type: string };
    expect(act.type).toBe('cast');
  });
});
