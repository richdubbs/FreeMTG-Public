/**
 * Commander replacement worker, round edh-j-346: the fold of the steps its templates build (render/fold.ts#foldAt tries `foldEdhJ346` after the other slices' own folds). A fold
 * applies only when every part is exactly what the idiom says. (No value is imported from fold.ts: it imports this file.)
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "That player exiles a card at random from their hand." (Elkin Lair; CR 406.1, 608.2d, 701.24a, 400.3): the game picks one card of the player's own hand (nobody chooses) and it is
 * exiled. Exactly the two steps of template eff.edhj346.player.exilesAtRandomFromHand.
 */
function exilesAtRandomFromHand(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'chooseObjects' || a.random !== true || a.guard !== undefined || a.groupLimit !== undefined || a.perPlayer !== undefined || a.startingWith !== undefined || a.link !== undefined || a.distinct !== undefined) return null;
  if (a.min !== 1 || a.max !== 1 || a.as === undefined || a.from.ref !== 'each' || a.who.ref === 'each') return null; // one player's own hand (a group pools the hands, effects/handlers/choose.ts)
  const f = a.from.filter;
  if (f.zone !== 'hand' || !same(f.owner, a.who) || Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined).sort().join() !== 'owner,zone') return null;
  if (b?.op !== 'move' || b.guard !== undefined || b.as !== undefined || b.until !== undefined || b.link !== undefined || !same(b.what, { ref: 'bound', name: a.as }) || !same(b.to, { zone: 'exile' })) return null;
  const you = a.who.ref === 'you';
  const who = K.player(a.who, st, 'subject').text;
  bind(st, a.as, { nouns: ['card'], plural: false });
  return { clauses: [plain(`${who} ${you ? 'exile' : 'exiles'} 1 card at random from ${you ? 'your' : 'their'} hand`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-j-346 (render/fold.ts#foldAt). */
export function foldEdhJ346(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exilesAtRandomFromHand(list, i, st);
}
