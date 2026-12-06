/**
 * The targeting part shared by shroud, hexproof and protection (CR 115.1). Milestone 4 decided all three in one predicate (`rules/protection.ts#canBeTargeted`);
 * each keyword's hook now asks that SAME predicate about the target as though it had only that keyword, so each keyword answers (and cites) its own rule and the
 * rules code stays single. The keywords function on the battlefield only (CR 113.6, 702.16a); players have none yet.
 */
import { charsOfObject, type Chars } from '../../rules/characteristics';
import { deny, waivable } from '../../rules/denial';
import type { Denial } from '../../rules/denial';
import type { GameLike } from '../../rules/hookpoints';
import { canBeTargeted, qualityText } from '../../rules/protection';
import type { ObjectId, PlayerId } from '../../types/ids';
import { COLOR_NAMES, type Color } from '../../types/mana';
import { charsOfId, nm, objectOf } from './common';

/** `source` is the spell or the permanent with the ability; an object that has left the game is read from last known information (null: unknown). */
export function sourceChars(g: GameLike, source: ObjectId | null): Chars | null {
  if (source === null) return null;
  const src = g.s.objects[source] ?? g.s.lki[source]?.object;
  if (!src) return null;
  const c = charsOfObject(g.s, src);
  // edh-top-9 (CR 113.1, 702.11d; Volatile Stormdrake): "hexproof from activated and triggered abilities": the source acts as an ability when one of its abilities is on the stack
  // (the one being announced or resolving, as statics/rule-match.ts#sourceView reads it); a spell on the stack (or its copy, which a storm trigger's new targets are chosen for) is a spell (CR 707.10), or when it is a permanent with no spell of its own on the stack
  const abilityOnStack = c.isSpell !== true && g.s.zones.stack.some((id) => { const x = g.s.objects[id]; return x?.kind === 'ability' && x.stack?.sourceId === source; });
  const asAbility = abilityOnStack || (src.zone === 'battlefield' && c.isSpell !== true);
  return asAbility ? { ...c, isAbility: true } : c;
}

/** CR 702.16a-b, 702.11d: "it has protection from red" / "it has hexproof from black": the specific protection or hexproof that stops this target. */
function keywordWhy(keyword: 'protection' | 'hexproof', tc: Chars, owner: PlayerId, src: Chars | null, controller: PlayerId): string | undefined {
  const k = tc.keywords.find((x) => x.keyword === keyword && !canBeTargeted({ ...tc, keywords: [x] }, owner, src, controller));
  if (!k) return undefined;
  // a color chosen as it was gained ("protection from the chosen color", Brave the Elements) is named by the color it became (CR 105.1)
  const color = typeof k.quality === 'string' ? /^color:([WUBRG])$/.exec(k.quality)?.[1] : undefined;
  if (color !== undefined) return `it has ${keyword} from ${COLOR_NAMES[color as Color]}`;
  const words = k.text.trim().replace(/\.$/, '');
  const prefix = new RegExp(`^${keyword} from `, 'i');
  if (words && prefix.test(words)) return `it has ${words.charAt(0).toLowerCase()}${words.slice(1)}`;
  if (typeof k.quality === 'string' && k.quality !== '' && k.quality !== 'ownColors') return `it has ${keyword} from ${qualityText(k.quality)}`;
  if (k.quality === 'ownColors') return `it has ${keyword} from each of its colors`;
  return undefined;
}

export function targetingDenial(g: GameLike, target: ObjectId | PlayerId, source: ObjectId | null, controller: PlayerId, keyword: string, why: string, ...rules: string[]): Denial | null {
  const t = objectOf(g, target);
  if (t === undefined || t.zone !== 'battlefield') return null;
  const tc = charsOfId(g, target);
  if (tc === null) return null;
  const only: Chars = { ...tc, keywords: tc.keywords.filter((k) => k.keyword === keyword) };
  if (only.keywords.length === 0 || canBeTargeted(only, t.controller, sourceChars(g, source), controller)) return null;
  const specific = keyword === 'protection' || keyword === 'hexproof' ? keywordWhy(keyword, tc, t.controller, sourceChars(g, source), controller) : undefined;
  const d = deny(`${nm(tc)} can't be the target of that spell or ability (${specific ?? why}).`, 'CR 115.1', ...rules);
  if (keyword === 'shroud') return waivable(d, 'targetAsThoughNoShroud'); // edh-b-27 (CR 702.18a; Autumn Willow): "as though it didn't have shroud" waives it (statics/hooks.ts#permits)
  return keyword === 'hexproof' ? waivable(d, 'targetAsThoughNoHexproof') : d; // std-rx32 (CR 702.11b): "as though it didn't have hexproof" waives it (statics/hooks.ts#permits)
}
