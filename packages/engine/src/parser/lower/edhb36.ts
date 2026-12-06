/**
 * Pass 8j, transform-it-after-exile (edh-b-36; CR 701.28a, 400.7, 608.2c; Profane Procession: "Exile target creature. Then if there are three or more cards exiled with ~,
 * transform it."): only a permanent transforms (CR 701.28a), and the object an earlier instruction of the ability put into exile is a card in exile, so the "it" of "transform it"
 * cannot be that object: it is the object the ability is on, the only other thing the sentence names. Before this round the pronoun was read as the exiled creature and the
 * permanent never transformed. Exactly this shape is rewritten: a `changeFace` to `transform` of the name an earlier top-level move of the same ability bound into exile.
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences, visit } from './util';

export function lowerTransformItAfterExile(draft: Draft): Draft {
  const wants = (v: unknown): boolean => { const s = JSON.stringify(v); return s.includes('"op":"changeFace"') && s.includes('"to":"transform"'); };
  if (!sequences(draft).some((seq) => seq.some((u) => u.manual === undefined && wants(u.steps)))) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) {
    const exiled = new Set<string>(); // the names the earlier top-level moves into exile are bound to
    for (const u of seq) {
      if (u.manual !== undefined) { exiled.clear(); continue; }
      for (const st of u.steps) {
        visit([st], (n: Rec) => {
          if (n['op'] === 'changeFace' && n['to'] === 'transform' && isRec(n['what']) && n['what']['ref'] === 'bound' && typeof n['what']['name'] === 'string' && exiled.has(n['what']['name']) && Object.keys(n['what']).length === 2) n['what'] = { ref: 'self' };
          return undefined;
        });
        if (st['op'] === 'move' && typeof st['as'] === 'string' && isRec(st['to']) && st['to']['zone'] === 'exile' && Object.keys(st['to']).length === 1 && st['until'] === undefined) exiled.add(st['as']);
      }
    }
  }
  return d;
}
