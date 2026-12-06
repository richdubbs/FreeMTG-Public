/**
 * edh-h-29 sentence rewrite (parser/lower/ability.ts#buildProgram; Immard, the Stormcleaver; CR 603.2, 608.2c, 122.1): "Whenever ~ enters or attacks, put a charge counter on it or remove
 * one from it." In a triggered ability whose EVERY event is about the object itself (it enters, it attacks), the "it" the counter is put on is that object: the sentence is read as
 * "put a charge counter on ~ or remove one from it" (eff.edhd63.counters.putOrRemoveOne). Only a trigger of two or more events, each of the source alone, and only that exact sentence as the ability's first instruction;
 * a trigger of one event keeps its own reading (the event's object), and any other trigger leaves the sentence as it is.
 */
import type { TriggerDef } from '../../types/ability';
import type { Tok } from '../holes/tok';

const selfEvent = (e: Record<string, unknown>): boolean =>
  (e['ev'] === 'zoneChange' && e['to'] === 'battlefield' && JSON.stringify(e['subject']) === '{"self":true}' && Object.keys(e).length === 3)
  || (e['ev'] === 'attacks' && JSON.stringify(e['attacker']) === '{"self":true}' && Object.keys(e).length === 2);

export function joinEdhH29<P extends { tokens: Tok[] }>(pieces: readonly P[], trigger: TriggerDef | undefined): P[] {
  const on = trigger?.on as unknown as Record<string, unknown>[] | undefined;
  if (on === undefined || on.length < 2 || !on.every(selfEvent)) return [...pieces];
  return pieces.map((p, k) => {
    if (k !== 0) return p; // only the trigger's first instruction: after another sentence "it" may be what that sentence named (review)
    const w = p.tokens.map((t) => t.norm);
    const at = w.indexOf('on');
    // "put a|an|N <kind> counter[s] on it or remove one from it ."
    if (w[0] !== 'put' || at < 3 || !/^counters?$/.test(w[at - 1] ?? '') || w.slice(at).join(' ') !== 'on it or remove one from it .') return p;
    return { ...p, tokens: p.tokens.map((t, i) => (i === at + 1 ? { ...t, kind: 'SELF' as Tok['kind'], norm: '~' } : t)) };
  });
}
