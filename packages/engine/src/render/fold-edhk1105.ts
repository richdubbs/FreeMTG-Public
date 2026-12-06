/**
 * Round edh-k-1105 (Commander group E, worker for Spellweaver Volute): the folds of the steps its templates build (parser/templates/zz-cloud/edh-k-1105.json), called from
 * render/fold.ts#foldAt. A fold applies only when every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 *
 * `copyEnchantedCastFree` (CR 707.12, 303.4a, 118.9; Spellweaver Volute): "Copy the enchanted instant card. You may cast the copy without paying its mana cost." One step: the optional free
 * cast of a copy of the card in a graveyard the Aura is attached to (`attachedToSource`), named `copyCast` for the "If you do" that follows.
 *
 * `ifYouDoExileEnchantedAttachToAnother` (CR 303.4a, 303.4f, 701.3a, 701.13a; Spellweaver Volute): "If you do, exile the enchanted card and attach ~ to another instant card in a graveyard."
 * Exactly the three steps that template builds, inside the `if` on `copyCast`.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const COPY_AS = 'copyCast';

/** The card type of a filter that is exactly "<type> card" of a graveyard, plus the extra keys given. */
function typeOf(filter: unknown, extra: Record<string, unknown>): string | null {
  const f = canon(filter) as Record<string, unknown> | null;
  if (f === null || typeof f !== 'object' || !Array.isArray(f['types']) || f['types'].length !== 1 || typeof f['types'][0] !== 'string') return null;
  return same(f, { types: f['types'], isCard: true, zone: 'graveyard', ...extra }) ? (f['types'][0] as string).toLowerCase() : null;
}

function copyEnchantedCastFree(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'cast' || s.what.ref !== 'each') return null;
  const type = typeOf(s.what.filter, { attachedToSource: true });
  if (type === null || !same({ ...s, what: undefined }, { op: 'cast', who: { ref: 'you' }, copyIn: 'exile', optional: true, free: true, as: COPY_AS })) return null;
  return { clauses: [plain(`copy the enchanted ${type} card`, { standalone: true }), plain('you may cast the copy without paying its mana cost', { standalone: true })], consumed: 1 };
}

function ifYouDoExileEnchantedAttachToAnother(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.else !== undefined || !same(s.cond, { cond: 'did', step: COPY_AS }) || s.then.length !== 3) return null;
  if (!same(Object.keys(s).sort(), ['cond', 'op', 'then'])) return null;
  const [mv, ch, at] = s.then;
  if (!same(mv, { op: 'move', what: { ref: 'attachedTo' }, to: { zone: 'exile' } })) return null;
  if (ch?.op !== 'chooseObjects' || ch.from.ref !== 'each') return null;
  const type = typeOf(ch.from.filter, {});
  if (type === null || !same({ ...ch, from: undefined }, { op: 'chooseObjects', who: { ref: 'you' }, min: 1, max: 1, as: 'newHost' })) return null;
  if (!same(at, { op: 'attach', what: { ref: 'self' }, to: { ref: 'bound', name: 'newHost' } })) return null;
  return { clauses: [plain(`if you do, exile the enchanted card and attach ~ to another ${type} card in a graveyard`, { standalone: true })], consumed: 1 };
}

export function foldEdhK1105(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return copyEnchantedCastFree(list, i) ?? ifYouDoExileEnchantedAttachToAnother(list, i);
}
