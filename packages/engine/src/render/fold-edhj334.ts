/**
 * edh-j-334 folds, called from render/fold.ts#foldAt: exact shapes the existing templates (ch.may with eff.edhz11.dig.exileNOfThem) build.
 *
 * `mayExileOneOfGroup` (CR 701.20e, 406.3, 608.2c-d; Nahiri's Warcrafting): "You may exile one of those cards." after a look at the top cards of a library: an optional
 * choice of exactly one card of the group looked at (no description) and its exile. The card exiled is "the exiled card" for a later instruction ("You may play the exiled card
 * this turn."): the binding is made outside the option, as the exile of a choice made without "may" binds it (render/fold.ts#chooseAndRest).
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { groupPool } from './refs';
import type { RenderState } from './state';
import { bind } from './steps-util';
import { alt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function mayExileOneOfGroup(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'may' || m.guard !== undefined || m.otherwise !== undefined || m.as !== undefined || m.anyOne !== undefined || m.villainous !== undefined || !same(m.who, { ref: 'you' }) || m.do.length !== 2) return null;
  const [a, b] = [m.do[0], m.do[1]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'move' || a.as === undefined || !same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1) return null;
  if (a.random === true || a.guard !== undefined || a.distinct !== undefined || a.groupLimit !== undefined || a.perPlayer !== undefined || a.startingWith !== undefined || a.eachColorPair !== undefined) return null;
  if (b.guard !== undefined || b.as !== undefined || b.until !== undefined || b.link !== undefined || b.remember !== undefined || !same(b.what, { ref: 'bound', name: a.as }) || !same(b.to, { zone: 'exile' })) return null;
  const pool = groupPool(a.from);
  if (pool === null || pool.desc !== null || pool.group.ref !== 'bound') return null;
  const them = K.obj(pool.group, st, 'object');
  if (!them.plural) return null;
  const text = `you may exile ${alt(`one of ${them.text}`, 'one of them', 'one of those cards')}`;
  bind(st, a.as, { nouns: ['card'], plural: false, zone: 'exile', alts: ['the exiled card'] });
  return { clauses: [acting('you', text.replace(/^you /, ''), text, { closesScope: true })], consumed: 1 };
}

export function foldEdhJ334(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayExileOneOfGroup(list, i, st);
}
