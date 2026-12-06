/**
 * Compleated (CR 702.150a): "If this permanent would enter with one or more loyalty counters on it and the player who cast it chose to pay life for any part of
 * its cost represented by Phyrexian mana symbols, it instead enters the battlefield with that many loyalty counters minus two for each of those mana symbols."
 *
 * A replacement effect of the permanent's own static ability that is not a self-replacement effect (CR 614.15) and not one of CR 616.1b-d, so it is ordered
 * with the other replacement effects of the loyalty counters the permanent enters with (CR 616.1e: Doubling Season first gives twice the printed number minus
 * two per symbol). core/zones.ts#enterWithPrintedCounters marks that counters event with the number of symbols paid with life (`compleated`).
 */
import type { ReplacementDef } from '../../types/ability';
import type { Candidate } from '../replacements';
import type { RuleReplacement } from '../registries';

export const compleatedReplacement: RuleReplacement = (g, e) => {
  if (e.ev !== 'counters' || e.change !== 'put' || e.kind !== 'loyalty' || !e.compleated || typeof e.on === 'string') return [];
  const o = g.s.objects[e.on.id];
  if (!o) return [];
  const symbols = e.compleated;
  const name = g.nameOf(o.id);
  const def = { s: 'replace', replaces: { ev: 'counters', subject: { self: true } }, body: { b: 'modify' } } as unknown as ReplacementDef;
  const c: Candidate = {
    id: `rule:702.150a:${o.id}`, def, source: { id: o.id, zone: o.zone }, klass: 4, // CR 616.1e
    sourceName: name, controller: o.controller,
    text: `Compleated (it enters with ${symbols * 2} fewer loyalty counters: ${symbols} Phyrexian mana symbol${symbols === 1 ? '' : 's'} paid with life)`,
    rule: (g2, now) => {
      if (now.ev !== 'counters') return null;
      g2.log(`${name} is compleated: it enters with ${symbols * 2} fewer loyalty counters (${symbols} Phyrexian mana symbol${symbols === 1 ? '' : 's'} paid with life).`, { rules: ['CR 702.150a'], level: 'info' });
      const { compleated: _done, ...rest } = now;
      return { ...rest, count: Math.max(0, now.count - 2 * symbols) };
    },
  };
  return [c];
};

export const COMPLEATED_RULE_REPLACEMENTS: readonly RuleReplacement[] = [compleatedReplacement];
