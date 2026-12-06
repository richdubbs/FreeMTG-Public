/**
 * edh-h-23 (group F, third wave, round edh-h-23): the folds of its templates (parser/templates/zz-cloud/edh-h-23.json), called from render/fold.ts#foldAt. Every fold compares
 * the whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { COLOR_WORD, withArticle } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `nextSourceOfChoiceYouAndCreatures` (CR 609.7a, 615.1, 615.5, 615.8, 119.3; Shadowbane, eff.edhh23.nextSourceOfChoice.youAndCreatures.prevent.colorSource.gainLife): you choose a
 * source as the effect resolves; the next time it would deal damage to you and/or creatures you control (damage it deals at one moment is one time), that damage is prevented, and
 * for damage prevented from a source of the named color you gain that much life. The chosen source is named nowhere else.
 */
function nextSourceOfChoiceYouAndCreatures(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const e = list[i + 1];
  if (c?.op !== 'chooseObjects' || typeof c.as !== 'string' || e?.op !== 'effect' || e.duration === undefined) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":${JSON.stringify(c.as)}`))) return null;
  const then = (e.effects[0] as { body?: { then?: { cond?: { filter?: { colors?: string[] } } }[] } } | undefined)?.body?.then?.[0];
  const cs = then?.cond?.filter?.colors;
  if (!Array.isArray(cs) || cs.length !== 1 || COLOR_WORD[cs[0]!] === undefined) return null;
  if (!same([c, e], [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { zone: ['battlefield', 'stack', 'command'] } }, min: 1, max: 1, damageSource: true, as: c.as },
    { op: 'effect', duration: e.duration, effects: [{ s: 'replace', replaces: { ev: 'damage', source: { is: { ref: 'bound', name: c.as } }, recipient: { player: 'you', object: { types: ['Creature'], controller: 'you' } } },
      body: { b: 'prevent', amount: 'all', then: [{ op: 'if', cond: { cond: 'matches', object: { ref: 'event', role: 'source' }, filter: { colors: [cs[0]] } }, then: [{ op: 'gainLife', who: { ref: 'you' }, amount: { q: 'preventedAmount' } }] }] },
      shield: { uses: 1 } }] },
  ])) return null;
  const dur = K.dur(e.duration, st);
  return { clauses: [plain(`the next time a source of your choice would deal damage to you and/or creatures you control${dur ? ` ${dur}` : ''}, prevent that damage. if damage from ${withArticle(COLOR_WORD[cs[0]!]!)} source is prevented this way, you gain that much life`, { standalone: true })], consumed: 2 };
}

/**
 * `counterOrOneOfThree` (CR 608.2d, 122.1, 611.2a, 613.1f; Flowstone Sculpture, Nature's Blessing; eff.edhh23.counterOnSelf.orSelfGains.oneOfThree,
 * eff.edhh23.counterOnTarget.orThatCreatureGains.oneOfThree): as the ability resolves its controller chooses one of four things for one object: a +1/+1 counter on it, or one of three
 * keyword abilities, which it keeps (no duration). The object is the source itself or the one target, named again as "that creature".
 */
function counterOrOneOfThree(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 5);
  const c = steps[0];
  if (steps.length !== 5 || c?.op !== 'chooseValue' || c.link !== 'counterOrKeyword' || !Array.isArray(c.options) || c.options.length !== 4) return null;
  const put = steps[1] as { then?: { on?: { ref?: string; id?: string } }[] } | undefined;
  const o = put?.then?.[0]?.on;
  if (o === undefined || (o.ref !== 'self' && o.ref !== 'target')) return null;
  const words = c.options.slice(1) as string[];
  const kws = steps.slice(2).map((x) => ((x as { then?: { effects?: { mods?: { add?: { kind?: string; keyword?: string }[] }[] }[] }[] }).then?.[0]?.effects?.[0]?.mods?.[0]?.add?.[0]));
  if (kws.some((k, n) => k === undefined || k.kind !== 'keyword' || typeof k.keyword !== 'string' || typeof words[n] !== 'string') || new Set(words).size !== 3) return null;
  const chosen = (v: string): object => ({ cond: 'chosen', link: 'counterOrKeyword', equals: v });
  if (!same(steps, [
    { op: 'chooseValue', who: { ref: 'you' }, what: 'option', as: 'counterOrKeyword', link: 'counterOrKeyword', options: ['+1/+1 counter', ...words] },
    { op: 'if', cond: chosen('+1/+1 counter'), then: [{ op: 'putCounters', on: o, kind: '+1/+1', count: 1 }] },
    ...kws.map((k, n) => ({ op: 'if', cond: chosen(words[n]!), then: [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: o, mods: [{ layer: 6, add: [k] }] }] }] })),
  ])) return null;
  if (o.ref === 'target') {
    const spec = o.id === undefined ? undefined : st.specs.get(o.id);
    if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || JSON.stringify(spec.filter?.types ?? []) !== '["Creature"]' || (spec.filter?.zone !== undefined && JSON.stringify(spec.filter.zone) !== '"battlefield"')) return null; // "that creature" names one creature target only
  }
  const first = K.obj(o as never, st, 'object').text;
  const again = o.ref === 'self' ? K.obj(o as never, st, 'subject').text : 'that creature';
  return { clauses: [plain(`put a +1/+1 counter on ${first} or ${again} gains ${words[0]}, ${words[1]}, or ${words[2]}`, { standalone: true })], consumed: 5 };
}

export function foldEdhH23(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return nextSourceOfChoiceYouAndCreatures(list, i, st) ?? counterOrOneOfThree(list, i, st);
}
