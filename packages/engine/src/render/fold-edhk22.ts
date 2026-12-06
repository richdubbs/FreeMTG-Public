/**
 * edhk22 (Commander group E, part K=2): the fold of its template eff.edhk22.copyEachExiled.mayCastFree (parser/templates/zz-cloud/edh-k-22.json), called from render/fold.ts#foldAt.
 *
 * `copyEachExiledMayCastFree` (CR 707.12, 601.2, 118.9, 607.2a; Eye of the Storm): "Then that player copies each instant or sorcery card exiled with this enchantment. For each copy, the
 * player may cast the copy without paying its mana cost." One `cast` step of the player of the event: a copy of each card of the description the source's linked exile holds (`copyIn`
 * exile), each cast free if that player chooses. Exactly the one step the template builds.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function foldEdhK22(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'cast' || a.guard !== undefined || a.as !== undefined || a.copyIn !== 'exile' || a.optional !== true || a.free !== true || !same(a.who, { ref: 'event', role: 'player' })) return null;
  if (a.what.ref !== 'each') return null;
  const f = a.what.filter;
  if (f.zone !== 'exile' || !same(f.is, { ref: 'linked', link: 'exiled' }) || f.isCard !== true || (f.types?.length ?? 0) === 0 || Object.keys(f).some((k) => !['zone', 'is', 'isCard', 'types'].includes(k))) return null;
  const kind = `${f.types!.map((t) => t.toLowerCase()).join(' or ')} card`; // (card types only: "instant or sorcery card")
  const text = `then that player copies each ${kind} exiled with ${K.obj({ ref: 'self' }, st, 'object').text}. for each copy, the player may cast the copy without paying its mana cost`;
  return { clauses: [plain(text, { standalone: true })], consumed: 1 };
}
