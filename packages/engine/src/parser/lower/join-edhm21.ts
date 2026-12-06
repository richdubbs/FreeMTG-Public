/**
 * edh-m-21 sentence joins (parser/lower/ability.ts#buildProgram; CR 608.2c): sentences that one instruction is spread over are joined with their exact neighbours, so one template reads all of
 * them. Only the shapes listed here; any other sentences are left as they are.
 *  - an instruction and the "Otherwise, ..." sentence that says what happens when its condition fails (Soul Echo);
 *  - an exile of a creature and its Auras, the note of its counters, and the delayed return of all of them (Tawnos's Coffin; CR 603.7, 122.1, 303.4).
 */
import type { Tok } from '../holes/tok';

const norms = (tokens: readonly Tok[]): string => tokens.map((t) => t.norm).join(' ');

/** [start of the first sentence, start of the second sentence]. */
const PAIRS: readonly (readonly [string, string])[] = [
  ['sacrifice ~ if there are no ', 'otherwise , target opponent may choose that for each 1 damage that would be dealt to you '],
];

const COFFIN_1 = /^exile target creature and all auras attached to it \.$/;
const COFFIN_2 = /^note the number and kind of counters that were on that creature \.$/;
const COFFIN_3 = /^when ~ leaves the battlefield or becomes untapped , return that exiled card to the battlefield under its owner 's control tapped with the noted number and kind of counters on it \.$/;
const COFFIN_4 = /^if you do , return the other exiled cards to the battlefield under their owner 's control attached to that permanent \.$/;

export function joinEdhM21<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    const c = pieces[i + 2];
    const d = pieces[i + 3];
    if (next !== undefined && c !== undefined && d !== undefined && COFFIN_1.test(norms(p.tokens)) && COFFIN_2.test(norms(next.tokens)) && COFFIN_3.test(norms(c.tokens)) && COFFIN_4.test(norms(d.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens, ...c.tokens, ...d.tokens] });
      i += 3;
      continue;
    }
    if (next !== undefined) {
      const first = norms(p.tokens);
      const second = norms(next.tokens);
      if (first.endsWith(' .') && !first.slice(0, -2).includes(' . ') && PAIRS.some(([a, b]) => first.startsWith(a) && second.startsWith(b))) {
        // the "it" of "no echo counters on it" is the source itself (the sentence before names nothing else): read as ~ so the template sees it
        const first1 = p.tokens.map((t, k) => (t.norm === 'it' && p.tokens[k - 1]?.norm === 'on' && p.tokens[k - 2]?.norm === 'counters' ? { ...t, kind: 'SELF' as const, norm: '~' } : t));
        out.push({ ...p, tokens: [...first1, ...next.tokens] });
        i++;
        continue;
      }
    }
    out.push(p);
  }
  return out;
}
