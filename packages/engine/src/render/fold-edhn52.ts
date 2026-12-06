/**
 * Commander round edh-n-52 (group E): the fold of the steps its template builds (render/fold.ts#foldAt tries `foldEdhN52`). A fold applies only when every part is exactly what the
 * idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "Destroy all creatures that were blocked by target Wall this turn. They can't be regenerated. For each creature that died this way, put a creature card from the graveyard of the player who
 * controlled that creature the last time it became blocked by that Wall onto the battlefield under its owner's control." (Glyph of Reincarnation; CR 509.1h, 701.8a, 608.2c, 400.7): exactly
 * the two steps of eff.edhn52.destroyBlockedByTarget.noRegen.putFromBlockerGraveyard.
 */
function destroyBlockedThenRevive(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [d, f] = [list[i], list[i + 1]];
  if (d?.op !== 'destroy' || f?.op !== 'forEach' || d.guard !== undefined || f.guard !== undefined || d.as !== 'destroyedThisWay' || d.regeneration !== 'cant') return null;
  if (Object.keys(d).some((k) => !['op', 'what', 'regeneration', 'as'].includes(k)) || !same(d.what && 'filter' in d.what ? Object.keys(d.what.filter ?? {}).sort() : null, ['blockedWithThisTurn', 'types'])) return null;
  const loop = {
    op: 'forEach', over: { ref: 'bound', name: 'destroyedThisWay' }, as: 'died',
    do: [
      { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { types: ['Creature'], isCard: true, zone: 'graveyard', ownerControlledBlockedBy: { creature: { ref: 'bound', name: 'died' }, by: { ref: 'target', id: 't0' } } } }, min: 1, max: 1, as: 'revived' },
      { op: 'move', what: { ref: 'bound', name: 'revived' }, to: { zone: 'battlefield', controller: 'owner' } },
    ],
  };
  if (!same(f, loop)) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes('destroyedThisWay') || JSON.stringify(x).includes('"died"'))) return null;
  const { as: _as, regeneration: _r, ...bare } = d;
  const first = K.steps([bare as EffectStep], st);
  return { clauses: [plain(`${first.replace(/\.$/, '')}. they can't be regenerated. for each creature that died this way, put a creature card from the graveyard of the player who controlled that creature the last time it became blocked by that wall onto the battlefield under its owner's control`, { standalone: true })], consumed: 2 };
}

export function foldEdhN52(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return destroyBlockedThenRevive(list, i, st);
}
