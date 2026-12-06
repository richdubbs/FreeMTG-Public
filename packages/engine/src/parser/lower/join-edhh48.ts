/**
 * edh-h-48 sentence splits (parser/lower/ability.ts#buildProgram). A sentence that is two instructions about two targets joined by "and" is read as the two sentences the older templates
 * already read ("..., and up to one target creature can't attack or block this combat" -> two sentences); only the exact shape below, any other sentence stays as it is.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const SPLITS: readonly RegExp[] = [
  // Boros Battleshaper (CR 508.1d, 509.1c, 506.4): "<target> attacks or blocks this combat if able and <target> can't attack or block this combat."
  /^(.*up to one target creature attacks or blocks this combat if able) and (up to one target creature can't attack or block this combat \.)$/,
];

export function joinEdhH48<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (const p of pieces) {
    const text = norms(p.tokens);
    const at = p.tokens.findIndex((t, k) => t.norm === 'and' && p.tokens[k + 1]?.norm === 'up' && p.tokens[k + 2]?.norm === 'to' && p.tokens[k + 3]?.norm === 'one');
    if (at > 0 && SPLITS.some((r) => r.test(text)) && !text.slice(0, -2).includes(' . ')) {
      const dot = { ...p.tokens[p.tokens.length - 1]!, start: p.tokens[at - 1]!.end, end: p.tokens[at - 1]!.end };
      out.push({ ...p, tokens: [...p.tokens.slice(0, at), dot] });
      out.push({ ...p, tokens: p.tokens.slice(at + 1) });
    } else out.push(p);
  }
  return out;
}
