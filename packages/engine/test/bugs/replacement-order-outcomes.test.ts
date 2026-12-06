/**
 * The CR 616.1 order question as the affected player reads it: two effects that change the event's number in different ways (Doubling Season and Hardened
 * Scales) say what each order gives; effects whose order does not change the number keep their labels; a "prevent the next N damage" shield says how much
 * of it is left.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const D = [
  card('Doubling Season', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.'),
  card('Hardened Scales', 'Enchantment', 'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.'),
  card('Anointed Procession', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'),
  card('Parallel Lives', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'),
  card('Rest in Peace', 'Enchantment', 'When Rest in Peace enters, exile all graveyards.\nIf a card or token would be put into a graveyard from anywhere, exile it instead.'),
  card('Leyline of the Void', 'Enchantment', "If a card would be put into an opponent's graveyard from anywhere, exile it instead."),
  card('Laboratory Maniac', 'Creature — Human Wizard', 'If you would draw a card while your library has no cards in it, you win the game instead.', ['2', '2']),
  card("Alhammarret's Archive", 'Legendary Artifact', 'If you would gain life, you gain twice that much life instead.\nIf you would draw a card except the first one you draw in each of your draw steps, draw two cards instead.'),
  card('Test Shield', 'Instant', 'Prevent the next 2 damage that would be dealt to any target this turn.'),
  card('Test Redirect', 'Enchantment', 'If a source would deal damage to you, prevent 1 of that damage.'),
  card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.'),
  card('Test Kill', 'Instant', 'Destroy target creature.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Counters', 'Sorcery', 'Put a +1/+1 counter on target creature.'),
  card('Test Tokens', 'Sorcery', 'Create a 1/1 white Soldier creature token.'),
  card('Test Draw', 'Sorcery', 'Draw two cards.'),
  card('Test Life', 'Sorcery', 'You gain 3 life.'),
  card('Test Gate', 'Land', 'This land enters tapped.\nThis land enters with a +1/+1 counter on it.\n{T}: Add {G}.'),
  card('Test Drop', 'Creature — Ooze', 'This creature enters with two +1/+1 counters on it.', ['0', '0']),
];
function questions(p1: Record<string, string[]>, p2: Record<string, string[]>, spells: string[], tgt: (s: GameState) => unknown, pick = 0): { q: string[]; log: string[] } {
  let s: GameState = scenario([], { p1, p2, defs: D });
  const at = s.log.length;
  const q: string[] = [];
  for (const sp of spells) {
    s = act(s, { type: 'cast', player: 'p1', card: find(s, sp, 'hand', 'p1') } as never);
    for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
      const p = s.pending as { kind: string; prompt?: string; options?: { id: string; label: string }[] };
      if (p.kind === 'chooseReplacement') q.push(...p.options!.map((o) => o.label));
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt(s)] } as DecisionAnswer);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: p.options![pick]!.id });
      else s = pass(s);
    }
  }
  return { q, log: viewFor(s, 'p1').log.slice(at).map((l) => l.text) };
}
const onField = (n: string, o = 'p1') => (s: GameState) => ({ kind: 'object', id: find(s, n, 'battlefield', o) });

describe('the order question shows what each order gives', () => {
  it('CR 616.1e: Doubling Season and Hardened Scales: each option gives its total, and the chosen order gives that total', () => {
    const r = questions({ hand: ['Test Counters'], battlefield: ['Doubling Season', 'Hardened Scales', 'Test Bear'] }, {}, ['Test Counters'], onField('Test Bear'), 1);
    expect(r.q).toHaveLength(2);
    expect(r.q[0]).toMatch(/^Doubling Season: .* \(This first gives 3 \+1\/\+1 counters in all\.\)$/);
    expect(r.q[1]).toMatch(/^Hardened Scales: .* \(This first gives 4 \+1\/\+1 counters in all\.\)$/);
    expect(r.log).toContain('4 +1/+1 counters are put on Test Bear.');
  });
  it('CR 616.1: with a third effect (two Hardened Scales) the first question shows no totals (later picks change them); the last one does', () => {
    const r = questions({ hand: ['Test Counters'], battlefield: ['Doubling Season', 'Hardened Scales', 'Hardened Scales', 'Test Bear'] }, {}, ['Test Counters'], onField('Test Bear'), 1);
    // first question: three effects, no totals; after Hardened Scales is picked, two are left and the second question shows them (5 or 6)
    expect(r.q).toHaveLength(4);
    expect(r.q.slice(0, 2).some((l) => l.includes('This first gives'))).toBe(false);
    expect(r.q[2]).toMatch(/^Doubling Season: .*\(This first gives 5 \+1\/\+1 counters in all\.\)$/);
    expect(r.q[3]).toMatch(/^Hardened Scales: .*\(This first gives 6 \+1\/\+1 counters in all\.\)$/);
    expect(r.log).toContain('6 +1/+1 counters are put on Test Bear.');
  });
  it('CR 616.1: two effects whose order does not change the number ask nothing (Anointed Procession and Parallel Lives)', () => {
    const r = questions({ hand: ['Test Tokens'], battlefield: ['Anointed Procession', 'Parallel Lives'] }, {}, ['Test Tokens'], onField('Test Bear'));
    expect(r.q).toEqual([]);
    expect(r.log).toContain('Alice creates 4 Soldier tokens.');
  });
  it('CR 615.7: a "prevent the next 2 damage" shield says how much it prevents', () => {
    const r = questions({ hand: ['Test Shield', 'Test Bolt'], battlefield: ['Test Redirect'] }, {}, ['Test Shield', 'Test Bolt'], () => ({ kind: 'player', id: 'p1' }));
    expect(r.q).toContain('Test Shield: prevent the next 2 damage');
    expect(r.q.some((l) => l.includes('This first gives'))).toBe(false);
  });
});

describe('the order question shows what each order gives when a prevention effect meets a damage doubler', () => {
  const FURNACE = card('Furnace of Rath', 'Enchantment', 'If a source would deal damage to a permanent or player, it deals double that damage to that permanent or player instead.');
  it('CR 615.7, 616.1: Furnace of Rath and a "prevent the next 3 damage" shield: each option gives its total, and the chosen order gives that total', () => {
    let s: GameState = scenario([], { p1: { hand: ['Test Shield3', 'Test Bolt'], battlefield: ['Furnace of Rath'] }, defs: [...D, FURNACE, card('Test Shield3', 'Instant', 'Prevent the next 3 damage that would be dealt to any target this turn.')] });
    const q: string[] = [];
    for (const sp of ['Test Shield3', 'Test Bolt']) {
      s = act(s, { type: 'cast', player: 'p1', card: find(s, sp, 'hand', 'p1') } as never);
      for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
        const p = s.pending as { kind: string; options?: { id: string; label: string }[] };
        if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as DecisionAnswer);
        else if (p.kind === 'chooseReplacement') { q.push(...p.options!.map((o) => o.label)); s = answer(s, { kind: 'chooseReplacement', id: p.options!.find((o) => o.label.startsWith('Furnace'))!.id }); }
        else s = pass(s);
      }
    }
    expect(q).toEqual(['Test Shield3: prevent the next 3 damage (This first gives 0 damage in all.)',
      'Furnace of Rath: If a source would deal damage to a permanent or player, it deals double that damage to that permanent or player instead. (This first gives 3 damage in all.)']);
    expect(s.players[0]!.life).toBe(17);
  });
});

describe('the order question shows what each order gives when a life gain can become a loss', () => {
  const BOON = card('Boon Reflection', 'Enchantment', 'If you would gain life, you gain twice that much life instead.');
  const REMEDY = card('Tainted Remedy', 'Enchantment', 'If an opponent would gain life, that player loses that much life instead.');
  const VORTEX = card('Sulfuric Vortex', 'Enchantment', "At the beginning of each player's upkeep, this enchantment deals 2 damage to that player.\nIf a player would gain life, that player gains no life instead.");
  const run = (mine: string, pickFirst: string): { q: string[]; life: number } => {
    let s: GameState = scenario([], { p1: { hand: ['Test Life'], battlefield: [mine] }, p2: { battlefield: ['Tainted Remedy'] }, defs: [...D, BOON, REMEDY, VORTEX] });
    const q: string[] = [];
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Life', 'hand', 'p1') } as never);
    for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
      const p = s.pending as { kind: string; options?: { id: string; label: string }[] };
      if (p.kind === 'chooseReplacement') { q.push(...p.options!.map((o) => o.label)); s = answer(s, { kind: 'chooseReplacement', id: p.options!.find((o) => o.label.startsWith(pickFirst))!.id }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    return { q, life: s.players[0]!.life };
  };
  it('CR 616.1, 119.10: Boon Reflection and an opponent\'s Tainted Remedy: Boon first loses 6, Tainted Remedy first loses 3', () => {
    const a = run('Boon Reflection', 'Boon Reflection');
    expect(a.q).toEqual([
      'Boon Reflection (yours): If you would gain life, you gain twice that much life instead. (This first: you lose 6 life in all.)',
      "Tainted Remedy (Bob's): If an opponent would gain life, that player loses that much life instead. (This first: you lose 3 life in all.)",
    ]);
    expect(a.life).toBe(14);
    expect(run('Boon Reflection', 'Tainted Remedy').life).toBe(17);
  });
  it('CR 119.10: Sulfuric Vortex and an opponent\'s Tainted Remedy: Vortex first gains nothing, Tainted Remedy first loses 3', () => {
    const a = run('Sulfuric Vortex', 'Sulfuric Vortex');
    expect(a.q.map((l) => l.replace(/^.*\(This first/, '(This first'))).toEqual(['(This first: you gain no life.)', '(This first: you lose 3 life in all.)']);
    expect(a.life).toBe(20);
  });
});
