/**
 * Pass edh-d-115 (CR 608.2c, 122.1, 400.7, 303.4; Vampiric Embrace): "Whenever a creature dealt damage by enchanted creature this turn dies, put a +1/+1 counter on that creature."
 * The creature that died is a card in a graveyard and gets no counter (CR 400.7, 122.1): "that creature" is the other creature the trigger names, the one the Aura or Equipment is
 * attached to. Only this shape: a trigger of one dies event whose subject is described by `dealtDamageByAttachedThisTurn`, and a `putCounters` whose object the anaphora pass read
 * as the event's subject. Anything else stays as it was.
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences } from './util';

const diesByAttached = (d: Draft): boolean => {
  const on = d.trigger?.on;
  if (on === undefined || on.length !== 1) return false;
  const p = on[0] as unknown as Rec;
  return p['ev'] === 'zoneChange' && p['from'] === 'battlefield' && p['to'] === 'graveyard' && isRec(p['subject']) && p['subject']['dealtDamageByAttachedThisTurn'] === true;
};
const onSubject = (st: unknown): st is Rec => isRec(st) && st['op'] === 'putCounters' && isRec(st['on']) && st['on']['ref'] === 'event' && st['on']['role'] === 'subject' && Object.keys(st['on']).length === 2;

export function lowerAttachedSurvivor(draft: Draft): Draft {
  if (!diesByAttached(draft) || !sequences(draft).some((seq) => seq.some((u) => u.steps.some(onSubject)))) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) for (const u of seq) for (const st of u.steps) if (onSubject(st)) st['on'] = { ref: 'attachedTo' };
  return d;
}
