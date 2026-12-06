/**
 * edhk32 (Commander group E, part K=2): the fold of its template eff.edhk32.lookHandExileFaceDown.playThisTurn (parser/templates/zz-cloud/edh-k-32.json), called from
 * render/fold.ts#foldAt.
 *
 * `lookHandExileFaceDown` (CR 406.3, 601.2, 305.1, 603.7, 400.3, 609.4b; Apple of Eden, Isu Relic): "Look at target opponent's hand and exile those cards face down. You may play those cards this
 * turn, and mana of any type can be spent to cast them. Until end of turn, whenever you play a land or cast a spell this way, its owner draws a card. At the beginning of the next end step,
 * return the exiled cards to their owner's hand." Exactly the six steps the template builds.
 */
import type { EffectStep, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const YOU = { ref: 'you' };
const EX = { ref: 'bound', name: 'exiled' };
const DRAW = (role: string) => [{ op: 'draw', who: { ref: 'ownerOf', object: { ref: 'event', role } }, count: 1 }];

export function foldEdhK32(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b, c, d, e, f] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4], list[i + 5]];
  if (a?.op !== 'look' || b?.op !== 'move' || c?.op !== 'effect' || d?.op !== 'delay' || e?.op !== 'delay' || f?.op !== 'delay') return null;
  if ([a, b, c, d, e, f].some((s) => s.guard !== undefined) || !same(a.who, YOU) || a.at.ref !== 'each') return null;
  const owner = (a.at.filter as { owner?: PlayerRef }).owner;
  if (owner === undefined || !same(a.at.filter, { zone: 'hand', owner })) return null;
  if (!same(b.what, { ref: 'each', filter: { zone: 'hand', owner, isCard: true } }) || !same(b.to, { zone: 'exile', faceDown: true }) || b.as !== 'exiled') return null;
  if (!same(c.duration, { d: 'endOfTurn' }) || !same(c.effects, [{ s: 'permit', who: YOU, action: 'play', of: { is: EX }, anyManaType: true }])) return null;
  const when = (ev: unknown) => ({ at: 'event', event: ev });
  if (!same(d.when, when({ ev: 'cast', player: YOU, spell: { sameCardAs: EX } })) || !same(d.do, DRAW('spell')) || !same(d.duration, { d: 'endOfTurn' }) || !same(d.capture, ['exiled'])) return null;
  if (!same(e.when, when({ ev: 'action', verb: 'playLand', actor: YOU, object: { sameCardAs: EX } })) || !same(e.do, DRAW('subject')) || !same(e.duration, { d: 'endOfTurn' }) || !same(e.capture, ['exiled'])) return null;
  if (!same(f.when, { at: 'step', step: 'end', next: true }) || !same(f.do, [{ op: 'move', what: EX, to: { zone: 'hand' } }]) || !same(f.capture, ['exiled']) || f.duration !== undefined) return null;
  const who = K.player(owner, st, 'possessive').text;
  const text = `look at ${who} hand and exile those cards face down. you may play those cards this turn, and mana of any type can be spent to cast them. until end of turn, whenever you play a land or cast a spell this way, its owner draws a card. at the beginning of the next end step, return the exiled cards to their owner's hand`;
  return { clauses: [plain(text, { standalone: true })], consumed: 6 };
}
