/**
 * Pass edh-d-121 (CR 701.17a, 608.2c; Stitcher Geralf): "Each player mills three cards. Exile up to two creature cards put into graveyards this way." The template of the second
 * sentence (eff.edhd121.exile.upTo.putIntoGraveyardsThisWay) reads the cards under the placeholder name `milledThisWay`; this pass gives that name to the mill instruction right
 * before it in the same sequence (the mill then records the cards it milled, effects/handlers: `as`). With no mill right before, the placeholder stays unbound and the ability
 * fails its lint (fail closed).
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences, visit } from './util';

const NAME = 'milledThisWay';
const reads = (n: Rec): boolean => n['ref'] === 'bound' && n['name'] === NAME;

export function lowerMilledThisWay(draft: Draft): Draft {
  let wanted = false;
  for (const seq of sequences(draft)) for (const u of seq) visit(u.steps, (n) => { if (reads(n)) wanted = true; });
  if (!wanted) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) {
    let mill: Rec | undefined; // the top-level mill right before
    for (const u of seq) {
      for (const st of u.steps) {
        if (!isRec(st)) continue;
        let uses = false;
        visit(st, (n) => { if (reads(n)) uses = true; });
        if (uses && mill !== undefined) {
          const name = typeof mill['as'] === 'string' ? mill['as'] : NAME;
          mill['as'] = name;
          if (name !== NAME) visit(st, (n) => { if (reads(n)) n['name'] = name; });
          continue; // the instructions that follow it (the exile of what was chosen) may read the same cards
        }
        mill = st['op'] === 'mill' ? st : uses ? mill : undefined;
      }
    }
  }
  return d;
}
