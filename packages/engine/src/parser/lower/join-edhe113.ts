/**
 * edh-e-113: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhE113` (CR 115.1, 310.1, 310.9, 310.12, 122.1, 608.2c; Portent Tracker, Etched Host Doombringer, eff.edhe113.chooseBattle.defenseCountersByProtector): "Choose target battle.",
 * "If an opponent protects it, remove N defense counters from it." and "Otherwise, put N defense counters on it." are one instruction: the first sentence only names the target the
 * other two act on.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhE113<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    const third = pieces[i + 2];
    if (next !== undefined && third !== undefined && norms(p.tokens) === 'choose target battle .'
      && /^if an opponent protects it , remove \S+ defense counters? from it \.$/.test(norms(next.tokens))
      && /^otherwise , put \S+ defense counters? on it \.$/.test(norms(third.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens, ...third.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
