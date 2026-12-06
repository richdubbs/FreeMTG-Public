/**
 * edh-f-45 (parser/lower/ability.ts#buildProgram; Lightning Coils; CR 122.1, 603.4, 608.2c): "..., if ~ has five or more charge counters on it, remove all of them from it and
 * ...": "them" are the counters the trigger's intervening "if" counts on the object itself. The template eff.edhf45.removeAllOfThem.fromIt writes the placeholder kind
 * `of-the-condition`; here it becomes the kind that condition names. With any other condition the placeholder stays and the render gate refuses the sentence (manual).
 */
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The kind of counter an intervening "if ~ has N or more K counters on it" counts, else undefined. */
export function countersOfCondition(condition: unknown): string | undefined {
  if (!isRec(condition) || condition['cond'] !== 'matches' || Object.keys(condition).length !== 3 || JSON.stringify(condition['object']) !== '{"ref":"self"}' || !isRec(condition['filter'])) return undefined;
  const f = condition['filter'];
  const c = f['counters'];
  if (Object.keys(f).length !== 1 || !isRec(c) || typeof c['kind'] !== 'string' || !isRec(c['cmp']) || c['cmp']['op'] !== '>=' || typeof c['cmp']['value'] !== 'number' || c['cmp']['value'] < 1) return undefined;
  return c['kind'];
}

export function removeAllOfThemEdhF45(steps: unknown, condition: unknown): void {
  const kind = countersOfCondition(condition);
  const visit = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(visit); return; }
    if (!isRec(v)) return;
    if (v['op'] === 'removeCounters' && v['kind'] === 'of-the-condition' && kind !== undefined) v['kind'] = kind;
    Object.values(v).forEach(visit);
  };
  visit(steps);
}
