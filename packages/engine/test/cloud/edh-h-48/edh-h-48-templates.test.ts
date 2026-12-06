/**
 * Commander group F, round edh-h-48: the sentence split of parser/lower/join-edhh48.ts and the fold of render/fold-edhh48.ts (no template of its own: the older templates
 * eff.stdmkm.must.attack.or.block and eff.t16.cantattackblock read the two halves). CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const compiled = (text: string) => parseCard(card('Example Shaper', 'Creature — Goblin', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
const HEAD = 'At the beginning of each combat, ';
const ONE = (a: string, b: string) => `${HEAD}${a} and ${b}.`;
const TWO = (a: string, b: string) => `${HEAD}${a}. ${b[0]!.toUpperCase()}${b.slice(1)}.`;
const A = 'up to one target creature attacks or blocks this combat if able';
const B = "up to one target creature can't attack or block this combat";

describe('edh-h-48: the split of "<target> attacks or blocks this combat if able and <target> can\'t attack or block this combat" (CR 508.1d, 509.1c, 506.4)', () => {
  it('is full, with two targets and the two effects until end of combat; it is the JSON of the two-sentence wording', () => {
    const one = compiled(ONE(A, B));
    expect(fullyAutomated(one)).toBe(true);
    const json = JSON.stringify(one.abilities);
    expect(json.split('"kind":"object"').length).toBe(3);
    expect(json).toContain('"mode":"mustIfAble","action":"attack"');
    expect(json).toContain('"mode":"cant","action":"block"');
    const two = compiled(TWO(A, B));
    expect(fullyAutomated(two)).toBe(true);
    expect(jsonKey(one.abilities)).toBe(jsonKey(two.abilities));
  });
  it('another second half, another first half or a different duration is not read', () => {
    expect(fullyAutomated(compiled(ONE(A, "up to one target creature can't attack this combat")))).toBe(false);
    expect(fullyAutomated(compiled(ONE('up to one target creature attacks this combat if able', B)))).toBe(false); // the split is for exactly this first half
    expect(fullyAutomated(compiled(ONE(A, "up to one target creature can't attack or block this turn")))).toBe(false);
    expect(fullyAutomated(compiled(ONE(A, 'up to one target creature blocks this combat if able')))).toBe(false);
  });
});
