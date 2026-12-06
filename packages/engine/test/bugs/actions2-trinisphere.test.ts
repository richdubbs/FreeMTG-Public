/**
 * Trinisphere ("costs three mana to cast") with Phyrexian mana and with the reductions taken after the cost modifiers (emerge, harmonize):
 * the life-or-mana choice of a Phyrexian symbol is announced before the total cost is fixed (CR 601.2b, 601.2f), and the floor applies after
 * every increase and reduction (CR 601.2f; Trinisphere ruling).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, legalActions } from '../../src/index';
import { act, answer, find, life, scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);

describe('Trinisphere with Phyrexian mana', () => {
  it('Gitaxian Probe and Dismember are offered', () => {
    const s = scenario(['Trinisphere', 'Gitaxian Probe', 'Dismember', 'Island', 'Swamp', 'Grizzly Bears'], {
      p1: { hand: ['Gitaxian Probe', 'Dismember'], battlefield: [...L(3, 'Island'), ...L(3, 'Swamp'), 'Trinisphere'] }, p2: { battlefield: ['Grizzly Bears'] } });
    expect(legalActions(s, 'p1').filter((a) => a.kind === 'cast').map((a) => a.label)).toEqual(expect.arrayContaining(['Cast Gitaxian Probe', 'Cast Dismember']));
  }, 30000);

  it('Gitaxian Probe paid with life costs {3} and 2 life; paid with mana {2}{U}', () => {
    const s = scenario(['Trinisphere', 'Gitaxian Probe', 'Island'], { p1: { hand: ['Gitaxian Probe'], battlefield: [...L(3, 'Island'), 'Trinisphere'] } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Gitaxian Probe', 'hand') });
    const d = t.pending as { kind: string; options: { id: string; label: string }[] };
    expect(d.kind).toBe('chooseOption');
    const byLife = d.options.find((o) => /life/.test(o.label))!;
    const byMana = d.options.find((o) => !/life/.test(o.label))!;
    expect(byLife.label).toMatch(/\{3\}/);
    expect(byMana.label).toMatch(/\{2\}\{U\}/);
    let u = answer(t, { kind: 'chooseOption', ids: [byLife.id] });
    while (u.pending?.kind === 'chooseTargets') u = answer(u, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(u.pending).toMatchObject({ kind: 'payCost' });
    expect((u.pending as { costText: string }).costText).toMatch(/\{3\}/);
    u = answer(u, { kind: 'payCost', auto: true });
    expect(life(u, 'p1')).toBe(18);
    expect(u.zones.stack.length).toBe(1);
  }, 30000);

  it('with only two lands the life choice is the only one that can be paid (or none)', () => {
    const s = scenario(['Trinisphere', 'Gitaxian Probe', 'Island'], { p1: { hand: ['Gitaxian Probe'], battlefield: [...L(2, 'Island'), 'Trinisphere'] } });
    expect(legalActions(s, 'p1').some((a) => a.label === 'Cast Gitaxian Probe')).toBe(false);
  }, 30000);
});

describe('Trinisphere after emerge and harmonize', () => {
  it('Distended Mindbender emerging from Kozilek costs {1}{B}{B}', () => {
    const s = scenario(['Trinisphere', 'Distended Mindbender', 'Kozilek, Butcher of Truth', 'Swamp'], {
      p1: { hand: ['Distended Mindbender'], battlefield: ['Kozilek, Butcher of Truth', ...L(3, 'Swamp')] }, p2: { battlefield: ['Trinisphere'] } });
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Distended Mindbender', 'hand'), method: 'emerge' });
    t = answer(t, { kind: 'chooseObjects', ids: [find(s, 'Kozilek, Butcher of Truth', 'battlefield')] });
    expect(t.pending).toMatchObject({ kind: 'payCost', costText: '{1}{B}{B}' });
  }, 30000);

  it('Distended Mindbender emerging from Kozilek with only two Swamps is refused', () => {
    const s = scenario(['Trinisphere', 'Distended Mindbender', 'Kozilek, Butcher of Truth', 'Swamp'], {
      p1: { hand: ['Distended Mindbender'], battlefield: ['Kozilek, Butcher of Truth', ...L(2, 'Swamp')] }, p2: { battlefield: ['Trinisphere'] } });
    const r = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Distended Mindbender', 'hand'), method: 'emerge' });
    expect(r.error).toBeDefined();
  }, 30000);

  it('Wild Ride with harmonize tapping Kozilek costs {2}{R}', () => {
    const s = scenario(['Trinisphere', 'Wild Ride', 'Kozilek, Butcher of Truth', 'Mountain'], {
      p1: { graveyard: ['Wild Ride'], battlefield: ['Kozilek, Butcher of Truth', ...L(3, 'Mountain')] }, p2: { battlefield: ['Trinisphere'] } });
    const cast = legalActions(s, 'p1').find((a) => a.kind === 'cast' && /harmonize/i.test(a.label));
    expect(cast).toBeDefined();
    let t = act(s, (cast as unknown as { action: Parameters<typeof act>[1] }).action ?? { type: 'cast', player: 'p1', card: find(s, 'Wild Ride', 'graveyard'), method: 'harmonize' });
    if (t.pending?.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: [find(s, 'Kozilek, Butcher of Truth', 'battlefield')] });
    while (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Kozilek, Butcher of Truth', 'battlefield') }] });
    expect(t.pending).toMatchObject({ kind: 'payCost', costText: '{2}{R}' });
  }, 30000);
});
