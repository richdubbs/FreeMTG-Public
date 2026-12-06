/**
 * edh-j-387: the folds of its templates (parser/templates/zz-cloud/edh-j-387.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `revealUntilPutBfAttachRestBottom` (CR 701.20a, 701.3a, 303.4f, 401.4; Shifting Shadow; eff.edhj387.revealUntil.putBf.attachGrantor.restBottomRandom): "Reveal cards from the top of your
 * library until you reveal a creature card. Put that card onto the battlefield and attach <this card> to it, then put all other cards revealed this way on the bottom of your library in a
 * random order.": your reveal until one card of a description, that card onto the battlefield under your control, the object (the card itself, or the card that grants the ability) attached
 * to it, and every other revealed card still in the library to the bottom in a random order. Only that exact body, with nothing after it reading the reveal.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const bare = (s: EffectStep): boolean => (s as { guard?: unknown; as?: unknown; until?: unknown; link?: unknown; remember?: unknown }).guard === undefined && (s as { as?: unknown }).as === undefined && (s as { until?: unknown }).until === undefined && (s as { link?: unknown }).link === undefined && (s as { remember?: unknown }).remember === undefined;

function revealUntilPutBfAttachRestBottom(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, m, a, b] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (r?.op !== 'revealUntil' || m?.op !== 'move' || a?.op !== 'attach' || b?.op !== 'move') return null;
  if (r.guard !== undefined || r.count !== undefined || !same(r.who, { ref: 'you' }) || r.as === undefined || r.revealed === undefined) return null;
  if (!bare(m) || !same(m.what, { ref: 'bound', name: r.as }) || !same(m.to, { zone: 'battlefield', controller: { ref: 'you' } })) return null;
  if (!bare(a) || a.guard !== undefined || !same(a.to, { ref: 'bound', name: r.as }) || (!same(a.what, { ref: 'self' }) && !same(a.what, { ref: 'grantor' }))) return null;
  if (!bare(b) || !same(b.to, { zone: 'library', position: 'bottom', order: 'random' }) || b.what.ref !== 'each') return null;
  if (!same(b.what.filter, { is: { ref: 'bound', name: r.revealed }, not: { is: { ref: 'bound', name: r.as } }, zone: 'library' })) return null;
  if (list.slice(i + 4).some((x) => JSON.stringify(x).includes(`"name":"${r.as}"`) || JSON.stringify(x).includes(`"name":"${r.revealed}"`))) return null;
  const reveal = K.clause(r, st).imp;
  const self = same(a.what, { ref: 'self' }) ? '~' : '¤';
  return { clauses: [plain(`${reveal}. put that card onto the battlefield and attach ${self} to it, then put all other cards revealed this way on the bottom of your library in a random order`, { standalone: true })], consumed: 4 };
}

/** The folds of edh-j-387 (render/fold.ts#foldAt). */
export function foldEdhJ387(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealUntilPutBfAttachRestBottom(list, i, st);
}
