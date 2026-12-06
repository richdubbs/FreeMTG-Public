/**
 * edh-h-65 (Commander group F, third wave, round edh-h-65): the folds of its templates (parser/templates/zz-cloud/edh-h-65.json), called from render/fold.ts#foldAt. Every fold
 * compares the whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const X = { q: 'X' };

/**
 * `revealsUntilArtifactOrX` (CR 701.20a, 107.3, 608.2c; Thought Dissector, eff.edhh65.player.revealsUntilArtifactOrX.putIt.sacrifice.restGraveyard): a player reveals cards from the
 * top of their library until an artifact card is revealed or X cards are (`revealUntil.max`); an artifact card revealed this way is put onto the battlefield under your control and
 * the object is sacrificed; the other revealed cards go to that player's graveyard.
 */
function revealsUntilArtifactOrX(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  const r = steps[0];
  if (steps.length !== 3 || r?.op !== 'revealUntil' || typeof r.as !== 'string' || typeof r.revealed !== 'string' || r.who.ref === 'you' || r.who.ref === 'each') return null;
  if (!same(steps, [
    { op: 'revealUntil', who: r.who, filter: { types: ['Artifact'] }, max: X, as: r.as, revealed: r.revealed },
    { op: 'if', cond: { cond: 'exists', of: b(r.as) }, then: [{ op: 'move', what: b(r.as), to: { zone: 'battlefield', controller: { ref: 'you' } } }, { op: 'sacrifice', what: { ref: 'self' } }] },
    { op: 'move', what: { ref: 'each', filter: { is: b(r.revealed), not: { is: b(r.as) }, zone: 'library' } }, to: { zone: 'graveyard' } },
  ])) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(`"name":"${r.as}"`) || JSON.stringify(x).includes(`"name":"${r.revealed}"`))) return null;
  const who = K.player(r.who, st, 'subject').text;
  const me = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`${who} reveals cards from the top of their library until an artifact card or x cards are revealed, whichever comes first. if an artifact card is revealed this way, put it onto the battlefield under your control and sacrifice ${me}. put the rest of the revealed cards into that player's graveyard`, { standalone: true })], consumed: 3 };
}

/**
 * `millsRepeatUntilCreatureOrX` (CR 701.17a, 107.3, 608.2c, 614.1a; Helm of Obedience, eff.edhh65.player.millsRepeatUntilCreatureOrX.sacrifice.putOne): a player mills one card at a
 * time until a creature card, or X cards, have been put into their graveyard this way (a card a replacement effect put elsewhere is not counted, so the mill goes on; an empty
 * library ends it); if a creature card was put there this way, the object is sacrificed and that card is put onto the battlefield under your control.
 */
function millsRepeatUntilCreatureOrX(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const [r, f] = steps;
  if (steps.length !== 2 || r?.op !== 'repeat' || f?.op !== 'if' || r.gather === undefined || r.do.length !== 1) return null;
  const m = r.do[0]!;
  if (m.op !== 'mill' || typeof m.as !== 'string' || m.who.ref === 'you' || m.who.ref === 'each') return null;
  const pick = (f.then[1] as { as?: unknown } | undefined)?.as;
  if (typeof pick !== 'string') return null;
  const put = (extra: object): object => ({ ref: 'each', filter: { is: b(r.gather!.as), zone: 'graveyard', ...extra } });
  const creature = put({ types: ['Creature'] });
  if (!same(steps, [
    { op: 'repeat', times: 1, do: [{ op: 'mill', who: m.who, count: 1, as: m.as }], process: true,
      until: { cond: 'any', of: [{ cond: 'exists', of: creature }, { cond: 'compare', left: { q: 'count', of: put({}) }, op: '>=', right: X }] }, gather: { as: r.gather.as, of: m.as } },
    { op: 'if', cond: { cond: 'exists', of: creature }, then: [
      { op: 'sacrifice', what: { ref: 'self' } },
      { op: 'chooseObjects', who: { ref: 'you' }, from: creature, min: 1, max: 1, as: pick },
      { op: 'move', what: b(pick), to: { zone: 'battlefield', controller: { ref: 'you' } } },
    ] },
  ])) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":"${r.gather!.as}"`) || JSON.stringify(x).includes(`"name":"${pick}"`))) return null;
  const who = K.player(m.who, st, 'subject').text;
  const me = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`${who} mills a card, then repeats this process until a creature card or x cards have been put into their graveyard this way, whichever comes first. if one or more creature cards were put into that graveyard this way, sacrifice ${me} and put one of them onto the battlefield under your control`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-h-65 (render/fold.ts#foldAt). */
export function foldEdhH65(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealsUntilArtifactOrX(list, i, st) ?? millsRepeatUntilCreatureOrX(list, i, st);
}
