/**
 * edh-e-56 (Commander group E, second batch, group hand-draw): the folds of its templates (parser/templates/zz-cloud/edh-e-56.json), called from render/fold.ts#foldAtPlain and
 * render/steps-flow.ts#mayClause.
 *
 * `damageToAnotherChosen` (CR 120.3, 608.2d; Wicked Guardian): "<source> deals N damage to another <description>" and "you may have <source> deal N damage to another <description>": the
 * controller chooses, as the effect resolves, one object of the description that is not the source (not targeted), then the damage to exactly that object. Only that exact shape: one
 * choice by you of exactly one such object (`other` and one description), then one damage step to exactly the chosen object and nothing else, the chosen object named nowhere later.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { ALT_CLOSE, ALT_OPEN, ALT_SEP } from './text';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

export function damageToAnotherChosen(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'chooseObjects' || a.random !== undefined || a.who.ref !== 'you' || a.min !== 1 || a.max !== 1 || a.from.ref !== 'each' || !('filter' in a.from) || a.guard !== undefined || a.as === undefined) return null;
  if (a.groupLimit !== undefined || a.perPlayer !== undefined || a.startingWith !== undefined || a.eachCardType !== undefined || a.link !== undefined || a.distinct !== undefined || a.unchosen !== undefined || a.eachColorPair !== undefined) return null;
  const f = a.from.filter as { other?: boolean; anyOf?: unknown[] };
  if (typeof f !== 'object' || f === null || Object.keys(f).sort().join() !== 'anyOf,other' || f.other !== true || !Array.isArray(f.anyOf) || f.anyOf.length !== 1) return null;
  if (b?.op !== 'damage' || b.to.ref !== 'bound' || b.to.name !== a.as || b.guard !== undefined || b.as !== undefined || b.also !== undefined || b.divided !== undefined || b.perSource !== undefined) return null;
  if (JSON.stringify(list.slice(i + 2)).includes(`"name":"${a.as}"`)) return null; // the chosen object is named again later: not this fold
  const { to: _to, ...rest } = b;
  const said = K.clause({ ...rest, to: { ref: 'self' } } as EffectStep, st);
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  const np = K.np(f.anyOf[0] as never, st, { det: 'a' }).replace(/^an? /, '');
  const recipients = [` to ${ALT_OPEN}itself${ALT_SEP}himself${ALT_SEP}herself${ALT_SEP}~${ALT_CLOSE}`, ` to ${ALT_OPEN}itself${ALT_SEP}${self}${ALT_CLOSE}`, ` to ${self}`];
  const swap = (text: string | undefined): string | undefined => {
    if (text === undefined) return undefined;
    const r = recipients.find((x) => text.lastIndexOf(x) >= 0);
    if (r === undefined) return undefined;
    const at = text.lastIndexOf(r);
    return `${text.slice(0, at)} to another ${np}${text.slice(at + r.length)}`;
  };
  const sub = swap(said.sub);
  const have = swap(said.have);
  if (sub === undefined) return null;
  return { clauses: [plain(sub, { standalone: true, ...(have !== undefined ? { have } : {}) })], consumed: 2 };
}
