/**
 * edh-j-666 (CR 603.4, 608.2c; Done for the Day): "if you control all three" after an intervening "if you control an A, a B, or a C". The Cond hole reads the phrase as a marker
 * (parser/holes/edhj666.ts): `all` of N conditions that are never true. When the ability's intervening "if" is an `any` of exactly N conditions, the marker becomes `all` of those
 * same N conditions; otherwise it stays, the unit never renders as printed and so stays out of the automated cards.
 */
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const NEVER = JSON.stringify({ cond: 'any', of: [] });

export function allOfInterveningEdhJ666(steps: unknown, condition: unknown): void {
  const iv = isRec(condition) && condition['cond'] === 'any' && Array.isArray(condition['of']) ? condition['of'] : undefined;
  const visit = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(visit); return; }
    if (!isRec(v)) return;
    const of = v['cond'] === 'all' && Array.isArray(v['of']) ? v['of'] : undefined;
    if (of !== undefined && of.length >= 3 && of.every((x) => JSON.stringify(x) === NEVER) && iv !== undefined && iv.length === of.length && iv.every((x) => isRec(x) && x['cond'] === 'exists')) {
      v['of'] = JSON.parse(JSON.stringify(iv));
      return;
    }
    Object.values(v).forEach(visit);
  };
  visit(steps);
}
