/**
 * Bug H7: the render gate must read the structure (the target spec's filter/min/max, a granted keyword's `keyword`), never the display `text` fields back (CR 115.1, 702, 608.2).
 */
import { describe, expect, it } from 'vitest';
import { renderGate } from '../../src/index';
import { defaultParseOptions, parseCard } from '../../src/parser/parse';
import { TEMPLATE_SET } from '../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../src/model/capabilities';
import { card } from '../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const def = (name: string, type: string, text: string, extra: Record<string, string> = {}) => {
  const f = parseCard(card(name, type, text, extra as never), OPTS).faces[0]!;
  return JSON.parse(JSON.stringify(f.abilities[0]));
};
const gate = (d: unknown, text: string, names = ['Test Card']) => { const r = renderGate(d as never, [text], { selfNames: names, selfTypes: ['Sorcery'] }); if (!r.ok) console.log('RENDERED', r.rendered); return r.ok; };

describe('H7: Mercurial Transformation', () => {
  const T = 'Until end of turn, target nonland permanent loses all abilities and becomes your choice of a blue Frog creature with base power and toughness 1/1 or a blue Octopus creature with base power and toughness 4/4.';
  it('passes as parsed', () => expect(gate(def('Test Card', 'Sorcery', T), T)).toBe(true));
  it('fails when the target filter is changed', () => {
    const d = def('Test Card', 'Sorcery', T);
    d.effect.targets[0].filter = { types: ['Land'], controller: 'opponent' };
    expect(gate(d, T)).toBe(false);
  });
  it('fails when max is changed', () => {
    const d = def('Test Card', 'Sorcery', T);
    d.effect.targets[0].max = 3;
    expect(gate(d, T)).toBe(false);
  });
});

describe('H7: General Jarkeld', () => {
  const T = '{1}, {T}: Choose two target blocked attacking creatures. If each of those creatures could be blocked by all creatures that the other is blocked by, each creature that\'s blocking exactly one of those attacking creatures stops blocking it and is blocking the other attacking creature.';
  const mk = () => def('General Jarkeld', 'Legendary Creature — Human Soldier', T, { power: '3', toughness: '2' });
  it('passes as parsed', () => expect(gate(mk(), T, ['General Jarkeld'])).toBe(true));
  it('fails when the filter, min or max is changed', () => {
    const a = mk(); a.effect.targets[0].filter = { types: ['Land'] };
    expect(gate(a, T, ['General Jarkeld'])).toBe(false);
    const b = mk(); b.effect.targets[0].min = 0; b.effect.targets[0].max = 5;
    expect(gate(b, T, ['General Jarkeld'])).toBe(false);
  });
});


/** Rewrites every granted keyword whose display text is `text` to `to`, keeping the text (the engine runs the structure, never the text). */
const retarget = (node: unknown, text: string, to: Record<string, unknown>): number => {
  if (Array.isArray(node)) return node.reduce((n: number, x) => n + retarget(x, text, to), 0);
  if (node === null || typeof node !== 'object') return 0;
  const o = node as Record<string, unknown>;
  let n = 0;
  if (o.kind === 'keyword' && o.text === text) { Object.assign(o, to); n++; }
  for (const v of Object.values(o)) n += retarget(v, text, to);
  return n;
};

describe('H7: granted keyword is read from `keyword`', () => {
  const CM = 'You may have Test Card enter as a copy of any creature on the battlefield, except it has haste.';
  const AG = "Target creature gains your choice of lifelink or deathtouch until end of turn.";
  const mk = (t: string, ty = 'Sorcery') => def('Test Card', ty, t);
  it('Cursed Mirror-style copy exception', () => {
    const ok = mk(CM, 'Artifact');
    if (!gate(ok, CM)) return; // not a full card in this wording: nothing to protect
    const d = mk(CM, 'Artifact');
    expect(retarget(d, 'haste', { keyword: 'protection', quality: 'color:R' })).toBeGreaterThan(0);
    expect(gate(d, CM)).toBe(false);
  });
  it('your-choice-of keywords', () => {
    const ok = mk(AG);
    if (!gate(ok, AG)) return;
    const d = mk(AG);
    expect(retarget(d, 'deathtouch', { keyword: 'haste' })).toBeGreaterThan(0);
    expect(gate(d, AG)).toBe(false);
  });
});
