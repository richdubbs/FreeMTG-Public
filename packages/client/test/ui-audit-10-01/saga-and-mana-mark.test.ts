/**
 * Two close-up lines: a Saga that lost its chapter abilities (Urza's Saga under Blood Moon, CR 305.7) says so instead of promising its next chapter
 * (CR 715.3c, 704.5s), and a land marked "mana" by the priority prompt is not described as a pending choice.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compileCard, viewFor, type CardDef, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../src/cards/objectStatus';
import { promptMarkMeaning } from '../../src/board/cardSymbols';
import { find, scenario } from '../../../engine/test/m3/scenario';

const INDEX = resolve(process.cwd(), '.cache/scryfall/cards.jsonl'); // the repository root (vitest's root)
const defs: CardDef[] = (() => {
  const want = new Set(['Blood Moon', "Urza's Saga"]);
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
const sagaLine = (withMoon: boolean) => {
  const s = scenario(['Mountain'], { defs, p1: { battlefield: [...(withMoon ? ['Blood Moon'] : []), { name: "Urza's Saga", counters: { lore: 1 } }] } });
  const view = viewFor(s, 'p1');
  return statusLines(view, view.objects[find(s, "Urza's Saga", 'battlefield')]!).find((l) => l.key === 'saga')?.text;
};

describe('close-up lines', () => {
  withIndex("Urza's Saga under Blood Moon: no chapter abilities now", () => {
    expect(sagaLine(true)).toBe('Chapter I of III: it has no chapter abilities now');
    expect(sagaLine(false)).toBe('Chapter II of III'); // the game starts in the precombat main phase: a lore counter was added (CR 715.3c)
  });
  it('the "mana" mark is a mana ability to use, not a pending selection', () => {
    expect(promptMarkMeaning('mana')).toMatch(/mana ability/);
    expect(promptMarkMeaning('attacking Bob')).toBe('Your current selection for this decision (not confirmed yet).');
  });
});
