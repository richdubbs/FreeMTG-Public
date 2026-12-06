/**
 * The largest X offered reads cost reductions that depend on what the spell targets (CR 601.2b, 601.2f): X is announced before the targets, and an X that some
 * legal target makes payable is a legal announcement.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type OracleCard } from '../../src/index';
import { chooseAction } from '../../../ai/src/index';
import { battlefieldNames, find, scenario } from '../m3/scenario';

const xMax = (s: ReturnType<typeof scenario>, player: 'p1' | 'p2' = 'p1'): number => {
  const d: any = applyAction(s, { type: 'cast', player, card: find(s, 'Fireball', 'hand', player) }).state.pending;
  expect(d.kind).toBe('chooseNumber');
  return d.max;
};

describe('the largest X with a reduction that reads the targets', () => {
  it('Fireball with Killian, Ink Duelist ("spells you cast that target a creature cost {2} less"): X up to 7 with six Mountains', () => {
    const s = scenario(['Fireball', 'Mountain', 'Killian, Ink Duelist'], { p1: { hand: ['Fireball'], battlefield: [...Array(6).fill('Mountain'), 'Killian, Ink Duelist'] } });
    expect(xMax(s)).toBe(7);
  });
  it('Fireball with Elderwood Scion ("spells you cast that target ~ cost {2} less")', () => {
    const s = scenario(['Fireball', 'Mountain', 'Elderwood Scion'], { p1: { hand: ['Fireball'], battlefield: [...Array(6).fill('Mountain'), 'Elderwood Scion'] } });
    expect(xMax(s)).toBe(7);
  });
  it("Fireball with the opponent's Spellwild Ouphe (\"spells that target ~ cost {2} less\")", () => {
    const s = scenario(['Fireball', 'Mountain', 'Spellwild Ouphe'], { p1: { hand: ['Fireball'], battlefield: Array(6).fill('Mountain') }, p2: { battlefield: ['Spellwild Ouphe'] } });
    expect(xMax(s)).toBe(7);
  });
  it('X 7 at the creature is then paid with the six Mountains', () => {
    let s = scenario(['Fireball', 'Mountain', 'Killian, Ink Duelist', 'Grizzly Bears'], { p1: { hand: ['Fireball'], battlefield: [...Array(6).fill('Mountain'), 'Killian, Ink Duelist'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand', 'p1') }).state;
    s = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseNumber', n: 7 } }).state;
    let d: any = s.pending!;
    if (d.kind === 'chooseNumber') { s = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n: 1 } }).state; d = s.pending!; }
    expect(d.kind).toBe('chooseTargets');
    s = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] } }).state;
    d = s.pending!;
    if (d.kind === 'payCost') { expect(d.costText).toBe('{5}{R}'); s = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'payCost', auto: true } }).state; }
    expect(s.zones.stack.length).toBe(1);
  });
  it('without such a reduction the cap is unchanged: X up to 5', () => {
    const s = scenario(['Fireball', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Fireball'], battlefield: Array(6).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
    expect(xMax(s)).toBe(5);
  });
  it('a reduction for a player target ("spells you cast that target enchanted player cost {1} less"): X up to 6 at Bob', () => {
    const CURSE = compileCard({ name: 'Test Curse', layout: 'normal', mana_cost: '{0}', type_line: 'Enchantment — Aura Curse', oracle_text: 'Enchant player\nSpells you cast that target enchanted player cost {1} less to cast.', colors: [] } as OracleCard);
    let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: [...Array(6).fill('Mountain'), 'Test Curse'] }, defs: [CURSE] });
    const on = s.zones.battlefield.find((i) => s.defs[s.objects[i]!.defId]?.name === 'Test Curse');
    const id = on ?? find(s, 'Test Curse', 'graveyard', 'p1');
    s = { ...s, objects: { ...s.objects, [id]: { ...s.objects[id]!, zone: 'battlefield', attachedTo: 'p2' } },
      zones: { ...s.zones, battlefield: on ? s.zones.battlefield : [...s.zones.battlefield, id], graveyard: { ...s.zones.graveyard, p1: (s.zones.graveyard.p1 ?? []).filter((i) => i !== id) } } } as typeof s;
    expect(xMax(s)).toBe(6);
  });
  it('the computer with Killian: an X it can pay only at a creature is aimed at a creature, not cancelled', () => {
    let s = scenario(['Fireball', 'Mountain', 'Killian, Ink Duelist', 'Grizzly Bears'], { p1: { hand: ['Fireball'], battlefield: [...Array(6).fill('Mountain'), 'Killian, Ink Duelist'] }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let n = 0; n < 60 && s.turn.number === 1 && s.pending; n++) {
      const d = s.pending; const v = viewFor(s, d.player);
      s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k' + n) : { type: 'pass', player: d.player }).state;
      if (s.log.some((l) => /casts Fireball/.test(l.text))) break;
    }
    expect(s.log.some((l) => /Alice casts Fireball/.test(l.text))).toBe(true);
  });
  it('a large board with Killian and restricted mana stays fast', () => {
    const s = scenario(['Fireball', 'Mountain', 'Killian, Ink Duelist', 'Grizzly Bears', 'Plaza of Heroes'], { p1: { hand: ['Fireball'], battlefield: [...Array(15).fill('Mountain'), 'Plaza of Heroes', 'Killian, Ink Duelist'] }, p2: { battlefield: Array(150).fill('Grizzly Bears') } });
    const t = Date.now();
    expect(xMax(s)).toBe(17);
    expect(Date.now() - t).toBeLessThan(8000);
  }, 60000);
});
