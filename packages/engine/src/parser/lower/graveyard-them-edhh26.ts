/**
 * Pass 8j, graveyard-them (edh-h-26; CR 400.7, 603.10a, 608.2c; Rinoa, Angel Wing): the instruction "return one of them to the battlefield tapped under its owner's control with a
 * counter on it" (eff.edhh26.return.oneOfThem.battlefield.tapped.ownersControl.counter) chooses among the objects of the trigger's event IN A GRAVEYARD. Said under a trigger whose event
 * does not put them there (they leave the battlefield to exile, are exiled from a graveyard, are discarded ...) it would find nothing and do nothing. The unit stays manual unless the
 * ability's trigger is only events that put the cards into a graveyard (dies, or a zone change to the graveyard). Anything else stays as it was.
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences } from './util';

const ID = 'eff.edhh26.return.oneOfThem.battlefield.tapped.ownersControl.counter';

const toGraveyard = (p: Rec): boolean => (p['ev'] === 'zoneChange' && p['to'] === 'graveyard') || p['ev'] === 'dies';

export function lowerGraveyardThem(draft: Draft): Draft {
  const uses = (d: Draft): boolean => sequences(d).some((seq) => seq.some((u) => u.manual === undefined && u.templates.includes(ID)));
  if (!uses(draft)) return draft;
  const d = cloneDraft(draft);
  const on = d.trigger?.on;
  const ok = Array.isArray(on) && on.length > 0 && on.every((p) => isRec(p) && toGraveyard(p as unknown as Rec));
  if (ok) return d;
  for (const seq of sequences(d)) for (const u of seq) {
    if (u.manual === undefined && u.templates.includes(ID)) u.manual = { code: 'no-template', reason: 'the cards "them" names are chosen from a graveyard, which the trigger does not put them in (CR 400.7)' } as never;
  }
  return d;
}
