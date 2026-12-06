/**
 * edh-j-360: the fold of its template (parser/templates/zz-cloud/edh-j-360.json, eff.edhj360.put.chosen.split.rest.bottomRandom), called from render/fold.ts#foldAt. A new fold-*.ts never
 * imports a value from render/fold.ts.
 *
 * `putChosenSplit` (CR 608.2c, 401.4, 110.2a): "Put all A cards chosen this way onto the battlefield, then put all B cards chosen this way onto the battlefield tapped, then put the rest on
 * the bottom of your library in a random order.": a choice and three moves, the first two of the cards a `chooseObjects` step bound (each by its own filter, `which`), the third of the rest of the group
 * the choice was made from. Only that exact shape of four steps.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const onlyKeys = (s: object, keys: string[]): boolean => Object.keys(s).every((k) => keys.includes(k) || (s as Record<string, unknown>)[k] === undefined);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A kind of card: `types` / `notTypes` alone, directly or as the one member of an `anyOf` (what the Filter hole builds for "nonland" and "land"). */
function simpleKind(w: unknown): boolean {
  const f = w as { anyOf?: unknown[] } & Record<string, unknown>;
  if (f.anyOf !== undefined) return onlyKeys(f, ['anyOf']) && f.anyOf.length === 1 && simpleKind(f.anyOf[0]);
  return Object.keys(f).length > 0 && onlyKeys(f, ['types', 'notTypes']);
}

function putChosenSplit(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [ch, a, b, c] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (ch?.op !== 'chooseObjects' || ch.guard !== undefined || ch.min !== 0 || ch.max !== 'any' || ch.as === undefined) return null;
  if (a?.op !== 'move' || b?.op !== 'move' || c?.op !== 'move') return null;
  for (const m of [a, b]) {
    if (m.guard !== undefined || m.what.ref !== 'bound' || !onlyKeys(m, ['op', 'what', 'to']) || !onlyKeys(m.what, ['ref', 'name', 'which']) || m.what.which === undefined || !simpleKind(m.what.which)) return null;
    if (!onlyKeys(m.to, ['zone', 'controller', 'tapped']) || m.to.zone !== 'battlefield' || !same(m.to.controller, { ref: 'you' })) return null;
  }
  if (a.what.ref !== 'bound' || b.what.ref !== 'bound' || a.what.name !== b.what.name || a.what.name !== ch.as || a.to.tapped === true || b.to.tapped !== true) return null;
  if (c.guard !== undefined || !onlyKeys(c, ['op', 'what', 'to']) || !same(c.to, { zone: 'library', position: 'bottom', order: 'random' })) return null;
  if (c.what.ref !== 'each' || !same(c.what.filter.not, { is: { ref: 'bound', name: a.what.name } }) || c.what.filter.zone !== 'library') return null;
  // the rest is the group the choice was made from, and the two kinds between them cover every kind the choice allowed (nothing chosen is left where it was)
  if (ch.from.ref !== 'each' || !same(c.what.filter.is, ch.from.filter.is)) return null;
  const chosenTypes = new Set(ch.from.filter.anyOf?.length === 1 ? (ch.from.filter.anyOf[0]!.types ?? []) : ['?']);
  const kind = (w: { anyOf?: { types?: string[]; notTypes?: string[] }[] }): { types?: string[]; notTypes?: string[] } => w.anyOf?.[0] ?? (w as { types?: string[]; notTypes?: string[] });
  const [ka, kb] = [kind(a.what.which as never), kind(b.what.which as never)];
  const covers = [...chosenTypes].every((t) => (ka.types ?? []).includes(t) || (kb.types ?? []).includes(t) || (ka.notTypes !== undefined && !ka.notTypes.includes(t)) || (kb.notTypes !== undefined && !kb.notTypes.includes(t)));
  if (!covers) return null;
  const np = (w: unknown): string => K.np({ ...(w as object), zone: 'library' } as never, st, { det: 'none', plural: true, noZone: true });
  const text = `put all ${np(a.what.which)} chosen this way onto the battlefield, then put all ${np(b.what.which)} chosen this way onto the battlefield tapped, then put the rest on the bottom of your library in a random order`;
  if (list.slice(i + 4).some((x) => JSON.stringify(x).includes(`"${ch.as}"`))) return null;
  return { clauses: [K.clause(ch, st), plain(text, { standalone: true })], consumed: 4 };
}

export function foldEdhJ360(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putChosenSplit(list, i, st);
}
