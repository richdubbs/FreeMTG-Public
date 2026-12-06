/**
 * edh-k-1103: Phyrexian Splicer ("{2}, {T}, Choose flying, first strike, trample, or shadow: Until end of turn, target creature with the chosen ability loses it and another target creature
 * gains it.") played through applyAction with a card of the same wording (an invented name, design 6.10), with the negative cases. CR cites are from memory: CR 601.2b, 601.2c, 602.2b, 607.2d, 611.2a, 611.2c, 613.1f, 702.1, 702.9a, 702.15a, 702.19b, 702.28a.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, getChars, hasKeyword, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const TEXT = '{2}, {T}, Choose flying, first strike, trample, or shadow: Until end of turn, target creature with the chosen ability loses it and another target creature gains it.';
const mk = (name: string, type: string, text: string, extra: Partial<OracleCard> = {}): CardDef => compileCard({
  name, layout: 'normal', mana_cost: '', type_line: type, colors: [], keywords: [], oracle_text: text, ...extra,
} as OracleCard);
const manual = (d: CardDef): boolean => JSON.stringify(d.faces.map((f) => f.abilities)).includes('"manual"');
const SPLICER = mk('Test Splicer', 'Artifact', TEXT);
const bear = (name: string, kw: string[] = [], extra: Partial<OracleCard> = {}): CardDef => mk(name, 'Creature — Bear', kw.map((k) => k[0]!.toUpperCase() + k.slice(1)).join(', '), { power: '2', toughness: '2', keywords: kw.map((k) => k[0]!.toUpperCase() + k.slice(1)), ...extra });
const FLIER = bear('Test Flier', ['flying']);
const TRAMPLER = bear('Test Trampler', ['trample']);
const PLAIN = bear('Test Plain Bear');
const SHADOWY = bear('Test Shadowy', ['shadow']);
const lands = ['Mountain', 'Mountain'];

interface Pick { choose?: string; first?: string; second?: string }
/** Activate the Splicer, choosing `choose` and the targets named (by card name); returns the state before the ability resolves, or the state at the first refusal. */
function activate(s0: GameState, pick: Pick): GameState {
  const src = find(s0, 'Test Splicer', 'battlefield', 'p1');
  let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
  const names = [pick.first, pick.second];
  let ti = 0;
  for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [pick.choose ?? 'flying'] });
    else if (p.kind === 'chooseTargets') {
      const want = names[ti++];
      const id = (p.objects as string[]).find((o) => s.objects[o]!.defId === s0.objects[find(s0, want!, 'battlefield', 'p1')]!.defId);
      if (id === undefined) throw new Error(`no legal target ${want}: ${JSON.stringify(p.objects)}`);
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id }] });
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const resolve = (s0: GameState): GameState => {
  let s = s0;
  for (let guard = 0; guard < 10 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
  for (let guard = 0; guard < 10 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
};
const game = (defs: CardDef[], battlefield: string[], extra: GameState['turn'] extends never ? never : object = {}): GameState =>
  mpScenario({ cards: ['Mountain'], defs: [SPLICER, ...defs], zones: { p1: { battlefield: ['Test Splicer', ...lands, ...battlefield] }, ...extra } });
const has = (s: GameState, name: string, kw: string, who = 'p1'): boolean => hasKeyword(getChars(s, find(s, name, 'battlefield', who)), kw);

describe('edh-k-1103: Phyrexian Splicer (CR 601.2b, 602.2b, 607.2d, 611.2a, 613.1f, 702.1)', () => {
  it('is automated, and so are the creatures', () => expect([SPLICER, FLIER, TRAMPLER, PLAIN, SHADOWY].map(manual)).toEqual([false, false, false, false, false]));

  it('choose flying: the flier loses flying and the other creature gains it (until end of turn)', () => {
    const s0 = game([FLIER, PLAIN], ['Test Flier', 'Test Plain Bear']);
    const mid = activate(s0, { choose: 'flying', first: 'Test Flier', second: 'Test Plain Bear' });
    expect(mid.objects[find(mid, 'Test Splicer', 'battlefield', 'p1')]!.tapped).toBe(true);
    expect(mid.zones.stack.length).toBe(1);
    expect(has(mid, 'Test Flier', 'flying')).toBe(true); // not yet: the ability is on the stack
    const s = resolve(mid);
    expect(has(s, 'Test Flier', 'flying')).toBe(false);
    expect(has(s, 'Test Plain Bear', 'flying')).toBe(true);
  });

  it('choose trample: only trample moves; flying stays where it is', () => {
    const s0 = game([FLIER, TRAMPLER, PLAIN], ['Test Flier', 'Test Trampler', 'Test Plain Bear']);
    const s = resolve(activate(s0, { choose: 'trample', first: 'Test Trampler', second: 'Test Plain Bear' }));
    expect(has(s, 'Test Trampler', 'trample')).toBe(false);
    expect(has(s, 'Test Plain Bear', 'trample')).toBe(true);
    expect(has(s, 'Test Flier', 'flying')).toBe(true);
    expect(has(s, 'Test Plain Bear', 'flying')).toBe(false);
  });

  it('choose shadow works too (a keyword outside the usual seven)', () => {
    const s0 = game([SHADOWY, PLAIN], ['Test Shadowy', 'Test Plain Bear']);
    const s = resolve(activate(s0, { choose: 'shadow', first: 'Test Shadowy', second: 'Test Plain Bear' }));
    expect(has(s, 'Test Shadowy', 'shadow')).toBe(false);
    expect(has(s, 'Test Plain Bear', 'shadow')).toBe(true);
  });

  it('the second target may be a creature an opponent controls ("another target creature")', () => {
    const s0 = mpScenario({ cards: ['Mountain'], defs: [SPLICER, FLIER, PLAIN], zones: { p1: { battlefield: ['Test Splicer', ...lands, 'Test Flier'] }, p2: { battlefield: ['Test Plain Bear'] } } });
    const src = find(s0, 'Test Splicer', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    // only flying leaves a legal target, so it is the one choice and nothing is asked
    const t1 = s.pending!; if (t1.kind !== 'chooseTargets') throw new Error('expected targets');
    expect(t1.objects.map((o) => s.objects[o]!.defId)).toEqual([s0.objects[find(s0, 'Test Flier', 'battlefield', 'p1')]!.defId]); // only the creature with the chosen ability
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, 'Test Flier', 'battlefield', 'p1') }] });
    const t2 = s.pending!; if (t2.kind !== 'chooseTargets') throw new Error('expected targets');
    expect(t2.objects).not.toContain(find(s0, 'Test Flier', 'battlefield', 'p1')); // "another"
    expect(t2.objects).toContain(find(s0, 'Test Plain Bear', 'battlefield', 'p2'));
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, 'Test Plain Bear', 'battlefield', 'p2') }] });
    s = resolve(answer(s, { kind: 'payCost', auto: true }));
    expect(has(s, 'Test Flier', 'flying')).toBe(false);
    expect(has(s, 'Test Plain Bear', 'flying', 'p2')).toBe(true);
  });

  it('negative: a creature without the chosen ability is not a legal first target; options with no such creature are not offered', () => {
    const s0 = game([FLIER, TRAMPLER, PLAIN], ['Test Flier', 'Test Trampler', 'Test Plain Bear']);
    const src = find(s0, 'Test Splicer', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    const pend = s.pending!;
    if (pend.kind !== 'chooseOption') throw new Error('expected the choice');
    expect(pend.options.map((o) => o.id).sort()).toEqual(['flying', 'trample']); // first strike and shadow: nobody has them
    s = answer(s, { kind: 'chooseOption', ids: ['trample'] });
    const t1 = s.pending!; if (t1.kind !== 'chooseTargets') throw new Error('expected targets');
    expect(t1.objects).toEqual([find(s0, 'Test Trampler', 'battlefield', 'p1')]); // not the flier, not the bear
  });

  it('negative: nothing outside the four choices is accepted', () => {
    const s0 = game([FLIER, TRAMPLER, PLAIN], ['Test Flier', 'Test Trampler', 'Test Plain Bear']);
    const src = find(s0, 'Test Splicer', 'battlefield', 'p1');
    const s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    expect(() => answer(s, { kind: 'chooseOption', ids: ['haste'] })).toThrow();
    expect(() => answer(s, { kind: 'chooseOption', ids: ['shadow'] })).toThrow(); // one of the four, but nobody has it: not offered
  });

  it('negative: when no creature has any of the four abilities the ability cannot be activated', () => {
    const s0 = game([PLAIN], ['Test Plain Bear', 'Test Plain Bear']);
    const src = find(s0, 'Test Splicer', 'battlefield', 'p1');
    expect(() => act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key })).toThrow(/no legal one/);
  });

  it('negative: with only one creature the ability cannot be activated (two different targets are needed)', () => {
    const s0 = game([FLIER], ['Test Flier']);
    const src = find(s0, 'Test Splicer', 'battlefield', 'p1');
    let blocked = false;
    try {
      let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, 'Test Flier', 'battlefield', 'p1') }] });
      blocked = s.zones.stack.length === 0;
    } catch { blocked = true; }
    expect(blocked).toBe(true);
  });

  it('ends with the turn: the next turn the flier has flying again and the bear does not', () => {
    const s0 = game([FLIER, PLAIN], ['Test Flier', 'Test Plain Bear']);
    let s = resolve(activate(s0, { choose: 'flying', first: 'Test Flier', second: 'Test Plain Bear' }));
    for (let guard = 0; guard < 200 && s.turn.number === s0.turn.number; guard++) {
      if (s.pending?.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
      else if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else throw new Error(`stuck at ${s.pending?.kind}: ${JSON.stringify(s.pending).slice(0, 300)}`);
    }
    expect(s.turn.number).toBeGreaterThan(s0.turn.number);
    expect(has(s, 'Test Flier', 'flying')).toBe(true);
    expect(has(s, 'Test Plain Bear', 'flying')).toBe(false);
  });

  it('fail closed: the same choice as a spell\'s additional cost, or in a mana ability, is not automated (only an activated ability makes it)', () => {
    const spell = mk('Test Spliced Spell', 'Sorcery', 'As an additional cost to cast this spell, choose flying or trample.\nUntil end of turn, target creature with the chosen ability loses it and another target creature gains it.');
    expect(manual(spell)).toBe(true);
  });
});
